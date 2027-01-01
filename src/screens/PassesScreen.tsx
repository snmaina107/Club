import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Printer,
  QrCode,
  Receipt,
  ShieldCheck,
  UtensilsCrossed,
} from 'lucide-react';
import {
  MainDestination,
  ORDER_STATUS_META,
  Order,
  OrderStatus,
  PAYMENT_METHOD_META,
  RESERVATION_STATUS_META,
  ReservationStatus,
  SERVICE_STATION_LABEL,
} from '../domain/models';
import { formatMoney } from '../domain/money';
import { TableFlowController } from '../hooks/useTableFlow';
import { calculateVatIncluded } from '../utils/checkout';
import {
  EmptyStateCard,
  MinSpendProgressBar,
  QrPassMatrix,
  formatClock,
} from '../components/SharedComponents';
import { BillReceiptModal, TableBillModal } from '../components/TableBillModal';

const ORDER_STEPS: { label: string; statuses: OrderStatus[] }[] = [
  { label: 'Confirmed', statuses: [OrderStatus.CONFIRMED, OrderStatus.SENT_TO_POS, OrderStatus.ACCEPTED] },
  { label: 'Preparing', statuses: [OrderStatus.PREPARING] },
  { label: 'Ready', statuses: [OrderStatus.READY, OrderStatus.OUT_FOR_DELIVERY] },
  { label: 'Delivered', statuses: [OrderStatus.DELIVERED] },
];

function getOrderStepIndex(status: OrderStatus): number {
  if (status === OrderStatus.DELIVERED) return 3;
  if (status === OrderStatus.READY || status === OrderStatus.OUT_FOR_DELIVERY) return 2;
  if (status === OrderStatus.PREPARING) return 1;
  if (
    status === OrderStatus.CONFIRMED ||
    status === OrderStatus.SENT_TO_POS ||
    status === OrderStatus.ACCEPTED
  ) {
    return 0;
  }
  return -1;
}

export function PassesScreen({ controller }: { controller: TableFlowController }) {
  const {
    repository,
    domainState,
    selectDestination,
    jumpToVerifyPass,
  } = controller;

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [billModalSessionId, setBillModalSessionId] = useState<string | null>(null);

  const passes = useMemo(
    () => domainState.reservations.filter((r) => r.passToken !== null),
    [domainState.reservations]
  );

  const openSessions = useMemo(
    () => domainState.sessions.filter((s) => !s.isClosed),
    [domainState.sessions]
  );

  const billSession = billModalSessionId
    ? openSessions.find((s) => s.id === billModalSessionId) ?? null
    : null;

  const handleCopy = async (id: string, token: string) => {
    try {
      await navigator.clipboard.writeText(token);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-10 px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-ivory">
            My Passes &amp; Orders
          </h1>
          <p className="mt-1 text-sm text-muted">
            Your QR entry passes, live order progress, active table tabs, and digital receipts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => selectDestination(MainDestination.MENU)}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-brass px-4 text-xs font-semibold text-on-brass hover:bg-brass/90 cursor-pointer"
        >
          <UtensilsCrossed className="h-4 w-4" />
          <span>Order More Items</span>
        </button>
      </div>

      {/* Active Table Tabs */}
      {openSessions.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="font-display text-2xl font-semibold text-ivory">Active Table Tabs</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {openSessions.map((session) => {
              const tabTotal = repository.getOpenTabTotalMinor(session.id);
              const eligible = repository.getEligibleSpendMinor(session.id);
              return (
                <div
                  key={session.id}
                  className="flex flex-col gap-4 rounded-2xl border border-brass/35 bg-surface-low p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-xl font-semibold text-ivory">
                        {session.tableCode} · {session.tableDisplayName}
                      </h3>
                      <p className="text-xs text-muted">
                        {session.guestName} · {session.partySize} guests · Seated{' '}
                        {formatClock(session.checkedInAtMillis)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[11px] text-muted">Unpaid tab</p>
                      <p className="font-mono text-xl font-bold tabular-nums text-brass">
                        {formatMoney(tabTotal)}
                      </p>
                    </div>
                  </div>

                  {session.minimumSpendMinor > 0 && (
                    <MinSpendProgressBar
                      earnedMinor={eligible}
                      targetMinor={session.minimumSpendMinor}
                      depositPaidMinor={session.depositPaidMinor}
                    />
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setBillModalSessionId(session.id)}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-brass px-4 text-xs font-semibold text-on-brass hover:bg-brass/90 cursor-pointer"
                    >
                      <Receipt className="h-4 w-4" />
                      <span>View Bill &amp; Pay</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => selectDestination(MainDestination.MENU)}
                      className="min-h-[44px] rounded-xl border border-outline px-4 text-xs font-medium text-ivory hover:border-brass cursor-pointer"
                    >
                      Add Items
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Digital Entry Passes */}
      <section className="flex flex-col gap-4">
        <h2 className="font-display text-2xl font-semibold text-ivory">Entry Passes</h2>
        {passes.length === 0 ? (
          <EmptyStateCard
            icon={<QrCode className="h-6 w-6" />}
            title="No entry passes yet"
            subtitle="Reserve a table or grab a general entry pass to get your QR code here."
            action={
              <button
                type="button"
                onClick={() => selectDestination(MainDestination.KIOSK)}
                className="min-h-[42px] rounded-xl bg-brass px-5 text-xs font-semibold text-on-brass cursor-pointer"
              >
                Reserve a Table
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {passes.map((res) => {
              const token = res.passToken!;
              const statusMeta = RESERVATION_STATUS_META[res.status];
              const isUsed =
                res.passUsedAtMillis !== null ||
                res.status === ReservationStatus.SEATED ||
                res.status === ReservationStatus.CHECKED_IN ||
                res.status === ReservationStatus.COMPLETED;

              return (
                <article
                  key={res.id}
                  className="flex flex-col sm:flex-row gap-4 rounded-2xl border border-outline-subtle bg-surface-low p-5"
                >
                  <div className="flex flex-col items-center gap-2 shrink-0">
                    <QrPassMatrix token={token} size={116} />
                    <span
                      className={`text-xs font-medium ${
                        isUsed ? 'text-muted' : 'text-emerald-ok'
                      }`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col gap-2 min-w-0">
                    <div>
                      <p className="font-display text-lg font-semibold text-ivory">
                        {res.isGeneralAdmission ? 'General Entry' : `Table ${res.tableCode}`}
                      </p>
                      <p className="text-xs text-muted">
                        {res.guestName} · {res.partySize} guests ·{' '}
                        {formatClock(res.startAtMillis)} EAT
                      </p>
                    </div>

                    <div className="flex items-center gap-2 rounded-lg border border-outline-subtle bg-surface-mid px-3 py-1.5 self-start">
                      <span className="font-mono text-sm font-semibold tracking-wider text-brass">
                        {token}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(res.id, token)}
                        aria-label={`Copy pass code ${token}`}
                        className="text-muted hover:text-ivory cursor-pointer"
                      >
                        {copiedId === res.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-ok" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>

                    <div className="text-xs text-muted space-y-0.5 pt-1">
                      <p>
                        Deposit held:{' '}
                        <span className="font-mono tabular-nums text-ivory">
                          {formatMoney(res.depositAmountMinor)}
                        </span>
                      </p>
                      {res.minimumSpendMinor > 0 && (
                        <p>
                          Minimum spend:{' '}
                          <span className="font-mono tabular-nums text-ivory">
                            {formatMoney(res.minimumSpendMinor)}
                          </span>
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => jumpToVerifyPass(token)}
                      className="mt-auto inline-flex items-center gap-1.5 pt-2 text-xs font-medium text-muted hover:text-brass self-start cursor-pointer"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Open in Security Check</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Order History & Live Tracker */}
      <section className="flex flex-col gap-4">
        <h2 className="font-display text-2xl font-semibold text-ivory">Order Tracker &amp; Receipts</h2>
        {domainState.orders.length === 0 ? (
          <EmptyStateCard
            icon={<Clock className="h-6 w-6" />}
            title="No orders placed yet"
            subtitle="Order mocktails, coffee, or grill platters from the Menu and track preparation live here."
          />
        ) : (
          <div className="flex flex-col gap-4">
            {domainState.orders.map((order) => (
              <OrderTrackerCard
                key={order.id}
                order={order}
                taxRatePercent={domainState.branch.taxRatePercent}
                expanded={expandedOrderId === order.id}
                onToggle={() =>
                  setExpandedOrderId((prev) => (prev === order.id ? null : order.id))
                }
              />
            ))}
          </div>
        )}
      </section>

      {billSession && (
        <TableBillModal
          controller={controller}
          session={billSession}
          onClose={() => setBillModalSessionId(null)}
        />
      )}

      <BillReceiptModal controller={controller} />
    </div>
  );
}

function OrderTrackerCard({
  order,
  taxRatePercent,
  expanded,
  onToggle,
}: {
  order: Order;
  taxRatePercent: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  const stepIdx = getOrderStepIndex(order.status);
  const statusMeta = ORDER_STATUS_META[order.status];
  const vatMinor = calculateVatIncluded(order.totalAmountMinor, taxRatePercent);

  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-outline-subtle bg-surface-low p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-base font-bold text-ivory">
            {order.orderNumber} <span className="font-sans font-normal text-sm text-muted">· {order.tableCode}</span>
          </p>
          <p className="mt-0.5 text-xs text-muted">
            Placed {formatClock(order.createdAtMillis)} ·{' '}
            {order.paymentMode === 'PAY_NOW'
              ? `Paid (${
                  order.paymentMethod
                    ? PAYMENT_METHOD_META[order.paymentMethod].shortLabel
                    : 'Sandbox'
                })`
              : 'On open table tab'}
            {' · '}
            <span className="text-ivory font-medium">{statusMeta.label}</span>
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-lg font-bold tabular-nums text-brass">
            {formatMoney(order.totalAmountMinor + (order.tipMinor ?? 0))}
          </p>
          <button
            type="button"
            onClick={onToggle}
            className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ivory cursor-pointer"
          >
            <span>{expanded ? 'Hide receipt' : 'View receipt'}</span>
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* 4-Step Order Progress Bar */}
      {stepIdx >= 0 && (
        <div className="grid grid-cols-4 gap-2">
          {ORDER_STEPS.map((step, i) => {
            const done = i <= stepIdx;
            const current = i === stepIdx;
            return (
              <div key={step.label} className="flex flex-col gap-1.5">
                <div
                  className={`h-1.5 rounded-full transition-colors ${
                    done ? (i === 3 ? 'bg-emerald-ok' : 'bg-brass') : 'bg-surface-highest'
                  }`}
                />
                <span
                  className={`text-[11px] flex items-center gap-1 ${
                    current
                      ? 'font-semibold text-ivory'
                      : done
                      ? 'text-muted'
                      : 'text-muted/50'
                  }`}
                >
                  {done && i === 3 && <CheckCircle2 className="h-3 w-3 text-emerald-ok" />}
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-sm text-ivory/90">
        {order.items.map((i) => `${i.quantity}× ${i.productNameSnapshot}`).join(', ')}
      </p>

      {/* Expandable Itemised Receipt */}
      {expanded && (
        <div className="flex flex-col gap-2.5 border-t border-outline-subtle pt-4 text-xs">
          {order.items.map((item) => (
            <div key={item.id} className="flex justify-between gap-3">
              <span className="text-ivory">
                {item.quantity}× {item.productNameSnapshot}{' '}
                <span className="text-muted">({SERVICE_STATION_LABEL[item.station]})</span>
              </span>
              <span className="font-mono tabular-nums text-ivory shrink-0">
                {formatMoney(item.unitPriceSnapshotMinor * item.quantity)}
              </span>
            </div>
          ))}
          <div className="flex justify-between border-t border-outline-subtle pt-2 text-muted">
            <span>Subtotal (incl. {taxRatePercent}% VAT)</span>
            <span className="font-mono tabular-nums text-ivory">
              {formatMoney(order.totalAmountMinor)}
            </span>
          </div>
          <div className="flex justify-between text-muted">
            <span>VAT included ({taxRatePercent}%)</span>
            <span className="font-mono tabular-nums">{formatMoney(vatMinor)}</span>
          </div>
          {(order.tipMinor ?? 0) > 0 && (
            <div className="flex justify-between text-muted">
              <span>Staff tip</span>
              <span className="font-mono tabular-nums text-ivory">
                {formatMoney(order.tipMinor ?? 0)}
              </span>
            </div>
          )}
          {order.paymentRef && (
            <div className="flex justify-between text-muted">
              <span>Payment reference</span>
              <span className="font-mono text-ivory">{order.paymentRef}</span>
            </div>
          )}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-outline px-3 text-xs font-medium text-ivory hover:border-brass cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print Receipt</span>
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
