package com.example.data

import com.example.domain.*

object SeedData {
    private const val MINUTE = 60_000L

    fun branch(): Branch = Branch(
        id = "br-westlands-01",
        tenantId = "ten-savanna",
        venueId = "ven-savanna",
        venueName = "Savanna Lounge",
        venueType = VenueType.LOUNGE,
        branchName = "Westlands Terrace",
        address = "Ring Road Westlands, Nairobi",
        operatingHours = "12:00 – 00:00 EAT",
        currency = Money.DEFAULT_CURRENCY,
        generalAdmissionEnabled = true,
        generalAdmissionFeeMinor = 100_000L, // KSh 1,000
        holdDurationSeconds = 600, // 10 minutes
        taxRatePercent = 16
    )

    fun tables(branchId: String): List<VenueTable> = listOf(
        VenueTable(
            id = "tbl-01",
            branchId = branchId,
            tableCode = "T-01",
            displayName = "Garden Two-Top",
            category = TableCategory.STANDARD,
            capacityMin = 1,
            capacityMax = 2,
            minimumSpendMinor = 250_000L, // KSh 2,500
            depositType = DepositType.FIXED,
            depositAmountMinor = 50_000L, // KSh 500
            reservationDurationMinutes = 180,
            serviceArea = "Lower Courtyard",
            shortfallPolicy = ShortfallPolicy.NO_SHORTFALL_COLLECTION
        ),
        VenueTable(
            id = "tbl-04",
            branchId = branchId,
            tableCode = "T-04",
            displayName = "Acacia Terrace",
            category = TableCategory.TERRACE,
            capacityMin = 2,
            capacityMax = 4,
            minimumSpendMinor = 500_000L, // KSh 5,000
            depositType = DepositType.FIXED,
            depositAmountMinor = 150_000L, // KSh 1,500
            reservationDurationMinutes = 210,
            serviceArea = "Skyline Deck",
            shortfallPolicy = ShortfallPolicy.MANAGER_REVIEW
        ),
        VenueTable(
            id = "tbl-07",
            branchId = branchId,
            tableCode = "T-07",
            displayName = "Lantern Corner",
            category = TableCategory.PREMIUM,
            capacityMin = 2,
            capacityMax = 6,
            minimumSpendMinor = 800_000L, // KSh 8,000
            depositType = DepositType.FIXED,
            depositAmountMinor = 200_000L, // KSh 2,000
            reservationDurationMinutes = 240,
            serviceArea = "Main Lounge",
            shortfallPolicy = ShortfallPolicy.MANAGER_REVIEW
        ),
        VenueTable(
            id = "tbl-10",
            branchId = branchId,
            tableCode = "T-10",
            displayName = "Brass Banquette",
            category = TableCategory.VIP,
            capacityMin = 4,
            capacityMax = 8,
            minimumSpendMinor = 1_500_000L, // KSh 15,000
            depositType = DepositType.FIXED,
            depositAmountMinor = 400_000L, // KSh 4,000
            reservationDurationMinutes = 240,
            serviceArea = "Velvet Gallery",
            shortfallPolicy = ShortfallPolicy.MANAGER_REVIEW
        ),
        VenueTable(
            id = "tbl-12",
            branchId = branchId,
            tableCode = "T-12",
            displayName = "Kileleshwa Suite",
            category = TableCategory.VIP,
            capacityMin = 6,
            capacityMax = 12,
            minimumSpendMinor = 2_400_000L, // KSh 24,000
            depositType = DepositType.FIXED,
            depositAmountMinor = 600_000L, // KSh 6,000
            reservationDurationMinutes = 270,
            serviceArea = "Private Pergola",
            shortfallPolicy = ShortfallPolicy.MANAGER_REVIEW
        ),
        VenueTable(
            id = "tbl-14",
            branchId = branchId,
            tableCode = "T-14",
            displayName = "Atrium Lounge",
            category = TableCategory.STANDARD,
            capacityMin = 1,
            capacityMax = 4,
            minimumSpendMinor = 400_000L, // KSh 4,000
            depositType = DepositType.FIXED,
            depositAmountMinor = 100_000L, // KSh 1,000
            reservationDurationMinutes = 180,
            serviceArea = "Main Lounge",
            shortfallPolicy = ShortfallPolicy.NO_SHORTFALL_COLLECTION
        )
    )

    fun categories(): List<MenuCategory> = listOf(
        MenuCategory("cat-mocktails", "Botanical Mocktails", 1),
        MenuCategory("cat-coffee", "Coffee & Juices", 2),
        MenuCategory("cat-grill", "Grill & Platters", 3),
        MenuCategory("cat-tapas", "Small Plates", 4),
        MenuCategory("cat-desserts", "Desserts", 5)
    )

    /**
     * Strictly non-alcoholic, PG-13 food and beverage catalogue (Creator Program compliant
     * and aligned with PRD Principle 2: no forced alcohol purchase).
     */
    fun products(): List<MenuProduct> = listOf(
        MenuProduct(
            id = "prd-hibiscus",
            categoryId = "cat-mocktails",
            name = "Hibiscus Rosemary Fizz",
            description = "Chilled roselle infusion, blood orange peel, rosemary sprig, sparkling water.",
            sku = "MCK-001",
            priceMinor = 65_000L,
            station = ServiceStation.MOCKTAIL_BAR,
            isVegetarian = true,
            featuredImageKey = "mocktail"
        ),
        MenuProduct(
            id = "prd-passion",
            categoryId = "cat-mocktails",
            name = "Kilimanjaro Passion Cooler",
            description = "Fresh Kenyan passionfruit, crushed mint, lime zest, ginger botanical.",
            sku = "MCK-002",
            priceMinor = 60_000L,
            station = ServiceStation.MOCKTAIL_BAR,
            isVegetarian = true,
            featuredImageKey = "mocktail"
        ),
        MenuProduct(
            id = "prd-dawa",
            categoryId = "cat-mocktails",
            name = "Zero-Proof Honey Dawa",
            description = "Muddled lime, wildflower honey from Rift Valley, crisp tonic mist.",
            sku = "MCK-003",
            priceMinor = 55_000L,
            station = ServiceStation.MOCKTAIL_BAR,
            isVegetarian = true
        ),
        MenuProduct(
            id = "prd-coffee",
            categoryId = "cat-coffee",
            name = "Nyeri Single-Origin Pour Over",
            description = "Bright blackcurrant notes, hand-brewed to order.",
            sku = "COF-001",
            priceMinor = 45_000L,
            station = ServiceStation.COFFEE_BAR,
            isVegetarian = true
        ),
        MenuProduct(
            id = "prd-iced-latte",
            categoryId = "cat-coffee",
            name = "Cardamom Iced Oat Latte",
            description = "Double espresso over silky oat milk and toasted green cardamom.",
            sku = "COF-002",
            priceMinor = 50_000L,
            station = ServiceStation.COFFEE_BAR,
            isVegetarian = true
        ),
        MenuProduct(
            id = "prd-mango-juice",
            categoryId = "cat-coffee",
            name = "Cold-Pressed Mango & Ginger",
            description = "Ripe apple mango pressed daily with fresh ginger kick.",
            sku = "JUI-001",
            priceMinor = 40_000L,
            station = ServiceStation.COFFEE_BAR,
            isVegetarian = true
        ),
        MenuProduct(
            id = "prd-platter",
            categoryId = "cat-grill",
            name = "Savanna Charcoal Sharing Platter",
            description = "Spiced beef & chicken skewers, warm flatbreads, kachumbari, herb dips.",
            sku = "GRL-001",
            priceMinor = 280_000L,
            station = ServiceStation.GRILL_KITCHEN,
            featuredImageKey = "platter"
        ),
        MenuProduct(
            id = "prd-mbuzi",
            categoryId = "cat-grill",
            name = "Slow-Roasted Goat Choma Bowl",
            description = "Char-grilled tender cuts, roasted peppers, ugali crisps, lime.",
            sku = "GRL-002",
            priceMinor = 195_000L,
            station = ServiceStation.GRILL_KITCHEN
        ),
        MenuProduct(
            id = "prd-halloumi",
            categoryId = "cat-grill",
            name = "Smoked Halloumi & Pilau Skewer",
            description = "Charred cheese, caramelised pineapple, spiced Swahili rice.",
            sku = "GRL-003",
            priceMinor = 145_000L,
            station = ServiceStation.GRILL_KITCHEN,
            isVegetarian = true
        ),
        MenuProduct(
            id = "prd-samosa",
            categoryId = "cat-tapas",
            name = "Artisan Lentil & Herb Samosas",
            description = "Four crisp pastry triangles with tamarind date glaze.",
            sku = "TAP-001",
            priceMinor = 75_000L,
            station = ServiceStation.GRILL_KITCHEN,
            isVegetarian = true
        ),
        MenuProduct(
            id = "prd-wings",
            categoryId = "cat-tapas",
            name = "Swahili Tamarind Glazed Wings",
            description = "Charred chicken wings, sesame seeds, cooling yoghurt mint dip.",
            sku = "TAP-002",
            priceMinor = 95_000L,
            station = ServiceStation.GRILL_KITCHEN
        ),
        MenuProduct(
            id = "prd-fries",
            categoryId = "cat-tapas",
            name = "Masala Plantain & Potato Crisps",
            description = "Tossed in house roasted chilli-lime salt.",
            sku = "TAP-003",
            priceMinor = 60_000L,
            station = ServiceStation.GRILL_KITCHEN,
            isVegetarian = true
        ),
        MenuProduct(
            id = "prd-cake",
            categoryId = "cat-desserts",
            name = "Kenyan Mocha Tart",
            description = "Dark chocolate ganache infused with roasted AA coffee beans.",
            sku = "DES-001",
            priceMinor = 70_000L,
            station = ServiceStation.COFFEE_BAR,
            isVegetarian = true
        ),
        MenuProduct(
            id = "prd-water",
            categoryId = "cat-mocktails",
            name = "Sparkling Mineral Carafe (1L)",
            description = "Complimentary chilled citrus slices on request.",
            sku = "WTR-001",
            priceMinor = 35_000L,
            station = ServiceStation.MOCKTAIL_BAR,
            qualifiesForMinSpend = false,
            isVegetarian = true
        )
    )

    fun initialReservations(now: Long, branchId: String): List<Reservation> = listOf(
        Reservation(
            id = "res-seed-1",
            branchId = branchId,
            tableId = "tbl-07",
            tableCode = "T-07",
            partySize = 4,
            guestName = "Wanjiku K.",
            phoneE164 = "+254712000101",
            status = ReservationStatus.SEATED,
            minimumSpendMinor = 800_000L,
            depositAmountMinor = 200_000L,
            shortfallPolicy = ShortfallPolicy.MANAGER_REVIEW,
            startAtMillis = now - 52 * MINUTE,
            durationMinutes = 240,
            holdExpiresAtMillis = null,
            passToken = "TF-882K-LNTR",
            passUsedAtMillis = now - 48 * MINUTE,
            createdAtMillis = now - 70 * MINUTE
        ),
        Reservation(
            id = "res-seed-2",
            branchId = branchId,
            tableId = "tbl-04",
            tableCode = "T-04",
            partySize = 3,
            guestName = "Brian O.",
            phoneE164 = "+254722000202",
            status = ReservationStatus.CONFIRMED,
            minimumSpendMinor = 500_000L,
            depositAmountMinor = 150_000L,
            shortfallPolicy = ShortfallPolicy.MANAGER_REVIEW,
            startAtMillis = now + 5 * MINUTE,
            durationMinutes = 210,
            holdExpiresAtMillis = null,
            passToken = "TF-491M-TERR",
            passUsedAtMillis = null,
            createdAtMillis = now - 35 * MINUTE
        ),
        Reservation(
            id = "res-seed-3",
            branchId = branchId,
            tableId = "tbl-01",
            tableCode = "T-01",
            partySize = 2,
            guestName = "Amina H.",
            phoneE164 = "+254701000303",
            status = ReservationStatus.NO_SHOW,
            minimumSpendMinor = 250_000L,
            depositAmountMinor = 50_000L,
            shortfallPolicy = ShortfallPolicy.NO_SHORTFALL_COLLECTION,
            startAtMillis = now - 95 * MINUTE,
            durationMinutes = 180,
            holdExpiresAtMillis = null,
            passToken = "TF-104P-GRDN",
            passUsedAtMillis = null,
            createdAtMillis = now - 160 * MINUTE
        )
    )

    fun initialSessions(now: Long, branchId: String): List<TableSession> = listOf(
        TableSession(
            id = "ses-seed-1",
            branchId = branchId,
            tableId = "tbl-07",
            tableCode = "T-07",
            tableDisplayName = "Lantern Corner",
            reservationId = "res-seed-1",
            guestName = "Wanjiku K.",
            partySize = 4,
            qrToken = "qr-t07-99f2a",
            minimumSpendMinor = 800_000L,
            depositPaidMinor = 200_000L,
            shortfallPolicy = ShortfallPolicy.MANAGER_REVIEW,
            checkedInAtMillis = now - 48 * MINUTE,
            firstOrderAtMillis = now - 41 * MINUTE
        )
    )

    fun initialOrders(now: Long, branchId: String): List<Order> = listOf(
        Order(
            id = "ord-seed-1",
            orderNumber = "#1041",
            branchId = branchId,
            sessionId = "ses-seed-1",
            tableCode = "T-07",
            channel = OrderChannel.TABLE_QR,
            status = OrderStatus.DELIVERED,
            items = listOf(
                OrderItem(
                    id = "oi-s1",
                    productId = "prd-platter",
                    productNameSnapshot = "Savanna Charcoal Sharing Platter",
                    unitPriceSnapshotMinor = 280_000L,
                    quantity = 1,
                    station = ServiceStation.GRILL_KITCHEN,
                    qualifiesForMinSpendSnapshot = true
                ),
                OrderItem(
                    id = "oi-s2",
                    productId = "prd-hibiscus",
                    productNameSnapshot = "Hibiscus Rosemary Fizz",
                    unitPriceSnapshotMinor = 65_000L,
                    quantity = 2,
                    station = ServiceStation.MOCKTAIL_BAR,
                    qualifiesForMinSpendSnapshot = true
                )
            ),
            totalAmountMinor = 410_000L,
            paymentMode = "OPEN_TAB",
            customerNote = "Extra kachumbari on the side",
            idempotencyKey = "idem-seed-1041",
            posSyncStatus = PosSyncStatus.NOT_REQUIRED,
            externalPosRef = null,
            createdAtMillis = now - 41 * MINUTE,
            acceptedAtMillis = now - 39 * MINUTE,
            deliveredAtMillis = now - 28 * MINUTE
        ),
        Order(
            id = "ord-seed-2",
            orderNumber = "#1042",
            branchId = branchId,
            sessionId = "ses-seed-1",
            tableCode = "T-07",
            channel = OrderChannel.WAITER,
            status = OrderStatus.PREPARING,
            items = listOf(
                OrderItem(
                    id = "oi-s3",
                    productId = "prd-passion",
                    productNameSnapshot = "Kilimanjaro Passion Cooler",
                    unitPriceSnapshotMinor = 60_000L,
                    quantity = 2,
                    station = ServiceStation.MOCKTAIL_BAR,
                    qualifiesForMinSpendSnapshot = true
                )
            ),
            totalAmountMinor = 120_000L,
            paymentMode = "OPEN_TAB",
            customerNote = "Light ice",
            idempotencyKey = "idem-seed-1042",
            posSyncStatus = PosSyncStatus.NOT_REQUIRED,
            externalPosRef = null,
            createdAtMillis = now - 14 * MINUTE, // Delayed alert visual
            acceptedAtMillis = now - 12 * MINUTE
        )
    )

    fun initialLedgerEntries(now: Long): List<SpendLedgerEntry> = listOf(
        SpendLedgerEntry(
            id = "led-s1",
            sessionId = "ses-seed-1",
            orderItemId = "oi-s1",
            amountMinor = 280_000L,
            type = SpendEntryType.EARNED,
            reason = "Delivered item: Savanna Charcoal Sharing Platter (×1)",
            actor = "ORDER_FULFILMENT",
            createdAtMillis = now - 28 * MINUTE
        ),
        SpendLedgerEntry(
            id = "led-s2",
            sessionId = "ses-seed-1",
            orderItemId = "oi-s2",
            amountMinor = 130_000L,
            type = SpendEntryType.EARNED,
            reason = "Delivered item: Hibiscus Rosemary Fizz (×2)",
            actor = "ORDER_FULFILMENT",
            createdAtMillis = now - 28 * MINUTE
        )
    )

    fun initialPayments(now: Long): List<PaymentRecord> = listOf(
        PaymentRecord(
            id = "pay-seed-1",
            provider = "MPESA_DARAJA_SANDBOX",
            purpose = PaymentPurpose.RESERVATION_DEPOSIT,
            targetId = "res-seed-1",
            amountMinor = 200_000L,
            phoneE164 = "+254712000101",
            status = PaymentStatus.SUCCEEDED,
            providerRef = "ws_CO_SBX_74A91K",
            idempotencyKey = "idem-pay-seed-1",
            createdAtMillis = now - 69 * MINUTE,
            updatedAtMillis = now - 68 * MINUTE
        ),
        PaymentRecord(
            id = "pay-seed-2",
            provider = "MPESA_DARAJA_SANDBOX",
            purpose = PaymentPurpose.RESERVATION_DEPOSIT,
            targetId = "res-seed-2",
            amountMinor = 150_000L,
            phoneE164 = "+254722000202",
            status = PaymentStatus.SUCCEEDED,
            providerRef = "ws_CO_SBX_22C80B",
            idempotencyKey = "idem-pay-seed-2",
            createdAtMillis = now - 34 * MINUTE,
            updatedAtMillis = now - 33 * MINUTE
        )
    )

    fun initialDeposits(): List<ReservationDeposit> = listOf(
        ReservationDeposit("dep-seed-1", "res-seed-1", "pay-seed-1", 200_000L, status = DepositStatus.HELD),
        ReservationDeposit("dep-seed-2", "res-seed-2", "pay-seed-2", 150_000L, status = DepositStatus.HELD)
    )

    fun initialExceptions(now: Long): List<ReconciliationException> = listOf(
        ReconciliationException(
            id = "exc-seed-1",
            type = ExceptionType.PAYMENT_AMBIGUOUS,
            title = "Delayed Sandbox Callback",
            detail = "STK callback arrived with timeout code; verify transaction state before releasing table.",
            targetRef = "ws_CO_SBX_99Z12Q",
            amountMinor = 100_000L,
            owner = "Shift Manager",
            status = ExceptionStatus.OPEN,
            createdAtMillis = now - 22 * MINUTE
        )
    )

    fun initialAuditLogs(now: Long): List<AuditLogEntry> = listOf(
        AuditLogEntry(
            id = "aud-s1",
            actorRole = StaffRole.SECURITY,
            action = "PASS_CHECK_IN",
            target = "T-07 / TF-882K-LNTR",
            reason = "One-time entry pass verified; session opened.",
            createdAtMillis = now - 48 * MINUTE
        ),
        AuditLogEntry(
            id = "aud-s2",
            actorRole = StaffRole.WAITER,
            action = "ORDER_DELIVERED",
            target = "#1041 (T-07)",
            reason = "Confirmed table delivery; ledger updated by KSh 4,100.",
            createdAtMillis = now - 28 * MINUTE
        )
    )
}
