# TableFlow — Hospitality Commerce Platform (React)

TableFlow is a React + TypeScript + Tailwind CSS web application rewritten from the original Android (Kotlin + Jetpack Compose) TableFlow project, built for clubs, lounges, and restaurants in Kenya (pilot venue: **Savanna Lounge — Westlands, Nairobi**).

## Key Features

- **Entrance Kiosk & Table Reservations**: Group-size stepper, live computed table availability, separate minimum-spend and deposit disclosures, atomic double-booking protection with live hold expiry countdown, general admission flow, and deterministic QR-style entry passes.
- **Sandbox Payment Provider (`SandboxMpesaDarajaProvider`)**: Provider-agnostic `PaymentProvider` interface with explicit **SANDBOX** indicators, simulated STK Push confirmation, ambiguous callback flagging, failure release, and duplicate-callback idempotency testing.
- **Digital Menu & Unified Ordering**: Shared order model supporting `Table QR`, `Waiter`, and `Entrance` channels, authoritative pricing snapshots revalidated on submit, live order tracking, waiter assistance calls, and a live minimum-spend progress bar (keeping deposits strictly separate from product spend).
- **Venue Operations**:
  - Station-filtered fulfilment queue with delayed-order indicators, state-machine transitions, and POS failure recovery.
  - Privacy-minimised **Security Entry Check** with atomic one-time pass verification and replay protection.
  - Active table sessions with an **append-only minimum-spend ledger** (`Earned`, `Reversal`, and audited `Adjustment` entries for Manager/Finance).
- **Manager Console**: North-star KPI dashboard with source attribution, revenue-by-channel bar chart, reconciliation exceptions workflow, live table/menu/POS connector configuration (`Standalone Mode`, `Sandbox POS (Online)`, `Sandbox POS (Timeout)`), and immutable audit log.
- **Adaptive Layout**: Automatically switches between a bottom navigation bar on mobile screens and a sticky navigation rail on tablets and desktops.

## Notes & Scope

- **Data Persistence**: Uses an in-memory TypeScript repository (`src/data/hospitalityRepository.ts`) seeded with Nairobi pilot data for immediate walkthrough across all roles. Ready to wire to a backend REST API or database in production.
- **Payments & POS**: Uses explicit sandbox/standalone adapters only (no live M-Pesa settlement or third-party POS credentials).
- **Catalogue**: Seeded with non-alcoholic craft mocktails, specialty coffee, juices, charcoal grills, small plates, and desserts.

## Development

```bash
npm install
npm run dev
```

Runs on `http://0.0.0.0:3000`.