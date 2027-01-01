import React, { useMemo, useState } from 'react';
import { CheckCircle2, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  EXCEPTION_TYPE_LABEL,
  ExceptionStatus,
  ORDER_CHANNEL_LABEL,
  OrderChannel,
  POS_MODES,
  POS_MODE_META,
  ReconciliationException,
  STAFF_ROLE_META,
  TABLE_CATEGORY_LABEL,
} from '../domain/models';
import { formatMoney } from '../domain/money';
import { TableFlowController } from '../hooks/useTableFlow';
import {
  EmptyStateCard,
  SandboxBannerChip,
  SectionHeader,
  StatusPill,
  formatClock,
} from '../components/SharedComponents';

export function ManagerScreen({ controller }: { controller: TableFlowController }) {
  const {
    repository,
    domainState,
    resolveException,
    setPosMode,
    toggleTableBookable,
    adjustTableMinSpend,
    toggleProductMinSpend,
    toggleProductAvailability,
    resetDemoData,
  } = controller;

  const [selectedSubTab, setSelectedSubTab] = useState(0);
  const [confirmReset, setConfirmReset] = useState(false);

  const kpis = useMemo(
    () => repository.computeManagerKpis(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      domainState.reservations,
      domainState.orders,
      domainState.sessions,
      domainState.deposits,
      domainState.exceptions,
      domainState.posMode,
      repository,
    ]
  );

  const tabs = ['KPIs', `Issues (${kpis.openExceptionsCount})`, 'Config', 'Audit'];

  const channelOrder: OrderChannel[] = [
    OrderChannel.ENTRANCE,
    OrderChannel.TABLE_QR,
    OrderChannel.WAITER,
  ];
  const maxChannelVal = Math.max(
    1,
    ...channelOrder.map((ch) => kpis.revenueByChannel[ch] ?? 0)
  );

  return (
    <div className="flex flex-col gap-5 pb-6">
      <div className="flex flex-col gap-3">
        <SectionHeader
          title="Manager Console"
          subtitle={kpis.sourceAttribution}
          trailing={<SandboxBannerChip />}
        />

        <div
          className="grid grid-cols-4 rounded-xl border border-outline-subtle bg-surface-mid p-1 gap-1"
          role="tablist"
          aria-label="Manager console tabs"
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

      {/* KPIs Tab */}
      {selectedSubTab === 0 && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5">
            <KpiCard
              label="Median Time to 1st Order"
              value={
                kpis.medianTimeToFirstOrderMinutes !== null
                  ? `${kpis.medianTimeToFirstOrderMinutes} min`
                  : 'Unavailable'
              }
              note="North-star CX metric"
              accent="text-emerald-ok"
            />
            <KpiCard
              label="Rev / Admitted Guest"
              value={
                kpis.revenuePerAdmittedGuestMinor !== null
                  ? formatMoney(kpis.revenuePerAdmittedGuestMinor)
                  : 'Unavailable'
              }
              note={`${kpis.admittedGuests} admitted guest(s)`}
              accent="text-brass"
            />
            <KpiCard
              label="Product Revenue"
              value={formatMoney(kpis.totalProductRevenueMinor)}
              note={`${kpis.totalOrders} orders (${kpis.deliveredOrders} delivered)`}
            />
            <KpiCard
              label="Deposits Held (Sep.)"
              value={formatMoney(kpis.totalDepositsHeldMinor)}
              note="Not double-counted"
              accent="text-info-slate"
            />
            <KpiCard
              label="Avg Order Value"
              value={
                kpis.averageOrderValueMinor !== null
                  ? formatMoney(kpis.averageOrderValueMinor)
                  : '—'
              }
              note={`Purchase conv: ${
                kpis.purchaseConversionPercent !== null
                  ? `${kpis.purchaseConversionPercent}%`
                  : '—'
              }`}
            />
            <KpiCard
              label="Fulfilment Median"
              value={
                kpis.medianFulfilmentMinutes !== null
                  ? `${kpis.medianFulfilmentMinutes} min`
                  : '—'
              }
              note={`No-shows: ${kpis.noShowCount} (${kpis.noShowRatePercent ?? 0}%)`}
              accent={kpis.noShowCount > 0 ? 'text-warn-amber' : 'text-emerald-ok'}
            />
          </div>

          {/* Revenue by Order Channel Bar Chart */}
          <div>
            <div className="flex flex-col gap-3 rounded-[22px] border border-outline-subtle bg-surface-low p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-ivory">Revenue by Order Channel</h3>
                <StatusPill text={`${kpis.tableUtilisationPercent}% TABLES LIVE`} tone="brass" />
              </div>

              <div className="grid grid-cols-3 gap-5 pt-1">
                {channelOrder.map((ch) => {
                  const amount = kpis.revenueByChannel[ch] ?? 0;
                  const pct = Math.max(5, Math.min(100, (amount / maxChannelVal) * 100));
                  const barColor =
                    ch === OrderChannel.TABLE_QR
                      ? 'bg-brass'
                      : ch === OrderChannel.WAITER
                      ? 'bg-terracotta'
                      : 'bg-emerald-ok';
                  return (
                    <div key={ch} className="flex flex-col items-center gap-2">
                      <div className="relative h-[112px] w-full overflow-hidden rounded-xl bg-surface-highest">
                        <div
                          className={`absolute inset-x-0 bottom-0 rounded-xl transition-all duration-300 ${barColor} ${
                            amount === 0 ? 'opacity-25' : ''
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <div className="text-center">
                        <p className="text-[11px] font-medium text-muted">
                          {ORDER_CHANNEL_LABEL[ch]}
                        </p>
                        <p className="font-mono text-xs font-semibold tabular-nums text-ivory">
                          {formatMoney(amount)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Issues / Reconciliation Exceptions Tab */}
      {selectedSubTab === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {domainState.exceptions.length === 0 ? (
            <div className="lg:col-span-2">
              <EmptyStateCard
                icon={<CheckCircle2 className="h-6 w-6" />}
                title="All reconciled!"
                subtitle="Zero payment, POS, or minimum-spend exceptions open."
              />
            </div>
          ) : (
            domainState.exceptions.map((exc) => (
              <ExceptionCard key={exc.id} exception={exc} onResolve={resolveException} />
            ))
          )}
        </div>
      )}

      {/* Config Tab */}
      {selectedSubTab === 2 && (
        <div className="flex flex-col gap-6">
          {/* POS Connector Mode */}
          <div className="flex flex-col gap-2.5 rounded-[22px] border border-outline-subtle bg-surface-low p-4">
            <div>
              <h3 className="text-base font-semibold text-ivory">POS Connector Mode</h3>
              <p className="text-xs text-muted">
                Test standalone operation, synced sandbox POS, or recoverable timeout failures.
              </p>
            </div>
            {POS_MODES.map((mode) => {
              const selected = domainState.posMode === mode;
              const meta = POS_MODE_META[mode];
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPosMode(mode)}
                  className={`flex min-h-[56px] w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-brass bg-brass-soft'
                      : 'border-outline-subtle bg-surface-mid hover:border-outline'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                      selected ? 'border-brass' : 'border-muted'
                    }`}
                  >
                    {selected && <span className="h-2.5 w-2.5 rounded-full bg-brass" />}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-semibold ${
                        selected ? 'text-brass' : 'text-ivory'
                      }`}
                    >
                      {meta.label}
                    </p>
                    <p className="text-xs text-muted">{meta.description}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Table Inventory */}
          <SectionHeader
            title="Table Inventory"
            subtitle="Toggle bookable or tune min spend"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {domainState.tables.map((tbl) => (
              <div
                key={tbl.id}
                className="flex flex-col gap-2.5 rounded-2xl border border-outline-subtle bg-surface-low p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-ivory">
                      {tbl.tableCode} · {tbl.displayName}
                    </p>
                    <p className="text-xs text-muted">
                      Max {tbl.capacityMax} · {TABLE_CATEGORY_LABEL[tbl.category]}
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={tbl.isBookable}
                    onChange={() => toggleTableBookable(tbl.id)}
                    label={`Toggle bookable for ${tbl.tableCode}`}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold tabular-nums text-brass">
                    Min spend: {formatMoney(tbl.minimumSpendMinor)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => adjustTableMinSpend(tbl.id, -50_000)}
                      aria-label={`Decrease min spend for ${tbl.tableCode} by 500 KES`}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-high text-ivory hover:bg-surface-highest cursor-pointer"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustTableMinSpend(tbl.id, 50_000)}
                      aria-label={`Increase min spend for ${tbl.tableCode} by 500 KES`}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-high text-ivory hover:bg-surface-highest cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Menu Stock & Eligibility */}
          <SectionHeader
            title="Menu Stock & Eligibility"
            subtitle="Sold-out items block checkout instantly"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {domainState.products.map((prod) => (
              <div
                key={prod.id}
                className="flex items-center justify-between gap-2 rounded-[14px] border border-outline-subtle bg-surface-low p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ivory">{prod.name}</p>
                  <p className="font-mono text-xs tabular-nums text-muted">
                    {formatMoney(prod.priceMinor)} · Min-spend:{' '}
                    {prod.qualifiesForMinSpend ? 'Yes' : 'No'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleProductMinSpend(prod.id)}
                  className={`min-h-[38px] rounded-lg border px-2.5 text-xs font-semibold shrink-0 cursor-pointer ${
                    prod.qualifiesForMinSpend
                      ? 'border-brass/60 bg-brass-soft text-brass'
                      : 'border-outline-subtle bg-surface-mid text-muted'
                  }`}
                >
                  Min$
                </button>
                <ToggleSwitch
                  checked={prod.isAvailable}
                  onChange={() => toggleProductAvailability(prod.id)}
                  label={`Toggle availability for ${prod.name}`}
                />
              </div>
            ))}
          </div>
          {/* Reset Demo Data */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-outline-subtle bg-surface-low p-4">
            <div>
              <h3 className="text-sm font-semibold text-ivory">Reset Demo Data</h3>
              <p className="text-xs text-muted">
                Restore Savanna Lounge tables, passes, orders, and ledger back to initial pilot
                state.
              </p>
            </div>
            {confirmReset ? (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[40px] rounded-lg border border-outline px-3 text-xs font-medium text-muted hover:text-ivory cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetDemoData();
                    setConfirmReset(false);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-error-rose px-3.5 text-xs font-semibold text-espresso cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Confirm Reset</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-error-rose/50 bg-error-soft px-3.5 text-xs font-semibold text-error-rose hover:bg-error-rose hover:text-espresso transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Demo Data</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Audit Tab */}
      {selectedSubTab === 3 && (
        <div className="flex flex-col gap-2.5">
          {domainState.auditLogs.map((log) => (
            <div
              key={log.id}
              className="flex flex-col gap-1 rounded-[14px] border border-outline-subtle bg-surface-low p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-brass truncate">
                  {log.action}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-muted shrink-0">
                  {formatClock(log.createdAtMillis, true)}
                </span>
              </div>
              <p className="text-xs font-semibold text-ivory">
                {STAFF_ROLE_META[log.actorRole].displayName} → {log.target}
              </p>
              <p className="text-xs text-muted">{log.reason}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  note,
  accent = 'text-ivory',
}: {
  label: string;
  value: string;
  note: string;
  accent?: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-[20px] border border-outline-subtle bg-surface-low p-3.5 min-w-0">
      <p className="truncate text-[11px] font-medium text-muted">{label}</p>
      <p className={`truncate font-mono text-lg font-bold tabular-nums ${accent}`}>{value}</p>
      <p className="truncate text-[11px] text-muted">{note}</p>
    </div>
  );
}

function ExceptionCard({
  exception,
  onResolve,
}: {
  exception: ReconciliationException;
  onResolve: (id: string, note: string) => void;
}) {
  const [note, setNote] = useState('Verified against sandbox log');
  const isOpen = exception.status === ExceptionStatus.OPEN;

  return (
    <div
      className={`flex flex-col gap-2 rounded-[22px] border bg-surface-low p-4 ${
        isOpen ? 'border-warn-amber/45' : 'border-outline-subtle'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <StatusPill
          text={EXCEPTION_TYPE_LABEL[exception.type].toUpperCase()}
          tone={isOpen ? 'amber' : 'emerald'}
        />
        {exception.amountMinor !== null && (
          <span className="font-mono text-sm font-semibold tabular-nums text-ivory">
            {formatMoney(exception.amountMinor)}
          </span>
        )}
      </div>
      <p className="text-base font-semibold text-ivory">{exception.title}</p>
      <p className="text-xs text-muted">{exception.detail}</p>
      <p className="font-mono text-[11px] text-muted">
        Ref: {exception.targetRef} · Owner: {exception.owner}
      </p>

      {isOpen ? (
        <>
          <label className="flex flex-col gap-1 text-[11px] text-muted">
            <span>Resolution note</span>
            <input
              type="text"
              value={note}
              maxLength={100}
              onChange={(e) => setNote(e.target.value)}
              className="min-h-[44px] rounded-xl border border-outline bg-surface-mid px-3 text-sm text-ivory focus:border-brass focus:outline-none"
            />
          </label>
          <button
            type="button"
            onClick={() => onResolve(exception.id, note)}
            className="min-h-[46px] w-full rounded-xl bg-brass text-sm font-semibold text-on-brass hover:bg-brass/90 cursor-pointer"
          >
            Mark Resolved (Audited)
          </button>
        </>
      ) : (
        <p className="text-[11px] font-medium text-emerald-ok">
          Resolved by {exception.resolvedBy}: {exception.resolutionNote}
        </p>
      )}
    </div>
  );
}

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
        checked
          ? 'border-brass bg-brass'
          : 'border-outline bg-surface-high'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full transition-transform ${
          checked
            ? 'translate-x-6 bg-on-brass'
            : 'translate-x-1 bg-muted'
        }`}
      />
    </button>
  );
}
