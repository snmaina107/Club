package com.example.domain

enum class VenueType { CLUB, LOUNGE, RESTAURANT }

enum class StaffRole(val displayName: String, val subtitle: String) {
    GUEST("Guest Kiosk", "Walk-in & Table QR"),
    SECURITY("Security", "Entry pass check only"),
    WAITER("Waiter", "Assisted orders & tables"),
    BAR_KITCHEN("Bar / Kitchen", "Fulfilment queue"),
    MANAGER("Manager", "Ops, config & KPIs"),
    FINANCE("Finance", "Reconciliation & audit")
}

enum class TableCategory(val label: String) {
    STANDARD("Standard"),
    PREMIUM("Premium"),
    VIP("VIP Booth"),
    TERRACE("Terrace")
}

enum class DepositType { NONE, FIXED, PERCENTAGE }

enum class ShortfallPolicy(val label: String, val disclosure: String) {
    NO_SHORTFALL_COLLECTION(
        "No shortfall charge",
        "No extra fee is charged if spend is below the target; unmet amounts are logged for reporting."
    ),
    MANAGER_REVIEW(
        "Manager review",
        "Staff review any unmet minimum spend with you before closing. No automatic debit occurs."
    ),
    EXPLICIT_DIFFERENCE_CHARGE(
        "Agreed difference",
        "Any shortfall requires explicit prior agreement and permitted payment confirmation."
    ),
    DEPOSIT_POLICY(
        "Deposit terms apply",
        "Prepaid deposit is subject to the disclosed cancellation and no-show policy."
    )
}

enum class ReservationStatus(val label: String, val isActiveHoldOrBooking: Boolean) {
    HOLD_PENDING_PAYMENT("Hold Pending", true),
    PAYMENT_PENDING("Payment Pending", true),
    CONFIRMED("Confirmed", true),
    CHECKED_IN("Checked In", true),
    SEATED("Seated", true),
    COMPLETED("Completed", false),
    CANCELLED("Cancelled", false),
    NO_SHOW("No-Show", false),
    EXPIRED("Expired", false),
    REFUND_PENDING("Refund Pending", false),
    REFUNDED("Refunded", false)
}

enum class OrderChannel(val label: String) {
    ENTRANCE("Entrance"),
    TABLE_QR("Table QR"),
    WAITER("Waiter"),
    MARKETPLACE("Marketplace"),
    MANAGER_ADJUSTMENT("Adjustment")
}

enum class ServiceStation(val label: String) {
    MOCKTAIL_BAR("Mocktail Bar"),
    GRILL_KITCHEN("Grill Kitchen"),
    COFFEE_BAR("Coffee Bar"),
    WAITER_QUEUE("Waiter Queue")
}

enum class OrderStatus(val label: String, val isTerminal: Boolean = false) {
    DRAFT("Draft"),
    PENDING_PAYMENT("Pending Pay"),
    CONFIRMED("Confirmed"),
    SENT_TO_POS("Sent to POS"),
    ACCEPTED("Accepted"),
    PREPARING("Preparing"),
    READY("Ready"),
    OUT_FOR_DELIVERY("Out for Delivery"),
    DELIVERED("Delivered", true),
    CANCEL_REQUESTED("Cancel Req."),
    CANCELLED("Cancelled", true),
    REFUND_PENDING("Refund Pending"),
    REFUNDED("Refunded", true),
    FAILED("Failed", true)
}

object OrderStateMachine {
    private val allowedTransitions: Map<OrderStatus, Set<OrderStatus>> = mapOf(
        OrderStatus.DRAFT to setOf(OrderStatus.PENDING_PAYMENT, OrderStatus.CONFIRMED, OrderStatus.CANCELLED),
        OrderStatus.PENDING_PAYMENT to setOf(OrderStatus.CONFIRMED, OrderStatus.CANCELLED, OrderStatus.FAILED),
        OrderStatus.CONFIRMED to setOf(OrderStatus.SENT_TO_POS, OrderStatus.ACCEPTED, OrderStatus.PREPARING, OrderStatus.CANCELLED, OrderStatus.FAILED),
        OrderStatus.SENT_TO_POS to setOf(OrderStatus.ACCEPTED, OrderStatus.PREPARING, OrderStatus.CANCELLED, OrderStatus.FAILED),
        OrderStatus.ACCEPTED to setOf(OrderStatus.PREPARING, OrderStatus.READY, OrderStatus.CANCELLED),
        OrderStatus.PREPARING to setOf(OrderStatus.READY, OrderStatus.CANCEL_REQUESTED, OrderStatus.CANCELLED),
        OrderStatus.READY to setOf(OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED, OrderStatus.CANCEL_REQUESTED),
        OrderStatus.OUT_FOR_DELIVERY to setOf(OrderStatus.DELIVERED),
        OrderStatus.DELIVERED to setOf(OrderStatus.REFUND_PENDING),
        OrderStatus.CANCEL_REQUESTED to setOf(OrderStatus.CANCELLED, OrderStatus.PREPARING, OrderStatus.READY),
        OrderStatus.REFUND_PENDING to setOf(OrderStatus.REFUNDED),
        OrderStatus.FAILED to setOf(OrderStatus.CONFIRMED, OrderStatus.SENT_TO_POS, OrderStatus.CANCELLED)
    )

    fun canTransition(from: OrderStatus, to: OrderStatus): Boolean =
        allowedTransitions[from]?.contains(to) == true
}

enum class PaymentStatus(val label: String) {
    CREATED("Created"),
    PENDING("Pending"),
    SUCCEEDED("Succeeded"),
    FAILED("Failed"),
    REVERSED("Reversed"),
    REFUND_PENDING("Refund Pending"),
    REFUNDED("Refunded"),
    REQUIRES_RECONCILIATION("Reconciliation")
}

enum class PaymentPurpose { RESERVATION_DEPOSIT, GENERAL_ADMISSION, ORDER_PAYMENT }

enum class DepositStatus(val label: String) {
    HELD("Held"),
    APPLIED_TO_BILL("Applied to Bill"),
    REFUNDED("Refunded"),
    FORFEITED("Forfeited")
}

enum class SpendEntryType(val label: String) {
    EARNED("Earned"),
    REVERSAL("Reversal"),
    MANUAL_ADJUSTMENT("Adjustment")
}

enum class PosIntegrationMode(val label: String, val description: String) {
    STANDALONE("Standalone Mode", "Platform manages orders directly; no external POS linked."),
    SANDBOX_HEALTHY("Sandbox POS (Online)", "Simulated authorised POS accepts orders and returns external refs."),
    SANDBOX_TIMEOUT("Sandbox POS (Timeout)", "Simulates POS timeout so retry & exception recovery can be verified.")
}

enum class PosSyncStatus(val label: String) {
    NOT_REQUIRED("Standalone"),
    PENDING("Pending"),
    SYNCED("POS Synced"),
    FAILED("POS Failed")
}

enum class ExceptionStatus { OPEN, RESOLVED }

enum class ExceptionType(val label: String) {
    PAYMENT_AMBIGUOUS("Payment Reconciliation"),
    POS_FAILURE("POS Sync Failure"),
    MIN_SPEND_SHORTFALL("Min-Spend Shortfall"),
    DUPLICATE_CALLBACK("Duplicate Callback Blocked")
}

data class Branch(
    val id: String,
    val tenantId: String,
    val venueId: String,
    val venueName: String,
    val venueType: VenueType,
    val branchName: String,
    val address: String,
    val operatingHours: String,
    val currency: String = Money.DEFAULT_CURRENCY,
    val generalAdmissionEnabled: Boolean = true,
    val generalAdmissionFeeMinor: Long = 100_000L, // KSh 1,000
    val holdDurationSeconds: Int = 600,
    val taxRatePercent: Int = 16
)

data class VenueTable(
    val id: String,
    val branchId: String,
    val tableCode: String,
    val displayName: String,
    val category: TableCategory,
    val capacityMin: Int,
    val capacityMax: Int,
    val minimumSpendMinor: Long,
    val depositType: DepositType,
    val depositAmountMinor: Long,
    val reservationDurationMinutes: Int,
    val serviceArea: String,
    val shortfallPolicy: ShortfallPolicy = ShortfallPolicy.MANAGER_REVIEW,
    val isBookable: Boolean = true,
    val isActive: Boolean = true
)

data class MenuCategory(
    val id: String,
    val name: String,
    val sortOrder: Int
)

data class MenuProduct(
    val id: String,
    val categoryId: String,
    val name: String,
    val description: String,
    val sku: String,
    val priceMinor: Long,
    val station: ServiceStation,
    val qualifiesForMinSpend: Boolean = true,
    val isAvailable: Boolean = true,
    val isVegetarian: Boolean = false,
    val featuredImageKey: String? = null
)

data class ReservationDeposit(
    val id: String,
    val reservationId: String,
    val paymentId: String?,
    val amountMinor: Long,
    val allocatedMinor: Long = 0L,
    val refundedMinor: Long = 0L,
    val status: DepositStatus = DepositStatus.HELD
)

data class Reservation(
    val id: String,
    val branchId: String,
    val tableId: String?, // null for General Admission
    val tableCode: String?,
    val isGeneralAdmission: Boolean = false,
    val partySize: Int,
    val guestName: String,
    val phoneE164: String,
    val status: ReservationStatus,
    val minimumSpendMinor: Long,
    val depositAmountMinor: Long,
    val shortfallPolicy: ShortfallPolicy,
    val startAtMillis: Long,
    val durationMinutes: Int,
    val holdExpiresAtMillis: Long?,
    val passToken: String?,
    val passUsedAtMillis: Long? = null,
    val createdAtMillis: Long,
    val currency: String = Money.DEFAULT_CURRENCY
)

data class TableSession(
    val id: String,
    val branchId: String,
    val tableId: String,
    val tableCode: String,
    val tableDisplayName: String,
    val reservationId: String?,
    val guestName: String,
    val partySize: Int,
    val qrToken: String,
    val minimumSpendMinor: Long,
    val depositPaidMinor: Long,
    val shortfallPolicy: ShortfallPolicy,
    val checkedInAtMillis: Long,
    val firstOrderAtMillis: Long? = null,
    val closedAtMillis: Long? = null,
    val isClosed: Boolean = false,
    val currency: String = Money.DEFAULT_CURRENCY
)

/**
 * Immutable line-item snapshot captured at order acceptance (PRD Section 7.3).
 */
data class OrderItem(
    val id: String,
    val productId: String,
    val productNameSnapshot: String,
    val unitPriceSnapshotMinor: Long,
    val quantity: Int,
    val station: ServiceStation,
    val qualifiesForMinSpendSnapshot: Boolean,
    val refundedQuantity: Int = 0
) {
    val activeQuantity: Int get() = (quantity - refundedQuantity).coerceAtLeast(0)
    val lineTotalMinor: Long get() = unitPriceSnapshotMinor * quantity.toLong()
    val eligibleTotalMinor: Long
        get() = if (qualifiesForMinSpendSnapshot) unitPriceSnapshotMinor * activeQuantity.toLong() else 0L
}

data class Order(
    val id: String,
    val orderNumber: String,
    val branchId: String,
    val sessionId: String,
    val tableCode: String,
    val channel: OrderChannel,
    val status: OrderStatus,
    val items: List<OrderItem>,
    val totalAmountMinor: Long,
    val paymentMode: String, // OPEN_TAB or PAY_NOW
    val customerNote: String,
    val idempotencyKey: String,
    val posSyncStatus: PosSyncStatus,
    val externalPosRef: String?,
    val createdAtMillis: Long,
    val acceptedAtMillis: Long? = null,
    val deliveredAtMillis: Long? = null,
    val lastError: String? = null,
    val currency: String = Money.DEFAULT_CURRENCY
)

/**
 * Append-only minimum-spend ledger entry (PRD Section 10.2).
 * Deposit is NEVER entered here as product consumption.
 */
data class SpendLedgerEntry(
    val id: String,
    val sessionId: String,
    val orderItemId: String?,
    val amountMinor: Long, // positive for EARNED/credit, negative for REVERSAL
    val type: SpendEntryType,
    val reason: String,
    val actor: String,
    val createdAtMillis: Long,
    val reversalOfEntryId: String? = null,
    val currency: String = Money.DEFAULT_CURRENCY
)

data class PaymentRecord(
    val id: String,
    val provider: String,
    val purpose: PaymentPurpose,
    val targetId: String, // reservationId or orderId
    val amountMinor: Long,
    val phoneE164: String,
    val status: PaymentStatus,
    val providerRef: String,
    val idempotencyKey: String,
    val isSandbox: Boolean = true,
    val createdAtMillis: Long,
    val updatedAtMillis: Long,
    val currency: String = Money.DEFAULT_CURRENCY
)

data class PaymentEvent(
    val id: String,
    val paymentId: String,
    val providerEventId: String,
    val eventType: String,
    val validationResult: String,
    val receivedAtMillis: Long
)

data class ReconciliationException(
    val id: String,
    val type: ExceptionType,
    val title: String,
    val detail: String,
    val targetRef: String,
    val amountMinor: Long?,
    val owner: String,
    val status: ExceptionStatus,
    val createdAtMillis: Long,
    val resolutionNote: String? = null,
    val resolvedBy: String? = null,
    val resolvedAtMillis: Long? = null
)

data class AuditLogEntry(
    val id: String,
    val actorRole: StaffRole,
    val action: String,
    val target: String,
    val reason: String,
    val createdAtMillis: Long
)

data class EntryPassVerificationResult(
    val isValid: Boolean,
    val statusLabel: String,
    val message: String,
    val partySize: Int? = null,
    val tableCode: String? = null,
    val isGeneralAdmission: Boolean = false,
    val reservationId: String? = null,
    val guestLabel: String? = null,
    val windowText: String? = null,
    val alreadyUsed: Boolean = false
)

data class ManagerKpis(
    val admittedGuests: Int,
    val confirmedReservations: Int,
    val noShowCount: Int,
    val noShowRatePercent: Int?,
    val totalOrders: Int,
    val deliveredOrders: Int,
    val totalProductRevenueMinor: Long,
    val totalDepositsHeldMinor: Long,
    val revenuePerAdmittedGuestMinor: Long?,
    val averageOrderValueMinor: Long?,
    val medianTimeToFirstOrderMinutes: Int?,
    val medianFulfilmentMinutes: Int?,
    val purchaseConversionPercent: Int?,
    val tableUtilisationPercent: Int,
    val openExceptionsCount: Int,
    val revenueByChannel: Map<OrderChannel, Long>,
    val activeSessionsCount: Int,
    val totalActiveTables: Int,
    val sourceAttribution: String
)

data class AssistanceRequest(
    val id: String,
    val tableCode: String,
    val message: String,
    val createdAtMillis: Long,
    val acknowledged: Boolean = false
)
