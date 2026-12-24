package com.example.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.HospitalityRepository
import com.example.data.HospitalityState
import com.example.data.RepoResult
import com.example.domain.*
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import java.util.UUID

enum class MainDestination(val label: String) {
    KIOSK("Kiosk"),
    MENU("Menu"),
    OPS("Ops"),
    MANAGER("Manager")
}

data class UiMessage(val id: Long, val text: String, val isError: Boolean = false)

data class TableFlowUiState(
    val activeRole: StaffRole = StaffRole.GUEST,
    val currentDestination: MainDestination = MainDestination.KIOSK,
    val partySize: Int = 4,
    val kioskMode: Int = 0, // 0 = Reserve Table, 1 = General Admission, 2 = My Passes
    val activeHoldId: String? = null,
    val activePaymentId: String? = null,
    val lastCallbackEventId: String? = null,
    val lastIssuedPassToken: String? = null,
    val selectedSessionId: String? = null,
    val selectedMenuCategoryId: String? = null,
    val cartQuantities: Map<String, Int> = emptyMap(),
    val checkoutNote: String = "",
    val checkoutPaymentMode: String = "OPEN_TAB",
    val selectedOrderChannel: OrderChannel = OrderChannel.TABLE_QR,
    val passInputToken: String = "",
    val lastPassVerification: EntryPassVerificationResult? = null,
    val nowMillis: Long = System.currentTimeMillis(),
    val message: UiMessage? = null
)

class TableFlowViewModel(
    val repository: HospitalityRepository = HospitalityRepository()
) : ViewModel() {

    val domainState: StateFlow<HospitalityState> = repository.state

    private val _uiState = MutableStateFlow(
        TableFlowUiState(
            selectedSessionId = repository.state.value.sessions.firstOrNull { !it.isClosed }?.id
        )
    )
    val uiState: StateFlow<TableFlowUiState> = _uiState.asStateFlow()

    init {
        viewModelScope.launch {
            while (true) {
                delay(1000L)
                val now = System.currentTimeMillis()
                repository.releaseExpiredHolds(now)
                _uiState.update { it.copy(nowMillis = now) }
            }
        }
    }

    fun selectDestination(dest: MainDestination) {
        _uiState.update { it.copy(currentDestination = dest) }
    }

    fun selectRole(role: StaffRole) {
        val suggestedDest = when (role) {
            StaffRole.GUEST -> _uiState.value.currentDestination
            StaffRole.SECURITY, StaffRole.BAR_KITCHEN -> MainDestination.OPS
            StaffRole.WAITER -> MainDestination.MENU
            StaffRole.MANAGER, StaffRole.FINANCE -> MainDestination.MANAGER
        }
        val suggestedChannel = when (role) {
            StaffRole.WAITER -> OrderChannel.WAITER
            else -> OrderChannel.TABLE_QR
        }
        _uiState.update {
            it.copy(
                activeRole = role,
                currentDestination = suggestedDest,
                selectedOrderChannel = suggestedChannel
            )
        }
    }

    fun updatePartySize(delta: Int) {
        _uiState.update { it.copy(partySize = (it.partySize + delta).coerceIn(1, 12)) }
    }

    fun setKioskMode(mode: Int) {
        _uiState.update { it.copy(kioskMode = mode) }
    }

    fun startTableHold(tableId: String?, isGeneralAdmission: Boolean, guestName: String, phone: String) {
        viewModelScope.launch {
            val idemKey = "hold-${UUID.randomUUID()}"
            when (val res = repository.createReservationHold(
                tableId = tableId,
                isGeneralAdmission = isGeneralAdmission,
                partySize = _uiState.value.partySize,
                guestName = guestName,
                phoneE164 = phone,
                idempotencyKey = idemKey
            )) {
                is RepoResult.Success -> {
                    _uiState.update {
                        it.copy(
                            activeHoldId = res.value.id,
                            activePaymentId = null,
                            lastCallbackEventId = null
                        )
                    }
                    emitMessage("Hold created! Complete deposit before the timer expires.")
                }
                is RepoResult.Error -> emitMessage(res.message, isError = true)
            }
        }
    }

    fun cancelActiveHold() {
        val holdId = _uiState.value.activeHoldId ?: return
        viewModelScope.launch {
            repository.cancelHold(holdId, _uiState.value.activeRole)
            _uiState.update { it.copy(activeHoldId = null, activePaymentId = null, lastCallbackEventId = null) }
            emitMessage("Checkout hold released.")
        }
    }

    fun dismissHoldSheet() {
        _uiState.update { it.copy(activeHoldId = null, activePaymentId = null, lastCallbackEventId = null) }
    }

    fun initiateSandboxStkPush() {
        val holdId = _uiState.value.activeHoldId ?: return
        viewModelScope.launch {
            when (val res = repository.initiateDepositPayment(holdId)) {
                is RepoResult.Success -> {
                    _uiState.update { it.copy(activePaymentId = res.value.id) }
                    emitMessage("SANDBOX STK Push sent. Pending verified callback.")
                }
                is RepoResult.Error -> emitMessage(res.message, isError = true)
            }
        }
    }

    fun simulateCallback(outcome: PaymentStatus, reuseLastEventId: Boolean = false) {
        val paymentId = _uiState.value.activePaymentId ?: return
        val eventId = if (reuseLastEventId && _uiState.value.lastCallbackEventId != null) {
            _uiState.value.lastCallbackEventId!!
        } else {
            "evt_${UUID.randomUUID().toString().take(8).uppercase()}"
        }

        viewModelScope.launch {
            when (val res = repository.processPaymentCallback(paymentId, eventId, outcome)) {
                is RepoResult.Success -> {
                    val holdId = _uiState.value.activeHoldId
                    val updatedRes = domainState.value.reservations.firstOrNull { it.id == holdId }
                    _uiState.update {
                        it.copy(
                            lastCallbackEventId = eventId,
                            lastIssuedPassToken = updatedRes?.passToken ?: it.lastIssuedPassToken,
                            kioskMode = if (outcome == PaymentStatus.SUCCEEDED && !reuseLastEventId) 2 else it.kioskMode
                        )
                    }
                    emitMessage(res.value, isError = outcome == PaymentStatus.FAILED)
                }
                is RepoResult.Error -> emitMessage(res.message, isError = true)
            }
        }
    }

    fun jumpToVerifyPass(token: String) {
        _uiState.update {
            it.copy(
                activeRole = StaffRole.SECURITY,
                currentDestination = MainDestination.OPS,
                passInputToken = token,
                lastPassVerification = null
            )
        }
    }

    fun updatePassInput(token: String) {
        _uiState.update { it.copy(passInputToken = token) }
    }

    fun verifyEntryPass(tokenOverride: String? = null) {
        val token = tokenOverride ?: _uiState.value.passInputToken
        viewModelScope.launch {
            val result = repository.verifyAndCheckInPass(token, _uiState.value.activeRole)
            val openSession = domainState.value.sessions.firstOrNull { !it.isClosed && it.reservationId == result.reservationId }
            _uiState.update {
                it.copy(
                    passInputToken = token,
                    lastPassVerification = result,
                    selectedSessionId = openSession?.id ?: it.selectedSessionId
                )
            }
            emitMessage(result.message, isError = !result.isValid)
        }
    }

    // Menu & Cart
    fun selectMenuCategory(categoryId: String?) {
        _uiState.update { it.copy(selectedMenuCategoryId = categoryId) }
    }

    fun selectSession(sessionId: String) {
        _uiState.update { it.copy(selectedSessionId = sessionId) }
    }

    fun selectOrderChannel(channel: OrderChannel) {
        _uiState.update { it.copy(selectedOrderChannel = channel) }
    }

    fun addToCart(productId: String) {
        val product = domainState.value.products.firstOrNull { it.id == productId } ?: return
        if (!product.isAvailable) {
            emitMessage("${product.name} is currently sold out.", isError = true)
            return
        }
        _uiState.update { current ->
            val next = current.cartQuantities.toMutableMap()
            next[productId] = (next[productId] ?: 0) + 1
            current.copy(cartQuantities = next)
        }
    }

    fun decrementCart(productId: String) {
        _uiState.update { current ->
            val next = current.cartQuantities.toMutableMap()
            val cur = next[productId] ?: 0
            if (cur <= 1) next.remove(productId) else next[productId] = cur - 1
            current.copy(cartQuantities = next)
        }
    }

    fun clearCart() {
        _uiState.update { it.copy(cartQuantities = emptyMap(), checkoutNote = "") }
    }

    fun updateCheckoutNote(note: String) {
        _uiState.update { it.copy(checkoutNote = note.take(120)) }
    }

    fun updatePaymentMode(mode: String) {
        _uiState.update { it.copy(checkoutPaymentMode = mode) }
    }

    fun submitCartOrder(onComplete: () -> Unit = {}) {
        val activeSessionId = _uiState.value.selectedSessionId
            ?: domainState.value.sessions.firstOrNull { !it.isClosed }?.id
        if (activeSessionId == null) {
            emitMessage("No active table session. Check in a guest pass in Ops first.", isError = true)
            return
        }

        val idemKey = "ord-${UUID.randomUUID()}"
        viewModelScope.launch {
            when (val res = repository.submitOrder(
                sessionId = activeSessionId,
                channel = _uiState.value.selectedOrderChannel,
                cartQuantities = _uiState.value.cartQuantities,
                paymentMode = _uiState.value.checkoutPaymentMode,
                customerNote = _uiState.value.checkoutNote,
                idempotencyKey = idemKey,
                actorRole = _uiState.value.activeRole
            )) {
                is RepoResult.Success -> {
                    _uiState.update { it.copy(cartQuantities = emptyMap(), checkoutNote = "") }
                    emitMessage("Order ${res.value.orderNumber} sent to ${res.value.posSyncStatus.label}.")
                    onComplete()
                }
                is RepoResult.Error -> {
                    emitMessage(res.message, isError = true)
                    onComplete()
                }
            }
        }
    }

    fun requestAssistance(tableCode: String, note: String = "") {
        viewModelScope.launch {
            repository.requestWaiterAssistance(tableCode, note)
            emitMessage("Waiter notified for $tableCode.")
        }
    }

    fun acknowledgeAssistance(requestId: String) {
        viewModelScope.launch {
            repository.acknowledgeAssistance(requestId, _uiState.value.activeRole)
            emitMessage("Assistance call acknowledged.")
        }
    }

    // Order fulfilment
    fun advanceOrder(orderId: String, target: OrderStatus, reason: String = "") {
        viewModelScope.launch {
            when (val res = repository.transitionOrderStatus(orderId, target, _uiState.value.activeRole, reason)) {
                is RepoResult.Success -> emitMessage("${res.value.orderNumber} -> ${res.value.status.label}")
                is RepoResult.Error -> emitMessage(res.message, isError = true)
            }
        }
    }

    fun retryOrderPos(orderId: String) {
        viewModelScope.launch {
            when (val res = repository.retryPosSubmission(orderId, _uiState.value.activeRole)) {
                is RepoResult.Success -> emitMessage(res.value)
                is RepoResult.Error -> emitMessage(res.message, isError = true)
            }
        }
    }

    fun postManualSpendAdjustment(sessionId: String, amountMinor: Long, reason: String) {
        viewModelScope.launch {
            when (val res = repository.addManualSpendAdjustment(sessionId, amountMinor, reason, _uiState.value.activeRole)) {
                is RepoResult.Success -> emitMessage("Manual ledger adjustment recorded and audited.")
                is RepoResult.Error -> emitMessage(res.message, isError = true)
            }
        }
    }

    fun closeSession(sessionId: String) {
        viewModelScope.launch {
            when (val res = repository.closeTableSession(sessionId, _uiState.value.activeRole)) {
                is RepoResult.Success -> {
                    val nextOpen = domainState.value.sessions.firstOrNull { !it.isClosed }?.id
                    _uiState.update { it.copy(selectedSessionId = nextOpen) }
                    emitMessage(res.value)
                }
                is RepoResult.Error -> emitMessage(res.message, isError = true)
            }
        }
    }

    // Manager
    fun resolveException(exceptionId: String, note: String) {
        viewModelScope.launch {
            repository.resolveException(exceptionId, note, _uiState.value.activeRole)
            emitMessage("Reconciliation exception resolved.")
        }
    }

    fun toggleProductAvailability(productId: String) {
        viewModelScope.launch { repository.toggleProductAvailability(productId, _uiState.value.activeRole) }
    }

    fun toggleProductMinSpend(productId: String) {
        viewModelScope.launch { repository.toggleProductMinSpendEligibility(productId, _uiState.value.activeRole) }
    }

    fun toggleTableBookable(tableId: String) {
        viewModelScope.launch { repository.toggleTableBookable(tableId, _uiState.value.activeRole) }
    }

    fun adjustTableMinSpend(tableId: String, deltaMinor: Long) {
        val current = domainState.value.tables.firstOrNull { it.id == tableId } ?: return
        val next = (current.minimumSpendMinor + deltaMinor).coerceAtLeast(0L)
        viewModelScope.launch { repository.updateTableMinSpend(tableId, next, _uiState.value.activeRole) }
    }

    fun setPosMode(mode: PosIntegrationMode) {
        viewModelScope.launch {
            repository.setPosMode(mode, _uiState.value.activeRole)
            emitMessage("POS connector set to ${mode.label}.")
        }
    }

    fun clearMessage() {
        _uiState.update { it.copy(message = null) }
    }

    private fun emitMessage(text: String, isError: Boolean = false) {
        _uiState.update { it.copy(message = UiMessage(System.nanoTime(), text, isError)) }
    }
}
