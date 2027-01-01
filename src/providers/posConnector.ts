import { Order, PosIntegrationMode } from '../domain/models';

export interface PosCapabilities {
  supportsMenuSync: boolean;
  supportsOrderCreation: boolean;
  supportsOrderStatus: boolean;
  supportsCancellation: boolean;
}

export interface PosOrderSubmissionResult {
  accepted: boolean;
  externalOrderId: string | null;
  message: string;
  retryable: boolean;
}

export interface PosConnector {
  readonly mode: PosIntegrationMode;
  getCapabilities(): PosCapabilities;
  submitOrder(order: Order): PosOrderSubmissionResult;
  cancelOrder(externalOrderId: string, reason: string): PosOrderSubmissionResult;
}

function shortId(length = 6): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, length).toUpperCase();
}

export class ConfigurablePosConnector implements PosConnector {
  private readonly modeProvider: () => PosIntegrationMode;

  constructor(modeProvider: () => PosIntegrationMode) {
    this.modeProvider = modeProvider;
  }

  get mode(): PosIntegrationMode {
    return this.modeProvider();
  }

  getCapabilities(): PosCapabilities {
    if (this.mode === PosIntegrationMode.STANDALONE) {
      return {
        supportsMenuSync: false,
        supportsOrderCreation: false,
        supportsOrderStatus: false,
        supportsCancellation: false,
      };
    }
    return {
      supportsMenuSync: true,
      supportsOrderCreation: true,
      supportsOrderStatus: true,
      supportsCancellation: true,
    };
  }

  submitOrder(_order: Order): PosOrderSubmissionResult {
    switch (this.mode) {
      case PosIntegrationMode.STANDALONE:
        return {
          accepted: true,
          externalOrderId: null,
          message: 'Standalone mode: order routed directly to TableFlow fulfilment queue.',
          retryable: false,
        };
      case PosIntegrationMode.SANDBOX_HEALTHY:
        return {
          accepted: true,
          externalOrderId: `POS-SBX-${shortId(6)}`,
          message: 'Accepted by Sandbox POS connector.',
          retryable: false,
        };
      case PosIntegrationMode.SANDBOX_TIMEOUT:
        return {
          accepted: false,
          externalOrderId: null,
          message:
            'Sandbox POS timed out after 5s. Queued for reconciliation; order NOT marked accepted by POS.',
          retryable: true,
        };
    }
  }

  cancelOrder(externalOrderId: string, reason: string): PosOrderSubmissionResult {
    switch (this.mode) {
      case PosIntegrationMode.STANDALONE:
        return {
          accepted: true,
          externalOrderId: null,
          message: 'Cancelled locally in standalone mode.',
          retryable: false,
        };
      case PosIntegrationMode.SANDBOX_HEALTHY:
        return {
          accepted: true,
          externalOrderId,
          message: `Void acknowledged by Sandbox POS (${reason}).`,
          retryable: false,
        };
      case PosIntegrationMode.SANDBOX_TIMEOUT:
        return {
          accepted: false,
          externalOrderId,
          message: 'POS void timed out. Manual review required.',
          retryable: true,
        };
    }
  }
}
