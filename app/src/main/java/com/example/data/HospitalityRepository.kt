package com.example.data

import com.example.domain.*
import com.example.providers.ConfigurablePosConnector
import com.example.providers.PaymentCallbackPayload
import com.example.providers.PaymentInitRequest
import com.example.providers.PaymentProvider
import com.example.providers.PosConnector
import com.example.providers.SandboxMpesaDarajaProvider
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

data class HospitalityState(
    val branch: Branch,
    val tables: List<VenueTable>,
    val categories: List<MenuCategory>,
    val products: List<MenuProduct>,
    val reservations: List<Reservation>,
    val deposits: List<ReservationDeposit>,
    val sessions: List<TableSession>,
    val orders: List<Order>,
    val spendLedger: List<SpendLedgerEntry>,
    val payments: List<PaymentRecord>,
    val paymentEvents: List<PaymentEvent>,
    val exceptions: List<ReconciliationException>,
    val auditLogs: List<AuditLogEntry>,
    val assistanceRequests: List<AssistanceRequest>,
    val posMode: PosIntegrationMode = PosIntegrationMode.STANDALONE,
    val menuLastUpdatedMillis: Long = System.currentTimeMillis()
)

sealed interface RepoResult<out T> {
    data class Success<T>(val value: T) : RepoResult<T>
    data class Error(val message: String) : RepoResult<Nothing>
}

/**
 * Thread-safe hospitality commerce repository enforcing every critical PRD invariant:
 * - Atomic Mutex-locked table holds (FR-006, FR-007)
 * - Automatic hold expiry release
 * - Payment provider abstraction + idempotent callback validation (FR-008, FR-019)
 * - Replay-protected one-time entry pass verification (FR-009, FR-010)
 * - Unified server-side priced, idempotent order service (FR-013, FR-014)
 * - Append-only minimum-spend ledger (FR-017, FR-018 — deposit never double-counted)
 * - Recoverable POS failures (FR-020, FR-021)
 * - Immutable audit logging (FR-023)
 */
class HospitalityRepository(
    val paymentProvider: PaymentProvider = SandboxMpesaDarajaProvider()
) {
    private val holdMutex = Mutex()
    private val processedIdempotencyKeys = mutableSetOf<String>()
    private val processedCallbackEventIds = mutableSetOf<String>()
    private var orderCounter = 1043

    private val branch = SeedData.branch()
    private val initialNow = System.currentTimeMillis()

    private val _state = MutableStateFlow(
        HospitalityState(
            branch = branch,
            tables = SeedData.tables(branch.id),
            categories = SeedData.categories(),
            products = SeedData.products(),
            reservations = SeedData.initialReservations(initialNow, branch.id),
            deposits = SeedData.initialDeposits(),
            sessions = SeedData.initialSessions(initialNow, branch.id),
            orders = SeedData.initialOrders(initialNow, branch.id),
            spendLedger = SeedData.initialLedgerEntries(initialNow),
            payments = SeedData.initialPayments(initialNow),
            paymentEvents = emptyList(),
            exceptions = SeedData.initialExceptions(initialNow),
            auditLogs = SeedData.initialAuditLogs(initialNow),
            assistanceRequests = emptyList(),
            posMode = PosIntegrationMode.STANDALONE,
            menuLastUpdatedMillis = initialNow
        )
    )
    val state: StateFlow<HospitalityState> = _state.asStateFlow()

    val posConnector: PosConnector = ConfigurablePosConnector { _state.value.posMode }

    /**
     * Releases any temporary table holds whose expiry deadline has passed.
     */
    suspend fun releaseExpiredHolds(now: Long = System.currentTimeMillis()) = holdMutex.withLock {
        val expiredIds = _state.value.reservations.filter {
            it.status == ReservationStatus.HOLD_PENDING_PAYMENT &&
                it.holdExpiresAtMillis != null &&
                it.holdExpiresAtMillis <= now
        }.map { it.id }.toSet()

        if (expiredIds.isNotEmpty()) {
            _state.update { current ->
                current.copy(
                    reservations = current.reservations.map { res ->
                        if (res.id in expiredIds) res.copy(status = ReservationStatus.EXPIRED, holdExpiresAtMillis = null)
                        else res
                    },
                    auditLogs = current.auditLogs + expiredIds.map { id ->
                        audit(StaffRole.GUEST, "HOLD_EXPIRED", id, "Temporary checkout hold expired; table released.", now)
                    }
                )
            }
        }
    }

    /**
     * Computes live available tables for the given party size from active holds,
     * reservations, and occupied sessions — never trusting a manual AVAILABLE flag.
     */
    fun getAvailableTables(partySize: Int, now: Long = System.currentTimeMillis()): List<VenueTable> {
        val snap = _state.value
        val occupiedTableIds = snap.sessions.filter { !it.isClosed }.map { it.tableId }.toSet()
        val reservedTableIds = snap.reservations.filter { res ->
            res.tableId != null && res.status.isActiveHoldOrBooking && when (res.status) {
                ReservationStatus.HOLD_PENDING_PAYMENT -> (res.holdExpiresAtMillis ?: 0L) > now
                else -> true
            }
        }.mapNotNull { it.tableId }.toSet()

        val blocked = occupiedTableIds + reservedTableIds
        return snap.tables.filter { tbl ->
            tbl.isActive &&
                tbl.isBookable &&
                partySize <= tbl.capacityMax &&
                tbl.id !in blocked
        }
    }

    /**
     * Atomic concurrency-safe table hold (FR-006, FR-007).
     */
    suspend fun createReservationHold(
        tableId: String?,
        isGeneralAdmission: Boolean,
        partySize: Int,
        guestName: String,
        phoneE164: String,
        idempotencyKey: String
    ): RepoResult<Reservation> = holdMutex.withLock {
        val now = System.currentTimeMillis()
        if (idempotencyKey in processedIdempotencyKeys) {
            val existing = _state.value.reservations.firstOrNull { it.phoneE164 == phoneE164 && it.status.isActiveHoldOrBooking }
            if (existing != null) return RepoResult.Success(existing)
        }

        val snap = _state.value
        if (partySize < 1) return RepoResult.Error("Party size must be at least 1 guest.")

        val sanitizedName = guestName.trim().ifBlank { "Walk-in Guest" }.take(40)
        val sanitizedPhone = phoneE164.trim().ifBlank { "+254700000000" }.take(20)

        val reservation = if (isGeneralAdmission) {
            if (!snap.branch.generalAdmissionEnabled) {
                return RepoResult.Error("General admission is currently disabled for this branch.")
            }
            val feeTotal = snap.branch.generalAdmissionFeeMinor * partySize.toLong()
            Reservation(
                id = "res-${UUID.randomUUID().toString().take(8)}",
                branchId = snap.branch.id,
                tableId = null,
                tableCode = null,
                isGeneralAdmission = true,
                partySize = partySize,
                guestName = sanitizedName,
                phoneE164 = sanitizedPhone,
                status = ReservationStatus.HOLD_PENDING_PAYMENT,
                minimumSpendMinor = 0L,
                depositAmountMinor = feeTotal,
                shortfallPolicy = ShortfallPolicy.NO_SHORTFALL_COLLECTION,
                startAtMillis = now,
                durationMinutes = 240,
                holdExpiresAtMillis = now + snap.branch.holdDurationSeconds * 1000L,
                passToken = null,
                createdAtMillis = now
            )
        } else {
            val table = snap.tables.firstOrNull { it.id == tableId && it.isActive && it.isBookable }
                ?: return RepoResult.Error("Selected table is no longer available for booking.")

            if (partySize > table.capacityMax) {
                return RepoResult.Error("Party of $partySize exceeds ${table.tableCode} max capacity (${table.capacityMax}).")
            }

            // Atomic double-booking check inside holdMutex
            val activeSessionConflict = snap.sessions.any { !it.isClosed && it.tableId == table.id }
            val activeResConflict = snap.reservations.any { res ->
                res.tableId == table.id &&
                    res.status.isActiveHoldOrBooking &&
                    (res.status != ReservationStatus.HOLD_PENDING_PAYMENT || (res.holdExpiresAtMillis ?: 0L) > now)
            }
            if (activeSessionConflict || activeResConflict) {
                return RepoResult.Error("${table.tableCode} was just held or occupied by another group. Pick another table.")
            }

            Reservation(
                id = "res-${UUID.randomUUID().toString().take(8)}",
                branchId = snap.branch.id,
                tableId = table.id,
                tableCode = table.tableCode,
                isGeneralAdmission = false,
                partySize = partySize,
                guestName = sanitizedName,
                phoneE164 = sanitizedPhone,
                status = ReservationStatus.HOLD_PENDING_PAYMENT,
                minimumSpendMinor = table.minimumSpendMinor,
                depositAmountMinor = table.depositAmountMinor,
                shortfallPolicy = table.shortfallPolicy,
                startAtMillis = now,
                durationMinutes = table.reservationDurationMinutes,
                holdExpiresAtMillis = now + snap.branch.holdDurationSeconds * 1000L,
                passToken = null,
                createdAtMillis = now
            )
        }

        processedIdempotencyKeys.add(idempotencyKey)
        _state.update { current ->
            current.copy(
                reservations = listOf(reservation) + current.reservations,
                auditLogs = listOf(
                    audit(
                        StaffRole.GUEST,
                        "RESERVATION_HOLD_CREATED",
                        reservation.tableCode ?: "GENERAL_ENTRY",
                        "Atomic hold for party of $partySize (expires in ${snap.branch.holdDurationSeconds / 60}m).",
                        now
                    )
                ) + current.auditLogs
            )
        }
        return RepoResult.Success(reservation)
    }

    suspend fun cancelHold(reservationId: String, actorRole: StaffRole) = holdMutex.withLock {
        val now = System.currentTimeMillis()
        _state.update { current ->
            val target = current.reservations.firstOrNull { it.id == reservationId } ?: return@update current
            if (target.status != ReservationStatus.HOLD_PENDING_PAYMENT && target.status != ReservationStatus.PAYMENT_PENDING) {
                return@update current
            }
            current.copy(
                reservations = current.reservations.map {
                    if (it.id == reservationId) it.copy(status = ReservationStatus.CANCELLED, holdExpiresAtMillis = null) else it
                },
                auditLogs = listOf(
                    audit(actorRole, "HOLD_CANCELLED", target.tableCode ?: "GENERAL_ENTRY", "Guest cancelled checkout hold.", now)
                ) + current.auditLogs
            )
        }
    }

    /**
     * Initiates a SANDBOX M-Pesa STK Push payment. Status remains PENDING until verified callback.
     */
    suspend fun initiateDepositPayment(reservationId: String): RepoResult<PaymentRecord> = holdMutex.withLock {
        val now = System.currentTimeMillis()
        val res = _state.value.reservations.firstOrNull { it.id == reservationId }
            ?: return RepoResult.Error("Reservation not found.")

        if (res.status == ReservationStatus.EXPIRED || res.status == ReservationStatus.CANCELLED) {
            return RepoResult.Error("This hold is no longer active.")
        }

        val paymentId = "pay-${UUID.randomUUID().toString().take(8)}"
        val initResult = paymentProvider.initiatePayment(
            PaymentInitRequest(
                paymentId = paymentId,
                targetId = res.id,
                amountMinor = res.depositAmountMinor,
                currency = res.currency,
                phoneE164 = res.phoneE164,
                accountReference = res.tableCode ?: "GA-${res.partySize}"
            )
        )

        val record = PaymentRecord(
            id = paymentId,
            provider = initResult.providerName,
            purpose = if (res.isGeneralAdmission) PaymentPurpose.GENERAL_ADMISSION else PaymentPurpose.RESERVATION_DEPOSIT,
            targetId = res.id,
            amountMinor = res.depositAmountMinor,
            phoneE164 = res.phoneE164,
            status = initResult.status, // PENDING!
            providerRef = initResult.providerRef,
            idempotencyKey = "idem-pay-$paymentId",
            isSandbox = initResult.isSandbox,
            createdAtMillis = now,
            updatedAtMillis = now
        )

        _state.update { current ->
            current.copy(
                payments = listOf(record) + current.payments,
                reservations = current.reservations.map {
                    if (it.id == res.id) it.copy(status = ReservationStatus.PAYMENT_PENDING) else it
                },
                auditLogs = listOf(
                    audit(
                        StaffRole.GUEST,
                        "PAYMENT_INITIATED_SANDBOX",
                        record.providerRef,
                        "STK Push initiated (${Money(record.amountMinor).format()}). Pending verified callback.",
                        now
                    )
                ) + current.auditLogs
            )
        }
        return RepoResult.Success(record)
    }

    /**
     * Processes a simulated payment provider callback with strict idempotency & validation (FR-008, FR-019).
     */
    suspend fun processPaymentCallback(
        paymentId: String,
        providerEventId: String,
        outcome: PaymentStatus
    ): RepoResult<String> = holdMutex.withLock {
        val now = System.currentTimeMillis()
        val snap = _state.value
        val payment = snap.payments.firstOrNull { it.id == paymentId }
            ?: return RepoResult.Error("Payment record not found.")

        // Idempotency check: duplicate webhook event must NOT duplicate confirmation or deposit!
        if (providerEventId in processedCallbackEventIds) {
            val evt = PaymentEvent(
                id = "evt-${UUID.randomUUID().toString().take(8)}",
                paymentId = payment.id,
                providerEventId = providerEventId,
                eventType = "DUPLICATE_CALLBACK",
                validationResult = "IGNORED_IDEMPOTENT",
                receivedAtMillis = now
            )
            _state.update { current ->
                current.copy(
                    paymentEvents = listOf(evt) + current.paymentEvents,
                    auditLogs = listOf(
                        audit(StaffRole.FINANCE, "CALLBACK_DUPLICATE_IGNORED", payment.providerRef, "Event $providerEventId already processed; no duplicate action.", now)
                    ) + current.auditLogs
                )
            }
            return RepoResult.Success("Duplicate callback ($providerEventId) ignored safely via idempotency.")
        }

        val payload = PaymentCallbackPayload(
            providerEventId = providerEventId,
            providerRef = payment.providerRef,
            amountMinor = payment.amountMinor,
            currency = payment.currency,
            outcome = outcome,
            resultDescription = outcome.label
        )
        val (valid, reason) = paymentProvider.validateCallback(payload, payment.amountMinor, payment.currency)
        processedCallbackEventIds.add(providerEventId)

        val event = PaymentEvent(
            id = "evt-${UUID.randomUUID().toString().take(8)}",
            paymentId = payment.id,
            providerEventId = providerEventId,
            eventType = "CALLBACK_${outcome.name}",
            validationResult = reason,
            receivedAtMillis = now
        )

        val res = snap.reservations.firstOrNull { it.id == payment.targetId }

        if (!valid && outcome == PaymentStatus.REQUIRES_RECONCILIATION) {
            val exc = ReconciliationException(
                id = "exc-${UUID.randomUUID().toString().take(6)}",
                type = ExceptionType.PAYMENT_AMBIGUOUS,
                title = "Ambiguous Callback (${payment.providerRef})",
                detail = reason,
                targetRef = payment.providerRef,
                amountMinor = payment.amountMinor,
                owner = "Shift Manager",
                status = ExceptionStatus.OPEN,
                createdAtMillis = now
            )
            _state.update { current ->
                current.copy(
                    payments = current.payments.map {
                        if (it.id == payment.id) it.copy(status = PaymentStatus.REQUIRES_RECONCILIATION, updatedAtMillis = now) else it
                    },
                    paymentEvents = listOf(event) + current.paymentEvents,
                    exceptions = listOf(exc) + current.exceptions,
                    auditLogs = listOf(
                        audit(StaffRole.FINANCE, "PAYMENT_RECONCILIATION_FLAGGED", payment.providerRef, reason, now)
                    ) + current.auditLogs
                )
            }
            return RepoResult.Success("Callback ambiguous — flagged for Manager reconciliation. Reservation NOT confirmed.")
        }

        if (outcome == PaymentStatus.SUCCEEDED && valid && res != null) {
            val token = generatePassToken(res.tableCode ?: "GA")
            val deposit = ReservationDeposit(
                id = "dep-${UUID.randomUUID().toString().take(8)}",
                reservationId = res.id,
                paymentId = payment.id,
                amountMinor = payment.amountMinor,
                status = DepositStatus.HELD
            )
            _state.update { current ->
                current.copy(
                    payments = current.payments.map {
                        if (it.id == payment.id) it.copy(status = PaymentStatus.SUCCEEDED, updatedAtMillis = now) else it
                    },
                    paymentEvents = listOf(event) + current.paymentEvents,
                    deposits = listOf(deposit) + current.deposits,
                    reservations = current.reservations.map {
                        if (it.id == res.id) it.copy(
                            status = ReservationStatus.CONFIRMED,
                            holdExpiresAtMillis = null,
                            passToken = token
                        ) else it
                    },
                    auditLogs = listOf(
                        audit(
                            StaffRole.FINANCE,
                            "RESERVATION_CONFIRMED",
                            "${res.tableCode ?: "GENERAL_ENTRY"} / $token",
                            "Verified sandbox payment ${payment.providerRef}. Deposit recorded separately (not product spend).",
                            now
                        )
                    ) + current.auditLogs
                )
            }
            return RepoResult.Success("Payment confirmed! Entry pass $token issued.")
        }

        // Failed callback
        _state.update { current ->
            current.copy(
                payments = current.payments.map {
                    if (it.id == payment.id) it.copy(status = PaymentStatus.FAILED, updatedAtMillis = now) else it
                },
                paymentEvents = listOf(event) + current.paymentEvents,
                reservations = if (res != null) current.reservations.map {
                    if (it.id == res.id) it.copy(status = ReservationStatus.CANCELLED, holdExpiresAtMillis = null) else it
                } else current.reservations,
                auditLogs = listOf(
                    audit(StaffRole.FINANCE, "PAYMENT_FAILED", payment.providerRef, "Sandbox callback declined; hold released.", now)
                ) + current.auditLogs
            )
        }
        return RepoResult.Success("Payment declined. Table hold released safely.")
    }

    /**
     * Atomic replay-protected entry pass verification for Security role (FR-009, FR-010, FR-012).
     * Returns minimal privacy-safe fields only (no sales or payment details).
     */
    suspend fun verifyAndCheckInPass(rawToken: String, actorRole: StaffRole): EntryPassVerificationResult = holdMutex.withLock {
        val now = System.currentTimeMillis()
        val token = rawToken.trim().uppercase()
        if (token.isBlank()) {
            return EntryPassVerificationResult(false, "INVALID", "Enter or select a valid entry pass code.")
        }

        val snap = _state.value
        val res = snap.reservations.firstOrNull { it.passToken?.uppercase() == token }
        if (res == null) {
            _state.update { cur ->
                cur.copy(auditLogs = listOf(audit(actorRole, "ENTRY_DENIED_INVALID", token, "Unknown pass token.", now)) + cur.auditLogs)
            }
            return EntryPassVerificationResult(false, "INVALID", "Pass code not found for Westlands Terrace.")
        }

        val windowFmt = SimpleDateFormat("HH:mm", Locale.US)
        val windowText = "${windowFmt.format(Date(res.startAtMillis))} – ${windowFmt.format(Date(res.startAtMillis + res.durationMinutes * 60_000L))}"

        // Replay protection!
        if (res.passUsedAtMillis != null || res.status == ReservationStatus.CHECKED_IN || res.status == ReservationStatus.SEATED || res.status == ReservationStatus.COMPLETED) {
            _state.update { cur ->
                cur.copy(auditLogs = listOf(audit(actorRole, "ENTRY_DENIED_REPLAY", token, "Pass already consumed; replay attempt blocked.", now)) + cur.auditLogs)
            }
            return EntryPassVerificationResult(
                isValid = false,
                statusLabel = "ALREADY USED",
                message = "Replay blocked: this pass was already checked in.",
                partySize = res.partySize,
                tableCode = res.tableCode,
                isGeneralAdmission = res.isGeneralAdmission,
                reservationId = res.id,
                guestLabel = res.guestName,
                windowText = windowText,
                alreadyUsed = true
            )
        }

        if (res.status != ReservationStatus.CONFIRMED) {
            return EntryPassVerificationResult(
                isValid = false,
                statusLabel = res.status.label.uppercase(),
                message = "Pass cannot be admitted in status ${res.status.label}.",
                partySize = res.partySize,
                tableCode = res.tableCode,
                isGeneralAdmission = res.isGeneralAdmission,
                guestLabel = res.guestName,
                windowText = windowText
            )
        }

        // Valid pass — atomically mark used and open TableSession if reserved table
        val table = snap.tables.firstOrNull { it.id == res.tableId }
        val newSession = if (table != null) {
            TableSession(
                id = "ses-${UUID.randomUUID().toString().take(8)}",
                branchId = snap.branch.id,
                tableId = table.id,
                tableCode = table.tableCode,
                tableDisplayName = table.displayName,
                reservationId = res.id,
                guestName = res.guestName,
                partySize = res.partySize,
                qrToken = "qr-${table.tableCode.lowercase()}-${UUID.randomUUID().toString().take(5)}",
                minimumSpendMinor = res.minimumSpendMinor,
                depositPaidMinor = res.depositAmountMinor,
                shortfallPolicy = res.shortfallPolicy,
                checkedInAtMillis = now
            )
        } else null

        _state.update { current ->
            current.copy(
                reservations = current.reservations.map {
                    if (it.id == res.id) it.copy(
                        status = if (table != null) ReservationStatus.SEATED else ReservationStatus.CHECKED_IN,
                        passUsedAtMillis = now
                    ) else it
                },
                sessions = if (newSession != null) listOf(newSession) + current.sessions else current.sessions,
                auditLogs = listOf(
                    audit(
                        actorRole,
                        "ENTRY_ADMITTED",
                        "${res.tableCode ?: "GENERAL_ENTRY"} / $token",
                        "Party of ${res.partySize} checked in${if (newSession != null) "; table session opened." else "."}",
                        now
                    )
                ) + current.auditLogs
            )
        }

        return EntryPassVerificationResult(
            isValid = true,
            statusLabel = "VERIFIED & ADMITTED",
            message = if (table != null) "Direct group of ${res.partySize} to ${table.tableCode} (${table.displayName})."
            else "General admission verified for ${res.partySize} guest(s).",
            partySize = res.partySize,
            tableCode = res.tableCode,
            isGeneralAdmission = res.isGeneralAdmission,
            reservationId = res.id,
            guestLabel = res.guestName,
            windowText = windowText,
            alreadyUsed = false
        )
    }

    /**
     * Unified order service for ENTRANCE, TABLE_QR, and WAITER channels (FR-013, FR-014).
     * Never trusts client-supplied prices; snapshots product metadata; enforces idempotency.
     */
    suspend fun submitOrder(
        sessionId: String,
        channel: OrderChannel,
        cartQuantities: Map<String, Int>,
        paymentMode: String,
        customerNote: String,
        idempotencyKey: String,
        actorRole: StaffRole
    ): RepoResult<Order> = holdMutex.withLock {
        val now = System.currentTimeMillis()
        if (idempotencyKey in processedIdempotencyKeys) {
            val dup = _state.value.orders.firstOrNull { it.idempotencyKey == idempotencyKey }
            if (dup != null) return RepoResult.Success(dup)
        }

        val snap = _state.value
        val session = snap.sessions.firstOrNull { it.id == sessionId && !it.isClosed }
            ?: return RepoResult.Error("No active table session found. Check in a guest first.")

        if (cartQuantities.isEmpty() || cartQuantities.values.all { it <= 0 }) {
            return RepoResult.Error("Your cart is empty.")
        }

        // Revalidate live stock/availability and authoritative prices server-side!
        val orderItems = mutableListOf<OrderItem>()
        for ((productId, qty) in cartQuantities) {
            if (qty <= 0) continue
            val product = snap.products.firstOrNull { it.id == productId }
                ?: return RepoResult.Error("One of the selected items is no longer on the menu.")
            if (!product.isAvailable) {
                return RepoResult.Error("${product.name} just became unavailable. Remove it to continue.")
            }
            orderItems.add(
                OrderItem(
                    id = "oi-${UUID.randomUUID().toString().take(8)}",
                    productId = product.id,
                    productNameSnapshot = product.name,
                    unitPriceSnapshotMinor = product.priceMinor,
                    quantity = qty,
                    station = product.station,
                    qualifiesForMinSpendSnapshot = product.qualifiesForMinSpend
                )
            )
        }

        val serverTotal = orderItems.fold(0L) { acc, item -> acc + item.lineTotalMinor }
        val sanitizedNote = customerNote.trim().take(120)
        val orderNum = "#${orderCounter++}"
        val orderDraft = Order(
            id = "ord-${UUID.randomUUID().toString().take(8)}",
            orderNumber = orderNum,
            branchId = snap.branch.id,
            sessionId = session.id,
            tableCode = session.tableCode,
            channel = channel,
            status = OrderStatus.CONFIRMED,
            items = orderItems,
            totalAmountMinor = serverTotal,
            paymentMode = paymentMode,
            customerNote = sanitizedNote,
            idempotencyKey = idempotencyKey,
            posSyncStatus = PosSyncStatus.PENDING,
            externalPosRef = null,
            createdAtMillis = now
        )

        // Dispatch via canonical PosConnector
        val posRes = posConnector.submitOrder(orderDraft)
        val finalOrder = when {
            snap.posMode == PosIntegrationMode.STANDALONE -> orderDraft.copy(
                posSyncStatus = PosSyncStatus.NOT_REQUIRED,
                status = OrderStatus.CONFIRMED
            )
            posRes.accepted -> orderDraft.copy(
                posSyncStatus = PosSyncStatus.SYNCED,
                externalPosRef = posRes.externalOrderId,
                status = OrderStatus.SENT_TO_POS
            )
            else -> orderDraft.copy(
                posSyncStatus = PosSyncStatus.FAILED,
                status = OrderStatus.FAILED,
                lastError = posRes.message
            )
        }

        processedIdempotencyKeys.add(idempotencyKey)

        val newException = if (finalOrder.posSyncStatus == PosSyncStatus.FAILED) {
            ReconciliationException(
                id = "exc-${UUID.randomUUID().toString().take(6)}",
                type = ExceptionType.POS_FAILURE,
                title = "POS Submission Failed (${finalOrder.orderNumber})",
                detail = posRes.message,
                targetRef = finalOrder.orderNumber,
                amountMinor = finalOrder.totalAmountMinor,
                owner = "Bar / Manager",
                status = ExceptionStatus.OPEN,
                createdAtMillis = now
            )
        } else null

        _state.update { current ->
            current.copy(
                orders = listOf(finalOrder) + current.orders,
                sessions = current.sessions.map {
                    if (it.id == session.id && it.firstOrderAtMillis == null) it.copy(firstOrderAtMillis = now) else it
                },
                exceptions = if (newException != null) listOf(newException) + current.exceptions else current.exceptions,
                auditLogs = listOf(
                    audit(
                        actorRole,
                        if (finalOrder.posSyncStatus == PosSyncStatus.FAILED) "ORDER_POS_FAILED" else "ORDER_SUBMITTED",
                        "${finalOrder.orderNumber} (${finalOrder.tableCode})",
                        "${channel.label} • ${Money(serverTotal).format()} • ${finalOrder.posSyncStatus.label}",
                        now
                    )
                ) + current.auditLogs
            )
        }

        return if (finalOrder.posSyncStatus == PosSyncStatus.FAILED) {
            RepoResult.Error("Order ${finalOrder.orderNumber} saved locally, but POS timed out. Retry from Order Queue.")
        } else {
            RepoResult.Success(finalOrder)
        }
    }

    suspend fun retryPosSubmission(orderId: String, actorRole: StaffRole): RepoResult<String> = holdMutex.withLock {
        val now = System.currentTimeMillis()
        val order = _state.value.orders.firstOrNull { it.id == orderId }
            ?: return RepoResult.Error("Order not found.")
        val result = posConnector.submitOrder(order)
        return if (result.accepted) {
            _state.update { current ->
                current.copy(
                    orders = current.orders.map {
                        if (it.id == orderId) it.copy(
                            status = if (_state.value.posMode == PosIntegrationMode.STANDALONE) OrderStatus.CONFIRMED else OrderStatus.SENT_TO_POS,
                            posSyncStatus = if (_state.value.posMode == PosIntegrationMode.STANDALONE) PosSyncStatus.NOT_REQUIRED else PosSyncStatus.SYNCED,
                            externalPosRef = result.externalOrderId,
                            lastError = null
                        ) else it
                    },
                    auditLogs = listOf(audit(actorRole, "ORDER_POS_RETRY_OK", order.orderNumber, result.message, now)) + current.auditLogs
                )
            }
            RepoResult.Success("Order ${order.orderNumber} recovered successfully.")
        } else {
            _state.update { current ->
                current.copy(
                    orders = current.orders.map { if (it.id == orderId) it.copy(lastError = result.message) else it },
                    auditLogs = listOf(audit(actorRole, "ORDER_POS_RETRY_FAILED", order.orderNumber, result.message, now)) + current.auditLogs
                )
            }
            RepoResult.Error(result.message)
        }
    }

    /**
     * Progresses order status via validated state machine (FR-015, FR-016, FR-017).
     * Appends immutable EARNED entries to spend ledger strictly when DELIVERED.
     * Appends REVERSAL entries if a delivered order is refunded/cancelled.
     */
    suspend fun transitionOrderStatus(
        orderId: String,
        targetStatus: OrderStatus,
        actorRole: StaffRole,
        reason: String = ""
    ): RepoResult<Order> = holdMutex.withLock {
        val now = System.currentTimeMillis()
        val snap = _state.value
        val order = snap.orders.firstOrNull { it.id == orderId }
            ?: return RepoResult.Error("Order not found.")

        if (!OrderStateMachine.canTransition(order.status, targetStatus)) {
            return RepoResult.Error("Cannot move ${order.orderNumber} from ${order.status.label} to ${targetStatus.label}.")
        }

        val updatedOrder = order.copy(
            status = targetStatus,
            acceptedAtMillis = if (targetStatus == OrderStatus.ACCEPTED || targetStatus == OrderStatus.PREPARING) order.acceptedAtMillis ?: now else order.acceptedAtMillis,
            deliveredAtMillis = if (targetStatus == OrderStatus.DELIVERED) now else order.deliveredAtMillis
        )

        val newLedgerEntries = mutableListOf<SpendLedgerEntry>()
        if (targetStatus == OrderStatus.DELIVERED && order.status != OrderStatus.DELIVERED) {
            // Append EARNED entries for qualifying items only
            order.items.filter { it.qualifiesForMinSpendSnapshot && it.activeQuantity > 0 }.forEach { item ->
                newLedgerEntries.add(
                    SpendLedgerEntry(
                        id = "led-${UUID.randomUUID().toString().take(8)}",
                        sessionId = order.sessionId,
                        orderItemId = item.id,
                        amountMinor = item.eligibleTotalMinor,
                        type = SpendEntryType.EARNED,
                        reason = "Delivered ${order.orderNumber}: ${item.productNameSnapshot} (×${item.activeQuantity})",
                        actor = actorRole.displayName,
                        createdAtMillis = now
                    )
                )
            }
        } else if (targetStatus == OrderStatus.REFUND_PENDING && order.status == OrderStatus.DELIVERED) {
            // Reverse previously earned ledger entries (never mutate/delete history!)
            val priorEarned = snap.spendLedger.filter { entry ->
                entry.type == SpendEntryType.EARNED &&
                    entry.sessionId == order.sessionId &&
                    order.items.any { it.id == entry.orderItemId }
            }
            priorEarned.forEach { earned ->
                newLedgerEntries.add(
                    SpendLedgerEntry(
                        id = "led-${UUID.randomUUID().toString().take(8)}",
                        sessionId = earned.sessionId,
                        orderItemId = earned.orderItemId,
                        amountMinor = -earned.amountMinor,
                        type = SpendEntryType.REVERSAL,
                        reason = "Refund reversal for ${order.orderNumber}${if (reason.isNotBlank()) ": $reason" else ""}",
                        actor = actorRole.displayName,
                        createdAtMillis = now,
                        reversalOfEntryId = earned.id
                    )
                )
            }
        }

        val finalStatusOrder = if (targetStatus == OrderStatus.REFUND_PENDING) {
            updatedOrder.copy(status = OrderStatus.REFUNDED)
        } else updatedOrder

        _state.update { current ->
            current.copy(
                orders = current.orders.map { if (it.id == orderId) finalStatusOrder else it },
                spendLedger = newLedgerEntries + current.spendLedger,
                auditLogs = listOf(
                    audit(
                        actorRole,
                        "ORDER_${finalStatusOrder.status.name}",
                        "${order.orderNumber} (${order.tableCode})",
                        if (reason.isNotBlank()) reason else "Status updated from ${order.status.label} to ${finalStatusOrder.status.label}.",
                        now
                    )
                ) + current.auditLogs
            )
        }
        return RepoResult.Success(finalStatusOrder)
    }

    /**
     * Manager-audited manual adjustment to a table session's minimum-spend ledger (Section 10.2).
     */
    suspend fun addManualSpendAdjustment(
        sessionId: String,
        amountMinor: Long,
        reason: String,
        actorRole: StaffRole
    ): RepoResult<Unit> = holdMutex.withLock {
        if (actorRole != StaffRole.MANAGER && actorRole != StaffRole.FINANCE) {
            return RepoResult.Error("Only Manager or Finance can post manual spend adjustments.")
        }
        if (reason.trim().length < 4) {
            return RepoResult.Error("A clear audit reason (min 4 characters) is required.")
        }
        val now = System.currentTimeMillis()
        val session = _state.value.sessions.firstOrNull { it.id == sessionId }
            ?: return RepoResult.Error("Session not found.")

        val entry = SpendLedgerEntry(
            id = "led-${UUID.randomUUID().toString().take(8)}",
            sessionId = sessionId,
            orderItemId = null,
            amountMinor = amountMinor,
            type = SpendEntryType.MANUAL_ADJUSTMENT,
            reason = reason.trim(),
            actor = actorRole.displayName,
            createdAtMillis = now
        )
        _state.update { current ->
            current.copy(
                spendLedger = listOf(entry) + current.spendLedger,
                auditLogs = listOf(
                    audit(actorRole, "LEDGER_MANUAL_ADJUSTMENT", session.tableCode, "${Money(amountMinor).format()} — ${reason.trim()}", now)
                ) + current.auditLogs
            )
        }
        return RepoResult.Success(Unit)
    }

    /**
     * Closes a table session, marks deposit as applied, and creates a MANAGER_REVIEW exception
     * if minimum spend was not reached (PRD Section 6.5 — never auto-debits shortfall).
     */
    suspend fun closeTableSession(sessionId: String, actorRole: StaffRole): RepoResult<String> = holdMutex.withLock {
        val now = System.currentTimeMillis()
        val snap = _state.value
        val session = snap.sessions.firstOrNull { it.id == sessionId && !it.isClosed }
            ?: return RepoResult.Error("Active session not found.")

        val earned = getEligibleSpendMinor(sessionId)
        val shortfall = (session.minimumSpendMinor - earned).coerceAtLeast(0L)

        val maybeException = if (shortfall > 0L && session.shortfallPolicy == ShortfallPolicy.MANAGER_REVIEW) {
            ReconciliationException(
                id = "exc-${UUID.randomUUID().toString().take(6)}",
                type = ExceptionType.MIN_SPEND_SHORTFALL,
                title = "Min-Spend Shortfall (${session.tableCode})",
                detail = "Closed with ${Money(earned).format()} qualifying spend vs ${Money(session.minimumSpendMinor).format()} target. Policy: Manager Review (no automatic charge).",
                targetRef = session.tableCode,
                amountMinor = shortfall,
                owner = "Venue Manager",
                status = ExceptionStatus.OPEN,
                createdAtMillis = now
            )
        } else null

        _state.update { current ->
            current.copy(
                sessions = current.sessions.map {
                    if (it.id == sessionId) it.copy(isClosed = true, closedAtMillis = now) else it
                },
                reservations = current.reservations.map {
                    if (it.id == session.reservationId) it.copy(status = ReservationStatus.COMPLETED) else it
                },
                deposits = current.deposits.map {
                    if (it.reservationId == session.reservationId && it.status == DepositStatus.HELD) {
                        it.copy(allocatedMinor = it.amountMinor.coerceAtMost(earned), status = DepositStatus.APPLIED_TO_BILL)
                    } else it
                },
                exceptions = if (maybeException != null) listOf(maybeException) + current.exceptions else current.exceptions,
                auditLogs = listOf(
                    audit(
                        actorRole,
                        "SESSION_CLOSED",
                        session.tableCode,
                        "Qualifying spend ${Money(earned).format()} / ${Money(session.minimumSpendMinor).format()}. Deposit applied separately.",
                        now
                    )
                ) + current.auditLogs
            )
        }
        return RepoResult.Success(
            if (shortfall > 0L) "Session closed. Shortfall of ${Money(shortfall).format()} flagged per ${session.shortfallPolicy.label}."
            else "Session closed with minimum spend met!"
        )
    }

    suspend fun requestWaiterAssistance(tableCode: String, note: String) = holdMutex.withLock {
        val now = System.currentTimeMillis()
        val req = AssistanceRequest(
            id = "ast-${UUID.randomUUID().toString().take(6)}",
            tableCode = tableCode,
            message = note.ifBlank { "Guest requested waiter assistance." },
            createdAtMillis = now
        )
        _state.update { current ->
            current.copy(
                assistanceRequests = listOf(req) + current.assistanceRequests,
                auditLogs = listOf(audit(StaffRole.GUEST, "ASSISTANCE_REQUESTED", tableCode, req.message, now)) + current.auditLogs
            )
        }
    }

    suspend fun acknowledgeAssistance(requestId: String, actorRole: StaffRole) = holdMutex.withLock {
        _state.update { current ->
            current.copy(
                assistanceRequests = current.assistanceRequests.map {
                    if (it.id == requestId) it.copy(acknowledged = true) else it
                },
                auditLogs = listOf(audit(actorRole, "ASSISTANCE_ACK", requestId, "Waiter acknowledged guest call.", System.currentTimeMillis())) + current.auditLogs
            )
        }
    }

    suspend fun resolveException(exceptionId: String, note: String, actorRole: StaffRole) = holdMutex.withLock {
        val now = System.currentTimeMillis()
        val cleanNote = note.trim().ifBlank { "Reviewed and cleared." }
        _state.update { current ->
            val target = current.exceptions.firstOrNull { it.id == exceptionId } ?: return@update current
            current.copy(
                exceptions = current.exceptions.map {
                    if (it.id == exceptionId) it.copy(
                        status = ExceptionStatus.RESOLVED,
                        resolutionNote = cleanNote,
                        resolvedBy = actorRole.displayName,
                        resolvedAtMillis = now
                    ) else it
                },
                auditLogs = listOf(audit(actorRole, "EXCEPTION_RESOLVED", target.targetRef, cleanNote, now)) + current.auditLogs
            )
        }
    }

    // Manager Configuration
    suspend fun toggleProductAvailability(productId: String, actorRole: StaffRole) = holdMutex.withLock {
        val now = System.currentTimeMillis()
        _state.update { current ->
            val prod = current.products.firstOrNull { it.id == productId } ?: return@update current
            val next = !prod.isAvailable
            current.copy(
                products = current.products.map { if (it.id == productId) it.copy(isAvailable = next) else it },
                menuLastUpdatedMillis = now,
                auditLogs = listOf(
                    audit(actorRole, "MENU_AVAILABILITY", prod.name, if (next) "Marked available." else "Marked sold out.", now)
                ) + current.auditLogs
            )
        }
    }

    suspend fun toggleProductMinSpendEligibility(productId: String, actorRole: StaffRole) = holdMutex.withLock {
        val now = System.currentTimeMillis()
        _state.update { current ->
            val prod = current.products.firstOrNull { it.id == productId } ?: return@update current
            val next = !prod.qualifiesForMinSpend
            current.copy(
                products = current.products.map { if (it.id == productId) it.copy(qualifiesForMinSpend = next) else it },
                menuLastUpdatedMillis = now,
                auditLogs = listOf(
                    audit(actorRole, "MENU_MIN_SPEND_FLAG", prod.name, "Qualifies for min spend: $next", now)
                ) + current.auditLogs
            )
        }
    }

    suspend fun toggleTableBookable(tableId: String, actorRole: StaffRole) = holdMutex.withLock {
        val now = System.currentTimeMillis()
        _state.update { current ->
            val tbl = current.tables.firstOrNull { it.id == tableId } ?: return@update current
            val next = !tbl.isBookable
            current.copy(
                tables = current.tables.map { if (it.id == tableId) it.copy(isBookable = next) else it },
                auditLogs = listOf(
                    audit(actorRole, "TABLE_BOOKABLE_TOGGLE", tbl.tableCode, "Bookable set to $next", now)
                ) + current.auditLogs
            )
        }
    }

    suspend fun updateTableMinSpend(tableId: String, newMinSpendMinor: Long, actorRole: StaffRole) = holdMutex.withLock {
        val now = System.currentTimeMillis()
        _state.update { current ->
            val tbl = current.tables.firstOrNull { it.id == tableId } ?: return@update current
            current.copy(
                tables = current.tables.map { if (it.id == tableId) it.copy(minimumSpendMinor = newMinSpendMinor) else it },
                auditLogs = listOf(
                    audit(actorRole, "TABLE_MIN_SPEND_UPDATED", tbl.tableCode, "Min spend updated to ${Money(newMinSpendMinor).format()}", now)
                ) + current.auditLogs
            )
        }
    }

    suspend fun setPosMode(mode: PosIntegrationMode, actorRole: StaffRole) = holdMutex.withLock {
        val now = System.currentTimeMillis()
        _state.update { current ->
            current.copy(
                posMode = mode,
                auditLogs = listOf(audit(actorRole, "POS_MODE_CHANGED", mode.label, mode.description, now)) + current.auditLogs
            )
        }
    }

    fun getEligibleSpendMinor(sessionId: String): Long =
        _state.value.spendLedger.filter { it.sessionId == sessionId }.sumOf { it.amountMinor }.coerceAtLeast(0L)

    fun computeManagerKpis(): ManagerKpis {
        val snap = _state.value
        val admittedReservations = snap.reservations.filter {
            it.status == ReservationStatus.CHECKED_IN || it.status == ReservationStatus.SEATED || it.status == ReservationStatus.COMPLETED
        }
        val admittedGuests = admittedReservations.sumOf { it.partySize }
        val confirmedOrPast = snap.reservations.count {
            it.status == ReservationStatus.CONFIRMED ||
                it.status == ReservationStatus.CHECKED_IN ||
                it.status == ReservationStatus.SEATED ||
                it.status == ReservationStatus.COMPLETED ||
                it.status == ReservationStatus.NO_SHOW
        }
        val noShows = snap.reservations.count { it.status == ReservationStatus.NO_SHOW }

        val nonCancelledOrders = snap.orders.filter { it.status != OrderStatus.CANCELLED && it.status != OrderStatus.REFUNDED }
        val deliveredOrders = snap.orders.filter { it.status == OrderStatus.DELIVERED }
        val productRevenue = nonCancelledOrders.sumOf { it.totalAmountMinor }
        val heldDeposits = snap.deposits.filter { it.status == DepositStatus.HELD }.sumOf { it.amountMinor }

        val ttfMinutesList = snap.sessions.mapNotNull { ses ->
            ses.firstOrderAtMillis?.let { ((it - ses.checkedInAtMillis) / 60_000L).toInt().coerceAtLeast(1) }
        }.sorted()

        val fulfilMinutesList = deliveredOrders.mapNotNull { ord ->
            ord.deliveredAtMillis?.let { ((it - ord.createdAtMillis) / 60_000L).toInt().coerceAtLeast(1) }
        }.sorted()

        val activeSessions = snap.sessions.count { !it.isClosed }
        val totalActiveTables = snap.tables.count { it.isActive }.coerceAtLeast(1)

        val revenueByChannel = OrderChannel.entries
            .filter { it != OrderChannel.MARKETPLACE && it != OrderChannel.MANAGER_ADJUSTMENT }
            .associateWith { ch -> nonCancelledOrders.filter { it.channel == ch }.sumOf { it.totalAmountMinor } }

        val sessionsWithOrder = snap.sessions.count { it.firstOrderAtMillis != null }
        val conversion = if (snap.sessions.isNotEmpty()) ((sessionsWithOrder * 100) / snap.sessions.size) else null

        val sourceLabel = when (snap.posMode) {
            PosIntegrationMode.STANDALONE -> "Source: Platform Standalone + Sandbox M-Pesa"
            PosIntegrationMode.SANDBOX_HEALTHY -> "Source: Platform + Sandbox POS + Sandbox M-Pesa"
            PosIntegrationMode.SANDBOX_TIMEOUT -> "Source: Platform (POS Degraded) + Sandbox M-Pesa"
        }

        return ManagerKpis(
            admittedGuests = admittedGuests,
            confirmedReservations = confirmedOrPast,
            noShowCount = noShows,
            noShowRatePercent = if (confirmedOrPast > 0) (noShows * 100) / confirmedOrPast else null,
            totalOrders = nonCancelledOrders.size,
            deliveredOrders = deliveredOrders.size,
            totalProductRevenueMinor = productRevenue,
            totalDepositsHeldMinor = heldDeposits,
            revenuePerAdmittedGuestMinor = if (admittedGuests > 0) productRevenue / admittedGuests else null,
            averageOrderValueMinor = if (nonCancelledOrders.isNotEmpty()) productRevenue / nonCancelledOrders.size else null,
            medianTimeToFirstOrderMinutes = ttfMinutesList.medianOrNull(),
            medianFulfilmentMinutes = fulfilMinutesList.medianOrNull(),
            purchaseConversionPercent = conversion,
            tableUtilisationPercent = ((activeSessions * 100) / totalActiveTables).coerceIn(0, 100),
            openExceptionsCount = snap.exceptions.count { it.status == ExceptionStatus.OPEN },
            revenueByChannel = revenueByChannel,
            activeSessionsCount = activeSessions,
            totalActiveTables = totalActiveTables,
            sourceAttribution = sourceLabel
        )
    }

    private fun List<Int>.medianOrNull(): Int? = if (isEmpty()) null else this[size / 2]

    private fun generatePassToken(prefix: String): String {
        val code = UUID.randomUUID().toString().replace("-", "").take(4).uppercase()
        val suffix = UUID.randomUUID().toString().replace("-", "").take(4).uppercase()
        val cleanPrefix = prefix.replace("-", "").take(3).uppercase()
        return "TF-$code-$cleanPrefix$suffix".take(13)
    }

    private fun audit(role: StaffRole, action: String, target: String, reason: String, now: Long) = AuditLogEntry(
        id = "aud-${UUID.randomUUID().toString().take(8)}",
        actorRole = role,
        action = action,
        target = target,
        reason = reason,
        createdAtMillis = now
    )
}
