import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  BellRing,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Lock,
  QrCode,
  ShieldCheck,
  Utensils,
} from 'lucide-react';
import {
  ORDER_CHANNEL_LABEL,
  ORDER_STATUS_META,
  Order,
  OrderStatus,
  POS_MODE_META,
  PosIntegrationMode,
  PosSyncStatus,
  SERVICE_STATION_LABEL,
  SPEND_ENTRY_TYPE_LABEL,
  STAFF_ROLE_META,
  ServiceStation,
  SpendLedgerEntry,
  StaffRole,
  TableSession,
} from '../domain/models';
import { formatMoney } from '../domain/money';
import { TableFlowController } from '../hooks/useTableFlow';
import {
  EmptyStateCard,
  MinSpendProgressBar,
  ModalShell,
  PillTone,
  SectionHeader,
  StatusPill,
  formatClock,
  formatElapsed,
} from '../components/SharedComponents';

export function StaffOpsScreen({ controller }: { controller: TableFlowController }) {
  const {
    repository,
    domainState,
    uiState,
    updatePassInput,
    verifyEntryPass,
    advanceOrder,
    retryOrderPos,
    postManualSpendAdjustment,
    closeSession,
    acknowledgeAssistance,
  } = controller;

  const [selectedSubTab, setSelectedSubTab] = useState<number>(() =>
    uiState.activeRole === StaffRole.SECURITY ? 1 : 0
  );
  const [stationFilter, setStationFilter] = useState<ServiceStation | null>(null);
  const [ledgerSessionId, setLedgerSessionId] = useState<string | null>(null);

  useEffect(() => {
    if (uiState.activeRole === StaffRole.SECURITY) setSelectedSubTab(1);
    else if (uiState.activeRole === StaffRole.BAR_KITCHEN) setSelectedSubTab(0);
  }, [uiState.activeRole]);

  const openAssistance = useMemo(
    () => domainState.assistanceRequests.filter((r) => !r.acknowledged),
    [domainState.assistanceRequests]
  );

  const openOrdersCount = domainState.orders.filter(
    (o) => !ORDER_STATUS_META[o.status].isTerminal
  ).length;
  const openSessionsCount = domainState.sessions.filter((s) => !s.isClosed).length;

  const ledgerSession = ledgerSessionId
    ? domainState.sessions.find((s) => s.id === ledgerSessionId) ?? null
    : null;

  const tabs = [
    `Orders (${openOrdersCount})`,
    'Entry Check',
    `Tables (${openSessionsCount})`,
  ];

  const posIsDegraded = domainState.posMode === PosIntegrationMode.SANDBOX_TIMEOUT;
  const roleMeta = STAFF_ROLE_META[uiState.activeRole];

  return (
    <div className="flex flex-col gap-5 pb-6">
      <div className="flex flex-col gap-3">
        <SectionHeader
          title="Venue Operations"
          subtitle={`Active role: ${roleMeta.displayName} · ${roleMeta.subtitle}`}
          trailing={
            <StatusPill
              text={POS_MODE_META[domainState.posMode].label}
              tone={posIsDegraded ? 'rose' : 'info'}
            />
          }
        />

        <div
          className="grid grid-cols-3 rounded-xl border border-outline-subtle bg-surface-mid p-1 gap-1"
          role="tablist"
          aria-label="Operations view"
        >
          {tabs.map((label, idx) => {
            const selected = selectedSubTab === idx;
            return (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setSelectedSubTab(idx)}
                className={`min-h-[44px] rounded-lg px-2 text-xs font-semibold whitespace-nowrap truncate transition-colors cursor-pointer ${
                  selected
                    ? 'bg-brass-soft text-brass border border-brass/50'
                    : 'text-muted hover:text-ivory border border-transparent'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Waiter Assistance Banner */}
      {openAssistance.length > 0 && uiState.activeRole !== StaffRole.SECURITY && (
        <div className="flex flex-col gap-2">
          {openAssistance.map((req) => (
            <div
              key={req.id}
              className="flex items-center justify-between gap-3 rounded-[14px] border border-terracotta/50 bg-terracotta-soft p-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <BellRing className="h-5 w-5 shrink-0 text-terracotta" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ivory">Call from {req.tableCode}</p>
                  <p className="truncate text-xs text-muted">{req.message}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => acknowledgeAssistance(req.id)}
                className="min-h-[40px] rounded-lg px-3 text-sm font-semibold text-brass hover:bg-brass-soft/40 cursor-pointer shrink-0"
              >
                Ack
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Orders Tab */}
      {selectedSubTab === 0 && (
        <>
          {uiState.activeRole === StaffRole.SECURITY ? (
            <EmptyStateCard
              icon={<Lock className="h-6 w-6" />}
              title="Restricted for Security Role"
              subtitle="Security staff only verify entry passes and cannot view full order or sales queues (PRD Section 3.1)."
            />
          ) : (
            <>
              <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
                <button
                  type="button"
                  onClick={() => setStationFilter(null)}
                  className={`min-h-[40px] rounded-xl border px-3 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    stationFilter === null
                      ? 'border-brass/60 bg-brass-soft text-brass'
                      : 'border-outline-subtle bg-surface-mid text-muted hover:text-ivory'
                  }`}
                >
                  All Stations
                </button>
                {[
                  ServiceStation.MOCKTAIL_BAR,
                  ServiceStation.GRILL_KITCHEN,
                  ServiceStation.COFFEE_BAR,
                ].map((st) => {
                  const selected = stationFilter === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStationFilter(st)}
                      className={`min-h-[40px] rounded-xl border px-3 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                        selected
                          ? 'border-brass/60 bg-brass-soft text-brass'
                          : 'border-outline-subtle bg-surface-mid text-muted hover:text-ivory'
                      }`}
                    >
                      {SERVICE_STATION_LABEL[st]}
                    </button>
                  );
                })}
              </div>

              {(() => {
                const ordersToShow = domainState.orders.filter(
                  (ord) =>
                    stationFilter === null || ord.items.some((i) => i.station === stationFilter)
                );
                if (ordersToShow.length === 0) {
                  return (
                    <EmptyStateCard
                      icon={<ClipboardList className="h-6 w-6" />}
                      title="No tickets in this queue"
                      subtitle="Submit a Table QR or Waiter order from the Menu tab."
                    />
                  );
                }
                return (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {ordersToShow.map((order) => (
                      <OrderQueueCard
                        key={order.id}
                        order={order}
                        nowMillis={uiState.nowMillis}
                        activeRole={uiState.activeRole}
                        onAdvance={(target, reason) => advanceOrder(order.id, target, reason)}
                        onRetryPos={() => retryOrderPos(order.id)}
                      />
                    ))}
                  </div>
                );
              })()}
            </>
          )}
        </>
      )}

      {/* Entry Check Tab */}
      {selectedSubTab === 1 && (
        <div className="flex flex-col gap-4 max-w-2xl">
          <div className="flex flex-col gap-3 rounded-[22px] border border-outline-subtle bg-surface-low p-4">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brass" />
              <div>
                <h3 className="text-lg font-bold text-ivory">Pass Verification</h3>
                <p className="text-xs text-muted">
                  One-time atomic check · Privacy-minimised view (no sales/card history)
                </p>
              </div>
            </div>

            <label className="flex flex-col gap-1 text-xs text-muted">
              <span>Enter pass code (e.g., TF-491M-TERR)</span>
              <input
                type="text"
                value={uiState.passInputToken}
                onChange={(e) => updatePassInput(e.target.value)}
                placeholder="TF-XXXX-XXXX"
                className="min-h-[48px] rounded-xl border border-outline bg-surface-mid px-3 font-mono text-sm uppercase tracking-wider text-ivory placeholder:text-muted/50 focus:border-brass focus:outline-none"
              />
            </label>

            <button
              type="button"
              onClick={() => verifyEntryPass()}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-brass text-sm font-semibold text-on-brass hover:bg-brass/90 cursor-pointer"
            >
              <QrCode className="h-4 w-4" />
              <span>Verify &amp; Admit Group</span>
            </button>

            {(() => {
              const candidates = domainState.reservations.filter((r) => r.passToken !== null);
              if (candidates.length === 0) return null;
              return (
                <div className="flex flex-col gap-2 pt-1">
                  <p className="text-[11px] font-medium text-muted">
                    Quick-select pass to test check-in &amp; replay guard:
                  </p>
                  <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
                    {candidates.map((res) => {
                      const token = res.passToken!;
                      const selected = uiState.passInputToken === token;
                      const used = res.passUsedAtMillis !== null;
                      return (
                        <button
                          key={res.id}
                          type="button"
                          onClick={() => updatePassInput(token)}
                          className={`min-h-[40px] rounded-xl border px-3 font-mono text-[11px] whitespace-nowrap shrink-0 cursor-pointer ${
                            selected
                              ? 'border-brass bg-brass-soft text-brass'
                              : 'border-outline-subtle bg-surface-mid text-ivory/90 hover:border-outline'
                          }`}
                        >
                          {token} ({used ? 'USED' : 'READY'})
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>

          {uiState.lastPassVerification && (
            <div
              className={`flex flex-col gap-1.5 rounded-[22px] border p-4.5 ${
                uiState.lastPassVerification.isValid
                  ? 'border-emerald-ok/60 bg-emerald-soft'
                  : uiState.lastPassVerification.alreadyUsed
                  ? 'border-warn-amber/60 bg-warn-soft'
                  : 'border-error-rose/60 bg-error-soft'
              }`}
            >
              <div className="flex items-center gap-2">
                {uiState.lastPassVerification.isValid ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-ok" />
                ) : (
                  <Ban
                    className={`h-5 w-5 ${
                      uiState.lastPassVerification.alreadyUsed
                        ? 'text-warn-amber'
                        : 'text-error-rose'
                    }`}
                  />
                )}
                <p
                  className={`text-lg font-bold ${
                    uiState.lastPassVerification.isValid
                      ? 'text-emerald-ok'
                      : uiState.lastPassVerification.alreadyUsed
                      ? 'text-warn-amber'
                      : 'text-error-rose'
                  }`}
                >
                  {uiState.lastPassVerification.statusLabel}
                </p>
              </div>
              <p className="text-sm text-ivory">{uiState.lastPassVerification.message}</p>
              {uiState.lastPassVerification.partySize != null && (
                <p className="font-mono text-xs text-ivory/90">
                  Guest: {uiState.lastPassVerification.guestLabel} · Party:{' '}
                  {uiState.lastPassVerification.partySize} ·{' '}
                  {uiState.lastPassVerification.isGeneralAdmission
                    ? 'General Admission'
                    : `Table ${uiState.lastPassVerification.tableCode}`}
                </p>
              )}
              {uiState.lastPassVerification.windowText && (
                <p className="text-[11px] text-muted">
                  Window: {uiState.lastPassVerification.windowText} EAT
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Tables / Sessions Tab */}
      {selectedSubTab === 2 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {domainState.sessions.length === 0 ? (
            <div className="lg:col-span-2">
              <EmptyStateCard
                icon={<Utensils className="h-6 w-6" />}
                title="No table sessions yet"
                subtitle="Verify a confirmed pass in Entry Check to open a session."
              />
            </div>
          ) : (
            domainState.sessions.map((session) => {
              const earned = repository.getEligibleSpendMinor(session.id);
              const openTab = repository.getOpenTabTotalMinor(session.id);
              return (
                <div
                  key={session.id}
                  className={`flex flex-col gap-3 rounded-[22px] border bg-surface-low p-4 ${
                    session.isClosed ? 'border-outline-subtle' : 'border-brass/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-base font-semibold text-ivory">
                        {session.tableCode} · {session.tableDisplayName}
                      </p>
                      <p className="font-mono text-xs tabular-nums text-muted">
                        {session.guestName} (×{session.partySize}) · Seated{' '}
                        {formatElapsed(session.checkedInAtMillis, uiState.nowMillis)} ago
                        {openTab > 0 ? ` · Tab ${formatMoney(openTab)}` : ''}
                      </p>
                    </div>
                    <StatusPill
                      text={session.isClosed ? 'CLOSED' : 'ACTIVE'}
                      tone={session.isClosed ? 'neutral' : 'emerald'}
                    />
                  </div>

                  <MinSpendProgressBar
                    earnedMinor={earned}
                    targetMinor={session.minimumSpendMinor}
                    depositPaidMinor={session.depositPaidMinor}
                  />

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setLedgerSessionId(session.id)}
                      className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-outline text-xs font-semibold text-ivory hover:bg-surface-mid cursor-pointer"
                    >
                      <BookOpen className="h-4 w-4" />
                      <span>Spend Ledger</span>
                    </button>
                    {!session.isClosed && (
                      <button
                        type="button"
                        onClick={() => closeSession(session.id)}
                        className="min-h-[46px] flex-1 rounded-xl bg-surface-highest text-xs font-semibold text-ivory hover:bg-outline cursor-pointer"
                      >
                        Close &amp; Reconcile
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {ledgerSession && (
        <SpendLedgerSheet
          session={ledgerSession}
          entries={domainState.spendLedger.filter((e) => e.sessionId === ledgerSession.id)}
          earnedMinor={repository.getEligibleSpendMinor(ledgerSession.id)}
          canAdjust={
            uiState.activeRole === StaffRole.MANAGER ||
            uiState.activeRole === StaffRole.FINANCE
          }
          onPostAdjustment={(deltaMinor, reason) =>
            postManualSpendAdjustment(ledgerSession.id, deltaMinor, reason)
          }
          onDismiss={() => setLedgerSessionId(null)}
        />
      )}
    </div>
  );
}

function OrderQueueCard({
  order,
  nowMillis,
  activeRole,
  onAdvance,
  onRetryPos,
}: {
  order: Order;
  nowMillis: number;
  activeRole: StaffRole;
  onAdvance: (target: OrderStatus, reason: string) => void;
  onRetryPos: () => void;
}) {
  const meta = ORDER_STATUS_META[order.status];
  const elapsedMin = Math.floor((nowMillis - order.createdAtMillis) / 60_000);
  const isDelayed = !meta.isTerminal && elapsedMin >= 10;

  const tone: PillTone =
    order.status === OrderStatus.DELIVERED
      ? 'emerald'
      : order.status === OrderStatus.FAILED ||
        order.status === OrderStatus.CANCELLED ||
        order.status === OrderStatus.REFUNDED
      ? 'rose'
      : order.status === OrderStatus.READY
      ? 'brass'
      : isDelayed
      ? 'amber'
      : 'info';

  return (
    <div
      className={`flex flex-col gap-2.5 rounded-[22px] border bg-surface-low p-4 ${
        isDelayed ? 'border-warn-amber/60' : 'border-outline-subtle'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-base font-semibold text-ivory">
            {order.orderNumber}
          </span>
          <StatusPill text={order.tableCode} tone="brass" />
          <StatusPill text={ORDER_CHANNEL_LABEL[order.channel].toUpperCase()} tone="neutral" />
        </div>
        <span
          className={`font-mono text-sm font-semibold tabular-nums ${
            isDelayed ? 'text-warn-amber' : 'text-muted'
          }`}
        >
          {formatElapsed(order.createdAtMillis, nowMillis)}
        </span>
      </div>

      <div className="flex flex-col gap-1">
        {order.items.map((item) => (
          <div key={item.id} className="flex items-center justify-between gap-2 text-sm">
            <span className="text-ivory">
              {item.quantity}× {item.productNameSnapshot}
            </span>
            <span className="text-[11px] text-muted shrink-0">
              {SERVICE_STATION_LABEL[item.station]}
            </span>
          </div>
        ))}
      </div>

      {order.customerNote && (
        <div className="rounded-[10px] bg-surface-mid px-2.5 py-1.5 text-xs text-brass">
          Note: {order.customerNote}
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusPill text={meta.label.toUpperCase()} tone={tone} />
          {order.posSyncStatus === PosSyncStatus.FAILED ? (
            <StatusPill text="POS FAILED" tone="rose" />
          ) : (
            order.externalPosRef && <StatusPill text={order.externalPosRef} tone="emerald" />
          )}
        </div>
        <span className="font-mono text-sm font-semibold tabular-nums text-ivory">
          {formatMoney(order.totalAmountMinor)}
        </span>
      </div>

      {order.lastError && <p className="text-xs text-error-rose">{order.lastError}</p>}

      {(order.status === OrderStatus.CONFIRMED || order.status === OrderStatus.SENT_TO_POS) && (
        <button
          type="button"
          onClick={() => onAdvance(OrderStatus.PREPARING, 'Kitchen/Bar started preparing.')}
          className="min-h-[46px] w-full rounded-xl bg-brass text-sm font-semibold text-on-brass hover:bg-brass/90 cursor-pointer"
        >
          Start Preparing
        </button>
      )}
      {(order.status === OrderStatus.ACCEPTED || order.status === OrderStatus.PREPARING) && (
        <button
          type="button"
          onClick={() => onAdvance(OrderStatus.READY, 'Ready for pickup.')}
          className="min-h-[46px] w-full rounded-xl bg-brass text-sm font-semibold text-on-brass hover:bg-brass/90 cursor-pointer"
        >
          Mark Ready
        </button>
      )}
      {(order.status === OrderStatus.READY || order.status === OrderStatus.OUT_FOR_DELIVERY) && (
        <button
          type="button"
          onClick={() =>
            onAdvance(OrderStatus.DELIVERED, 'Confirmed table delivery; spend ledger updated.')
          }
          className="min-h-[46px] w-full rounded-xl bg-emerald-ok text-sm font-semibold text-espresso hover:bg-emerald-ok/90 cursor-pointer"
        >
          Confirm Delivered
        </button>
      )}
      {order.status === OrderStatus.FAILED && (
        <button
          type="button"
          onClick={onRetryPos}
          className="min-h-[46px] w-full rounded-xl bg-terracotta text-sm font-semibold text-on-terracotta hover:bg-terracotta/90 cursor-pointer"
        >
          Retry POS Sync
        </button>
      )}
      {order.status === OrderStatus.DELIVERED &&
        (activeRole === StaffRole.MANAGER || activeRole === StaffRole.FINANCE) && (
          <button
            type="button"
            onClick={() => onAdvance(OrderStatus.REFUND_PENDING, 'Manager refund reversal')}
            className="min-h-[46px] w-full rounded-xl border border-error-rose/50 text-sm font-semibold text-error-rose hover:bg-error-soft/40 cursor-pointer"
          >
            Refund &amp; Reverse Ledger
          </button>
        )}
    </div>
  );
}

function SpendLedgerSheet({
  session,
  entries,
  earnedMinor,
  canAdjust,
  onPostAdjustment,
  onDismiss,
}: {
  session: TableSession;
  entries: SpendLedgerEntry[];
  earnedMinor: number;
  canAdjust: boolean;
  onPostAdjustment: (amountMinor: number, reason: string) => void;
  onDismiss: () => void;
}) {
  const [adjAmountText, setAdjAmountText] = useState('500');
  const [adjReason, setAdjReason] = useState('');

  const parsedMajor = Number.parseInt(adjAmountText, 10);
  const canSubmit = adjReason.trim().length >= 4 && !Number.isNaN(parsedMajor) && parsedMajor !== 0;

  return (
    <ModalShell onClose={onDismiss} variant="sheet">
      <div className="flex flex-col gap-3">
        <h3 className="font-display text-[22px] font-semibold text-ivory">
          Append-Only Spend Ledger · {session.tableCode}
        </h3>
        <MinSpendProgressBar
          earnedMinor={earnedMinor}
          targetMinor={session.minimumSpendMinor}
          depositPaidMinor={session.depositPaidMinor}
        />

        <hr className="border-outline-subtle" />

        {entries.length === 0 ? (
          <p className="text-xs text-muted">
            No qualifying delivered items yet. Only delivered eligible items post to this ledger.
          </p>
        ) : (
          <div className="flex flex-col gap-2.5 max-h-60 overflow-y-auto pr-1">
            {entries.map((entry) => {
              const positive = entry.amountMinor >= 0;
              return (
                <div key={entry.id} className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-ivory">{entry.reason}</p>
                    <p className="text-[11px] text-muted">
                      {SPEND_ENTRY_TYPE_LABEL[entry.type]} · {entry.actor} ·{' '}
                      {formatClock(entry.createdAtMillis)}
                    </p>
                  </div>
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                      positive ? 'text-emerald-ok' : 'text-error-rose'
                    }`}
                  >
                    {positive ? '+' : ''}
                    {formatMoney(entry.amountMinor)}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {canAdjust && (
          <>
            <hr className="border-outline-subtle" />
            <p className="text-sm font-semibold text-brass">
              Manager / Finance Adjustment (Audited)
            </p>
            <div className="flex gap-2">
              <label className="flex w-28 flex-col gap-1 text-[11px] text-muted">
                <span>KES</span>
                <input
                  type="text"
                  value={adjAmountText}
                  onChange={(e) =>
                    setAdjAmountText(e.target.value.replace(/[^0-9-]/g, '').slice(0, 7))
                  }
                  className="min-h-[44px] rounded-xl border border-outline bg-surface-low px-2.5 font-mono text-sm text-ivory focus:border-brass focus:outline-none"
                />
              </label>
              <label className="flex flex-1 flex-col gap-1 text-[11px] text-muted">
                <span>Audit reason (required)</span>
                <input
                  type="text"
                  value={adjReason}
                  maxLength={80}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="e.g., Complimentary service credit"
                  className="min-h-[44px] rounded-xl border border-outline bg-surface-low px-3 text-sm text-ivory placeholder:text-muted/50 focus:border-brass focus:outline-none"
                />
              </label>
            </div>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => {
                if (canSubmit) {
                  onPostAdjustment(parsedMajor * 100, adjReason);
                  setAdjReason('');
                }
              }}
              className="min-h-[48px] w-full rounded-xl bg-brass text-sm font-semibold text-on-brass hover:bg-brass/90 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Post Adjustment Entry
            </button>
          </>
        )}
      </div>
    </ModalShell>
  );
}
