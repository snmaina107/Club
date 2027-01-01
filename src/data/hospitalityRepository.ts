import {
  AssistanceRequest,
  AuditLogEntry,
  DepositStatus,
  EntryPassVerificationResult,
  ExceptionStatus,
  ExceptionType,
  HospitalityState,
  ManagerKpis,
  ORDER_CHANNEL_LABEL,
  ORDER_STATUS_META,
  Order,
  OrderChannel,
  OrderItem,
  OrderStatus,
  PAYMENT_METHOD_META,
  PAYMENT_STATUS_LABEL,
  POS_MODE_META,
  POS_SYNC_STATUS_LABEL,
  PaymentEvent,
  PaymentMethod,
  PaymentPurpose,
  PaymentRecord,
  PaymentStatus,
  PosIntegrationMode,
  PosSyncStatus,
  RESERVATION_STATUS_META,
  ReconciliationException,
  RepoResult,
  Reservation,
  ReservationDeposit,
  ReservationStatus,
  SHORTFALL_POLICY_META,
  SPEND_ENTRY_TYPE_LABEL,
  STAFF_ROLE_META,
  ShortfallPolicy,
  SpendEntryType,
  SpendLedgerEntry,
  StaffRole,
  TableSession,
  VenueTable,
  canTransitionOrder,
  getOrderItemActiveQty,
  getOrderItemEligibleTotalMinor,
  getOrderItemLineTotalMinor,
} from '../domain/models';
import { DEFAULT_CURRENCY, formatMoney } from '../domain/money';
import { PaymentProvider, SandboxMpesaDarajaProvider } from '../providers/paymentProvider';
import { ConfigurablePosConnector, PosConnector } from '../providers/posConnector';
import {
  seedAuditLogs,
  seedBranch,
  seedCategories,
  seedDeposits,
  seedExceptions,
  seedLedgerEntries,
  seedOrders,
  seedPayments,
  seedProducts,
  seedReservations,
  seedSessions,
  seedTables,
} from './seedData';

const STORAGE_KEY = 'tableflow_savanna_state_v2';

function shortId(length = 8): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, length);
}

function formatHourMinute(millis: number): string {
  const d = new Date(millis);
  const hh = d.getHours().toString().padStart(2, '0');
  const mm = d.getMinutes().toString().padStart(2, '0');
  return `${hh}:${mm}`;
}

function buildInitialState(): HospitalityState {
  const branch = seedBranch();
  const initialNow = Date.now();
  return {
    branch,
    tables: seedTables(branch.id),
    categories: seedCategories(),
    products: seedProducts(),
    reservations: seedReservations(initialNow, branch.id),
    deposits: seedDeposits(),
    sessions: seedSessions(initialNow, branch.id),
    orders: seedOrders(initialNow, branch.id),
    spendLedger: seedLedgerEntries(initialNow),
    payments: seedPayments(initialNow),
    paymentEvents: [],
    exceptions: seedExceptions(initialNow),
    auditLogs: seedAuditLogs(initialNow),
    assistanceRequests: [],
    posMode: PosIntegrationMode.STANDALONE,
    menuLastUpdatedMillis: initialNow,
  };
}

function loadPersistedState(): {
  state: HospitalityState;
  orderCounter: number;
  idempotencyKeys: string[];
  callbackIds: string[];
} {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: buildInitialState(), orderCounter: 1043, idempotencyKeys: [], callbackIds: [] };
    }
    const parsed = JSON.parse(raw);
    if (!parsed?.state?.branch?.id || !Array.isArray(parsed.state.tables)) {
      return { state: buildInitialState(), orderCounter: 1043, idempotencyKeys: [], callbackIds: [] };
    }
    // Always sync fresh menu image keys from seed so generated photos apply immediately
    const freshImages = new Map(seedProducts().map((p) => [p.id, p.featuredImageKey]));
    parsed.state.products = parsed.state.products.map((p: { id: string; featuredImageKey?: string }) => ({
      ...p,
      featuredImageKey: freshImages.get(p.id) ?? p.featuredImageKey,
    }));
    return {
      state: parsed.state as HospitalityState,
      orderCounter: typeof parsed.orderCounter === 'number' ? parsed.orderCounter : 1043,
      idempotencyKeys: Array.isArray(parsed.idempotencyKeys) ? parsed.idempotencyKeys : [],
      callbackIds: Array.isArray(parsed.callbackIds) ? parsed.callbackIds : [],
    };
  } catch {
    return { state: buildInitialState(), orderCounter: 1043, idempotencyKeys: [], callbackIds: [] };
  }
}

export class HospitalityRepository {
  readonly paymentProvider: PaymentProvider;
  readonly posConnector: PosConnector;
  private processedIdempotencyKeys: Set<string>;
  private processedCallbackEventIds: Set<string>;
  private orderCounter: number;
  private currentState: HospitalityState;
  private listeners = new Set<() => void>();

  constructor(paymentProvider: PaymentProvider = new SandboxMpesaDarajaProvider()) {
    this.paymentProvider = paymentProvider;
    const loaded = loadPersistedState();
    this.currentState = loaded.state;
    this.orderCounter = loaded.orderCounter;
    this.processedIdempotencyKeys = new Set(loaded.idempotencyKeys);
    this.processedCallbackEventIds = new Set(loaded.callbackIds);
    this.posConnector = new ConfigurablePosConnector(() => this.currentState.posMode);
  }

  private persist() {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          state: this.currentState,
          orderCounter: this.orderCounter,
          idempotencyKeys: Array.from(this.processedIdempotencyKeys).slice(-200),
          callbackIds: Array.from(this.processedCallbackEventIds).slice(-200),
        })
      );
    } catch {
      // Ignore storage quota errors in restricted browsing contexts
    }
  }

  getState = (): HospitalityState => this.currentState;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private update(updater: (current: HospitalityState) => HospitalityState) {
    this.currentState = updater(this.currentState);
    this.persist();
    this.listeners.forEach((l) => l());
  }

  resetDemoData() {
    this.processedIdempotencyKeys.clear();
    this.processedCallbackEventIds.clear();
    this.orderCounter = 1043;
    this.currentState = buildInitialState();
    this.persist();
    this.listeners.forEach((l) => l());
  }

  private audit(
    actorRole: StaffRole,
    action: string,
    target: string,
    reason: string,
    now: number
  ): AuditLogEntry {
    return { id: `aud-${shortId(8)}`, actorRole, action, target, reason, createdAtMillis: now };
  }

  private generatePassToken(prefix: string): string {
    const code = shortId(4).toUpperCase();
    const suffix = shortId(4).toUpperCase();
    const cleanPrefix = prefix.replace(/-/g, '').slice(0, 3).toUpperCase();
    return `TF-${code}-${cleanPrefix}${suffix}`.slice(0, 13);
  }

  releaseExpiredHolds(now: number = Date.now()) {
    const expiredIds = new Set(
      this.currentState.reservations
        .filter(
          (r) =>
            r.status === ReservationStatus.HOLD_PENDING_PAYMENT &&
            r.holdExpiresAtMillis !== null &&
            r.holdExpiresAtMillis <= now
        )
        .map((r) => r.id)
    );
    if (expiredIds.size > 0) {
      this.update((current) => ({
        ...current,
        reservations: current.reservations.map((res) =>
          expiredIds.has(res.id)
            ? { ...res, status: ReservationStatus.EXPIRED, holdExpiresAtMillis: null }
            : res
        ),
        auditLogs: [
          ...Array.from(expiredIds).map((id) =>
            this.audit(
              StaffRole.GUEST,
              'HOLD_EXPIRED',
              id,
              'Temporary checkout hold expired; table released.',
              now
            )
          ),
          ...current.auditLogs,
        ],
      }));
    }
  }

  getAvailableTables(partySize: number, now: number = Date.now()): VenueTable[] {
    const snap = this.currentState;
    const occupiedIds = new Set(snap.sessions.filter((s) => !s.isClosed).map((s) => s.tableId));
    const reservedIds = new Set(
      snap.reservations
        .filter(
          (res) =>
            res.tableId !== null &&
            RESERVATION_STATUS_META[res.status].isActiveHoldOrBooking &&
            (res.status !== ReservationStatus.HOLD_PENDING_PAYMENT ||
              (res.holdExpiresAtMillis ?? 0) > now)
        )
        .map((res) => res.tableId as string)
    );
    return snap.tables.filter(
      (tbl) =>
        tbl.isActive &&
        tbl.isBookable &&
        partySize <= tbl.capacityMax &&
        !occupiedIds.has(tbl.id) &&
        !reservedIds.has(tbl.id)
    );
  }

  createReservationHold(params: {
    tableId: string | null;
    isGeneralAdmission: boolean;
    partySize: number;
    guestName: string;
    phoneE164: string;
    startAtMillis?: number;
    idempotencyKey: string;
  }): RepoResult<Reservation> {
    const now = Date.now();
    const {
      tableId,
      isGeneralAdmission,
      partySize,
      guestName,
      phoneE164,
      startAtMillis = now,
      idempotencyKey,
    } = params;

    if (this.processedIdempotencyKeys.has(idempotencyKey)) {
      const existing = this.currentState.reservations.find(
        (r) =>
          r.phoneE164 === phoneE164 &&
          RESERVATION_STATUS_META[r.status].isActiveHoldOrBooking
      );
      if (existing) return { ok: true, value: existing };
    }

    const snap = this.currentState;
    if (partySize < 1) return { ok: false, message: 'Party size must be at least 1 guest.' };

    const sanitizedName = guestName.trim().slice(0, 40) || 'Walk-in Guest';
    const sanitizedPhone = phoneE164.trim().slice(0, 20) || '+254700000000';

    let reservation: Reservation;
    if (isGeneralAdmission) {
      if (!snap.branch.generalAdmissionEnabled) {
        return { ok: false, message: 'General admission is currently disabled for this branch.' };
      }
      const feeTotal = snap.branch.generalAdmissionFeeMinor * partySize;
      reservation = {
        id: `res-${shortId(8)}`,
        branchId: snap.branch.id,
        tableId: null,
        tableCode: null,
        isGeneralAdmission: true,
        partySize,
        guestName: sanitizedName,
        phoneE164: sanitizedPhone,
        status: ReservationStatus.HOLD_PENDING_PAYMENT,
        minimumSpendMinor: 0,
        depositAmountMinor: feeTotal,
        shortfallPolicy: ShortfallPolicy.NO_SHORTFALL_COLLECTION,
        startAtMillis,
        durationMinutes: 240,
        holdExpiresAtMillis: now + snap.branch.holdDurationSeconds * 1000,
        passToken: null,
        passUsedAtMillis: null,
        createdAtMillis: now,
        currency: DEFAULT_CURRENCY,
      };
    } else {
      const table = snap.tables.find((t) => t.id === tableId && t.isActive && t.isBookable);
      if (!table) return { ok: false, message: 'Selected table is no longer available.' };
      if (partySize > table.capacityMax) {
        return {
          ok: false,
          message: `Party of ${partySize} exceeds ${table.tableCode} max capacity (${table.capacityMax}).`,
        };
      }
      const activeSessionConflict = snap.sessions.some((s) => !s.isClosed && s.tableId === table.id);
      const activeResConflict = snap.reservations.some(
        (res) =>
          res.tableId === table.id &&
          RESERVATION_STATUS_META[res.status].isActiveHoldOrBooking &&
          (res.status !== ReservationStatus.HOLD_PENDING_PAYMENT ||
            (res.holdExpiresAtMillis ?? 0) > now)
      );
      if (activeSessionConflict || activeResConflict) {
        return {
          ok: false,
          message: `${table.tableCode} was just reserved by another guest. Please select another table.`,
        };
      }
      reservation = {
        id: `res-${shortId(8)}`,
        branchId: snap.branch.id,
        tableId: table.id,
        tableCode: table.tableCode,
        isGeneralAdmission: false,
        partySize,
        guestName: sanitizedName,
        phoneE164: sanitizedPhone,
        status: ReservationStatus.HOLD_PENDING_PAYMENT,
        minimumSpendMinor: table.minimumSpendMinor,
        depositAmountMinor: table.depositAmountMinor,
        shortfallPolicy: table.shortfallPolicy,
        startAtMillis,
        durationMinutes: table.reservationDurationMinutes,
        holdExpiresAtMillis: now + snap.branch.holdDurationSeconds * 1000,
        passToken: null,
        passUsedAtMillis: null,
        createdAtMillis: now,
        currency: DEFAULT_CURRENCY,
      };
    }

    this.processedIdempotencyKeys.add(idempotencyKey);
    this.update((current) => ({
      ...current,
      reservations: [reservation, ...current.reservations],
      auditLogs: [
        this.audit(
          StaffRole.GUEST,
          'RESERVATION_HOLD_CREATED',
          reservation.tableCode ?? 'GENERAL_ENTRY',
          `Hold for party of ${partySize} (expires in ${Math.floor(
            snap.branch.holdDurationSeconds / 60
          )}m).`,
          now
        ),
        ...current.auditLogs,
      ],
    }));

    return { ok: true, value: reservation };
  }

  cancelHold(reservationId: string, actorRole: StaffRole) {
    const now = Date.now();
    this.update((current) => {
      const target = current.reservations.find((r) => r.id === reservationId);
      if (
        !target ||
        (target.status !== ReservationStatus.HOLD_PENDING_PAYMENT &&
          target.status !== ReservationStatus.PAYMENT_PENDING)
      ) {
        return current;
      }
      return {
        ...current,
        reservations: current.reservations.map((r) =>
          r.id === reservationId
            ? { ...r, status: ReservationStatus.CANCELLED, holdExpiresAtMillis: null }
            : r
        ),
        auditLogs: [
          this.audit(
            actorRole,
            'HOLD_CANCELLED',
            target.tableCode ?? 'GENERAL_ENTRY',
            'Guest released checkout hold.',
            now
          ),
          ...current.auditLogs,
        ],
      };
    });
  }

  initiateDepositPayment(
    reservationId: string,
    method: PaymentMethod = PaymentMethod.MPESA_STK
  ): RepoResult<PaymentRecord> {
    const now = Date.now();
    const res = this.currentState.reservations.find((r) => r.id === reservationId);
    if (!res) return { ok: false, message: 'Reservation not found.' };
    if (res.status === ReservationStatus.EXPIRED || res.status === ReservationStatus.CANCELLED) {
      return { ok: false, message: 'This hold is no longer active.' };
    }

    const paymentId = `pay-${shortId(8)}`;
    const initResult = this.paymentProvider.initiatePayment({
      paymentId,
      targetId: res.id,
      amountMinor: res.depositAmountMinor,
      currency: res.currency,
      phoneE164: res.phoneE164,
      accountReference: res.tableCode ?? `GA-${res.partySize}`,
    });

    const providerName =
      method === PaymentMethod.CARD
        ? 'CARD_GATEWAY_SANDBOX'
        : method === PaymentMethod.PAY_AT_DESK
        ? 'ENTRANCE_DESK_PENDING'
        : initResult.providerName;

    const providerRef =
      method === PaymentMethod.CARD
        ? `crd_SBX_${shortId(8).toUpperCase()}`
        : method === PaymentMethod.PAY_AT_DESK
        ? `DSK_${shortId(6).toUpperCase()}`
        : initResult.providerRef;

    const record: PaymentRecord = {
      id: paymentId,
      provider: providerName,
      method,
      purpose: res.isGeneralAdmission
        ? PaymentPurpose.GENERAL_ADMISSION
        : PaymentPurpose.RESERVATION_DEPOSIT,
      targetId: res.id,
      amountMinor: res.depositAmountMinor,
      phoneE164: res.phoneE164,
      status: PaymentStatus.PENDING,
      providerRef,
      idempotencyKey: `idem-pay-${paymentId}`,
      isSandbox: true,
      createdAtMillis: now,
      updatedAtMillis: now,
      currency: DEFAULT_CURRENCY,
    };

    this.update((current) => ({
      ...current,
      payments: [record, ...current.payments],
      reservations: current.reservations.map((r) =>
        r.id === res.id ? { ...r, status: ReservationStatus.PAYMENT_PENDING } : r
      ),
      auditLogs: [
        this.audit(
          StaffRole.GUEST,
          'PAYMENT_INITIATED_SANDBOX',
          record.providerRef,
          `${PAYMENT_METHOD_META[method].label} initiated (${formatMoney(
            record.amountMinor
          )}). Awaiting confirmation.`,
          now
        ),
        ...current.auditLogs,
      ],
    }));

    return { ok: true, value: record };
  }

  processPaymentCallback(
    paymentId: string,
    providerEventId: string,
    outcome: PaymentStatus
  ): RepoResult<string> {
    const now = Date.now();
    const snap = this.currentState;
    const payment = snap.payments.find((p) => p.id === paymentId);
    if (!payment) return { ok: false, message: 'Payment record not found.' };

    if (this.processedCallbackEventIds.has(providerEventId)) {
      const evt: PaymentEvent = {
        id: `evt-${shortId(8)}`,
        paymentId: payment.id,
        providerEventId,
        eventType: 'DUPLICATE_CALLBACK',
        validationResult: 'IGNORED_IDEMPOTENT',
        receivedAtMillis: now,
      };
      this.update((current) => ({
        ...current,
        paymentEvents: [evt, ...current.paymentEvents],
        auditLogs: [
          this.audit(
            StaffRole.FINANCE,
            'CALLBACK_DUPLICATE_IGNORED',
            payment.providerRef,
            `Event ${providerEventId} already processed; no duplicate action.`,
            now
          ),
          ...current.auditLogs,
        ],
      }));
      return {
        ok: true,
        value: `Duplicate confirmation (${providerEventId}) ignored safely.`,
      };
    }

    const { valid, reason } = this.paymentProvider.validateCallback(
      {
        providerEventId,
        providerRef: payment.providerRef,
        amountMinor: payment.amountMinor,
        currency: payment.currency,
        outcome,
        resultDescription: PAYMENT_STATUS_LABEL[outcome],
      },
      payment.amountMinor,
      payment.currency
    );

    this.processedCallbackEventIds.add(providerEventId);

    const event: PaymentEvent = {
      id: `evt-${shortId(8)}`,
      paymentId: payment.id,
      providerEventId,
      eventType: `CALLBACK_${outcome}`,
      validationResult: reason,
      receivedAtMillis: now,
    };

    const res = snap.reservations.find((r) => r.id === payment.targetId);

    if (!valid && outcome === PaymentStatus.REQUIRES_RECONCILIATION) {
      const exc: ReconciliationException = {
        id: `exc-${shortId(6)}`,
        type: ExceptionType.PAYMENT_AMBIGUOUS,
        title: `Delayed Payment Verification (${payment.providerRef})`,
        detail: reason,
        targetRef: payment.providerRef,
        amountMinor: payment.amountMinor,
        owner: 'Shift Manager',
        status: ExceptionStatus.OPEN,
        createdAtMillis: now,
      };
      this.update((current) => ({
        ...current,
        payments: current.payments.map((p) =>
          p.id === payment.id
            ? { ...p, status: PaymentStatus.REQUIRES_RECONCILIATION, updatedAtMillis: now }
            : p
        ),
        paymentEvents: [event, ...current.paymentEvents],
        exceptions: [exc, ...current.exceptions],
        auditLogs: [
          this.audit(StaffRole.FINANCE, 'PAYMENT_RECONCILIATION_FLAGGED', payment.providerRef, reason, now),
          ...current.auditLogs,
        ],
      }));
      return {
        ok: true,
        value: 'Payment response delayed — flagged for staff verification before issuing pass.',
      };
    }

    if (outcome === PaymentStatus.SUCCEEDED && valid && res) {
      const token = this.generatePassToken(res.tableCode ?? 'GA');
      const deposit: ReservationDeposit = {
        id: `dep-${shortId(8)}`,
        reservationId: res.id,
        paymentId: payment.id,
        amountMinor: payment.amountMinor,
        allocatedMinor: 0,
        refundedMinor: 0,
        status: DepositStatus.HELD,
      };
      this.update((current) => ({
        ...current,
        payments: current.payments.map((p) =>
          p.id === payment.id ? { ...p, status: PaymentStatus.SUCCEEDED, updatedAtMillis: now } : p
        ),
        paymentEvents: [event, ...current.paymentEvents],
        deposits: [deposit, ...current.deposits],
        reservations: current.reservations.map((r) =>
          r.id === res.id
            ? { ...r, status: ReservationStatus.CONFIRMED, holdExpiresAtMillis: null, passToken: token }
            : r
        ),
        auditLogs: [
          this.audit(
            StaffRole.FINANCE,
            'RESERVATION_CONFIRMED',
            `${res.tableCode ?? 'GENERAL_ENTRY'} / ${token}`,
            `Payment ${payment.providerRef} confirmed. Deposit recorded separately.`,
            now
          ),
          ...current.auditLogs,
        ],
      }));
      return { ok: true, value: `Confirmed! Your entry pass ${token} is ready.` };
    }

    this.update((current) => ({
      ...current,
      payments: current.payments.map((p) =>
        p.id === payment.id ? { ...p, status: PaymentStatus.FAILED, updatedAtMillis: now } : p
      ),
      paymentEvents: [event, ...current.paymentEvents],
      reservations: res
        ? current.reservations.map((r) =>
            r.id === res.id
              ? { ...r, status: ReservationStatus.CANCELLED, holdExpiresAtMillis: null }
              : r
          )
        : current.reservations,
      auditLogs: [
        this.audit(StaffRole.FINANCE, 'PAYMENT_FAILED', payment.providerRef, 'Payment declined; hold released.', now),
        ...current.auditLogs,
      ],
    }));
    return { ok: true, value: 'Payment declined. Your table hold was released.' };
  }

  /**
   * Lets a customer browsing /menu immediately open a walk-in tab without blocking on check-in.
   */
  createWalkInSession(guestName: string, partySize: number): RepoResult<TableSession> {
    const now = Date.now();
    const open = this.getAvailableTables(partySize, now)[0];
    const tableId = open?.id ?? 'walk-in';
    const tableCode = open?.tableCode ?? 'BAR';
    const displayName = open?.displayName ?? 'Lounge Walk-In';
    const session: TableSession = {
      id: `ses-${shortId(8)}`,
      branchId: this.currentState.branch.id,
      tableId,
      tableCode,
      tableDisplayName: displayName,
      reservationId: null,
      guestName: guestName.trim().slice(0, 40) || 'Walk-in Guest',
      partySize: Math.max(1, partySize),
      qrToken: `qr-${tableCode.toLowerCase()}-${shortId(5)}`,
      minimumSpendMinor: open?.minimumSpendMinor ?? 0,
      depositPaidMinor: 0,
      shortfallPolicy: ShortfallPolicy.NO_SHORTFALL_COLLECTION,
      checkedInAtMillis: now,
      firstOrderAtMillis: null,
      closedAtMillis: null,
      isClosed: false,
      currency: DEFAULT_CURRENCY,
    };

    this.update((current) => ({
      ...current,
      sessions: [session, ...current.sessions],
      auditLogs: [
        this.audit(
          StaffRole.GUEST,
          'WALKIN_SESSION_OPENED',
          session.tableCode,
          `Self-service walk-in tab started for ${session.guestName}.`,
          now
        ),
        ...current.auditLogs,
      ],
    }));
    return { ok: true, value: session };
  }

  verifyAndCheckInPass(rawToken: string, actorRole: StaffRole): EntryPassVerificationResult {
    const now = Date.now();
    const token = rawToken.trim().toUpperCase();
    if (!token) {
      return {
        isValid: false,
        statusLabel: 'INVALID',
        message: 'Enter or select a valid entry pass code.',
      };
    }

    const snap = this.currentState;
    const res = snap.reservations.find((r) => r.passToken?.toUpperCase() === token);
    if (!res) {
      this.update((cur) => ({
        ...cur,
        auditLogs: [
          this.audit(actorRole, 'ENTRY_DENIED_INVALID', token, 'Unknown pass token.', now),
          ...cur.auditLogs,
        ],
      }));
      return {
        isValid: false,
        statusLabel: 'INVALID',
        message: 'Pass code not found for Westlands Terrace.',
      };
    }

    const windowText = `${formatHourMinute(res.startAtMillis)} – ${formatHourMinute(
      res.startAtMillis + res.durationMinutes * 60_000
    )}`;

    if (
      res.passUsedAtMillis !== null ||
      res.status === ReservationStatus.CHECKED_IN ||
      res.status === ReservationStatus.SEATED ||
      res.status === ReservationStatus.COMPLETED
    ) {
      this.update((cur) => ({
        ...cur,
        auditLogs: [
          this.audit(
            actorRole,
            'ENTRY_DENIED_REPLAY',
            token,
            'Pass already consumed; replay attempt blocked.',
            now
          ),
          ...cur.auditLogs,
        ],
      }));
      return {
        isValid: false,
        statusLabel: 'ALREADY USED',
        message: 'Replay blocked: this pass was already checked in.',
        partySize: res.partySize,
        tableCode: res.tableCode,
        isGeneralAdmission: res.isGeneralAdmission,
        reservationId: res.id,
        guestLabel: res.guestName,
        windowText,
        alreadyUsed: true,
      };
    }

    if (res.status !== ReservationStatus.CONFIRMED) {
      const label = RESERVATION_STATUS_META[res.status].label;
      return {
        isValid: false,
        statusLabel: label.toUpperCase(),
        message: `Pass cannot be admitted in status ${label}.`,
        partySize: res.partySize,
        tableCode: res.tableCode,
        isGeneralAdmission: res.isGeneralAdmission,
        guestLabel: res.guestName,
        windowText,
      };
    }

    const table = snap.tables.find((t) => t.id === res.tableId);
    const newSession: TableSession | null = table
      ? {
          id: `ses-${shortId(8)}`,
          branchId: snap.branch.id,
          tableId: table.id,
          tableCode: table.tableCode,
          tableDisplayName: table.displayName,
          reservationId: res.id,
          guestName: res.guestName,
          partySize: res.partySize,
          qrToken: `qr-${table.tableCode.toLowerCase()}-${shortId(5)}`,
          minimumSpendMinor: res.minimumSpendMinor,
          depositPaidMinor: res.depositAmountMinor,
          shortfallPolicy: res.shortfallPolicy,
          checkedInAtMillis: now,
          firstOrderAtMillis: null,
          closedAtMillis: null,
          isClosed: false,
          currency: DEFAULT_CURRENCY,
        }
      : null;

    this.update((current) => ({
      ...current,
      reservations: current.reservations.map((r) =>
        r.id === res.id
          ? {
              ...r,
              status: table ? ReservationStatus.SEATED : ReservationStatus.CHECKED_IN,
              passUsedAtMillis: now,
            }
          : r
      ),
      sessions: newSession ? [newSession, ...current.sessions] : current.sessions,
      auditLogs: [
        this.audit(
          actorRole,
          'ENTRY_ADMITTED',
          `${res.tableCode ?? 'GENERAL_ENTRY'} / ${token}`,
          `Party of ${res.partySize} checked in${newSession ? '; table session opened.' : '.'}`,
          now
        ),
        ...current.auditLogs,
      ],
    }));

    return {
      isValid: true,
      statusLabel: 'VERIFIED & ADMITTED',
      message: table
        ? `Direct group of ${res.partySize} to ${table.tableCode} (${table.displayName}).`
        : `General admission verified for ${res.partySize} guest(s).`,
      partySize: res.partySize,
      tableCode: res.tableCode,
      isGeneralAdmission: res.isGeneralAdmission,
      reservationId: res.id,
      guestLabel: res.guestName,
      windowText,
      alreadyUsed: false,
    };
  }

  submitOrder(params: {
    sessionId: string;
    channel: OrderChannel;
    cartQuantities: Record<string, number>;
    paymentMode: 'OPEN_TAB' | 'PAY_NOW';
    paymentMethod?: PaymentMethod;
    tipMinor?: number;
    phoneE164?: string;
    customerNote: string;
    idempotencyKey: string;
    actorRole: StaffRole;
  }): RepoResult<Order> {
    const now = Date.now();
    const {
      sessionId,
      channel,
      cartQuantities,
      paymentMode,
      paymentMethod,
      tipMinor = 0,
      phoneE164 = '+254700000000',
      customerNote,
      idempotencyKey,
      actorRole,
    } = params;

    if (this.processedIdempotencyKeys.has(idempotencyKey)) {
      const dup = this.currentState.orders.find((o) => o.idempotencyKey === idempotencyKey);
      if (dup) return { ok: true, value: dup };
    }

    const snap = this.currentState;
    const session = snap.sessions.find((s) => s.id === sessionId && !s.isClosed);
    if (!session) {
      return { ok: false, message: 'No active table session found. Please select or start a tab.' };
    }

    const entries = Object.entries(cartQuantities).filter(([, qty]) => qty > 0);
    if (entries.length === 0) return { ok: false, message: 'Your cart is empty.' };

    const orderItems: OrderItem[] = [];
    for (const [productId, qty] of entries) {
      const product = snap.products.find((p) => p.id === productId);
      if (!product) {
        return { ok: false, message: 'One of the selected items is no longer on the menu.' };
      }
      if (!product.isAvailable) {
        return { ok: false, message: `${product.name} just sold out. Remove it to continue.` };
      }
      orderItems.push({
        id: `oi-${shortId(8)}`,
        productId: product.id,
        productNameSnapshot: product.name,
        unitPriceSnapshotMinor: product.priceMinor,
        quantity: qty,
        station: product.station,
        qualifiesForMinSpendSnapshot: product.qualifiesForMinSpend,
        refundedQuantity: 0,
      });
    }

    const serverTotal = orderItems.reduce((acc, item) => acc + getOrderItemLineTotalMinor(item), 0);
    const safeTip = Math.max(0, Math.trunc(tipMinor));
    const orderId = `ord-${shortId(8)}`;
    const orderNum = `#${this.orderCounter++}`;
    const paymentRef =
      paymentMode === 'PAY_NOW'
        ? paymentMethod === PaymentMethod.CARD
          ? `crd_SBX_${shortId(8).toUpperCase()}`
          : `ws_CO_SBX_${shortId(8).toUpperCase()}`
        : null;

    const orderDraft: Order = {
      id: orderId,
      orderNumber: orderNum,
      branchId: snap.branch.id,
      sessionId: session.id,
      tableCode: session.tableCode,
      channel,
      status: OrderStatus.CONFIRMED,
      items: orderItems,
      totalAmountMinor: serverTotal,
      tipMinor: safeTip,
      paymentMode,
      paymentMethod,
      paymentRef,
      customerNote: customerNote.trim().slice(0, 120),
      idempotencyKey,
      posSyncStatus: PosSyncStatus.PENDING,
      externalPosRef: null,
      createdAtMillis: now,
      acceptedAtMillis: null,
      deliveredAtMillis: null,
      lastError: null,
      currency: DEFAULT_CURRENCY,
    };

    const posRes = this.posConnector.submitOrder(orderDraft);
    const finalOrder: Order =
      snap.posMode === PosIntegrationMode.STANDALONE
        ? { ...orderDraft, posSyncStatus: PosSyncStatus.NOT_REQUIRED, status: OrderStatus.CONFIRMED }
        : posRes.accepted
        ? {
            ...orderDraft,
            posSyncStatus: PosSyncStatus.SYNCED,
            externalPosRef: posRes.externalOrderId,
            status: OrderStatus.SENT_TO_POS,
          }
        : {
            ...orderDraft,
            posSyncStatus: PosSyncStatus.FAILED,
            status: OrderStatus.FAILED,
            lastError: posRes.message,
          };

    const newPayment: PaymentRecord | null =
      paymentMode === 'PAY_NOW' && paymentRef
        ? {
            id: `pay-${shortId(8)}`,
            provider:
              paymentMethod === PaymentMethod.CARD
                ? 'CARD_GATEWAY_SANDBOX'
                : 'MPESA_DARAJA_SANDBOX',
            method: paymentMethod ?? PaymentMethod.MPESA_STK,
            purpose: PaymentPurpose.ORDER_PAYMENT,
            targetId: finalOrder.id,
            amountMinor: serverTotal + safeTip,
            tipMinor: safeTip,
            phoneE164,
            status: PaymentStatus.SUCCEEDED,
            providerRef: paymentRef,
            idempotencyKey: `idem-ordpay-${finalOrder.id}`,
            isSandbox: true,
            createdAtMillis: now,
            updatedAtMillis: now,
            currency: DEFAULT_CURRENCY,
          }
        : null;

    this.processedIdempotencyKeys.add(idempotencyKey);

    const newException: ReconciliationException | null =
      finalOrder.posSyncStatus === PosSyncStatus.FAILED
        ? {
            id: `exc-${shortId(6)}`,
            type: ExceptionType.POS_FAILURE,
            title: `POS Submission Failed (${finalOrder.orderNumber})`,
            detail: posRes.message,
            targetRef: finalOrder.orderNumber,
            amountMinor: finalOrder.totalAmountMinor,
            owner: 'Bar / Manager',
            status: ExceptionStatus.OPEN,
            createdAtMillis: now,
          }
        : null;

    this.update((current) => ({
      ...current,
      orders: [finalOrder, ...current.orders],
      payments: newPayment ? [newPayment, ...current.payments] : current.payments,
      sessions: current.sessions.map((s) =>
        s.id === session.id && s.firstOrderAtMillis === null ? { ...s, firstOrderAtMillis: now } : s
      ),
      exceptions: newException ? [newException, ...current.exceptions] : current.exceptions,
      auditLogs: [
        this.audit(
          actorRole,
          finalOrder.posSyncStatus === PosSyncStatus.FAILED
            ? 'ORDER_POS_FAILED'
            : 'ORDER_SUBMITTED',
          `${finalOrder.orderNumber} (${finalOrder.tableCode})`,
          `${ORDER_CHANNEL_LABEL[channel]} · ${formatMoney(serverTotal)} · ${
            paymentMode === 'PAY_NOW' ? 'Paid Now (Sandbox)' : 'Open Tab'
          } · ${POS_SYNC_STATUS_LABEL[finalOrder.posSyncStatus]}`,
          now
        ),
        ...current.auditLogs,
      ],
    }));

    if (finalOrder.posSyncStatus === PosSyncStatus.FAILED) {
      return {
        ok: false,
        message: `Order ${finalOrder.orderNumber} saved locally, but POS timed out. Staff can retry from Operations.`,
      };
    }
    return { ok: true, value: finalOrder };
  }

  payTableBill(params: {
    sessionId: string;
    method: PaymentMethod;
    tipMinor: number;
    phoneE164: string;
  }): RepoResult<{ payment: PaymentRecord; netDueMinor: number; depositAppliedMinor: number }> {
    const now = Date.now();
    const snap = this.currentState;
    const session = snap.sessions.find((s) => s.id === params.sessionId && !s.isClosed);
    if (!session) return { ok: false, message: 'Active table session not found.' };

    const openTabOrders = snap.orders.filter(
      (o) =>
        o.sessionId === session.id &&
        o.paymentMode === 'OPEN_TAB' &&
        o.status !== OrderStatus.CANCELLED &&
        o.status !== OrderStatus.REFUNDED
    );
    const totalTabMinor = openTabOrders.reduce((acc, o) => acc + o.totalAmountMinor, 0);
    const depositAppliedMinor = Math.min(session.depositPaidMinor, totalTabMinor);
    const safeTip = Math.max(0, Math.trunc(params.tipMinor));
    const netDueMinor = Math.max(0, totalTabMinor - depositAppliedMinor) + safeTip;

    const paymentRef =
      params.method === PaymentMethod.CARD
        ? `crd_SBX_${shortId(8).toUpperCase()}`
        : `ws_CO_SBX_${shortId(8).toUpperCase()}`;

    const payment: PaymentRecord = {
      id: `pay-${shortId(8)}`,
      provider:
        params.method === PaymentMethod.CARD ? 'CARD_GATEWAY_SANDBOX' : 'MPESA_DARAJA_SANDBOX',
      method: params.method,
      purpose: PaymentPurpose.TABLE_BILL_SETTLEMENT,
      targetId: session.id,
      amountMinor: netDueMinor,
      tipMinor: safeTip,
      phoneE164: params.phoneE164,
      status: PaymentStatus.SUCCEEDED,
      providerRef: paymentRef,
      idempotencyKey: `idem-settle-${session.id}-${now}`,
      isSandbox: true,
      createdAtMillis: now,
      updatedAtMillis: now,
      currency: DEFAULT_CURRENCY,
    };

    const earned = this.getEligibleSpendMinor(session.id);
    const shortfall = Math.max(0, session.minimumSpendMinor - earned);
    const maybeException: ReconciliationException | null =
      shortfall > 0 && session.shortfallPolicy === ShortfallPolicy.MANAGER_REVIEW
        ? {
            id: `exc-${shortId(6)}`,
            type: ExceptionType.MIN_SPEND_SHORTFALL,
            title: `Min-Spend Shortfall (${session.tableCode})`,
            detail: `Settled with ${formatMoney(earned)} qualifying spend vs ${formatMoney(
              session.minimumSpendMinor
            )} target. No automatic shortfall charge.`,
            targetRef: session.tableCode,
            amountMinor: shortfall,
            owner: 'Venue Manager',
            status: ExceptionStatus.OPEN,
            createdAtMillis: now,
          }
        : null;

    this.update((current) => ({
      ...current,
      payments: [payment, ...current.payments],
      sessions: current.sessions.map((s) =>
        s.id === session.id ? { ...s, isClosed: true, closedAtMillis: now } : s
      ),
      reservations: current.reservations.map((r) =>
        r.id === session.reservationId ? { ...r, status: ReservationStatus.COMPLETED } : r
      ),
      deposits: current.deposits.map((d) =>
        d.reservationId === session.reservationId && d.status === DepositStatus.HELD
          ? {
              ...d,
              allocatedMinor: depositAppliedMinor,
              status: DepositStatus.APPLIED_TO_BILL,
            }
          : d
      ),
      orders: current.orders.map((o) =>
        o.sessionId === session.id && o.paymentMode === 'OPEN_TAB'
          ? { ...o, paymentMode: 'PAY_NOW', paymentMethod: params.method, paymentRef }
          : o
      ),
      exceptions: maybeException ? [maybeException, ...current.exceptions] : current.exceptions,
      auditLogs: [
        this.audit(
          StaffRole.GUEST,
          'TABLE_BILL_SETTLED',
          session.tableCode,
          `Tab ${formatMoney(totalTabMinor)} − deposit ${formatMoney(
            depositAppliedMinor
          )} + tip ${formatMoney(safeTip)} = ${formatMoney(netDueMinor)} (${paymentRef}).`,
          now
        ),
        ...current.auditLogs,
      ],
    }));

    return { ok: true, value: { payment, netDueMinor, depositAppliedMinor } };
  }

  retryPosSubmission(orderId: string, actorRole: StaffRole): RepoResult<string> {
    const now = Date.now();
    const order = this.currentState.orders.find((o) => o.id === orderId);
    if (!order) return { ok: false, message: 'Order not found.' };
    const result = this.posConnector.submitOrder(order);
    if (result.accepted) {
      this.update((current) => ({
        ...current,
        orders: current.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status:
                  current.posMode === PosIntegrationMode.STANDALONE
                    ? OrderStatus.CONFIRMED
                    : OrderStatus.SENT_TO_POS,
                posSyncStatus:
                  current.posMode === PosIntegrationMode.STANDALONE
                    ? PosSyncStatus.NOT_REQUIRED
                    : PosSyncStatus.SYNCED,
                externalPosRef: result.externalOrderId,
                lastError: null,
              }
            : o
        ),
        auditLogs: [
          this.audit(actorRole, 'ORDER_POS_RETRY_OK', order.orderNumber, result.message, now),
          ...current.auditLogs,
        ],
      }));
      return { ok: true, value: `Order ${order.orderNumber} recovered successfully.` };
    }
    this.update((current) => ({
      ...current,
      orders: current.orders.map((o) =>
        o.id === orderId ? { ...o, lastError: result.message } : o
      ),
      auditLogs: [
        this.audit(actorRole, 'ORDER_POS_RETRY_FAILED', order.orderNumber, result.message, now),
        ...current.auditLogs,
      ],
    }));
    return { ok: false, message: result.message };
  }

  transitionOrderStatus(
    orderId: string,
    targetStatus: OrderStatus,
    actorRole: StaffRole,
    reason = ''
  ): RepoResult<Order> {
    const now = Date.now();
    const snap = this.currentState;
    const order = snap.orders.find((o) => o.id === orderId);
    if (!order) return { ok: false, message: 'Order not found.' };
    if (!canTransitionOrder(order.status, targetStatus)) {
      return {
        ok: false,
        message: `Cannot move ${order.orderNumber} from ${ORDER_STATUS_META[order.status].label} to ${ORDER_STATUS_META[targetStatus].label}.`,
      };
    }

    const updatedOrder: Order = {
      ...order,
      status: targetStatus,
      acceptedAtMillis:
        targetStatus === OrderStatus.ACCEPTED || targetStatus === OrderStatus.PREPARING
          ? order.acceptedAtMillis ?? now
          : order.acceptedAtMillis,
      deliveredAtMillis: targetStatus === OrderStatus.DELIVERED ? now : order.deliveredAtMillis,
    };

    const newLedgerEntries: SpendLedgerEntry[] = [];
    if (targetStatus === OrderStatus.DELIVERED && order.status !== OrderStatus.DELIVERED) {
      order.items
        .filter((item) => item.qualifiesForMinSpendSnapshot && getOrderItemActiveQty(item) > 0)
        .forEach((item) => {
          newLedgerEntries.push({
            id: `led-${shortId(8)}`,
            sessionId: order.sessionId,
            orderItemId: item.id,
            amountMinor: getOrderItemEligibleTotalMinor(item),
            type: SpendEntryType.EARNED,
            reason: `Delivered ${order.orderNumber}: ${item.productNameSnapshot} (×${getOrderItemActiveQty(
              item
            )})`,
            actor: STAFF_ROLE_META[actorRole].displayName,
            createdAtMillis: now,
            currency: DEFAULT_CURRENCY,
          });
        });
    } else if (
      targetStatus === OrderStatus.REFUND_PENDING &&
      order.status === OrderStatus.DELIVERED
    ) {
      const priorEarned = snap.spendLedger.filter(
        (entry) =>
          entry.type === SpendEntryType.EARNED &&
          entry.sessionId === order.sessionId &&
          order.items.some((item) => item.id === entry.orderItemId)
      );
      priorEarned.forEach((earned) => {
        newLedgerEntries.push({
          id: `led-${shortId(8)}`,
          sessionId: earned.sessionId,
          orderItemId: earned.orderItemId,
          amountMinor: -earned.amountMinor,
          type: SpendEntryType.REVERSAL,
          reason: `Refund reversal for ${order.orderNumber}${reason ? `: ${reason}` : ''}`,
          actor: STAFF_ROLE_META[actorRole].displayName,
          createdAtMillis: now,
          reversalOfEntryId: earned.id,
          currency: DEFAULT_CURRENCY,
        });
      });
    }

    const finalStatusOrder: Order =
      targetStatus === OrderStatus.REFUND_PENDING
        ? { ...updatedOrder, status: OrderStatus.REFUNDED }
        : updatedOrder;

    this.update((current) => ({
      ...current,
      orders: current.orders.map((o) => (o.id === orderId ? finalStatusOrder : o)),
      spendLedger: [...newLedgerEntries, ...current.spendLedger],
      auditLogs: [
        this.audit(
          actorRole,
          `ORDER_${finalStatusOrder.status}`,
          `${order.orderNumber} (${order.tableCode})`,
          reason ||
            `Status updated from ${ORDER_STATUS_META[order.status].label} to ${
              ORDER_STATUS_META[finalStatusOrder.status].label
            }.`,
          now
        ),
        ...current.auditLogs,
      ],
    }));

    return { ok: true, value: finalStatusOrder };
  }

  addManualSpendAdjustment(
    sessionId: string,
    amountMinor: number,
    reason: string,
    actorRole: StaffRole
  ): RepoResult<void> {
    if (actorRole !== StaffRole.MANAGER && actorRole !== StaffRole.FINANCE) {
      return { ok: false, message: 'Only Manager or Finance can post manual spend adjustments.' };
    }
    if (reason.trim().length < 4) {
      return { ok: false, message: 'A clear audit reason (min 4 characters) is required.' };
    }
    const now = Date.now();
    const session = this.currentState.sessions.find((s) => s.id === sessionId);
    if (!session) return { ok: false, message: 'Session not found.' };

    const entry: SpendLedgerEntry = {
      id: `led-${shortId(8)}`,
      sessionId,
      orderItemId: null,
      amountMinor,
      type: SpendEntryType.MANUAL_ADJUSTMENT,
      reason: reason.trim(),
      actor: STAFF_ROLE_META[actorRole].displayName,
      createdAtMillis: now,
      currency: DEFAULT_CURRENCY,
    };

    this.update((current) => ({
      ...current,
      spendLedger: [entry, ...current.spendLedger],
      auditLogs: [
        this.audit(
          actorRole,
          'LEDGER_MANUAL_ADJUSTMENT',
          session.tableCode,
          `${formatMoney(amountMinor)} — ${reason.trim()} (${SPEND_ENTRY_TYPE_LABEL[entry.type]})`,
          now
        ),
        ...current.auditLogs,
      ],
    }));
    return { ok: true, value: undefined };
  }

  closeTableSession(sessionId: string, actorRole: StaffRole): RepoResult<string> {
    const now = Date.now();
    const snap = this.currentState;
    const session = snap.sessions.find((s) => s.id === sessionId && !s.isClosed);
    if (!session) return { ok: false, message: 'Active session not found.' };

    const earned = this.getEligibleSpendMinor(sessionId);
    const shortfall = Math.max(0, session.minimumSpendMinor - earned);

    const maybeException: ReconciliationException | null =
      shortfall > 0 && session.shortfallPolicy === ShortfallPolicy.MANAGER_REVIEW
        ? {
            id: `exc-${shortId(6)}`,
            type: ExceptionType.MIN_SPEND_SHORTFALL,
            title: `Min-Spend Shortfall (${session.tableCode})`,
            detail: `Closed with ${formatMoney(earned)} qualifying spend vs ${formatMoney(
              session.minimumSpendMinor
            )} target. Policy: Manager Review (no automatic charge).`,
            targetRef: session.tableCode,
            amountMinor: shortfall,
            owner: 'Venue Manager',
            status: ExceptionStatus.OPEN,
            createdAtMillis: now,
          }
        : null;

    this.update((current) => ({
      ...current,
      sessions: current.sessions.map((s) =>
        s.id === sessionId ? { ...s, isClosed: true, closedAtMillis: now } : s
      ),
      reservations: current.reservations.map((r) =>
        r.id === session.reservationId ? { ...r, status: ReservationStatus.COMPLETED } : r
      ),
      deposits: current.deposits.map((d) =>
        d.reservationId === session.reservationId && d.status === DepositStatus.HELD
          ? {
              ...d,
              allocatedMinor: Math.min(d.amountMinor, earned),
              status: DepositStatus.APPLIED_TO_BILL,
            }
          : d
      ),
      exceptions: maybeException ? [maybeException, ...current.exceptions] : current.exceptions,
      auditLogs: [
        this.audit(
          actorRole,
          'SESSION_CLOSED',
          session.tableCode,
          `Qualifying spend ${formatMoney(earned)} / ${formatMoney(
            session.minimumSpendMinor
          )}. Deposit applied separately.`,
          now
        ),
        ...current.auditLogs,
      ],
    }));

    return {
      ok: true,
      value:
        shortfall > 0
          ? `Session closed. Shortfall of ${formatMoney(shortfall)} flagged per ${
              SHORTFALL_POLICY_META[session.shortfallPolicy].label
            }.`
          : 'Session closed with minimum spend met!',
    };
  }

  requestWaiterAssistance(tableCode: string, note: string) {
    const now = Date.now();
    const req: AssistanceRequest = {
      id: `ast-${shortId(6)}`,
      tableCode,
      message: note.trim() || 'Guest requested waiter assistance.',
      createdAtMillis: now,
      acknowledged: false,
    };
    this.update((current) => ({
      ...current,
      assistanceRequests: [req, ...current.assistanceRequests],
      auditLogs: [
        this.audit(StaffRole.GUEST, 'ASSISTANCE_REQUESTED', tableCode, req.message, now),
        ...current.auditLogs,
      ],
    }));
  }

  acknowledgeAssistance(requestId: string, actorRole: StaffRole) {
    const now = Date.now();
    this.update((current) => ({
      ...current,
      assistanceRequests: current.assistanceRequests.map((r) =>
        r.id === requestId ? { ...r, acknowledged: true } : r
      ),
      auditLogs: [
        this.audit(actorRole, 'ASSISTANCE_ACK', requestId, 'Waiter acknowledged guest call.', now),
        ...current.auditLogs,
      ],
    }));
  }

  resolveException(exceptionId: string, note: string, actorRole: StaffRole) {
    const now = Date.now();
    const cleanNote = note.trim() || 'Reviewed and cleared.';
    this.update((current) => {
      const target = current.exceptions.find((e) => e.id === exceptionId);
      if (!target) return current;
      return {
        ...current,
        exceptions: current.exceptions.map((e) =>
          e.id === exceptionId
            ? {
                ...e,
                status: ExceptionStatus.RESOLVED,
                resolutionNote: cleanNote,
                resolvedBy: STAFF_ROLE_META[actorRole].displayName,
                resolvedAtMillis: now,
              }
            : e
        ),
        auditLogs: [
          this.audit(actorRole, 'EXCEPTION_RESOLVED', target.targetRef, cleanNote, now),
          ...current.auditLogs,
        ],
      };
    });
  }

  toggleProductAvailability(productId: string, actorRole: StaffRole) {
    const now = Date.now();
    this.update((current) => {
      const prod = current.products.find((p) => p.id === productId);
      if (!prod) return current;
      const next = !prod.isAvailable;
      return {
        ...current,
        products: current.products.map((p) =>
          p.id === productId ? { ...p, isAvailable: next } : p
        ),
        menuLastUpdatedMillis: now,
        auditLogs: [
          this.audit(
            actorRole,
            'MENU_AVAILABILITY',
            prod.name,
            next ? 'Marked available.' : 'Marked sold out.',
            now
          ),
          ...current.auditLogs,
        ],
      };
    });
  }

  toggleProductMinSpendEligibility(productId: string, actorRole: StaffRole) {
    const now = Date.now();
    this.update((current) => {
      const prod = current.products.find((p) => p.id === productId);
      if (!prod) return current;
      const next = !prod.qualifiesForMinSpend;
      return {
        ...current,
        products: current.products.map((p) =>
          p.id === productId ? { ...p, qualifiesForMinSpend: next } : p
        ),
        menuLastUpdatedMillis: now,
        auditLogs: [
          this.audit(actorRole, 'MENU_MIN_SPEND_FLAG', prod.name, `Qualifies for min spend: ${next}`, now),
          ...current.auditLogs,
        ],
      };
    });
  }

  toggleTableBookable(tableId: string, actorRole: StaffRole) {
    const now = Date.now();
    this.update((current) => {
      const tbl = current.tables.find((t) => t.id === tableId);
      if (!tbl) return current;
      const next = !tbl.isBookable;
      return {
        ...current,
        tables: current.tables.map((t) => (t.id === tableId ? { ...t, isBookable: next } : t)),
        auditLogs: [
          this.audit(actorRole, 'TABLE_BOOKABLE_TOGGLE', tbl.tableCode, `Bookable set to ${next}`, now),
          ...current.auditLogs,
        ],
      };
    });
  }

  updateTableMinSpend(tableId: string, newMinSpendMinor: number, actorRole: StaffRole) {
    const now = Date.now();
    this.update((current) => {
      const tbl = current.tables.find((t) => t.id === tableId);
      if (!tbl) return current;
      return {
        ...current,
        tables: current.tables.map((t) =>
          t.id === tableId ? { ...t, minimumSpendMinor: newMinSpendMinor } : t
        ),
        auditLogs: [
          this.audit(
            actorRole,
            'TABLE_MIN_SPEND_UPDATED',
            tbl.tableCode,
            `Min spend updated to ${formatMoney(newMinSpendMinor)}`,
            now
          ),
          ...current.auditLogs,
        ],
      };
    });
  }

  setPosMode(mode: PosIntegrationMode, actorRole: StaffRole) {
    const now = Date.now();
    const meta = POS_MODE_META[mode];
    this.update((current) => ({
      ...current,
      posMode: mode,
      auditLogs: [
        this.audit(actorRole, 'POS_MODE_CHANGED', meta.label, meta.description, now),
        ...current.auditLogs,
      ],
    }));
  }

  getEligibleSpendMinor(sessionId: string): number {
    return Math.max(
      0,
      this.currentState.spendLedger
        .filter((e) => e.sessionId === sessionId)
        .reduce((acc, e) => acc + e.amountMinor, 0)
    );
  }

  getOpenTabTotalMinor(sessionId: string): number {
    return this.currentState.orders
      .filter(
        (o) =>
          o.sessionId === sessionId &&
          o.paymentMode === 'OPEN_TAB' &&
          o.status !== OrderStatus.CANCELLED &&
          o.status !== OrderStatus.REFUNDED
      )
      .reduce((acc, o) => acc + o.totalAmountMinor, 0);
  }

  computeManagerKpis(): ManagerKpis {
    const snap = this.currentState;
    const admittedReservations = snap.reservations.filter(
      (r) =>
        r.status === ReservationStatus.CHECKED_IN ||
        r.status === ReservationStatus.SEATED ||
        r.status === ReservationStatus.COMPLETED
    );
    const admittedGuests = admittedReservations.reduce((acc, r) => acc + r.partySize, 0);
    const confirmedOrPast = snap.reservations.filter(
      (r) =>
        r.status === ReservationStatus.CONFIRMED ||
        r.status === ReservationStatus.CHECKED_IN ||
        r.status === ReservationStatus.SEATED ||
        r.status === ReservationStatus.COMPLETED ||
        r.status === ReservationStatus.NO_SHOW
    ).length;
    const noShows = snap.reservations.filter((r) => r.status === ReservationStatus.NO_SHOW).length;

    const nonCancelledOrders = snap.orders.filter(
      (o) => o.status !== OrderStatus.CANCELLED && o.status !== OrderStatus.REFUNDED
    );
    const deliveredOrders = snap.orders.filter((o) => o.status === OrderStatus.DELIVERED);
    const productRevenue = nonCancelledOrders.reduce((acc, o) => acc + o.totalAmountMinor, 0);
    const heldDeposits = snap.deposits
      .filter((d) => d.status === DepositStatus.HELD)
      .reduce((acc, d) => acc + d.amountMinor, 0);

    const ttfList = snap.sessions
      .map((s) =>
        s.firstOrderAtMillis !== null
          ? Math.max(1, Math.floor((s.firstOrderAtMillis - s.checkedInAtMillis) / 60_000))
          : null
      )
      .filter((v): v is number => v !== null)
      .sort((a, b) => a - b);

    const fulfilList = deliveredOrders
      .map((o) =>
        o.deliveredAtMillis !== null
          ? Math.max(1, Math.floor((o.deliveredAtMillis - o.createdAtMillis) / 60_000))
          : null
      )
      .filter((v): v is number => v !== null)
      .sort((a, b) => a - b);

    const activeSessions = snap.sessions.filter((s) => !s.isClosed).length;
    const totalActiveTables = Math.max(1, snap.tables.filter((t) => t.isActive).length);

    const revenueByChannel: Record<OrderChannel, number> = {
      [OrderChannel.ENTRANCE]: nonCancelledOrders
        .filter((o) => o.channel === OrderChannel.ENTRANCE)
        .reduce((acc, o) => acc + o.totalAmountMinor, 0),
      [OrderChannel.TABLE_QR]: nonCancelledOrders
        .filter((o) => o.channel === OrderChannel.TABLE_QR)
        .reduce((acc, o) => acc + o.totalAmountMinor, 0),
      [OrderChannel.WAITER]: nonCancelledOrders
        .filter((o) => o.channel === OrderChannel.WAITER)
        .reduce((acc, o) => acc + o.totalAmountMinor, 0),
      [OrderChannel.MARKETPLACE]: 0,
      [OrderChannel.MANAGER_ADJUSTMENT]: 0,
    };

    const sessionsWithOrder = snap.sessions.filter((s) => s.firstOrderAtMillis !== null).length;
    const conversion =
      snap.sessions.length > 0 ? Math.floor((sessionsWithOrder * 100) / snap.sessions.length) : null;

    const sourceAttribution =
      snap.posMode === PosIntegrationMode.STANDALONE
        ? 'Source: Platform Standalone + Sandbox M-Pesa'
        : snap.posMode === PosIntegrationMode.SANDBOX_HEALTHY
        ? 'Source: Platform + Sandbox POS + Sandbox M-Pesa'
        : 'Source: Platform (POS Degraded) + Sandbox M-Pesa';

    const median = (arr: number[]): number | null =>
      arr.length === 0 ? null : arr[Math.floor(arr.length / 2)];

    return {
      admittedGuests,
      confirmedReservations: confirmedOrPast,
      noShowCount: noShows,
      noShowRatePercent: confirmedOrPast > 0 ? Math.floor((noShows * 100) / confirmedOrPast) : null,
      totalOrders: nonCancelledOrders.length,
      deliveredOrders: deliveredOrders.length,
      totalProductRevenueMinor: productRevenue,
      totalDepositsHeldMinor: heldDeposits,
      revenuePerAdmittedGuestMinor:
        admittedGuests > 0 ? Math.floor(productRevenue / admittedGuests) : null,
      averageOrderValueMinor:
        nonCancelledOrders.length > 0
          ? Math.floor(productRevenue / nonCancelledOrders.length)
          : null,
      medianTimeToFirstOrderMinutes: median(ttfList),
      medianFulfilmentMinutes: median(fulfilList),
      purchaseConversionPercent: conversion,
      tableUtilisationPercent: Math.min(
        100,
        Math.max(0, Math.floor((activeSessions * 100) / totalActiveTables))
      ),
      openExceptionsCount: snap.exceptions.filter((e) => e.status === ExceptionStatus.OPEN).length,
      revenueByChannel,
      activeSessionsCount: activeSessions,
      totalActiveTables,
      sourceAttribution,
    };
  }
}
