import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Info,
  Loader2,
  MapPin,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
  Smartphone,
  Store,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import {
  MainDestination,
  PAYMENT_METHOD_META,
  PaymentMethod,
  PaymentStatus,
  Reservation,
  ReservationStatus,
  SHORTFALL_POLICY_META,
  TABLE_CATEGORY_LABEL,
  TableCategory,
  VenueTable,
} from '../domain/models';
import { formatMoney } from '../domain/money';
import { TableFlowController } from '../hooks/useTableFlow';
import { getArrivalSlots, normalizeKenyanPhone } from '../utils/checkout';
import {
  BundledImage,
  EmptyStateCard,
  ModalShell,
  QrPassMatrix,
  SandboxBannerChip,
  formatClock,
  formatCountdown,
} from '../components/SharedComponents';

export function KioskScreen({ controller }: { controller: TableFlowController }) {
  const {
    repository,
    domainState,
    uiState,
    updatePartySize,
    setKioskMode,
    startTableHold,
    cancelActiveHold,
    dismissHoldSheet,
    initiateDepositPayment,
    simulateCallback,
    selectDestination,
  } = controller;

  const arrivalSlots = useMemo(() => getArrivalSlots(), []);
  const [selectedSlotId, setSelectedSlotId] = useState<string>(arrivalSlots[0]?.id ?? 'now');
  const [pendingTable, setPendingTable] = useState<VenueTable | null>(null);
  const [pendingGeneralEntry, setPendingGeneralEntry] = useState(false);

  const selectedSlot =
    arrivalSlots.find((s) => s.id === selectedSlotId) ?? arrivalSlots[0];

  const availableTables = useMemo(
    () => repository.getAvailableTables(uiState.partySize, uiState.nowMillis),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      domainState.tables,
      domainState.sessions,
      domainState.reservations,
      uiState.partySize,
      Math.floor(uiState.nowMillis / 1000),
      repository,
    ]
  );

  const activeHold: Reservation | null = uiState.activeHoldId
    ? domainState.reservations.find((r) => r.id === uiState.activeHoldId) ?? null
    : null;

  const gaFeeTotal = domainState.branch.generalAdmissionFeeMinor * uiState.partySize;

  return (
    <div className="flex flex-col">
      {/* Full-Width Atmospheric Hero */}
      <section className="relative h-[300px] sm:h-[360px] lg:h-[400px] w-full overflow-hidden border-b border-outline-subtle">
        <BundledImage
          src="/images/img_venue_hero.jpg"
          alt="Savanna Lounge terrace interior at Westlands, Nairobi"
          className="h-full w-full"
          fallbackTitle="Savanna Lounge"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-espresso via-espresso/60 to-espresso/20" />
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 pb-8 sm:pb-10">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl sm:text-5xl font-bold leading-[1.1] tracking-tight text-ivory">
              Reserve your evening at Savanna Lounge
            </h1>
            <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ivory/85">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-brass shrink-0" />
                {domainState.branch.branchName} · {domainState.branch.address}
              </span>
              <span aria-hidden="true" className="text-muted">·</span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-brass shrink-0" />
                Open {domainState.branch.operatingHours}
              </span>
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <a
                href="#tables-grid"
                className="inline-flex min-h-[44px] items-center rounded-lg bg-brass px-5 text-sm font-semibold text-on-brass hover:bg-brass/90 transition-colors"
              >
                Choose a Table
              </a>
              <button
                type="button"
                onClick={() => selectDestination(MainDestination.MENU)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-ivory/25 bg-espresso/60 px-5 text-sm font-medium text-ivory hover:border-brass hover:text-brass backdrop-blur-sm transition-colors cursor-pointer"
              >
                <UtensilsCrossed className="h-4 w-4" />
                <span>Browse Menu &amp; Order</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <div
        id="tables-grid"
        className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-4 sm:px-6 lg:px-8 pt-8"
      >
        {/* Booking Control Bar */}
        <section className="flex flex-col gap-5 rounded-2xl border border-outline-subtle bg-obsidian p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            {/* Mode Switch */}
            <div
              className="grid grid-cols-2 rounded-xl border border-outline-subtle bg-surface-low p-1 gap-1 sm:w-[320px] shrink-0"
              role="tablist"
              aria-label="Booking type"
            >
              <button
                type="button"
                role="tab"
                aria-selected={uiState.kioskMode === 0}
                onClick={() => setKioskMode(0)}
                className={`min-h-[40px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  uiState.kioskMode === 0
                    ? 'bg-brass-soft text-brass border border-brass/50'
                    : 'text-muted hover:text-ivory border border-transparent'
                }`}
              >
                Reserve Table
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={uiState.kioskMode === 1}
                onClick={() => setKioskMode(1)}
                className={`min-h-[40px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  uiState.kioskMode === 1
                    ? 'bg-brass-soft text-brass border border-brass/50'
                    : 'text-muted hover:text-ivory border border-transparent'
                }`}
              >
                General Entry
              </button>
            </div>

            {/* Guest Stepper */}
            <div className="flex items-center justify-between gap-4 sm:justify-start">
              <div className="flex items-center gap-2 text-sm text-muted">
                <Users className="h-4 w-4 text-brass" />
                <span>Party size</span>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => updatePartySize(-1)}
                  aria-label="Decrease guests"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-outline bg-surface-low text-ivory hover:border-brass cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-16 text-center font-mono text-base font-semibold tabular-nums text-ivory">
                  {uiState.partySize} {uiState.partySize === 1 ? 'guest' : 'guests'}
                </span>
                <button
                  type="button"
                  onClick={() => updatePartySize(1)}
                  aria-label="Increase guests"
                  className="flex h-10 w-10 items-center justify-center rounded-lg bg-brass text-on-brass hover:bg-brass/90 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Arrival Time Slots */}
          <div className="flex flex-col gap-2 border-t border-outline-subtle pt-4 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs font-medium text-muted shrink-0">Preferred arrival</span>
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
              {arrivalSlots.map((slot) => {
                const selected = slot.id === selectedSlotId;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setSelectedSlotId(slot.id)}
                    className={`min-h-[38px] rounded-lg border px-3.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      selected
                        ? 'border-brass bg-brass-soft text-brass'
                        : 'border-outline-subtle bg-surface-low text-muted hover:text-ivory hover:border-outline'
                    }`}
                  >
                    {slot.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Tables Grid or General Entry */}
        {uiState.kioskMode === 0 ? (
          <section className="flex flex-col gap-5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ivory">
                  Available Tables
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {availableTables.length} option{availableTables.length === 1 ? '' : 's'} for{' '}
                  {uiState.partySize} guest{uiState.partySize === 1 ? '' : 's'} · Prices in KES,
                  inclusive of {domainState.branch.taxRatePercent}% VAT
                </p>
              </div>
              <SandboxBannerChip />
            </div>

            {availableTables.length === 0 ? (
              <EmptyStateCard
                icon={<Users className="h-6 w-6" />}
                title={`No single table fits ${uiState.partySize} guests right now`}
                subtitle="Try lowering your party size, choosing General Entry, or asking our host desk to join tables."
                action={
                  <button
                    type="button"
                    onClick={() => setKioskMode(1)}
                    className="min-h-[44px] rounded-xl bg-brass px-5 text-sm font-semibold text-on-brass hover:bg-brass/90 cursor-pointer"
                  >
                    View General Entry
                  </button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {availableTables.map((table) => (
                  <TableOptionCard
                    key={table.id}
                    table={table}
                    onSelect={() => setPendingTable(table)}
                  />
                ))}
              </div>
            )}
          </section>
        ) : (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 flex flex-col gap-5 rounded-2xl border border-outline-subtle bg-surface-low p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ivory">
                    General Entry Pass
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    Walk-in lounge &amp; standing terrace access · Zero minimum spend
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-2xl font-bold tabular-nums text-brass">
                    {formatMoney(gaFeeTotal)}
                  </p>
                  <p className="text-xs text-muted">
                    {formatMoney(domainState.branch.generalAdmissionFeeMinor)} × {uiState.partySize}{' '}
                    guest{uiState.partySize === 1 ? '' : 's'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-y border-outline-subtle py-4 text-sm">
                <div>
                  <p className="text-xs text-muted">Arrival window</p>
                  <p className="mt-0.5 font-medium text-ivory">{selectedSlot?.label ?? 'Now'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted">Minimum spend</p>
                  <p className="mt-0.5 font-medium text-emerald-ok">None</p>
                </div>
                <div>
                  <p className="text-xs text-muted">Seating</p>
                  <p className="mt-0.5 font-medium text-ivory">Open lounge / bar</p>
                </div>
              </div>

              <p className="text-sm text-muted leading-relaxed">
                General entry gives you instant access to the lounge, terrace bar, and full digital
                menu ordering without committing to a reserved table minimum spend. It does not
                guarantee a seated booth.
              </p>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <SandboxBannerChip />
                <button
                  type="button"
                  onClick={() => setPendingGeneralEntry(true)}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-brass px-6 text-sm font-semibold text-on-brass hover:bg-brass/90 cursor-pointer"
                >
                  Continue to Checkout · {formatMoney(gaFeeTotal)}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-outline-subtle bg-obsidian p-5 text-sm">
              <p className="font-display text-lg font-semibold text-ivory">What to expect</p>
              <ul className="flex flex-col gap-2.5 text-muted">
                <li className="flex items-start gap-2">
                  <QrCode className="mt-0.5 h-4 w-4 shrink-0 text-brass" />
                  <span>Instant QR entry pass issued as soon as payment confirms.</span>
                </li>
                <li className="flex items-start gap-2">
                  <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-brass" />
                  <span>Order craft mocktails, grill, and coffee straight from your phone.</span>
                </li>
                <li className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brass" />
                  <span>Single-use encrypted pass protects against duplicate check-ins.</span>
                </li>
              </ul>
            </div>
          </section>
        )}

        {/* Quiet Transparency Footer Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-outline-subtle pt-8 pb-4 text-sm">
          <div>
            <p className="font-medium text-ivory">Deposits are credited back</p>
            <p className="mt-1 text-xs text-muted leading-relaxed">
              Your table deposit holds your seats and is deducted in full from your final bill.
            </p>
          </div>
          <div>
            <p className="font-medium text-ivory">Clear minimum-spend rules</p>
            <p className="mt-1 text-xs text-muted leading-relaxed">
              Every menu item shows whether it counts toward your table minimum spend before you
              order.
            </p>
          </div>
          <div>
            <p className="font-medium text-ivory">Flexible M-Pesa &amp; card checkout</p>
            <p className="mt-1 text-xs text-muted leading-relaxed">
              Pay online in sandbox mode via M-Pesa STK Push or card, or settle at the entrance
              desk.
            </p>
          </div>
        </section>
      </div>

      {/* Step 1: Review & Guest Details Modal */}
      {(pendingTable || pendingGeneralEntry) && (
        <ReviewAndHoldModal
          table={pendingTable}
          isGeneralEntry={pendingGeneralEntry}
          partySize={uiState.partySize}
          slotLabel={selectedSlot?.label ?? 'Now (Walk-in)'}
          gaFeeTotal={gaFeeTotal}
          onConfirm={(guestName, phoneE164) => {
            const res = startTableHold(
              pendingTable?.id ?? null,
              pendingGeneralEntry,
              guestName,
              phoneE164,
              selectedSlot?.startAtMillis
            );
            if (res.ok) {
              setPendingTable(null);
              setPendingGeneralEntry(false);
            }
          }}
          onDismiss={() => {
            setPendingTable(null);
            setPendingGeneralEntry(false);
          }}
        />
      )}

      {/* Steps 2 & 3: Payment & Confirmed Entry Pass Modal */}
      {activeHold && (
        <PaymentAndPassModal
          reservation={activeHold}
          nowMillis={uiState.nowMillis}
          activePaymentId={uiState.activePaymentId}
          lastCallbackEventId={uiState.lastCallbackEventId}
          onInitiatePayment={initiateDepositPayment}
          onSimulateCallback={simulateCallback}
          onCancelHold={cancelActiveHold}
          onDismiss={dismissHoldSheet}
          onBrowseMenu={() => {
            dismissHoldSheet();
            selectDestination(MainDestination.MENU);
          }}
          onViewPasses={() => {
            dismissHoldSheet();
            selectDestination(MainDestination.PASSES);
          }}
        />
      )}
    </div>
  );
}

function TableOptionCard({
  table,
  onSelect,
}: {
  table: VenueTable;
  onSelect: () => void;
}) {
  const isVip = table.category === TableCategory.VIP;
  const policyMeta = SHORTFALL_POLICY_META[table.shortfallPolicy];

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-outline-subtle bg-surface-low transition-colors hover:border-brass/50">
      {isVip ? (
        <div className="relative h-44 w-full overflow-hidden">
          <BundledImage
            src="/images/img_table_vip.jpg"
            alt={`${table.displayName} VIP booth`}
            className="h-full w-full transition-transform duration-500 group-hover:scale-[1.03]"
            fallbackTitle={table.displayName}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-surface-low via-transparent to-transparent" />
        </div>
      ) : (
        <div className="flex h-20 items-end justify-between bg-gradient-to-br from-surface-mid to-surface-low px-5 pb-3 border-b border-outline-subtle/60">
          <span className="font-mono text-sm font-semibold tracking-wider text-brass">
            {table.tableCode}
          </span>
          <span className="text-xs text-muted">{table.serviceArea}</span>
        </div>
      )}

      <div className="flex flex-1 flex-col gap-4 p-5">
        <div>
          <h3 className="font-display text-xl font-semibold text-ivory">{table.displayName}</h3>
          <p className="mt-1 text-xs text-muted">
            {TABLE_CATEGORY_LABEL[table.category]} · Up to {table.capacityMax} guests ·{' '}
            {table.reservationDurationMinutes / 60}h sitting
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-xl bg-surface-mid p-3.5">
          <div>
            <p className="text-[11px] text-muted">Minimum spend</p>
            <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-brass">
              {formatMoney(table.minimumSpendMinor)}
            </p>
          </div>
          <div className="border-l border-outline-subtle pl-3">
            <p className="text-[11px] text-muted">Deposit (credited)</p>
            <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-ivory">
              {formatMoney(table.depositAmountMinor)}
            </p>
          </div>
        </div>

        <p className="text-xs text-muted leading-relaxed">
          {policyMeta.disclosure}
        </p>

        <button
          type="button"
          onClick={onSelect}
          className="mt-auto min-h-[46px] w-full rounded-xl bg-brass text-sm font-semibold text-on-brass hover:bg-brass/90 transition-colors cursor-pointer"
        >
          Reserve {table.tableCode}
        </button>
      </div>
    </article>
  );
}

function ReviewAndHoldModal({
  table,
  isGeneralEntry,
  partySize,
  slotLabel,
  gaFeeTotal,
  onConfirm,
  onDismiss,
}: {
  table: VenueTable | null;
  isGeneralEntry: boolean;
  partySize: number;
  slotLabel: string;
  gaFeeTotal: number;
  onConfirm: (guestName: string, phoneE164: string) => void;
  onDismiss: () => void;
}) {
  const [guestName, setGuestName] = useState('');
  const [phoneInput, setPhoneInput] = useState('0712 345 678');
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const policyDisclosure = table
    ? SHORTFALL_POLICY_META[table.shortfallPolicy].disclosure
    : 'General entry grants lounge admission without a guaranteed seated table or minimum spend.';

  const handleContinue = () => {
    setError(null);
    if (!guestName.trim()) {
      setError('Please enter your name for the entry pass.');
      return;
    }
    const normalized = normalizeKenyanPhone(phoneInput);
    if (!normalized.valid) {
      setError('Enter a valid Kenyan mobile number (e.g., 0712 345 678 or +254712345678).');
      return;
    }
    if (!accepted) {
      setError('Please accept the booking terms to continue.');
      return;
    }
    onConfirm(guestName.trim(), normalized.e164);
  };

  return (
    <ModalShell onClose={onDismiss} variant="sheet" maxWidth="max-w-lg">
      <div className="flex flex-col gap-4 pr-6">
        <div>
          <h3 className="font-display text-2xl font-semibold text-ivory">
            {isGeneralEntry
              ? 'General Entry Details'
              : `Reserve ${table?.tableCode} · ${table?.displayName}`}
          </h3>
          <p className="mt-1 text-sm text-muted">
            {partySize} guest{partySize === 1 ? '' : 's'} · Arrival: {slotLabel}
          </p>
        </div>

        {/* Clear Financial Summary */}
        <div className="flex flex-col gap-2 rounded-xl border border-outline-subtle bg-surface-low p-4 text-sm">
          {!isGeneralEntry && table && (
            <>
              <div className="flex justify-between">
                <span className="text-muted">Table minimum spend target</span>
                <span className="font-mono font-semibold tabular-nums text-brass">
                  {formatMoney(table.minimumSpendMinor)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Refundable deposit due now</span>
                <span className="font-mono font-semibold tabular-nums text-ivory">
                  {formatMoney(table.depositAmountMinor)}
                </span>
              </div>
            </>
          )}
          {isGeneralEntry && (
            <div className="flex justify-between">
              <span className="text-muted">Entry fee ({partySize}× guest)</span>
              <span className="font-mono font-semibold tabular-nums text-brass">
                {formatMoney(gaFeeTotal)}
              </span>
            </div>
          )}
          <div className="mt-1 flex items-start gap-2 border-t border-outline-subtle pt-2.5 text-xs text-muted">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brass" />
            <span>{policyDisclosure}</span>
          </div>
        </div>

        <label className="flex flex-col gap-1.5 text-xs text-muted">
          <span>Full name for your entry pass</span>
          <input
            type="text"
            value={guestName}
            maxLength={40}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder="e.g., Wanjiku Kamau"
            className="min-h-[46px] rounded-xl border border-outline bg-surface-low px-3.5 text-sm text-ivory placeholder:text-muted/60 focus:border-brass focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-xs text-muted">
          <span>Mobile / M-Pesa number</span>
          <input
            type="tel"
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            placeholder="0712 345 678"
            className="min-h-[46px] rounded-xl border border-outline bg-surface-low px-3.5 font-mono text-sm text-ivory placeholder:text-muted/60 focus:border-brass focus:outline-none"
          />
        </label>

        <label className="flex items-start gap-2.5 text-xs text-ivory/90 cursor-pointer">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-brass shrink-0 cursor-pointer"
          />
          <span>
            I understand this table will be held for 5 minutes while I complete payment, and my
            deposit is credited to my final bill.
          </span>
        </label>

        {error && (
          <p className="rounded-lg bg-error-soft px-3 py-2 text-xs text-error-rose">{error}</p>
        )}

        <button
          type="button"
          onClick={handleContinue}
          className="min-h-[50px] w-full rounded-xl bg-brass text-sm font-semibold text-on-brass hover:bg-brass/90 cursor-pointer"
        >
          Hold Table &amp; Continue to Payment
        </button>
      </div>
    </ModalShell>
  );
}

function PaymentAndPassModal({
  reservation,
  nowMillis,
  activePaymentId,
  lastCallbackEventId,
  onInitiatePayment,
  onSimulateCallback,
  onCancelHold,
  onDismiss,
  onBrowseMenu,
  onViewPasses,
}: {
  reservation: Reservation;
  nowMillis: number;
  activePaymentId: string | null;
  lastCallbackEventId: string | null;
  onInitiatePayment: (method: PaymentMethod) => { id: string } | null;
  onSimulateCallback: (outcome: PaymentStatus, reuseLast?: boolean, paymentIdOverride?: string) => void;
  onCancelHold: () => void;
  onDismiss: () => void;
  onBrowseMenu: () => void;
  onViewPasses: () => void;
}) {
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>(PaymentMethod.MPESA_STK);
  const [cardLastFour, setCardLastFour] = useState('4242');
  const [processing, setProcessing] = useState(false);
  const [copied, setCopied] = useState(false);

  const isConfirmed =
    reservation.status === ReservationStatus.CONFIRMED && reservation.passToken !== null;
  const isClosed =
    reservation.status === ReservationStatus.EXPIRED ||
    reservation.status === ReservationStatus.CANCELLED;

  const handlePayNow = () => {
    setProcessing(true);
    const payment = onInitiatePayment(selectedMethod);
    if (!payment) {
      setProcessing(false);
      return;
    }
    window.setTimeout(() => {
      onSimulateCallback(PaymentStatus.SUCCEEDED, false, payment.id);
      setProcessing(false);
    }, 1400);
  };

  const handleCopyToken = async (token: string) => {
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <ModalShell onClose={() => !processing && onDismiss()} variant="sheet" maxWidth="max-w-lg">
      {isConfirmed && reservation.passToken ? (
        <div className="flex flex-col items-center gap-4 text-center pt-1">
          <CheckCircle2 className="h-11 w-11 text-emerald-ok" />
          <div>
            <h3 className="font-display text-2xl font-semibold text-ivory">
              Reservation Confirmed
            </h3>
            <p className="mt-1 text-sm text-muted">
              Present this pass to our host team on arrival at Westlands Terrace.
            </p>
          </div>

          <QrPassMatrix token={reservation.passToken} size={148} />

          <div className="flex items-center gap-2 rounded-xl border border-brass/50 bg-brass-soft px-4 py-2">
            <span className="font-mono text-base font-bold tracking-wider text-brass">
              {reservation.passToken}
            </span>
            <button
              type="button"
              onClick={() => handleCopyToken(reservation.passToken!)}
              aria-label="Copy pass code"
              className="p-1 text-brass hover:text-ivory cursor-pointer"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-ok" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>

          <div className="grid w-full grid-cols-2 gap-3 rounded-xl border border-outline-subtle bg-surface-low p-3.5 text-left text-xs">
            <div>
              <p className="text-muted">Guest</p>
              <p className="mt-0.5 font-medium text-ivory">{reservation.guestName}</p>
            </div>
            <div>
              <p className="text-muted">Assignment</p>
              <p className="mt-0.5 font-medium text-ivory">
                {reservation.isGeneralAdmission
                  ? 'General Entry'
                  : `Table ${reservation.tableCode}`}{' '}
                · {reservation.partySize} guests
              </p>
            </div>
            <div>
              <p className="text-muted">Arrival window</p>
              <p className="mt-0.5 font-mono tabular-nums text-ivory">
                {formatClock(reservation.startAtMillis)} EAT
              </p>
            </div>
            <div>
              <p className="text-muted">Deposit held (credited)</p>
              <p className="mt-0.5 font-mono font-semibold tabular-nums text-emerald-ok">
                {formatMoney(reservation.depositAmountMinor)}
              </p>
            </div>
          </div>

          <div className="flex w-full flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={onBrowseMenu}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-brass text-sm font-semibold text-on-brass hover:bg-brass/90 cursor-pointer"
            >
              <UtensilsCrossed className="h-4 w-4" />
              <span>Browse Menu &amp; Pre-Order</span>
            </button>
            <button
              type="button"
              onClick={onViewPasses}
              className="min-h-[44px] w-full rounded-xl border border-outline text-sm font-medium text-ivory hover:bg-surface-mid cursor-pointer"
            >
              View in My Passes
            </button>
          </div>
        </div>
      ) : isClosed ? (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <h3 className="font-display text-2xl font-semibold text-ivory">
            Hold Released
          </h3>
          <p className="text-sm text-muted">
            {reservation.status === ReservationStatus.EXPIRED
              ? 'Your checkout hold expired and the table is available again.'
              : 'This reservation was cancelled and no payment was collected.'}
          </p>
          <button
            type="button"
            onClick={onDismiss}
            className="mt-2 min-h-[46px] rounded-xl bg-brass px-6 text-sm font-semibold text-on-brass hover:bg-brass/90 cursor-pointer"
          >
            Choose Another Table
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-4 pr-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-2xl font-semibold text-ivory">
                Complete Payment
              </h3>
              <p className="mt-1 text-sm text-muted">
                {reservation.isGeneralAdmission
                  ? 'General Entry'
                  : `Table ${reservation.tableCode}`}{' '}
                · {reservation.partySize} guest{reservation.partySize === 1 ? '' : 's'}
              </p>
            </div>
            {reservation.holdExpiresAtMillis && (
              <div className="text-right shrink-0">
                <p className="text-[11px] text-muted">Hold expires</p>
                <p className="font-mono text-base font-bold tabular-nums text-warn-amber">
                  {formatCountdown(reservation.holdExpiresAtMillis, nowMillis)}
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-outline-subtle bg-surface-low px-4 py-3">
            <span className="text-sm text-muted">
              {reservation.isGeneralAdmission ? 'Entry fee due' : 'Deposit due (credited to bill)'}
            </span>
            <span className="font-mono text-xl font-bold tabular-nums text-brass">
              {formatMoney(reservation.depositAmountMinor)}
            </span>
          </div>

          {/* Payment Methods */}
          <div className="flex flex-col gap-2">
            {[PaymentMethod.MPESA_STK, PaymentMethod.CARD, PaymentMethod.PAY_AT_DESK].map(
              (method) => {
                const selected = selectedMethod === method;
                const meta = PAYMENT_METHOD_META[method];
                return (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setSelectedMethod(method)}
                    className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-brass bg-brass-soft'
                        : 'border-outline-subtle bg-surface-low hover:border-outline'
                    }`}
                  >
                    <span className="mt-0.5 text-brass shrink-0">
                      {method === PaymentMethod.MPESA_STK ? (
                        <Smartphone className="h-5 w-5" />
                      ) : method === PaymentMethod.CARD ? (
                        <CreditCard className="h-5 w-5" />
                      ) : (
                        <Store className="h-5 w-5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold ${selected ? 'text-brass' : 'text-ivory'}`}>
                        {meta.label}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">{meta.description}</p>
                    </div>
                  </button>
                );
              }
            )}
          </div>

          {selectedMethod === PaymentMethod.CARD && (
            <label className="flex flex-col gap-1 text-xs text-muted">
              <span>Demo card last 4 digits (no real card charged)</span>
              <input
                type="text"
                maxLength={4}
                value={cardLastFour}
                onChange={(e) => setCardLastFour(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="4242"
                className="min-h-[42px] rounded-xl border border-outline bg-surface-low px-3 font-mono text-sm text-ivory focus:border-brass focus:outline-none"
              />
            </label>
          )}

          {selectedMethod === PaymentMethod.MPESA_STK && (
            <p className="text-xs text-muted">
              A sandbox STK push prompt will be simulated for{' '}
              <span className="font-mono text-ivory">{reservation.phoneE164}</span>.
            </p>
          )}

          <SandboxBannerChip />

          <button
            type="button"
            disabled={processing}
            onClick={handlePayNow}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-brass text-sm font-semibold text-on-brass hover:bg-brass/90 disabled:opacity-60 cursor-pointer"
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>
                  {selectedMethod === PaymentMethod.MPESA_STK
                    ? 'Awaiting M-Pesa confirmation...'
                    : 'Confirming reservation...'}
                </span>
              </>
            ) : (
              <span>
                {selectedMethod === PaymentMethod.PAY_AT_DESK
                  ? 'Confirm & Pay at Desk (Demo)'
                  : `Pay ${formatMoney(reservation.depositAmountMinor)} & Get Pass`}
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={processing}
            onClick={onCancelHold}
            className="min-h-[40px] w-full rounded-xl text-xs font-medium text-muted hover:text-error-rose cursor-pointer"
          >
            Release hold &amp; go back
          </button>

          {/* Collapsed QA / Demo Scenarios */}
          <details className="rounded-xl border border-outline-subtle bg-obsidian px-3.5 py-2.5 text-xs">
            <summary className="cursor-pointer font-medium text-muted hover:text-ivory select-none">
              Test payment scenarios (demo)
            </summary>
            <div className="mt-3 flex flex-col gap-2">
              <p className="text-muted">
                Simulate edge-case payment responses to verify reconciliation and duplicate-event
                safety.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const p = activePaymentId ? { id: activePaymentId } : onInitiatePayment(selectedMethod);
                    if (p) onSimulateCallback(PaymentStatus.REQUIRES_RECONCILIATION, false, p.id);
                  }}
                  className="min-h-[36px] rounded-lg border border-warn-amber/50 bg-warn-soft px-3 text-xs font-medium text-warn-amber cursor-pointer"
                >
                  Delayed / Ambiguous
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const p = activePaymentId ? { id: activePaymentId } : onInitiatePayment(selectedMethod);
                    if (p) onSimulateCallback(PaymentStatus.FAILED, false, p.id);
                  }}
                  className="min-h-[36px] rounded-lg border border-error-rose/50 bg-error-soft px-3 text-xs font-medium text-error-rose cursor-pointer"
                >
                  Declined Payment
                </button>
                {lastCallbackEventId && (
                  <button
                    type="button"
                    onClick={() => onSimulateCallback(PaymentStatus.SUCCEEDED, true)}
                    className="min-h-[36px] rounded-lg border border-info-slate/50 bg-info-soft px-3 text-xs font-medium text-info-slate cursor-pointer"
                  >
                    Replay Duplicate Event
                  </button>
                )}
              </div>
            </div>
          </details>
        </div>
      )}
    </ModalShell>
  );
}
