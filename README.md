# TableFlow — Hospitality Commerce Platform (Android)

TableFlow is a Kotlin + Jetpack Compose (Material 3) Android rewrite of the Hospitality Commerce Platform specification in `description`, built for clubs, lounges, and restaurants in Kenya (pilot venue: **Savanna Lounge — Westlands, Nairobi**).

## Key Features Implemented

- **Entrance Kiosk & Table Reservations (`KioskScreen`)**: Group-size stepper, live computed table availability, separate minimum-spend and deposit disclosures, atomic `Mutex`-locked table holds with live expiry countdown, general admission flow, and digital QR-style entry passes.
- **Sandbox Payment Provider (`SandboxMpesaDarajaProvider`)**: Provider-agnostic `PaymentProvider` interface with explicit **SANDBOX** indicators, simulated STK Push confirmation/failure/ambiguous callbacks, and duplicate-callback idempotency testing.
- **Digital Menu & Unified Ordering (`MenuOrderScreen`)**: Shared order model supporting `TABLE_QR`, `WAITER`, and `ENTRANCE` channels, authoritative server-side pricing snapshots, live order tracking, waiter assistance calls, and a live minimum-spend progress bar (keeping deposits strictly separate from product spend).
- **Venue Operations (`StaffOpsScreen`)**:
  - Station-filtered fulfilment queue with delayed-order indicators, state-machine transitions, and POS failure recovery.
  - Privacy-minimised **Security Entry Check** with atomic one-time pass verification and replay protection.
  - Active table sessions with an **append-only minimum-spend ledger** (`EARNED`, `REVERSAL`, and audited `MANUAL_ADJUSTMENT` entries).
- **Manager Console (`ManagerScreen`)**: North-star KPI dashboard with source attribution, Canvas revenue-by-channel chart, reconciliation exceptions workflow, live table/menu/POS connector configuration (`STANDALONE`, `SANDBOX_HEALTHY`, `SANDBOX_TIMEOUT`), and immutable audit log.
- **Adaptive Layout**: Automatically switches between `NavigationBar` (phones) and `NavigationRail` (tablets/kiosks).

## Notes & Scope

- **Data Persistence**: Currently uses a thread-safe in-memory store (`HospitalityRepository`) seeded with realistic Nairobi pilot data for immediate walkthrough across all roles. Ready to wire to PostgreSQL/Supabase or a backend REST API in production.
- **Payments & POS**: Uses explicit sandbox/standalone adapters only (no live M-Pesa settlement or third-party POS credentials).
- **Catalogue**: Seeded with non-alcoholic craft mocktails, specialty coffee, juices, charcoal grills, small plates, and desserts.