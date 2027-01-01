import { DEFAULT_CURRENCY } from './money';

export enum VenueType {
  CLUB = 'CLUB',
  LOUNGE = 'LOUNGE',
  RESTAURANT = 'RESTAURANT',
}

export enum StaffRole {
  GUEST = 'GUEST',
  SECURITY = 'SECURITY',
  WAITER = 'WAITER',
  BAR_KITCHEN = 'BAR_KITCHEN',
  MANAGER = 'MANAGER',
  FINANCE = 'FINANCE',
}

export const STAFF_ROLE_META: Record<StaffRole, { displayName: string; subtitle: string }> = {
  [StaffRole.GUEST]: { displayName: 'Guest Kiosk', subtitle: 'Walk-in & Table QR' },
  [StaffRole.SECURITY]: { displayName: 'Security', subtitle: 'Entry pass check only' },
  [StaffRole.WAITER]: { displayName: 'Waiter', subtitle: 'Assisted orders & tables' },
  [StaffRole.BAR_KITCHEN]: { displayName: 'Bar / Kitchen', subtitle: 'Fulfilment queue' },
  [StaffRole.MANAGER]: { displayName: 'Manager', subtitle: 'Ops, config & KPIs' },
  [StaffRole.FINANCE]: { displayName: 'Finance', subtitle: 'Reconciliation & audit' },
};

export const STAFF_ROLES: StaffRole[] = [
  StaffRole.GUEST,
  StaffRole.SECURITY,
  StaffRole.WAITER,
  StaffRole.BAR_KITCHEN,
  StaffRole.MANAGER,
  StaffRole.FINANCE,
];

export enum TableCategory {
  STANDARD = 'STANDARD',
  PREMIUM = 'PREMIUM',
  VIP = 'VIP',
  TERRACE = 'TERRACE',
}

export const TABLE_CATEGORY_LABEL: Record<TableCategory, string> = {
  [TableCategory.STANDARD]: 'Standard',
  [TableCategory.PREMIUM]: 'Premium',
  [TableCategory.VIP]: 'VIP Booth',
  [TableCategory.TERRACE]: 'Terrace',
};

export enum DepositType {
  NONE = 'NONE',
  FIXED = 'FIXED',
  PERCENTAGE = 'PERCENTAGE',
}

export enum ShortfallPolicy {
  NO_SHORTFALL_COLLECTION = 'NO_SHORTFALL_COLLECTION',
  MANAGER_REVIEW = 'MANAGER_REVIEW',
  EXPLICIT_DIFFERENCE_CHARGE = 'EXPLICIT_DIFFERENCE_CHARGE',
  DEPOSIT_POLICY = 'DEPOSIT_POLICY',
}

export const SHORTFALL_POLICY_META: Record<ShortfallPolicy, { label: string; disclosure: string }> = {
  [ShortfallPolicy.NO_SHORTFALL_COLLECTION]: {
    label: 'No shortfall charge',
    disclosure: 'No extra fee is charged if spend is below the target; unmet amounts are logged for reporting.',
  },
  [ShortfallPolicy.MANAGER_REVIEW]: {
    label: 'Manager review',
    disclosure: 'Staff review any unmet minimum spend with you before closing. No automatic debit occurs.',
  },
  [ShortfallPolicy.EXPLICIT_DIFFERENCE_CHARGE]: {
    label: 'Agreed difference',
    disclosure: 'Any shortfall requires explicit prior agreement and permitted payment confirmation.',
  },
  [ShortfallPolicy.DEPOSIT_POLICY]: {
    label: 'Deposit terms apply',
    disclosure: 'Prepaid deposit is subject to the disclosed cancellation and no-show policy.',
  },
};

export enum ReservationStatus {
  HOLD_PENDING_PAYMENT = 'HOLD_PENDING_PAYMENT',
  PAYMENT_PENDING = 'PAYMENT_PENDING',
  CONFIRMED = 'CONFIRMED',
  CHECKED_IN = 'CHECKED_IN',
  SEATED = 'SEATED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  NO_SHOW = 'NO_SHOW',
  EXPIRED = 'EXPIRED',
  REFUND_PENDING = 'REFUND_PENDING',
  REFUNDED = 'REFUNDED',
}

export const RESERVATION_STATUS_META: Record<
  ReservationStatus,
  { label: string; isActiveHoldOrBooking: boolean }
> = {
  [ReservationStatus.HOLD_PENDING_PAYMENT]: { label: 'Hold Pending', isActiveHoldOrBooking: true },
  [ReservationStatus.PAYMENT_PENDING]: { label: 'Payment Pending', isActiveHoldOrBooking: true },
  [ReservationStatus.CONFIRMED]: { label: 'Confirmed', isActiveHoldOrBooking: true },
  [ReservationStatus.CHECKED_IN]: { label: 'Checked In', isActiveHoldOrBooking: true },
  [ReservationStatus.SEATED]: { label: 'Seated', isActiveHoldOrBooking: true },
  [ReservationStatus.COMPLETED]: { label: 'Completed', isActiveHoldOrBooking: false },
  [ReservationStatus.CANCELLED]: { label: 'Cancelled', isActiveHoldOrBooking: false },
  [ReservationStatus.NO_SHOW]: { label: 'No-Show', isActiveHoldOrBooking: false },
  [ReservationStatus.EXPIRED]: { label: 'Expired', isActiveHoldOrBooking: false },
  [ReservationStatus.REFUND_PENDING]: { label: 'Refund Pending', isActiveHoldOrBooking: false },
  [ReservationStatus.REFUNDED]: { label: 'Refunded', isActiveHoldOrBooking: false },
};

export enum OrderChannel {
  ENTRANCE = 'ENTRANCE',
  TABLE_QR = 'TABLE_QR',
  WAITER = 'WAITER',
  MARKETPLACE = 'MARKETPLACE',
  MANAGER_ADJUSTMENT = 'MANAGER_ADJUSTMENT',
}

export const ORDER_CHANNEL_LABEL: Record<OrderChannel, string> = {
  [OrderChannel.ENTRANCE]: 'Entrance',
  [OrderChannel.TABLE_QR]: 'Table QR',
  [OrderChannel.WAITER]: 'Waiter',
  [OrderChannel.MARKETPLACE]: 'Marketplace',
  [OrderChannel.MANAGER_ADJUSTMENT]: 'Adjustment',
};

export enum ServiceStation {
  MOCKTAIL_BAR = 'MOCKTAIL_BAR',
  GRILL_KITCHEN = 'GRILL_KITCHEN',
  COFFEE_BAR = 'COFFEE_BAR',
  WAITER_QUEUE = 'WAITER_QUEUE',
}

export const SERVICE_STATION_LABEL: Record<ServiceStation, string> = {
  [ServiceStation.MOCKTAIL_BAR]: 'Mocktail Bar',
  [ServiceStation.GRILL_KITCHEN]: 'Grill Kitchen',
  [ServiceStation.COFFEE_BAR]: 'Coffee Bar',
  [ServiceStation.WAITER_QUEUE]: 'Waiter Queue',
};

export enum OrderStatus {
  DRAFT = 'DRAFT',
  PENDING_PAYMENT = 'PENDING_PAYMENT',
  CONFIRMED = 'CONFIRMED',
  SENT_TO_POS = 'SENT_TO_POS',
  ACCEPTED = 'ACCEPTED',
  PREPARING = 'PREPARING',
  READY = 'READY',
  OUT_FOR_DELIVERY = 'OUT_FOR_DELIVERY',
  DELIVERED = 'DELIVERED',
  CANCEL_REQUESTED = 'CANCEL_REQUESTED',
  CANCELLED = 'CANCELLED',
  REFUND_PENDING = 'REFUND_PENDING',
  REFUNDED = 'REFUNDED',
  FAILED = 'FAILED',
}

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; isTerminal: boolean }> = {
  [OrderStatus.DRAFT]: { label: 'Draft', isTerminal: false },
  [OrderStatus.PENDING_PAYMENT]: { label: 'Pending Pay', isTerminal: false },
  [OrderStatus.CONFIRMED]: { label: 'Confirmed', isTerminal: false },
  [OrderStatus.SENT_TO_POS]: { label: 'Sent to POS', isTerminal: false },
  [OrderStatus.ACCEPTED]: { label: 'Accepted', isTerminal: false },
  [OrderStatus.PREPARING]: { label: 'Preparing', isTerminal: false },
  [OrderStatus.READY]: { label: 'Ready', isTerminal: false },
  [OrderStatus.OUT_FOR_DELIVERY]: { label: 'Out for Delivery', isTerminal: false },
  [OrderStatus.DELIVERED]: { label: 'Delivered', isTerminal: true },
  [OrderStatus.CANCEL_REQUESTED]: { label: 'Cancel Req.', isTerminal: false },
  [OrderStatus.CANCELLED]: { label: 'Cancelled', isTerminal: true },
  [OrderStatus.REFUND_PENDING]: { label: 'Refund Pending', isTerminal: false },
  [OrderStatus.REFUNDED]: { label: 'Refunded', isTerminal: true },
  [OrderStatus.FAILED]: { label: 'Failed', isTerminal: true },
};

const ALLOWED_ORDER_TRANSITIONS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  [OrderStatus.DRAFT]: [OrderStatus.PENDING_PAYMENT, OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.PENDING_PAYMENT]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED, OrderStatus.FAILED],
  [OrderStatus.CONFIRMED]: [
    OrderStatus.SENT_TO_POS,
    OrderStatus.ACCEPTED,
    OrderStatus.PREPARING,
    OrderStatus.CANCELLED,
    OrderStatus.FAILED,
  ],
  [OrderStatus.SENT_TO_POS]: [
    OrderStatus.ACCEPTED,
    OrderStatus.PREPARING,
    OrderStatus.CANCELLED,
    OrderStatus.FAILED,
  ],
  [OrderStatus.ACCEPTED]: [OrderStatus.PREPARING, OrderStatus.READY, OrderStatus.CANCELLED],
  [OrderStatus.PREPARING]: [
    OrderStatus.READY,
    OrderStatus.CANCEL_REQUESTED,
    OrderStatus.CANCELLED,
  ],
  [OrderStatus.READY]: [
    OrderStatus.OUT_FOR_DELIVERY,
    OrderStatus.DELIVERED,
    OrderStatus.CANCEL_REQUESTED,
  ],
  [OrderStatus.OUT_FOR_DELIVERY]: [OrderStatus.DELIVERED],
  [OrderStatus.DELIVERED]: [OrderStatus.REFUND_PENDING],
  [OrderStatus.CANCEL_REQUESTED]: [OrderStatus.CANCELLED, OrderStatus.PREPARING, OrderStatus.READY],
  [OrderStatus.REFUND_PENDING]: [OrderStatus.REFUNDED],
  [OrderStatus.FAILED]: [OrderStatus.CONFIRMED, OrderStatus.SENT_TO_POS, OrderStatus.CANCELLED],
};

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

export enum PaymentStatus {
  CREATED = 'CREATED',
  PENDING = 'PENDING',
  SUCCEEDED = 'SUCCEEDED',
  FAILED = 'FAILED',
  REVERSED = 'REVERSED',
  REFUND_PENDING = 'REFUND_PENDING',
  REFUNDED = 'REFUNDED',
  REQUIRES_RECONCILIATION = 'REQUIRES_RECONCILIATION',
}

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  [PaymentStatus.CREATED]: 'Created',
  [PaymentStatus.PENDING]: 'Pending',
  [PaymentStatus.SUCCEEDED]: 'Succeeded',
  [PaymentStatus.FAILED]: 'Failed',
  [PaymentStatus.REVERSED]: 'Reversed',
  [PaymentStatus.REFUND_PENDING]: 'Refund Pending',
  [PaymentStatus.REFUNDED]: 'Refunded',
  [PaymentStatus.REQUIRES_RECONCILIATION]: 'Reconciliation',
};

export enum PaymentPurpose {
  RESERVATION_DEPOSIT = 'RESERVATION_DEPOSIT',
  GENERAL_ADMISSION = 'GENERAL_ADMISSION',
  ORDER_PAYMENT = 'ORDER_PAYMENT',
  TABLE_BILL_SETTLEMENT = 'TABLE_BILL_SETTLEMENT',
}

export enum PaymentMethod {
  MPESA_STK = 'MPESA_STK',
  CARD = 'CARD',
  PAY_AT_DESK = 'PAY_AT_DESK',
}

export const PAYMENT_METHOD_META: Record<
  PaymentMethod,
  { label: string; shortLabel: string; description: string }
> = {
  [PaymentMethod.MPESA_STK]: {
    label: 'M-Pesa STK Push',
    shortLabel: 'M-Pesa',
    description: 'Receive a prompt on your phone to confirm with your M-Pesa PIN (sandbox).',
  },
  [PaymentMethod.CARD]: {
    label: 'Card (Visa / Mastercard)',
    shortLabel: 'Card',
    description: 'Demo card checkout — no real card is charged or stored.',
  },
  [PaymentMethod.PAY_AT_DESK]: {
    label: 'Pay at Entrance / Table',
    shortLabel: 'At Desk',
    description: 'Complete payment with our host or waiter before seating.',
  },
};

export enum DepositStatus {
  HELD = 'HELD',
  APPLIED_TO_BILL = 'APPLIED_TO_BILL',
  REFUNDED = 'REFUNDED',
  FORFEITED = 'FORFEITED',
}

export const DEPOSIT_STATUS_LABEL: Record<DepositStatus, string> = {
  [DepositStatus.HELD]: 'Held',
  [DepositStatus.APPLIED_TO_BILL]: 'Applied to Bill',
  [DepositStatus.REFUNDED]: 'Refunded',
  [DepositStatus.FORFEITED]: 'Forfeited',
};

export enum SpendEntryType {
  EARNED = 'EARNED',
  REVERSAL = 'REVERSAL',
  MANUAL_ADJUSTMENT = 'MANUAL_ADJUSTMENT',
}

export const SPEND_ENTRY_TYPE_LABEL: Record<SpendEntryType, string> = {
  [SpendEntryType.EARNED]: 'Earned',
  [SpendEntryType.REVERSAL]: 'Reversal',
  [SpendEntryType.MANUAL_ADJUSTMENT]: 'Adjustment',
};

export enum PosIntegrationMode {
  STANDALONE = 'STANDALONE',
  SANDBOX_HEALTHY = 'SANDBOX_HEALTHY',
  SANDBOX_TIMEOUT = 'SANDBOX_TIMEOUT',
}

export const POS_MODE_META: Record<PosIntegrationMode, { label: string; description: string }> = {
  [PosIntegrationMode.STANDALONE]: {
    label: 'Standalone Mode',
    description: 'Platform manages orders directly; no external POS linked.',
  },
  [PosIntegrationMode.SANDBOX_HEALTHY]: {
    label: 'Sandbox POS (Online)',
    description: 'Simulated authorised POS accepts orders and returns external refs.',
  },
  [PosIntegrationMode.SANDBOX_TIMEOUT]: {
    label: 'Sandbox POS (Timeout)',
    description: 'Simulates POS timeout so retry & exception recovery can be verified.',
  },
};

export const POS_MODES: PosIntegrationMode[] = [
  PosIntegrationMode.STANDALONE,
  PosIntegrationMode.SANDBOX_HEALTHY,
  PosIntegrationMode.SANDBOX_TIMEOUT,
];

export enum PosSyncStatus {
  NOT_REQUIRED = 'NOT_REQUIRED',
  PENDING = 'PENDING',
  SYNCED = 'SYNCED',
  FAILED = 'FAILED',
}

export const POS_SYNC_STATUS_LABEL: Record<PosSyncStatus, string> = {
  [PosSyncStatus.NOT_REQUIRED]: 'Standalone',
  [PosSyncStatus.PENDING]: 'Pending',
  [PosSyncStatus.SYNCED]: 'POS Synced',
  [PosSyncStatus.FAILED]: 'POS Failed',
};

export enum ExceptionStatus {
  OPEN = 'OPEN',
  RESOLVED = 'RESOLVED',
}

export enum ExceptionType {
  PAYMENT_AMBIGUOUS = 'PAYMENT_AMBIGUOUS',
  POS_FAILURE = 'POS_FAILURE',
  MIN_SPEND_SHORTFALL = 'MIN_SPEND_SHORTFALL',
  DUPLICATE_CALLBACK = 'DUPLICATE_CALLBACK',
}

export const EXCEPTION_TYPE_LABEL: Record<ExceptionType, string> = {
  [ExceptionType.PAYMENT_AMBIGUOUS]: 'Payment Reconciliation',
  [ExceptionType.POS_FAILURE]: 'POS Sync Failure',
  [ExceptionType.MIN_SPEND_SHORTFALL]: 'Min-Spend Shortfall',
  [ExceptionType.DUPLICATE_CALLBACK]: 'Duplicate Callback Blocked',
};

export interface Branch {
  id: string;
  tenantId: string;
  venueId: string;
  venueName: string;
  venueType: VenueType;
  branchName: string;
  address: string;
  operatingHours: string;
  currency: string;
  generalAdmissionEnabled: boolean;
  generalAdmissionFeeMinor: number;
  holdDurationSeconds: number;
  taxRatePercent: number;
}

export interface VenueTable {
  id: string;
  branchId: string;
  tableCode: string;
  displayName: string;
  category: TableCategory;
  capacityMin: number;
  capacityMax: number;
  minimumSpendMinor: number;
  depositType: DepositType;
  depositAmountMinor: number;
  reservationDurationMinutes: number;
  serviceArea: string;
  shortfallPolicy: ShortfallPolicy;
  isBookable: boolean;
  isActive: boolean;
}

export interface MenuCategory {
  id: string;
  name: string;
  sortOrder: number;
}

export interface MenuProduct {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  sku: string;
  priceMinor: number;
  station: ServiceStation;
  qualifiesForMinSpend: boolean;
  isAvailable: boolean;
  isVegetarian: boolean;
  featuredImageKey?:
    | 'mocktail'
    | 'platter'
    | 'coffee'
    | 'choma'
    | 'halloumi'
    | 'samosas'
    | 'mocha'
    | null;
}

export interface ReservationDeposit {
  id: string;
  reservationId: string;
  paymentId: string | null;
  amountMinor: number;
  allocatedMinor: number;
  refundedMinor: number;
  status: DepositStatus;
}

export interface Reservation {
  id: string;
  branchId: string;
  tableId: string | null;
  tableCode: string | null;
  isGeneralAdmission: boolean;
  partySize: number;
  guestName: string;
  phoneE164: string;
  status: ReservationStatus;
  minimumSpendMinor: number;
  depositAmountMinor: number;
  shortfallPolicy: ShortfallPolicy;
  startAtMillis: number;
  durationMinutes: number;
  holdExpiresAtMillis: number | null;
  passToken: string | null;
  passUsedAtMillis: number | null;
  createdAtMillis: number;
  currency: string;
}

export interface TableSession {
  id: string;
  branchId: string;
  tableId: string;
  tableCode: string;
  tableDisplayName: string;
  reservationId: string | null;
  guestName: string;
  partySize: number;
  qrToken: string;
  minimumSpendMinor: number;
  depositPaidMinor: number;
  shortfallPolicy: ShortfallPolicy;
  checkedInAtMillis: number;
  firstOrderAtMillis: number | null;
  closedAtMillis: number | null;
  isClosed: boolean;
  currency: string;
}

export interface OrderItem {
  id: string;
  productId: string;
  productNameSnapshot: string;
  unitPriceSnapshotMinor: number;
  quantity: number;
  station: ServiceStation;
  qualifiesForMinSpendSnapshot: boolean;
  refundedQuantity: number;
}

export function getOrderItemActiveQty(item: OrderItem): number {
  return Math.max(0, item.quantity - item.refundedQuantity);
}

export function getOrderItemLineTotalMinor(item: OrderItem): number {
  return item.unitPriceSnapshotMinor * item.quantity;
}

export function getOrderItemEligibleTotalMinor(item: OrderItem): number {
  return item.qualifiesForMinSpendSnapshot
    ? item.unitPriceSnapshotMinor * getOrderItemActiveQty(item)
    : 0;
}

export interface Order {
  id: string;
  orderNumber: string;
  branchId: string;
  sessionId: string;
  tableCode: string;
  channel: OrderChannel;
  status: OrderStatus;
  items: OrderItem[];
  totalAmountMinor: number;
  tipMinor?: number;
  paymentMode: 'OPEN_TAB' | 'PAY_NOW';
  paymentMethod?: PaymentMethod;
  paymentRef?: string | null;
  customerNote: string;
  idempotencyKey: string;
  posSyncStatus: PosSyncStatus;
  externalPosRef: string | null;
  createdAtMillis: number;
  acceptedAtMillis: number | null;
  deliveredAtMillis: number | null;
  lastError: string | null;
  currency: string;
}

export interface SpendLedgerEntry {
  id: string;
  sessionId: string;
  orderItemId: string | null;
  amountMinor: number;
  type: SpendEntryType;
  reason: string;
  actor: string;
  createdAtMillis: number;
  reversalOfEntryId?: string | null;
  currency: string;
}

export interface PaymentRecord {
  id: string;
  provider: string;
  method?: PaymentMethod;
  purpose: PaymentPurpose;
  targetId: string;
  amountMinor: number;
  tipMinor?: number;
  phoneE164: string;
  status: PaymentStatus;
  providerRef: string;
  idempotencyKey: string;
  isSandbox: boolean;
  createdAtMillis: number;
  updatedAtMillis: number;
  currency: string;
}

export interface PaymentEvent {
  id: string;
  paymentId: string;
  providerEventId: string;
  eventType: string;
  validationResult: string;
  receivedAtMillis: number;
}

export interface ReconciliationException {
  id: string;
  type: ExceptionType;
  title: string;
  detail: string;
  targetRef: string;
  amountMinor: number | null;
  owner: string;
  status: ExceptionStatus;
  createdAtMillis: number;
  resolutionNote?: string | null;
  resolvedBy?: string | null;
  resolvedAtMillis?: number | null;
}

export interface AuditLogEntry {
  id: string;
  actorRole: StaffRole;
  action: string;
  target: string;
  reason: string;
  createdAtMillis: number;
}

export interface EntryPassVerificationResult {
  isValid: boolean;
  statusLabel: string;
  message: string;
  partySize?: number | null;
  tableCode?: string | null;
  isGeneralAdmission?: boolean;
  reservationId?: string | null;
  guestLabel?: string | null;
  windowText?: string | null;
  alreadyUsed?: boolean;
}

export interface ManagerKpis {
  admittedGuests: number;
  confirmedReservations: number;
  noShowCount: number;
  noShowRatePercent: number | null;
  totalOrders: number;
  deliveredOrders: number;
  totalProductRevenueMinor: number;
  totalDepositsHeldMinor: number;
  revenuePerAdmittedGuestMinor: number | null;
  averageOrderValueMinor: number | null;
  medianTimeToFirstOrderMinutes: number | null;
  medianFulfilmentMinutes: number | null;
  purchaseConversionPercent: number | null;
  tableUtilisationPercent: number;
  openExceptionsCount: number;
  revenueByChannel: Record<OrderChannel, number>;
  activeSessionsCount: number;
  totalActiveTables: number;
  sourceAttribution: string;
}

export interface AssistanceRequest {
  id: string;
  tableCode: string;
  message: string;
  createdAtMillis: number;
  acknowledged: boolean;
}

export enum MainDestination {
  KIOSK = 'KIOSK',
  MENU = 'MENU',
  PASSES = 'PASSES',
  STAFF = 'STAFF',
}

export const MAIN_DESTINATIONS: MainDestination[] = [
  MainDestination.KIOSK,
  MainDestination.MENU,
  MainDestination.PASSES,
  MainDestination.STAFF,
];

export const MAIN_DESTINATION_LABEL: Record<MainDestination, string> = {
  [MainDestination.KIOSK]: 'Tables',
  [MainDestination.MENU]: 'Menu',
  [MainDestination.PASSES]: 'My Passes',
  [MainDestination.STAFF]: 'Staff Console',
};

export interface HospitalityState {
  branch: Branch;
  tables: VenueTable[];
  categories: MenuCategory[];
  products: MenuProduct[];
  reservations: Reservation[];
  deposits: ReservationDeposit[];
  sessions: TableSession[];
  orders: Order[];
  spendLedger: SpendLedgerEntry[];
  payments: PaymentRecord[];
  paymentEvents: PaymentEvent[];
  exceptions: ReconciliationException[];
  auditLogs: AuditLogEntry[];
  assistanceRequests: AssistanceRequest[];
  posMode: PosIntegrationMode;
  menuLastUpdatedMillis: number;
}

export type RepoResult<T> =
  | { ok: true; value: T }
  | { ok: false; message: string };

export const CURRENCY_DEFAULT = DEFAULT_CURRENCY;
