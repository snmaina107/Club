import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Loader2,
  Minus,
  Plus,
  Printer,
  QrCode,
  ShoppingBag,
  Smartphone,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  MainDestination,
  ORDER_CHANNEL_LABEL,
  OrderChannel,
  PAYMENT_METHOD_META,
  PaymentMethod,
  SERVICE_STATION_LABEL,
} from '../domain/models';
import { formatMoney } from '../domain/money';
import { TableFlowController } from '../hooks/useTableFlow';
import { calculateVatIncluded, normalizeKenyanPhone } from '../utils/checkout';
import { getProductImageSrc } from '../utils/productImages';
import { BundledImage, ModalShell, SandboxBannerChip, formatClock } from './SharedComponents';

const TIP_PRESETS = [0, 5, 10, 15];

export function CartDrawer({ controller }: { controller: TableFlowController }) {
  const {
    repository,
    domainState,
    uiState,
    setCartDrawerOpen,
    selectDestination,
    selectSession,
    selectOrderChannel,
    addToCart,
    decrementCart,
    clearCart,
    updateCheckoutNote,
    updatePaymentMode,
    submitCartOrder,
  } = controller;

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(PaymentMethod.MPESA_STK);
  const [tipPercent, setTipPercent] = useState<number>(0);
  const [phoneInput, setPhoneInput] = useState<string>('0712 345 678');
  const [cardLastFour, setCardLastFour] = useState<string>('4242');
  const [guestName, setGuestName] = useState<string>('');
  const [processing, setProcessing] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const openSessions = useMemo(
    () => domainState.sessions.filter((s) => !s.isClosed),
    [domainState.sessions]
  );

  const activeSession = useMemo(
    () => openSessions.find((s) => s.id === uiState.selectedSessionId) ?? openSessions[0] ?? null,
    [openSessions, uiState.selectedSessionId]
  );

  const cartLines = useMemo(() => {
    return Object.entries(uiState.cartQuantities)
      .filter(([, qty]) => qty > 0)
      .map(([productId, qty]) => {
        const product = domainState.products.find((p) => p.id === productId);
        return product ? { product, qty } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [uiState.cartQuantities, domainState.products]);

  const subtotalMinor = cartLines.reduce((sum, l) => sum + l.product.priceMinor * l.qty, 0);
  const eligibleSubtotalMinor = cartLines.reduce(
    (sum, l) => (l.product.qualifiesForMinSpend ? sum + l.product.priceMinor * l.qty : sum),
    0
  );
  const vatIncludedMinor = calculateVatIncluded(subtotalMinor, domainState.branch.taxRatePercent);
  const tipMinor =
    uiState.checkoutPaymentMode === 'PAY_NOW'
      ? Math.round((subtotalMinor * tipPercent) / 100)
      : 0;
  const totalMinor = subtotalMinor + tipMinor;

  const currentEligible = activeSession ? repository.getEligibleSpendMinor(activeSession.id) : 0;
  const projectedEligible = currentEligible + eligibleSubtotalMinor;
  const hasMinSpend = activeSession && activeSession.minimumSpendMinor > 0;

  const handleClose = () => {
    if (processing) return;
    setCartDrawerOpen(false);
  };

  const handleSubmit = () => {
    setFormError(null);
    if (cartLines.length === 0) return;

    let phoneE164 = '+254700000000';
    if (uiState.checkoutPaymentMode === 'PAY_NOW') {
      if (paymentMethod === PaymentMethod.MPESA_STK) {
        const normalized = normalizeKenyanPhone(phoneInput);
        if (!normalized.valid) {
          setFormError('Enter a valid Kenyan M-Pesa number (e.g., 0712 345 678).');
          return;
        }
        phoneE164 = normalized.e164;
      } else if (paymentMethod === PaymentMethod.CARD) {
        if (cardLastFour.replace(/\D/g, '').length < 4) {
          setFormError('Enter any 4 demo digits to continue sandbox card checkout.');
          return;
        }
      }

      setProcessing(true);
      window.setTimeout(() => {
        submitCartOrder({
          paymentMode: 'PAY_NOW',
          paymentMethod,
          tipMinor,
          phoneE164,
          guestName: guestName.trim() || undefined,
        });
        setProcessing(false);
      }, 1300);
      return;
    }

    submitCartOrder({
      paymentMode: 'OPEN_TAB',
      guestName: guestName.trim() || undefined,
    });
  };

  const confirmedOrder = uiState.lastConfirmedOrder;

  return (
    <ModalShell onClose={handleClose} variant="drawer">
      {/* Drawer Header */}
      <div className="flex items-center justify-between gap-3 border-b border-outline-subtle px-5 py-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <ShoppingBag className="h-5 w-5 text-brass shrink-0" />
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold leading-tight text-ivory truncate">
              {confirmedOrder ? 'Order Confirmed' : 'Your Order'}
            </h2>
            <SandboxBannerChip className="block" />
          </div>
        </div>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close order drawer"
          className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-surface-high hover:text-ivory cursor-pointer shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-5 py-4">
        {confirmedOrder ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-emerald-ok/40 bg-emerald-soft p-5 text-center">
              <CheckCircle2 className="h-10 w-10 text-emerald-ok" />
              <p className="font-display text-xl font-semibold text-ivory">
                Order {confirmedOrder.orderNumber} sent
              </p>
              <p className="text-sm text-ivory/85">
                {confirmedOrder.tableCode} ·{' '}
                {confirmedOrder.paymentMode === 'PAY_NOW'
                  ? `Paid via ${
                      confirmedOrder.paymentMethod
                        ? PAYMENT_METHOD_META[confirmedOrder.paymentMethod].shortLabel
                        : 'Sandbox'
                    }`
                  : 'Added to your open table tab'}
              </p>
            </div>

            {/* Digital Receipt Card */}
            <div className="flex flex-col gap-3 rounded-2xl border border-outline-subtle bg-surface-low p-4">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>Digital Receipt</span>
                <span className="font-mono tabular-nums">
                  {formatClock(confirmedOrder.createdAtMillis)}
                </span>
              </div>

              <div className="flex flex-col gap-2 border-y border-outline-subtle py-3">
                {confirmedOrder.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="text-ivory">
                        {item.quantity}× {item.productNameSnapshot}
                      </p>
                      <p className="text-xs text-muted">
                        {SERVICE_STATION_LABEL[item.station]}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-ivory shrink-0">
                      {formatMoney(item.unitPriceSnapshotMinor * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-1.5 text-xs">
                <div className="flex justify-between text-muted">
                  <span>Subtotal (incl. {domainState.branch.taxRatePercent}% VAT)</span>
                  <span className="font-mono tabular-nums text-ivory">
                    {formatMoney(confirmedOrder.totalAmountMinor)}
                  </span>
                </div>
                <div className="flex justify-between text-muted">
                  <span>VAT component ({domainState.branch.taxRatePercent}%)</span>
                  <span className="font-mono tabular-nums">
                    {formatMoney(
                      calculateVatIncluded(
                        confirmedOrder.totalAmountMinor,
                        domainState.branch.taxRatePercent
                      )
                    )}
                  </span>
                </div>
                {(confirmedOrder.tipMinor ?? 0) > 0 && (
                  <div className="flex justify-between text-muted">
                    <span>Staff tip</span>
                    <span className="font-mono tabular-nums text-ivory">
                      {formatMoney(confirmedOrder.tipMinor ?? 0)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-outline-subtle text-sm font-semibold text-ivory">
                  <span>Total</span>
                  <span className="font-mono tabular-nums text-brass">
                    {formatMoney(
                      confirmedOrder.totalAmountMinor + (confirmedOrder.tipMinor ?? 0)
                    )}
                  </span>
                </div>
              </div>

              {confirmedOrder.paymentRef && (
                <div className="flex justify-between text-xs text-muted pt-1">
                  <span>Payment reference</span>
                  <span className="font-mono text-ivory">{confirmedOrder.paymentRef}</span>
                </div>
              )}
              {confirmedOrder.customerNote && (
                <div className="text-xs text-muted pt-1">
                  <span className="font-medium text-ivory">Note: </span>
                  {confirmedOrder.customerNote}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  selectDestination(MainDestination.PASSES);
                }}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-brass text-sm font-semibold text-on-brass hover:bg-brass/90 cursor-pointer"
              >
                <QrCode className="h-4 w-4" />
                <span>Track Order in My Passes</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-outline text-sm font-medium text-ivory hover:bg-surface-mid cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>Print Receipt</span>
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[42px] w-full rounded-xl text-sm font-medium text-muted hover:text-ivory cursor-pointer"
              >
                Continue Browsing Menu
              </button>
            </div>
          </div>
        ) : cartLines.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-mid text-brass/80">
              <UtensilsCrossed className="h-6 w-6" />
            </div>
            <p className="font-display text-lg font-semibold text-ivory">Your order is empty</p>
            <p className="max-w-xs text-sm text-muted">
              Browse craft mocktails, grill platters, and Kenyan single-origin coffee to build your
              order.
            </p>
            <button
              type="button"
              onClick={() => {
                setCartDrawerOpen(false);
                selectDestination(MainDestination.MENU);
              }}
              className="mt-2 min-h-[44px] rounded-xl bg-brass px-5 text-sm font-semibold text-on-brass hover:bg-brass/90 cursor-pointer"
            >
              Explore Menu
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* Table Session Selector or Walk-In Name */}
            <section className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-muted">Ordering for</label>
                <button
                  type="button"
                  onClick={clearCart}
                  className="inline-flex items-center gap-1 text-xs text-muted hover:text-error-rose cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </button>
              </div>
              {openSessions.length > 0 ? (
                <select
                  value={activeSession?.id ?? ''}
                  onChange={(e) => selectSession(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-outline bg-surface-low px-3 text-sm text-ivory focus:border-brass focus:outline-none"
                >
                  {openSessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.tableCode} · {s.tableDisplayName} ({s.guestName})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="flex flex-col gap-2 rounded-xl border border-outline-subtle bg-surface-low p-3">
                  <p className="text-xs text-muted">
                    No active table yet — we will open a walk-in tab automatically when you order.
                  </p>
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Your name (optional, e.g., Amina)"
                    maxLength={40}
                    className="min-h-[42px] rounded-lg border border-outline bg-surface-mid px-3 text-sm text-ivory placeholder:text-muted/60 focus:border-brass focus:outline-none"
                  />
                </div>
              )}

              {/* Channel Selector */}
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {[OrderChannel.TABLE_QR, OrderChannel.ENTRANCE, OrderChannel.WAITER].map((ch) => {
                  const selected = uiState.selectedOrderChannel === ch;
                  return (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => selectOrderChannel(ch)}
                      className={`min-h-[38px] rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'border-brass/60 bg-brass-soft text-brass'
                          : 'border-outline-subtle bg-surface-low text-muted hover:text-ivory'
                      }`}
                    >
                      {ORDER_CHANNEL_LABEL[ch]}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Cart Items */}
            <section className="flex flex-col divide-y divide-outline-subtle border-y border-outline-subtle">
              {cartLines.map(({ product, qty }) => {
                const imgSrc = getProductImageSrc(product.featuredImageKey);
                return (
                  <div key={product.id} className="flex items-center gap-3 py-3">
                    {imgSrc ? (
                      <BundledImage
                        src={imgSrc}
                        alt={product.name}
                        className="h-14 w-14 rounded-lg shrink-0"
                        fallbackTitle={product.name}
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-surface-mid text-brass/70">
                        <UtensilsCrossed className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ivory">{product.name}</p>
                      <p className="font-mono text-xs tabular-nums text-muted">
                        {formatMoney(product.priceMinor)} each
                        {!product.qualifiesForMinSpend && ' · Excl. min spend'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => decrementCart(product.id)}
                        aria-label={`Remove one ${product.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-outline bg-surface-mid text-ivory hover:border-brass cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center font-mono text-sm font-semibold tabular-nums text-ivory">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => addToCart(product.id)}
                        aria-label={`Add one ${product.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-brass text-on-brass hover:bg-brass/90 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Min-Spend Preview */}
            {hasMinSpend && activeSession && (
              <div className="rounded-xl border border-outline-subtle bg-surface-low px-3.5 py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted">Counts toward min spend (when delivered)</span>
                  <span className="font-mono font-semibold tabular-nums text-brass">
                    +{formatMoney(eligibleSubtotalMinor)}
                  </span>
                </div>
                <p className="mt-1 text-muted">
                  Projected progress:{' '}
                  <span className="font-mono tabular-nums text-ivory">
                    {formatMoney(projectedEligible)}
                  </span>{' '}
                  / {formatMoney(activeSession.minimumSpendMinor)}
                </p>
              </div>
            )}

            {/* Kitchen / Bar Note */}
            <label className="flex flex-col gap-1.5 text-xs text-muted">
              <span>Kitchen or bar instructions (optional)</span>
              <input
                type="text"
                value={uiState.checkoutNote}
                onChange={(e) => updateCheckoutNote(e.target.value)}
                maxLength={120}
                placeholder="e.g., Less ice, serve mocktails first"
                className="min-h-[42px] rounded-xl border border-outline bg-surface-low px-3 text-sm text-ivory placeholder:text-muted/60 focus:border-brass focus:outline-none"
              />
            </label>

            {/* Payment Mode Selection */}
            <section className="flex flex-col gap-2.5">
              <p className="text-xs font-medium text-muted">How would you like to pay?</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => updatePaymentMode('OPEN_TAB')}
                  className={`flex min-h-[46px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                    uiState.checkoutPaymentMode === 'OPEN_TAB'
                      ? 'border-brass bg-brass-soft text-brass'
                      : 'border-outline-subtle bg-surface-low text-muted hover:text-ivory'
                  }`}
                >
                  <span className="text-xs font-semibold">Add to Table Tab</span>
                  <span className="text-[11px] opacity-80">Pay when leaving</span>
                </button>
                <button
                  type="button"
                  onClick={() => updatePaymentMode('PAY_NOW')}
                  className={`flex min-h-[46px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                    uiState.checkoutPaymentMode === 'PAY_NOW'
                      ? 'border-brass bg-brass-soft text-brass'
                      : 'border-outline-subtle bg-surface-low text-muted hover:text-ivory'
                  }`}
                >
                  <span className="text-xs font-semibold">Pay Now</span>
                  <span className="text-[11px] opacity-80">M-Pesa or Card</span>
                </button>
              </div>

              {uiState.checkoutPaymentMode === 'PAY_NOW' && (
                <div className="flex flex-col gap-3 rounded-xl border border-outline-subtle bg-surface-low p-3.5">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod(PaymentMethod.MPESA_STK)}
                      className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                        paymentMethod === PaymentMethod.MPESA_STK
                          ? 'border-emerald-ok/70 bg-emerald-soft text-emerald-ok'
                          : 'border-outline-subtle bg-surface-mid text-muted hover:text-ivory'
                      }`}
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      <span>M-Pesa STK</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod(PaymentMethod.CARD)}
                      className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                        paymentMethod === PaymentMethod.CARD
                          ? 'border-brass bg-brass-soft text-brass'
                          : 'border-outline-subtle bg-surface-mid text-muted hover:text-ivory'
                      }`}
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      <span>Card (Demo)</span>
                    </button>
                  </div>

                  {paymentMethod === PaymentMethod.MPESA_STK ? (
                    <label className="flex flex-col gap-1 text-xs text-muted">
                      <span>M-Pesa phone number</span>
                      <input
                        type="tel"
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="0712 345 678"
                        className="min-h-[42px] rounded-lg border border-outline bg-surface-mid px-3 font-mono text-sm text-ivory focus:border-brass focus:outline-none"
                      />
                    </label>
                  ) : (
                    <label className="flex flex-col gap-1 text-xs text-muted">
                      <span>Demo card last 4 digits (no real card charged)</span>
                      <input
                        type="text"
                        value={cardLastFour}
                        maxLength={4}
                        onChange={(e) => setCardLastFour(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="4242"
                        className="min-h-[42px] rounded-lg border border-outline bg-surface-mid px-3 font-mono text-sm text-ivory focus:border-brass focus:outline-none"
                      />
                    </label>
                  )}

                  {/* Tip Selector */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs text-muted">Add tip for the team (optional)</span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {TIP_PRESETS.map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setTipPercent(pct)}
                          className={`min-h-[36px] rounded-lg border font-mono text-xs font-semibold tabular-nums cursor-pointer ${
                            tipPercent === pct
                              ? 'border-brass bg-brass-soft text-brass'
                              : 'border-outline-subtle bg-surface-mid text-muted hover:text-ivory'
                          }`}
                        >
                          {pct === 0 ? 'None' : `${pct}%`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </section>

            {formError && (
              <p className="rounded-lg bg-error-soft px-3 py-2 text-xs text-error-rose">
                {formError}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Sticky Footer Summary & Submit */}
      {!confirmedOrder && cartLines.length > 0 && (
        <div className="border-t border-outline-subtle bg-surface-low px-5 py-4">
          <div className="flex flex-col gap-1.5 text-xs mb-3">
            <div className="flex justify-between text-muted">
              <span>Subtotal (incl. {domainState.branch.taxRatePercent}% VAT)</span>
              <span className="font-mono tabular-nums text-ivory">
                {formatMoney(subtotalMinor)}
              </span>
            </div>
            <div className="flex justify-between text-muted">
              <span>VAT included</span>
              <span className="font-mono tabular-nums">{formatMoney(vatIncludedMinor)}</span>
            </div>
            {tipMinor > 0 && (
              <div className="flex justify-between text-muted">
                <span>Tip ({tipPercent}%)</span>
                <span className="font-mono tabular-nums text-ivory">{formatMoney(tipMinor)}</span>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-outline-subtle text-sm font-semibold text-ivory">
              <span>Total</span>
              <span className="font-mono tabular-nums text-brass">{formatMoney(totalMinor)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={processing}
            onClick={handleSubmit}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-brass text-sm font-semibold text-on-brass hover:bg-brass/90 disabled:opacity-60 cursor-pointer"
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>
                  {paymentMethod === PaymentMethod.MPESA_STK
                    ? 'Confirming M-Pesa prompt...'
                    : 'Processing demo payment...'}
                </span>
              </>
            ) : (
              <span>
                {uiState.checkoutPaymentMode === 'PAY_NOW'
                  ? `Pay ${formatMoney(totalMinor)} & Send Order`
                  : `Send to ${activeSession?.tableCode ?? 'Table Tab'} · ${formatMoney(totalMinor)}`}
              </span>
            )}
          </button>
        </div>
      )}
    </ModalShell>
  );
}
