package com.example.providers

import com.example.domain.PaymentStatus
import java.util.UUID

data class PaymentInitRequest(
    val paymentId: String,
    val targetId: String,
    val amountMinor: Long,
    val currency: String,
    val phoneE164: String,
    val accountReference: String
)

data class PaymentInitResult(
    val providerName: String,
    val providerRef: String,
    val status: PaymentStatus,
    val message: String,
    val isSandbox: Boolean
)

data class PaymentCallbackPayload(
    val providerEventId: String,
    val providerRef: String,
    val amountMinor: Long,
    val currency: String,
    val outcome: PaymentStatus,
    val resultDescription: String
)

/**
 * Provider-agnostic payment contract (PRD Section 8.1).
 * Core reservation/order flows never depend directly on Daraja response shapes.
 */
interface PaymentProvider {
    val providerId: String
    val isSandbox: Boolean
    fun initiatePayment(request: PaymentInitRequest): PaymentInitResult
    fun mapProviderStatus(externalCode: String): PaymentStatus
    fun validateCallback(
        payload: PaymentCallbackPayload,
        expectedAmountMinor: Long,
        expectedCurrency: String
    ): Pair<Boolean, String>
}

/**
 * Explicit SANDBOX M-Pesa Daraja adapter for development and pilot dry-runs only.
 * Never claims production settlement and never treats initiation as confirmation.
 */
class SandboxMpesaDarajaProvider : PaymentProvider {
    override val providerId: String = "MPESA_DARAJA_SANDBOX"
    override val isSandbox: Boolean = true

    override fun initiatePayment(request: PaymentInitRequest): PaymentInitResult {
        val checkoutRef = "ws_CO_SBX_${UUID.randomUUID().toString().take(8).uppercase()}"
        return PaymentInitResult(
            providerName = providerId,
            providerRef = checkoutRef,
            status = PaymentStatus.PENDING,
            message = "SANDBOX STK Push queued for ${request.phoneE164}. Awaiting verified callback.",
            isSandbox = true
        )
    }

    override fun mapProviderStatus(externalCode: String): PaymentStatus = when (externalCode) {
        "0" -> PaymentStatus.SUCCEEDED
        "1032", "1" -> PaymentStatus.FAILED
        "TIMEOUT" -> PaymentStatus.REQUIRES_RECONCILIATION
        else -> PaymentStatus.PENDING
    }

    override fun validateCallback(
        payload: PaymentCallbackPayload,
        expectedAmountMinor: Long,
        expectedCurrency: String
    ): Pair<Boolean, String> {
        if (payload.currency != expectedCurrency) {
            return false to "Currency mismatch (${payload.currency} != $expectedCurrency)"
        }
        if (payload.amountMinor != expectedAmountMinor) {
            return false to "Amount mismatch (${payload.amountMinor} != $expectedAmountMinor)"
        }
        if (payload.outcome == PaymentStatus.REQUIRES_RECONCILIATION) {
            return false to "Ambiguous provider callback; placed in reconciliation queue"
        }
        return true to "Validated in SANDBOX"
    }
}
