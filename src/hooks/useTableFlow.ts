import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { HospitalityRepository } from '../data/hospitalityRepository';
import {
  EntryPassVerificationResult,
  MainDestination,
  ORDER_STATUS_META,
  Order,
  OrderChannel,
  OrderStatus,
  POS_MODE_META,
  POS_SYNC_STATUS_LABEL,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  PosIntegrationMode,
  StaffRole,
} from '../domain/models';

export interface UiMessage {
  id: number;
  text: string;
  isError: boolean;
}

export interface TableFlowUiState {
  activeRole: StaffRole;
  currentDestination: MainDestination;
  partySize: number;
  kioskMode: number; // 0 = Reserve Table, 1 = General Entry
  activeHoldId: string | null;
  activePaymentId: string | null;
  lastCallbackEventId: string | null;
  lastIssuedPassToken: string | null;
  selectedSessionId: string | null;
  selectedMenuCategoryId: string | null;
  cartQuantities: Record<string, number>;
  cartDrawerOpen: boolean;
  checkoutNote: string;
  checkoutPaymentMode: 'OPEN_TAB' | 'PAY_NOW';
  selectedOrderChannel: OrderChannel;
  passInputToken: string;
  lastPassVerification: EntryPassVerificationResult | null;
  lastConfirmedOrder: Order | null;
  lastBillReceipt: {
    tableCode: string;
    payment: PaymentRecord;
    depositAppliedMinor: number;
    netDueMinor: number;
  } | null;
  nowMillis: number;
  message: UiMessage | null;
}

export function useTableFlow() {
  const repoRef = useRef<HospitalityRepository | null>(null);
  if (!repoRef.current) {
    repoRef.current = new HospitalityRepository();
  }
  const repository = repoRef.current;

  const domainState = useSyncExternalStore(repository.subscribe, repository.getState);

  const [uiState, setUiState] = useState<TableFlowUiState>(() => ({
    activeRole: StaffRole.MANAGER,
    currentDestination: MainDestination.KIOSK,
    partySize: 4,
    kioskMode: 0,
    activeHoldId: null,
    activePaymentId: null,
    lastCallbackEventId: null,
    lastIssuedPassToken: null,
    selectedSessionId: repository.getState().sessions.find((s) => !s.isClosed)?.id ?? null,
    selectedMenuCategoryId: null,
    cartQuantities: {},
    cartDrawerOpen: false,
    checkoutNote: '',
    checkoutPaymentMode: 'OPEN_TAB',
    selectedOrderChannel: OrderChannel.TABLE_QR,
    passInputToken: '',
    lastPassVerification: null,
    lastConfirmedOrder: null,
    lastBillReceipt: null,
    nowMillis: Date.now(),
    message: null,
  }));

  const emitMessage = useCallback((text: string, isError = false) => {
    setUiState((prev) => ({
      ...prev,
      message: { id: Date.now() + Math.random(), text, isError },
    }));
  }, []);

  const clearMessage = useCallback(() => {
    setUiState((prev) => ({ ...prev, message: null }));
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      repository.releaseExpiredHolds(now);
      setUiState((prev) => ({ ...prev, nowMillis: now }));
    }, 1000);
    return () => window.clearInterval(id);
  }, [repository]);

  useEffect(() => {
    if (!uiState.message) return;
    const msgId = uiState.message.id;
    const timer = window.setTimeout(() => {
      setUiState((prev) => (prev.message?.id === msgId ? { ...prev, message: null } : prev));
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [uiState.message]);

  const selectDestination = useCallback((dest: MainDestination) => {
    setUiState((prev) => ({ ...prev, currentDestination: dest }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const selectRole = useCallback((role: StaffRole) => {
    setUiState((prev) => ({
      ...prev,
      activeRole: role,
      selectedOrderChannel: role === StaffRole.WAITER ? OrderChannel.WAITER : OrderChannel.TABLE_QR,
    }));
  }, []);

  const updatePartySize = useCallback((delta: number) => {
    setUiState((prev) => ({
      ...prev,
      partySize: Math.min(12, Math.max(1, prev.partySize + delta)),
    }));
  }, []);

  const setKioskMode = useCallback((mode: number) => {
    setUiState((prev) => ({ ...prev, kioskMode: mode }));
  }, []);

  const setCartDrawerOpen = useCallback((open: boolean) => {
    setUiState((prev) => ({
      ...prev,
      cartDrawerOpen: open,
      lastConfirmedOrder: open ? prev.lastConfirmedOrder : null,
    }));
  }, []);

  const startTableHold = useCallback(
    (
      tableId: string | null,
      isGeneralAdmission: boolean,
      guestName: string,
      phone: string,
      startAtMillis?: number
    ) => {
      const res = repository.createReservationHold({
        tableId,
        isGeneralAdmission,
        partySize: uiState.partySize,
        guestName,
        phoneE164: phone,
        startAtMillis,
        idempotencyKey: `hold-${crypto.randomUUID()}`,
      });
      if (res.ok) {
        setUiState((prev) => ({
          ...prev,
          activeHoldId: res.value.id,
          activePaymentId: null,
          lastCallbackEventId: null,
        }));
      } else {
        emitMessage(res.message, true);
      }
      return res;
    },
    [repository, uiState.partySize, emitMessage]
  );

  const cancelActiveHold = useCallback(() => {
    if (!uiState.activeHoldId) return;
    repository.cancelHold(uiState.activeHoldId, StaffRole.GUEST);
    setUiState((prev) => ({
      ...prev,
      activeHoldId: null,
      activePaymentId: null,
      lastCallbackEventId: null,
    }));
    emitMessage('Hold released.');
  }, [repository, uiState.activeHoldId, emitMessage]);

  const dismissHoldSheet = useCallback(() => {
    setUiState((prev) => ({
      ...prev,
      activeHoldId: null,
      activePaymentId: null,
      lastCallbackEventId: null,
    }));
  }, []);

  const initiateDepositPayment = useCallback(
    (method: PaymentMethod = PaymentMethod.MPESA_STK) => {
      if (!uiState.activeHoldId) return null;
      const res = repository.initiateDepositPayment(uiState.activeHoldId, method);
      if (res.ok) {
        setUiState((prev) => ({ ...prev, activePaymentId: res.value.id }));
        return res.value;
      } else {
        emitMessage(res.message, true);
        return null;
      }
    },
    [repository, uiState.activeHoldId, emitMessage]
  );

  const simulateCallback = useCallback(
    (outcome: PaymentStatus, reuseLastEventId = false, paymentIdOverride?: string) => {
      const targetPaymentId = paymentIdOverride ?? uiState.activePaymentId;
      if (!targetPaymentId) return;
      const eventId =
        reuseLastEventId && uiState.lastCallbackEventId
          ? uiState.lastCallbackEventId
          : `evt_${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const res = repository.processPaymentCallback(targetPaymentId, eventId, outcome);
      if (res.ok) {
        const updatedRes = repository
          .getState()
          .reservations.find((r) => r.id === uiState.activeHoldId);
        setUiState((prev) => ({
          ...prev,
          lastCallbackEventId: eventId,
          lastIssuedPassToken: updatedRes?.passToken ?? prev.lastIssuedPassToken,
        }));
        emitMessage(res.value, outcome === PaymentStatus.FAILED);
      } else {
        emitMessage(res.message, true);
      }
    },
    [
      repository,
      uiState.activePaymentId,
      uiState.lastCallbackEventId,
      uiState.activeHoldId,
      emitMessage,
    ]
  );

  const jumpToVerifyPass = useCallback((token: string) => {
    setUiState((prev) => ({
      ...prev,
      activeRole: StaffRole.SECURITY,
      currentDestination: MainDestination.STAFF,
      passInputToken: token,
      lastPassVerification: null,
    }));
  }, []);

  const updatePassInput = useCallback((token: string) => {
    setUiState((prev) => ({ ...prev, passInputToken: token }));
  }, []);

  const verifyEntryPass = useCallback(
    (tokenOverride?: string) => {
      const token = tokenOverride ?? uiState.passInputToken;
      const result = repository.verifyAndCheckInPass(token, uiState.activeRole);
      const openSession = repository
        .getState()
        .sessions.find((s) => !s.isClosed && s.reservationId === result.reservationId);
      setUiState((prev) => ({
        ...prev,
        passInputToken: token,
        lastPassVerification: result,
        selectedSessionId: openSession?.id ?? prev.selectedSessionId,
      }));
      emitMessage(result.message, !result.isValid);
    },
    [repository, uiState.passInputToken, uiState.activeRole, emitMessage]
  );

  const selectMenuCategory = useCallback((categoryId: string | null) => {
    setUiState((prev) => ({ ...prev, selectedMenuCategoryId: categoryId }));
  }, []);

  const selectSession = useCallback((sessionId: string) => {
    setUiState((prev) => ({ ...prev, selectedSessionId: sessionId }));
  }, []);

  const selectOrderChannel = useCallback((channel: OrderChannel) => {
    setUiState((prev) => ({ ...prev, selectedOrderChannel: channel }));
  }, []);

  const startWalkInTab = useCallback(
    (guestName: string) => {
      const res = repository.createWalkInSession(guestName, uiState.partySize);
      if (res.ok) {
        setUiState((prev) => ({ ...prev, selectedSessionId: res.value.id }));
        emitMessage(`Walk-in tab opened (${res.value.tableCode}).`);
        return res.value;
      }
      return null;
    },
    [repository, uiState.partySize, emitMessage]
  );

  const addToCart = useCallback(
    (productId: string) => {
      const product = repository.getState().products.find((p) => p.id === productId);
      if (!product) return;
      if (!product.isAvailable) {
        emitMessage(`${product.name} is currently sold out.`, true);
        return;
      }
      setUiState((prev) => ({
        ...prev,
        lastConfirmedOrder: null,
        cartQuantities: {
          ...prev.cartQuantities,
          [productId]: (prev.cartQuantities[productId] ?? 0) + 1,
        },
      }));
    },
    [repository, emitMessage]
  );

  const decrementCart = useCallback((productId: string) => {
    setUiState((prev) => {
      const cur = prev.cartQuantities[productId] ?? 0;
      const next = { ...prev.cartQuantities };
      if (cur <= 1) delete next[productId];
      else next[productId] = cur - 1;
      return { ...prev, cartQuantities: next };
    });
  }, []);

  const clearCart = useCallback(() => {
    setUiState((prev) => ({ ...prev, cartQuantities: {}, checkoutNote: '' }));
  }, []);

  const updateCheckoutNote = useCallback((note: string) => {
    setUiState((prev) => ({ ...prev, checkoutNote: note.slice(0, 120) }));
  }, []);

  const updatePaymentMode = useCallback((mode: 'OPEN_TAB' | 'PAY_NOW') => {
    setUiState((prev) => ({ ...prev, checkoutPaymentMode: mode }));
  }, []);

  const submitCartOrder = useCallback(
    (options?: {
      paymentMode?: 'OPEN_TAB' | 'PAY_NOW';
      paymentMethod?: PaymentMethod;
      tipMinor?: number;
      phoneE164?: string;
      guestName?: string;
    }) => {
      let activeSessionId =
        uiState.selectedSessionId ??
        repository.getState().sessions.find((s) => !s.isClosed)?.id ??
        null;

      if (!activeSessionId) {
        const created = repository.createWalkInSession(
          options?.guestName || 'Walk-in Guest',
          uiState.partySize
        );
        if (!created.ok) {
          emitMessage('Unable to start a table tab right now.', true);
          return null;
        }
        activeSessionId = created.value.id;
      }

      const mode = options?.paymentMode ?? uiState.checkoutPaymentMode;
      const res = repository.submitOrder({
        sessionId: activeSessionId,
        channel: uiState.selectedOrderChannel,
        cartQuantities: uiState.cartQuantities,
        paymentMode: mode,
        paymentMethod: options?.paymentMethod,
        tipMinor: options?.tipMinor,
        phoneE164: options?.phoneE164,
        customerNote: uiState.checkoutNote,
        idempotencyKey: `ord-${crypto.randomUUID()}`,
        actorRole: StaffRole.GUEST,
      });
      if (res.ok) {
        setUiState((prev) => ({
          ...prev,
          selectedSessionId: activeSessionId,
          cartQuantities: {},
          checkoutNote: '',
          lastConfirmedOrder: res.value,
        }));
        emitMessage(
          `Order ${res.value.orderNumber} placed · ${POS_SYNC_STATUS_LABEL[res.value.posSyncStatus]}`
        );
        return res.value;
      } else {
        emitMessage(res.message, true);
        return null;
      }
    },
    [
      repository,
      uiState.selectedSessionId,
      uiState.partySize,
      uiState.selectedOrderChannel,
      uiState.cartQuantities,
      uiState.checkoutPaymentMode,
      uiState.checkoutNote,
      emitMessage,
    ]
  );

  const settleTableBill = useCallback(
    (params: {
      sessionId: string;
      method: PaymentMethod;
      tipMinor: number;
      phoneE164: string;
    }) => {
      const tableCode =
        repository.getState().sessions.find((s) => s.id === params.sessionId)?.tableCode ?? 'Table';
      const res = repository.payTableBill(params);
      if (res.ok) {
        const nextOpen = repository.getState().sessions.find((s) => !s.isClosed)?.id ?? null;
        setUiState((prev) => ({
          ...prev,
          selectedSessionId: nextOpen,
          lastBillReceipt: {
            tableCode,
            payment: res.value.payment,
            depositAppliedMinor: res.value.depositAppliedMinor,
            netDueMinor: res.value.netDueMinor,
          },
        }));
        emitMessage(`Bill settled for ${tableCode}. Thank you!`);
        return res.value;
      }
      emitMessage(res.message, true);
      return null;
    },
    [repository, emitMessage]
  );

  const clearBillReceipt = useCallback(() => {
    setUiState((prev) => ({ ...prev, lastBillReceipt: null }));
  }, []);

  const requestAssistance = useCallback(
    (tableCode: string, note = '') => {
      repository.requestWaiterAssistance(tableCode, note);
      emitMessage(`A waiter has been notified for ${tableCode}.`);
    },
    [repository, emitMessage]
  );

  const acknowledgeAssistance = useCallback(
    (requestId: string) => {
      repository.acknowledgeAssistance(requestId, uiState.activeRole);
      emitMessage('Assistance request acknowledged.');
    },
    [repository, uiState.activeRole, emitMessage]
  );

  const advanceOrder = useCallback(
    (orderId: string, target: OrderStatus, reason = '') => {
      const res = repository.transitionOrderStatus(orderId, target, uiState.activeRole, reason);
      if (res.ok) {
        emitMessage(`${res.value.orderNumber} → ${ORDER_STATUS_META[res.value.status].label}`);
      } else {
        emitMessage(res.message, true);
      }
    },
    [repository, uiState.activeRole, emitMessage]
  );

  const retryOrderPos = useCallback(
    (orderId: string) => {
      const res = repository.retryPosSubmission(orderId, uiState.activeRole);
      emitMessage(res.ok ? res.value : res.message, !res.ok);
    },
    [repository, uiState.activeRole, emitMessage]
  );

  const postManualSpendAdjustment = useCallback(
    (sessionId: string, amountMinor: number, reason: string) => {
      const res = repository.addManualSpendAdjustment(
        sessionId,
        amountMinor,
        reason,
        uiState.activeRole
      );
      emitMessage(
        res.ok ? 'Adjustment posted and audited.' : res.message,
        !res.ok
      );
    },
    [repository, uiState.activeRole, emitMessage]
  );

  const closeSession = useCallback(
    (sessionId: string) => {
      const res = repository.closeTableSession(sessionId, uiState.activeRole);
      if (res.ok) {
        const nextOpen = repository.getState().sessions.find((s) => !s.isClosed)?.id ?? null;
        setUiState((prev) => ({ ...prev, selectedSessionId: nextOpen }));
        emitMessage(res.value);
      } else {
        emitMessage(res.message, true);
      }
    },
    [repository, uiState.activeRole, emitMessage]
  );

  const resolveException = useCallback(
    (exceptionId: string, note: string) => {
      repository.resolveException(exceptionId, note, uiState.activeRole);
      emitMessage('Exception marked resolved.');
    },
    [repository, uiState.activeRole, emitMessage]
  );

  const toggleProductAvailability = useCallback(
    (productId: string) => {
      repository.toggleProductAvailability(productId, uiState.activeRole);
    },
    [repository, uiState.activeRole]
  );

  const toggleProductMinSpend = useCallback(
    (productId: string) => {
      repository.toggleProductMinSpendEligibility(productId, uiState.activeRole);
    },
    [repository, uiState.activeRole]
  );

  const toggleTableBookable = useCallback(
    (tableId: string) => {
      repository.toggleTableBookable(tableId, uiState.activeRole);
    },
    [repository, uiState.activeRole]
  );

  const adjustTableMinSpend = useCallback(
    (tableId: string, deltaMinor: number) => {
      const current = repository.getState().tables.find((t) => t.id === tableId);
      if (!current) return;
      const next = Math.max(0, current.minimumSpendMinor + deltaMinor);
      repository.updateTableMinSpend(tableId, next, uiState.activeRole);
    },
    [repository, uiState.activeRole]
  );

  const setPosMode = useCallback(
    (mode: PosIntegrationMode) => {
      repository.setPosMode(mode, uiState.activeRole);
      emitMessage(`POS mode set to ${POS_MODE_META[mode].label}.`);
    },
    [repository, uiState.activeRole, emitMessage]
  );

  const resetDemoData = useCallback(() => {
    repository.resetDemoData();
    setUiState((prev) => ({
      ...prev,
      activeHoldId: null,
      activePaymentId: null,
      lastCallbackEventId: null,
      lastConfirmedOrder: null,
      lastBillReceipt: null,
      lastPassVerification: null,
      cartQuantities: {},
      cartDrawerOpen: false,
      selectedSessionId: repository.getState().sessions.find((s) => !s.isClosed)?.id ?? null,
    }));
    emitMessage('Demo venue data reset to defaults.');
  }, [repository, emitMessage]);

  return {
    repository,
    domainState,
    uiState,
    selectDestination,
    selectRole,
    updatePartySize,
    setKioskMode,
    setCartDrawerOpen,
    startTableHold,
    cancelActiveHold,
    dismissHoldSheet,
    initiateDepositPayment,
    simulateCallback,
    jumpToVerifyPass,
    updatePassInput,
    verifyEntryPass,
    selectMenuCategory,
    selectSession,
    selectOrderChannel,
    startWalkInTab,
    addToCart,
    decrementCart,
    clearCart,
    updateCheckoutNote,
    updatePaymentMode,
    submitCartOrder,
    settleTableBill,
    clearBillReceipt,
    requestAssistance,
    acknowledgeAssistance,
    advanceOrder,
    retryOrderPos,
    postManualSpendAdjustment,
    closeSession,
    resolveException,
    toggleProductAvailability,
    toggleProductMinSpend,
    toggleTableBookable,
    adjustTableMinSpend,
    setPosMode,
    resetDemoData,
    clearMessage,
  };
}

export type TableFlowController = ReturnType<typeof useTableFlow>;
