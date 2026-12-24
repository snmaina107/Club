package com.example.providers

import com.example.domain.Order
import com.example.domain.PosIntegrationMode
import java.util.UUID

data class PosCapabilities(
    val supportsMenuSync: Boolean,
    val supportsOrderCreation: Boolean,
    val supportsOrderStatus: Boolean,
    val supportsCancellation: Boolean
)

data class PosOrderSubmissionResult(
    val accepted: Boolean,
    val externalOrderId: String?,
    val message: String,
    val retryable: Boolean
)

/**
 * Canonical POS connector contract (PRD Section 9.2).
 */
interface PosConnector {
    val mode: PosIntegrationMode
    fun getCapabilities(): PosCapabilities
    fun submitOrder(order: Order): PosOrderSubmissionResult
    fun cancelOrder(externalOrderId: String, reason: String): PosOrderSubmissionResult
}

class ConfigurablePosConnector(
    private val modeProvider: () -> PosIntegrationMode
) : PosConnector {

    override val mode: PosIntegrationMode
        get() = modeProvider()

    override fun getCapabilities(): PosCapabilities = when (mode) {
        PosIntegrationMode.STANDALONE -> PosCapabilities(
            supportsMenuSync = false,
            supportsOrderCreation = false,
            supportsOrderStatus = false,
            supportsCancellation = false
        )
        PosIntegrationMode.SANDBOX_HEALTHY, PosIntegrationMode.SANDBOX_TIMEOUT -> PosCapabilities(
            supportsMenuSync = true,
            supportsOrderCreation = true,
            supportsOrderStatus = true,
            supportsCancellation = true
        )
    }

    override fun submitOrder(order: Order): PosOrderSubmissionResult = when (mode) {
        PosIntegrationMode.STANDALONE -> PosOrderSubmissionResult(
            accepted = true,
            externalOrderId = null,
            message = "Standalone mode: order routed directly to TableFlow fulfilment queue.",
            retryable = false
        )
        PosIntegrationMode.SANDBOX_HEALTHY -> PosOrderSubmissionResult(
            accepted = true,
            externalOrderId = "POS-SBX-${UUID.randomUUID().toString().take(6).uppercase()}",
            message = "Accepted by Sandbox POS connector.",
            retryable = false
        )
        PosIntegrationMode.SANDBOX_TIMEOUT -> PosOrderSubmissionResult(
            accepted = false,
            externalOrderId = null,
            message = "Sandbox POS timed out after 5s. Queued for reconciliation; order NOT marked accepted by POS.",
            retryable = true
        )
    }

    override fun cancelOrder(externalOrderId: String, reason: String): PosOrderSubmissionResult = when (mode) {
        PosIntegrationMode.STANDALONE -> PosOrderSubmissionResult(
            accepted = true,
            externalOrderId = null,
            message = "Cancelled locally in standalone mode.",
            retryable = false
        )
        PosIntegrationMode.SANDBOX_HEALTHY -> PosOrderSubmissionResult(
            accepted = true,
            externalOrderId = externalOrderId,
            message = "Void acknowledged by Sandbox POS ($reason).",
            retryable = false
        )
        PosIntegrationMode.SANDBOX_TIMEOUT -> PosOrderSubmissionResult(
            accepted = false,
            externalOrderId = externalOrderId,
            message = "POS void timed out. Manual review required.",
            retryable = true
        )
    }
}
