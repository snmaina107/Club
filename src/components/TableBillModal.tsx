import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Info,
  Loader2,
  Printer,
  Smartphone,
} from 'lucide-react';
import {
  OrderStatus,
  PAYMENT_METHOD_META,
  PaymentMethod,
  TableSession,
} from '../domain/models';
import { formatMoney } from '../domain/money';
import { TableFlowController } from '../hooks/useTableFlow';
import { calculateVatIncluded, normalizeKenyanPhone } from '../utils/checkout';
import { MinSpendProgressBar, ModalShell, SandboxBannerChip, formatClock } from './SharedComponents';

const TIP_PRESETS = [0, 5, 10, 15];

export function TableBillModal({
  controller,
  session,
  onClose,
}: {
  controller: TableFlowController;
  session: TableSession;
  onClose: () => void;
}) {
  const { repository, domainState, settleTableBill } = controller;
  const [method, setMethod] = useState<PaymentMethod>(PaymentMethod.MPESA_STK);
  const [tipPercent, setTipPercent] = useState<number>(10);
  const [phoneInput, setPhoneInput] = useState('0712 345 678');
  const [cardLastFour, setCardLastFour] = useState('4242');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openOrders = useMemo(
    () =>
      domainState.orders.filter(
        (o) =>
          o.sessionId === session.id &&
          o.paymentMode === 'OPEN_TAB' &&
          o.status !== OrderStatus.CANCELLED &&
          o.status !== OrderStatus.REFUNDED
      ),
    [domainState.orders, session.id]
  );

  const totalTabMinor = openOrders.reduce((acc, o) => acc + o.totalAmountMinor, 0);
  const depositCreditMinor = Math.min(session.depositPaidMinor, totalTabMinor);
  const afterDepositMinor = Math.max(0, totalTabMinor - depositCreditMinor);
  const tipMinor = Math.round((totalTabMinor * tipPercent) / 100);
  const netDueMinor = afterDepositMinor + tipMinor;
  const vatIncludedMinor = calculateVatIncluded(totalTabMinor, domainState.branch.taxRatePercent);
  const eligibleMinor = repository.getEligibleSpendMinor(session.id);

  const handlePay = () => {
    setError(null);
    let phoneE164 = '+254700000000';
    if (method === PaymentMethod.MPESA_STK) {
      const normalized = normalizeKenyanPhone(phoneInput);
      if (!normalized.valid) {
        setError('Enter a valid Kenyan M-Pesa number (e.g., 0712 345 678).');
        return;
      }
      phoneE164 = normalized.e164;
    } else if (method === PaymentMethod.CARD && cardLastFour.replace(/\D/g, '').length < 4) {
      setError('Enter any 4 demo digits to complete sandbox card payment.');
      return;
    }

    setProcessing(true);
    window.setTimeout(() => {
      const res = settleTableBill({
        sessionId: session.id,
        method,
        tipMinor,
        phoneE164,
      });
      setProcessing(false);
      if (res) {
        onClose();
      }
    }, 1300);
  };

  return (
    <ModalShell onClose={() => !processing && onClose()} variant="sheet" maxWidth="max-w-lg">
      <div className="flex flex-col gap-4 pr-6">
        <div>
          <h3 className="font-display text-2xl font-semibold text-ivory">
            Bill Summary · {session.tableCode}
          </h3>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-muted">
            <span>{session.tableDisplayName}</span>
            <span>·</span>
            <SandboxBannerChip />
          </div>
        </div>

        {session.minimumSpendMinor > 0 && (
          <div className="rounded-xl border border-outline-subtle bg-surface-low p-3.5">
            <MinSpendProgressBar
              earnedMinor={eligibleMinor}
              targetMinor={session.minimumSpendMinor}
              depositPaidMinor={session.depositPaidMinor}
            />
          </div>
        )}

        {/* Open Tab Orders */}
        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium text-muted">Unpaid table tab orders</p>
          {openOrders.length === 0 ? (
            <p className="rounded-xl border border-outline-subtle bg-surface-low px-4 py-3 text-sm text-muted">
              No unpaid orders on this tab yet. You can still close your session or add a tip.
            </p>
          ) : (
            <div className="flex flex-col gap-2 max-h-48 overflow-y-auto pr-1">
              {openOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="flex flex-col gap-1 rounded-xl border border-outline-subtle bg-surface-low px-3.5 py-2.5 text-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-brass">
                      {ord.orderNumber}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-ivory">
                      {formatMoney(ord.totalAmountMinor)}
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    {ord.items.map((i) => `${i.quantity}× ${i.productNameSnapshot}`).join(', ')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Totals Breakdown */}
        <div className="flex flex-col gap-1.5 rounded-xl border border-outline-subtle bg-surface-low p-3.5 text-xs">
          <div className="flex justify-between text-muted">
            <span>Tab subtotal (incl. {domainState.branch.taxRatePercent}% VAT)</span>
            <span className="font-mono tabular-nums text-ivory">{formatMoney(totalTabMinor)}</span>
          </div>
          <div className="flex justify-between text-muted">
            <span>VAT included</span>
            <span className="font-mono tabular-nums">{formatMoney(vatIncludedMinor)}</span>
          </div>
          {depositCreditMinor > 0 && (
            <div className="flex justify-between text-emerald-ok">
              <span className="inline-flex items-center gap-1">
                <Info className="h-3.5 w-3.5" />
                Prepaid deposit credited
              </span>
              <span className="font-mono tabular-nums">−{formatMoney(depositCreditMinor)}</span>
            </div>
          )}
          <div className="flex justify-between text-muted">
            <span>Tip ({tipPercent}%)</span>
            <span className="font-mono tabular-nums text-ivory">{formatMoney(tipMinor)}</span>
          </div>
          <div className="flex justify-between border-t border-outline-subtle pt-2 text-base font-semibold text-ivory">
            <span>Total due now</span>
            <span className="font-mono tabular-nums text-brass">{formatMoney(netDueMinor)}</span>
          </div>
        </div>

        {/* Tip */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-muted">Add tip for service team (optional)</span>
          <div className="grid grid-cols-4 gap-2">
            {TIP_PRESETS.map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => setTipPercent(pct)}
                className={`min-h-[38px] rounded-lg border font-mono text-xs font-semibold tabular-nums cursor-pointer ${
                  tipPercent === pct
                    ? 'border-brass bg-brass-soft text-brass'
                    : 'border-outline-subtle bg-surface-low text-muted hover:text-ivory'
                }`}
              >
                {pct === 0 ? 'None' : `${pct}%`}
              </button>
            ))}
          </div>
        </div>

        {/* Payment Method */}
        {netDueMinor > 0 && (
          <div className="flex flex-col gap-2.5">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMethod(PaymentMethod.MPESA_STK)}
                className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                  method === PaymentMethod.MPESA_STK
                    ? 'border-emerald-ok/70 bg-emerald-soft text-emerald-ok'
                    : 'border-outline-subtle bg-surface-low text-muted hover:text-ivory'
                }`}
              >
                <Smartphone className="h-4 w-4" />
                <span>M-Pesa STK</span>
              </button>
              <button
                type="button"
                onClick={() => setMethod(PaymentMethod.CARD)}
                className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                  method === PaymentMethod.CARD
                    ? 'border-brass bg-brass-soft text-brass'
                    : 'border-outline-subtle bg-surface-low text-muted hover:text-ivory'
                }`}
              >
                <CreditCard className="h-4 w-4" />
                <span>Card (Demo)</span>
              </button>
            </div>

            {method === PaymentMethod.MPESA_STK ? (
              <label className="flex flex-col gap-1 text-xs text-muted">
                <span>M-Pesa phone number</span>
                <input
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="0712 345 678"
                  className="min-h-[44px] rounded-xl border border-outline bg-surface-low px-3 font-mono text-sm text-ivory focus:border-brass focus:outline-none"
                />
              </label>
            ) : (
              <label className="flex flex-col gap-1 text-xs text-muted">
                <span>Demo card last 4 digits (sandbox only)</span>
                <input
                  type="text"
                  value={cardLastFour}
                  maxLength={4}
                  onChange={(e) => setCardLastFour(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="4242"
                  className="min-h-[44px] rounded-xl border border-outline bg-surface-low px-3 font-mono text-sm text-ivory focus:border-brass focus:outline-none"
                />
              </label>
            )}
          </div>
        )}

        {error && (
          <p className="rounded-lg bg-error-soft px-3 py-2 text-xs text-error-rose">{error}</p>
        )}

        <button
          type="button"
          disabled={processing}
          onClick={handlePay}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-brass text-sm font-semibold text-on-brass hover:bg-brass/90 disabled:opacity-60 cursor-pointer"
        >
          {processing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Settling table bill...</span>
            </>
          ) : (
            <span>
              {netDueMinor > 0
                ? `Pay ${formatMoney(netDueMinor)} & Close Tab`
                : 'Close Table Tab'}
            </span>
          )}
        </button>
      </div>
    </ModalShell>
  );
}

export function BillReceiptModal({ controller }: { controller: TableFlowController }) {
  const { uiState, clearBillReceipt } = controller;
  const receipt = uiState.lastBillReceipt;
  if (!receipt) return null;

  return (
    <ModalShell onClose={clearBillReceipt} maxWidth="max-w-md">
      <div className="flex flex-col items-center gap-4 text-center pt-2">
        <CheckCircle2 className="h-12 w-12 text-emerald-ok" />
        <div>
          <h3 className="font-display text-2xl font-semibold text-ivory">
            Bill Paid · {receipt.tableCode}
          </h3>
          <p className="mt-1 text-sm text-muted">
            Thank you for visiting Savanna Lounge. Here is your digital receipt.
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 rounded-xl border border-outline-subtle bg-surface-low p-4 text-xs text-left">
          <div className="flex justify-between">
            <span className="text-muted">Method</span>
            <span className="text-ivory font-medium">
              {receipt.payment.method
                ? PAYMENT_METHOD_META[receipt.payment.method].label
                : receipt.payment.provider}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Reference</span>
            <span className="font-mono text-ivory">{receipt.payment.providerRef}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Time</span>
            <span className="font-mono tabular-nums text-ivory">
              {formatClock(receipt.payment.createdAtMillis)}
            </span>
          </div>
          {receipt.depositAppliedMinor > 0 && (
            <div className="flex justify-between text-emerald-ok">
              <span>Deposit credited</span>
              <span className="font-mono tabular-nums">
                {formatMoney(receipt.depositAppliedMinor)}
              </span>
            </div>
          )}
          {(receipt.payment.tipMinor ?? 0) > 0 && (
            <div className="flex justify-between">
              <span className="text-muted">Tip included</span>
              <span className="font-mono tabular-nums text-ivory">
                {formatMoney(receipt.payment.tipMinor ?? 0)}
              </span>
            </div>
          )}
          <div className="flex justify-between border-t border-outline-subtle pt-2 text-sm font-semibold text-ivory">
            <span>Total paid (sandbox)</span>
            <span className="font-mono tabular-nums text-brass">
              {formatMoney(receipt.netDueMinor)}
            </span>
          </div>
        </div>

        <div className="flex w-full gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-outline text-sm font-medium text-ivory hover:bg-surface-mid cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>Print</span>
          </button>
          <button
            type="button"
            onClick={clearBillReceipt}
            className="min-h-[44px] flex-1 rounded-xl bg-brass text-sm font-semibold text-on-brass hover:bg-brass/90 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
