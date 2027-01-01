import React, { useMemo, useState } from 'react';
import {
  BellRing,
  Coffee,
  Flame,
  Minus,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import {
  MainDestination,
  MenuProduct,
  SERVICE_STATION_LABEL,
  ServiceStation,
} from '../domain/models';
import { formatMoney } from '../domain/money';
import { TableFlowController } from '../hooks/useTableFlow';
import { getProductImageSrc } from '../utils/productImages';
import {
  BundledImage,
  EmptyStateCard,
  MinSpendProgressBar,
  ModalShell,
} from '../components/SharedComponents';
import { BillReceiptModal, TableBillModal } from '../components/TableBillModal';

type DietaryFilter = 'all' | 'vegetarian' | 'min_spend';

const ASSISTANCE_PRESETS = [
  'Could we have drinking water?',
  'Ready to review our bill',
  'Need help choosing from the menu',
  'Extra napkins / cutlery please',
];

export function MenuOrderScreen({ controller }: { controller: TableFlowController }) {
  const {
    repository,
    domainState,
    uiState,
    selectMenuCategory,
    selectSession,
    selectDestination,
    startWalkInTab,
    addToCart,
    decrementCart,
    setCartDrawerOpen,
    requestAssistance,
  } = controller;

  const [searchQuery, setSearchQuery] = useState('');
  const [dietaryFilter, setDietaryFilter] = useState<DietaryFilter>('all');
  const [billModalOpen, setBillModalOpen] = useState(false);
  const [waiterModalOpen, setWaiterModalOpen] = useState(false);
  const [waiterNote, setWaiterNote] = useState('');

  const openSessions = useMemo(
    () => domainState.sessions.filter((s) => !s.isClosed),
    [domainState.sessions]
  );

  const activeSession = useMemo(
    () => openSessions.find((s) => s.id === uiState.selectedSessionId) ?? openSessions[0] ?? null,
    [openSessions, uiState.selectedSessionId]
  );

  const activeTabTotal = activeSession
    ? repository.getOpenTabTotalMinor(activeSession.id)
    : 0;
  const activeEligibleSpend = activeSession
    ? repository.getEligibleSpendMinor(activeSession.id)
    : 0;

  const cartCount = Object.values(uiState.cartQuantities).reduce((sum, q) => sum + q, 0);
  const cartTotalMinor = Object.entries(uiState.cartQuantities).reduce((sum, [id, qty]) => {
    const prod = domainState.products.find((p) => p.id === id);
    return sum + (prod ? prod.priceMinor * qty : 0);
  }, 0);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return domainState.products.filter((p) => {
      if (uiState.selectedMenuCategoryId && p.categoryId !== uiState.selectedMenuCategoryId) {
        return false;
      }
      if (dietaryFilter === 'vegetarian' && !p.isVegetarian) return false;
      if (dietaryFilter === 'min_spend' && !p.qualifiesForMinSpend) return false;
      if (q) {
        const hay = `${p.name} ${p.description} ${SERVICE_STATION_LABEL[p.station]}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [domainState.products, uiState.selectedMenuCategoryId, dietaryFilter, searchQuery]);

  const handleSendWaiterCall = (note: string) => {
    const tableCode = activeSession?.tableCode ?? 'BAR';
    requestAssistance(tableCode, note);
    setWaiterNote('');
    setWaiterModalOpen(false);
  };

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-8">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-ivory">
            Food &amp; Craft Drinks
          </h1>
          <p className="mt-1 text-sm text-muted">
            Zero-proof mocktails, charcoal grill, and Kenyan coffee · Prices include{' '}
            {domainState.branch.taxRatePercent}% VAT
          </p>
        </div>
        {activeSession && (
          <button
            type="button"
            onClick={() => setWaiterModalOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-outline bg-surface-low px-4 text-xs font-semibold text-ivory hover:border-brass hover:text-brass cursor-pointer"
          >
            <BellRing className="h-4 w-4 text-brass" />
            <span>Call Waiter</span>
          </button>
        )}
      </div>

      {/* Active Table Strip (or Friendly Walk-In Banner) */}
      {activeSession ? (
        <section className="flex flex-col gap-4 rounded-2xl border border-outline-subtle bg-obsidian p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex-1 min-w-0 flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              {openSessions.length > 1 ? (
                <select
                  value={activeSession.id}
                  onChange={(e) => selectSession(e.target.value)}
                  className="min-h-[38px] rounded-lg border border-outline bg-surface-low px-3 text-sm font-semibold text-ivory focus:border-brass focus:outline-none"
                >
                  {openSessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.tableCode} · {s.tableDisplayName} ({s.guestName})
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-sm font-semibold text-ivory">
                  Table {activeSession.tableCode} · {activeSession.tableDisplayName}
                </p>
              )}
              <span className="text-xs text-muted">
                {activeSession.guestName} · {activeSession.partySize} guests
              </span>
            </div>

            {activeSession.minimumSpendMinor > 0 ? (
              <div className="max-w-xl">
                <MinSpendProgressBar
                  earnedMinor={activeEligibleSpend}
                  targetMinor={activeSession.minimumSpendMinor}
                  depositPaidMinor={activeSession.depositPaidMinor}
                />
              </div>
            ) : (
              <p className="text-xs text-muted">
                Walk-in tab · No minimum spend required.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-outline-subtle pt-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6 shrink-0">
            <div>
              <p className="text-xs text-muted">Open tab</p>
              <p className="font-mono text-xl font-bold tabular-nums text-ivory">
                {formatMoney(activeTabTotal)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBillModalOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-brass/60 bg-brass-soft px-4 text-xs font-semibold text-brass hover:bg-brass hover:text-on-brass transition-colors cursor-pointer"
            >
              <Receipt className="h-4 w-4" />
              <span>View Bill &amp; Pay</span>
            </button>
          </div>
        </section>
      ) : (
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-outline-subtle bg-obsidian p-4 sm:p-5">
          <div>
            <p className="text-sm font-semibold text-ivory">Ordering for yourself or walk-in?</p>
            <p className="mt-0.5 text-xs text-muted">
              Add items to your order anytime — start a quick walk-in tab or reserve a table first.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => startWalkInTab('Walk-in Guest')}
              className="min-h-[40px] rounded-lg bg-brass px-4 text-xs font-semibold text-on-brass hover:bg-brass/90 cursor-pointer"
            >
              Start Walk-In Tab
            </button>
            <button
              type="button"
              onClick={() => selectDestination(MainDestination.KIOSK)}
              className="min-h-[40px] rounded-lg border border-outline px-4 text-xs font-medium text-ivory hover:border-brass cursor-pointer"
            >
              Reserve a Table
            </button>
          </div>
        </section>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search mocktails, grill platters, coffee..."
              className="min-h-[44px] w-full rounded-xl border border-outline-subtle bg-surface-low pl-10 pr-4 text-sm text-ivory placeholder:text-muted/60 focus:border-brass focus:outline-none"
            />
          </div>

          <div className="flex gap-1.5 rounded-xl border border-outline-subtle bg-surface-low p-1 shrink-0">
            {(
              [
                ['all', 'All'],
                ['vegetarian', 'Vegetarian'],
                ['min_spend', 'Min. spend eligible'],
              ] as [DietaryFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDietaryFilter(key)}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  dietaryFilter === key
                    ? 'bg-surface-high text-ivory'
                    : 'text-muted hover:text-ivory'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => selectMenuCategory(null)}
            className={`min-h-[38px] rounded-lg border px-3.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              uiState.selectedMenuCategoryId === null
                ? 'border-brass bg-brass-soft text-brass'
                : 'border-outline-subtle bg-surface-low text-muted hover:text-ivory'
            }`}
          >
            All Categories
          </button>
          {domainState.categories.map((cat) => {
            const selected = uiState.selectedMenuCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => selectMenuCategory(cat.id)}
                className={`min-h-[38px] rounded-lg border px-3.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  selected
                    ? 'border-brass bg-brass-soft text-brass'
                    : 'border-outline-subtle bg-surface-low text-muted hover:text-ivory'
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Responsive Product Grid */}
      {filteredProducts.length === 0 ? (
        <EmptyStateCard
          icon={<UtensilsCrossed className="h-6 w-6" />}
          title="No menu items match your filter"
          subtitle="Try clearing your search or switching back to all categories."
          action={
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setDietaryFilter('all');
                selectMenuCategory(null);
              }}
              className="min-h-[42px] rounded-xl bg-brass px-5 text-xs font-semibold text-on-brass cursor-pointer"
            >
              Show Full Menu
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              quantity={uiState.cartQuantities[product.id] ?? 0}
              onAdd={() => addToCart(product.id)}
              onDecrement={() => decrementCart(product.id)}
            />
          ))}
        </div>
      )}

      {/* Mobile Floating Cart Summary Bar */}
      {cartCount > 0 && (
        <div className="md:hidden fixed bottom-[68px] inset-x-4 z-20">
          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="flex min-h-[50px] w-full items-center justify-between rounded-xl bg-brass px-4 text-sm font-semibold text-on-brass shadow-xl cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="h-4 w-4" />
              View Order ({cartCount})
            </span>
            <span className="font-mono tabular-nums">{formatMoney(cartTotalMinor)}</span>
          </button>
        </div>
      )}

      {/* Call Waiter Modal */}
      {waiterModalOpen && (
        <ModalShell onClose={() => setWaiterModalOpen(false)} maxWidth="max-w-md">
          <div className="flex flex-col gap-4 pr-6">
            <div>
              <h3 className="font-display text-xl font-semibold text-ivory">
                Call a Waiter · {activeSession?.tableCode ?? 'BAR'}
              </h3>
              <p className="mt-1 text-xs text-muted">
                Let our service team know what you need and someone will come right over.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              {ASSISTANCE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleSendWaiterCall(preset)}
                  className="min-h-[42px] rounded-xl border border-outline-subtle bg-surface-low px-3.5 text-left text-sm text-ivory hover:border-brass hover:bg-brass-soft/40 cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={waiterNote}
                onChange={(e) => setWaiterNote(e.target.value)}
                maxLength={100}
                placeholder="Or write a quick request..."
                className="min-h-[42px] flex-1 rounded-xl border border-outline bg-surface-low px-3 text-sm text-ivory placeholder:text-muted/60 focus:border-brass focus:outline-none"
              />
              <button
                type="button"
                disabled={!waiterNote.trim()}
                onClick={() => handleSendWaiterCall(waiterNote.trim())}
                className="min-h-[42px] rounded-xl bg-brass px-4 text-xs font-semibold text-on-brass disabled:opacity-40 cursor-pointer"
              >
                Send
              </button>
            </div>
          </div>
        </ModalShell>
      )}

      {/* Bill Settlement Modal */}
      {billModalOpen && activeSession && (
        <TableBillModal
          controller={controller}
          session={activeSession}
          onClose={() => setBillModalOpen(false)}
        />
      )}

      <BillReceiptModal controller={controller} />
    </div>
  );
}

function ProductCard({
  product,
  quantity,
  onAdd,
  onDecrement,
}: {
  product: MenuProduct;
  quantity: number;
  onAdd: () => void;
  onDecrement: () => void;
}) {
  const imageSrc = getProductImageSrc(product.featuredImageKey);
  const metaParts: string[] = [SERVICE_STATION_LABEL[product.station]];
  if (product.isVegetarian) metaParts.push('Vegetarian');
  if (!product.qualifiesForMinSpend) metaParts.push('Excl. min spend');

  const FallbackIcon =
    product.station === ServiceStation.COFFEE_BAR
      ? Coffee
      : product.station === ServiceStation.GRILL_KITCHEN
      ? Flame
      : Sparkles;

  return (
    <article
      className={`group flex h-full flex-col overflow-hidden rounded-2xl border border-outline-subtle bg-surface-low transition-colors ${
        product.isAvailable ? 'hover:border-brass/45' : 'opacity-65'
      }`}
    >
      <div className="relative h-44 w-full overflow-hidden bg-surface-mid">
        {imageSrc ? (
          <BundledImage
            src={imageSrc}
            alt={product.name}
            className="h-full w-full transition-transform duration-500 group-hover:scale-[1.03]"
            fallbackTitle={product.name}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-surface-high via-surface-mid to-surface-low text-brass/75">
            <FallbackIcon className="h-8 w-8" />
            <span className="text-xs font-medium text-muted">
              {SERVICE_STATION_LABEL[product.station]}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <div>
          <p className="text-[11px] font-medium text-muted">{metaParts.join(' · ')}</p>
          <h3 className="mt-1 font-display text-lg font-semibold leading-snug text-ivory">
            {product.name}
          </h3>
          <p className="mt-1 text-xs text-muted line-clamp-2 leading-relaxed">
            {product.description}
          </p>
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 pt-2">
          <span className="font-mono text-base font-bold tabular-nums text-ivory">
            {formatMoney(product.priceMinor)}
          </span>

          {!product.isAvailable ? (
            <span className="text-xs font-medium text-error-rose">Sold out</span>
          ) : quantity > 0 ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onDecrement}
                aria-label={`Remove one ${product.name}`}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-outline bg-surface-mid text-ivory hover:border-brass cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-6 text-center font-mono text-sm font-semibold tabular-nums text-brass">
                {quantity}
              </span>
              <button
                type="button"
                onClick={onAdd}
                aria-label={`Add one ${product.name}`}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-brass text-on-brass hover:bg-brass/90 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-brass px-3.5 text-xs font-semibold text-on-brass hover:bg-brass/90 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
