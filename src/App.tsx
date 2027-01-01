import React from 'react';
import {
  ClipboardList,
  QrCode,
  ShoppingBag,
  TentTree,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  MAIN_DESTINATIONS,
  MAIN_DESTINATION_LABEL,
  MainDestination,
} from './domain/models';
import { formatMoney } from './domain/money';
import { useTableFlow } from './hooks/useTableFlow';
import { KioskScreen } from './screens/KioskScreen';
import { MenuOrderScreen } from './screens/MenuOrderScreen';
import { PassesScreen } from './screens/PassesScreen';
import { StaffConsoleScreen } from './screens/StaffConsoleScreen';
import { CartDrawer } from './components/CartDrawer';

function MobileNavIcon({ dest }: { dest: MainDestination }) {
  switch (dest) {
    case MainDestination.KIOSK:
      return <TentTree className="h-5 w-5" />;
    case MainDestination.MENU:
      return <UtensilsCrossed className="h-5 w-5" />;
    case MainDestination.PASSES:
      return <QrCode className="h-5 w-5" />;
    case MainDestination.STAFF:
      return <ClipboardList className="h-5 w-5" />;
  }
}

export function App() {
  const controller = useTableFlow();
  const {
    domainState,
    uiState,
    selectDestination,
    setCartDrawerOpen,
    clearMessage,
  } = controller;

  const cartCount = Object.values(uiState.cartQuantities).reduce((sum, q) => sum + q, 0);
  const cartTotalMinor = Object.entries(uiState.cartQuantities).reduce((sum, [id, qty]) => {
    const price = domainState.products.find((p) => p.id === id)?.priceMinor ?? 0;
    return sum + price * qty;
  }, 0);

  return (
    <div className="min-h-screen flex flex-col bg-espresso text-ivory">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-outline-subtle bg-espresso/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => selectDestination(MainDestination.KIOSK)}
            className="font-display text-xl font-bold tracking-tight text-ivory whitespace-nowrap shrink-0 cursor-pointer hover:text-brass transition-colors"
          >
            Savanna Lounge
          </button>

          {/* Zone 2: 4 clean single-line navigation links */}
          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-muted"
            aria-label="Primary navigation"
          >
            {MAIN_DESTINATIONS.map((dest) => {
              const active = uiState.currentDestination === dest;
              return (
                <button
                  key={dest}
                  type="button"
                  onClick={() => selectDestination(dest)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-ivory' : 'hover:text-ivory'
                  }`}
                >
                  {MAIN_DESTINATION_LABEL[dest]}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-brass" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            {cartCount > 0 ? (
              <button
                type="button"
                onClick={() => setCartDrawerOpen(true)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-brass px-4 py-2 text-xs font-semibold text-on-brass whitespace-nowrap shrink-0 transition-colors hover:bg-brass/90 cursor-pointer tabular-nums"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>
                  Order ({cartCount}) · {formatMoney(cartTotalMinor)}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => selectDestination(MainDestination.MENU)}
                className="inline-flex min-h-[40px] items-center rounded-lg bg-brass px-4 py-2 text-xs font-semibold text-on-brass whitespace-nowrap shrink-0 transition-colors hover:bg-brass/90 cursor-pointer"
              >
                Order Menu
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-20 md:pb-12">
        {uiState.currentDestination === MainDestination.KIOSK && (
          <KioskScreen controller={controller} />
        )}
        {uiState.currentDestination === MainDestination.MENU && (
          <MenuOrderScreen controller={controller} />
        )}
        {uiState.currentDestination === MainDestination.PASSES && (
          <PassesScreen controller={controller} />
        )}
        {uiState.currentDestination === MainDestination.STAFF && (
          <StaffConsoleScreen controller={controller} />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="hidden md:block border-t border-outline-subtle bg-obsidian">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-6 px-6 lg:px-8 py-6 text-xs text-muted">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-display text-sm font-semibold text-ivory">Savanna Lounge</span>
            <span aria-hidden="true">·</span>
            <span>{domainState.branch.branchName}</span>
            <span aria-hidden="true">·</span>
            <span>{domainState.branch.address}</span>
            <span aria-hidden="true">·</span>
            <span>Open {domainState.branch.operatingHours}</span>
          </div>
          <div className="flex items-center gap-4 whitespace-nowrap shrink-0">
            <span>All prices in KES, inclusive of {domainState.branch.taxRatePercent}% VAT</span>
            <span aria-hidden="true">·</span>
            <span>Sandbox payments</span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation (< 768px, slim <= 62px height) */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-outline-subtle bg-obsidian h-[60px] px-2"
        aria-label="Mobile navigation"
      >
        {MAIN_DESTINATIONS.map((dest) => {
          const active = uiState.currentDestination === dest;
          const shortLabel =
            dest === MainDestination.PASSES
              ? 'Passes'
              : dest === MainDestination.STAFF
              ? 'Staff'
              : MAIN_DESTINATION_LABEL[dest];
          return (
            <button
              key={dest}
              type="button"
              onClick={() => selectDestination(dest)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 transition-colors cursor-pointer ${
                active ? 'text-brass' : 'text-muted'
              }`}
            >
              <MobileNavIcon dest={dest} />
              <span className="text-[11px] font-medium whitespace-nowrap">{shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Global Slide-Over Cart & Checkout Drawer */}
      {uiState.cartDrawerOpen && <CartDrawer controller={controller} />}

      {/* Subtle Toast Notification */}
      {uiState.message && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[72px] md:bottom-6 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-32px)] max-w-md"
        >
          <div
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 shadow-2xl text-sm ${
              uiState.message.isError
                ? 'bg-error-soft border-error-rose/50 text-ivory'
                : 'bg-surface-highest border-outline text-ivory'
            }`}
          >
            <span>{uiState.message.text}</span>
            <button
              type="button"
              onClick={clearMessage}
              aria-label="Dismiss notification"
              className="text-brass hover:text-ivory p-1 cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
