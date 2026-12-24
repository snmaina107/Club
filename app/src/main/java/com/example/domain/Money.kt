package com.example.domain

import java.text.NumberFormat
import java.util.Locale

/**
 * Exact monetary value represented in integer minor units (e.g., KES cents).
 * Floating-point types are never used for financial calculations (PRD Section 10).
 */
data class Money(
    val amountMinor: Long,
    val currency: String = DEFAULT_CURRENCY
) {
    operator fun plus(other: Money): Money {
        require(currency == other.currency) { "Currency mismatch: $currency vs ${other.currency}" }
        return Money(amountMinor + other.amountMinor, currency)
    }

    operator fun minus(other: Money): Money {
        require(currency == other.currency) { "Currency mismatch: $currency vs ${other.currency}" }
        return Money(amountMinor - other.amountMinor, currency)
    }

    operator fun times(quantity: Int): Money = Money(amountMinor * quantity.toLong(), currency)

    fun format(showDecimals: Boolean = false): String {
        val major = amountMinor / 100L
        val minor = kotlin.math.abs(amountMinor % 100L)
        val sign = if (amountMinor < 0L) "-" else ""
        val nf = NumberFormat.getIntegerInstance(Locale.US)
        val prefix = if (currency == "KES") "KSh " else "$currency "
        val formattedMajor = nf.format(kotlin.math.abs(major))
        return if (showDecimals || minor != 0L) {
            "$sign$prefix$formattedMajor.${minor.toString().padStart(2, '0')}"
        } else {
            "$sign$prefix$formattedMajor"
        }
    }

    companion object {
        const val DEFAULT_CURRENCY = "KES"
        val ZERO = Money(0L, DEFAULT_CURRENCY)

        fun kes(majorAmount: Long): Money = Money(majorAmount * 100L, DEFAULT_CURRENCY)
    }
}
