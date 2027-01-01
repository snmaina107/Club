import { PaymentStatus } from '../domain/models';

export interface PaymentInitRequest {
  paymentId: string;
  targetId: string;
  amountMinor: number;
  currency: string;
  phoneE164: string;
  accountReference: string;
}

export interface PaymentInitResult {
  providerName: string;
  providerRef: string;
  status: PaymentStatus;
  message: string;
  isSandbox: boolean;
}

export interface PaymentCallbackPayload {
  providerEventId: string;
  providerRef: string;
  amountMinor: number;
  currency: string;
  outcome: PaymentStatus;
  resultDescription: string;
}

export interface PaymentProvider {
  readonly providerId: string;
  readonly isSandbox: boolean;
  initiatePayment(request: PaymentInitRequest): PaymentInitResult;
  mapProviderStatus(externalCode: string): PaymentStatus;
  validateCallback(
    payload: PaymentCallbackPayload,
    expectedAmountMinor: number,
    expectedCurrency: string
  ): { valid: boolean; reason: string };
}

function shortId(length = 8): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, length).toUpperCase();
}

/**
 * Explicit SANDBOX M-Pesa Daraja adapter for development and pilot dry-runs only.
 * Never claims production settlement and never treats initiation as confirmation.
 */
export class SandboxMpesaDarajaProvider implements PaymentProvider {
  readonly providerId = 'MPESA_DARAJA_SANDBOX';
  readonly isSandbox = true;

  initiatePayment(request: PaymentInitRequest): PaymentInitResult {
    const checkoutRef = `ws_CO_SBX_${shortId(8)}`;
    return {
      providerName: this.providerId,
      providerRef: checkoutRef,
      status: PaymentStatus.PENDING,
      message: `SANDBOX STK Push queued for ${request.phoneE164}. Awaiting verified callback.`,
      isSandbox: true,
    };
  }

  mapProviderStatus(externalCode: string): PaymentStatus {
    switch (externalCode) {
      case '0':
        return PaymentStatus.SUCCEEDED;
      case '1032':
      case '1':
        return PaymentStatus.FAILED;
      case 'TIMEOUT':
        return PaymentStatus.REQUIRES_RECONCILIATION;
      default:
        return PaymentStatus.PENDING;
    }
  }

  validateCallback(
    payload: PaymentCallbackPayload,
    expectedAmountMinor: number,
    expectedCurrency: string
  ): { valid: boolean; reason: string } {
    if (payload.currency !== expectedCurrency) {
      return {
        valid: false,
        reason: `Currency mismatch (${payload.currency} != ${expectedCurrency})`,
      };
    }
    if (payload.amountMinor !== expectedAmountMinor) {
      return {
        valid: false,
        reason: `Amount mismatch (${payload.amountMinor} != ${expectedAmountMinor})`,
      };
    }
    if (payload.outcome === PaymentStatus.REQUIRES_RECONCILIATION) {
      return {
        valid: false,
        reason: 'Ambiguous provider callback; placed in reconciliation queue',
      };
    }
    return { valid: true, reason: 'Validated in SANDBOX' };
  }
}
