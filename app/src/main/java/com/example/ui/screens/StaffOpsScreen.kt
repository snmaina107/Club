package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.data.HospitalityState
import com.example.domain.*
import com.example.ui.TableFlowUiState
import com.example.ui.TableFlowViewModel
import com.example.ui.components.*
import com.example.ui.theme.*
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StaffOpsScreen(
    domainState: HospitalityState,
    uiState: TableFlowUiState,
    viewModel: TableFlowViewModel,
    modifier: Modifier = Modifier
) {
    var selectedSubTab by remember(uiState.activeRole) {
        mutableIntStateOf(
            when (uiState.activeRole) {
                StaffRole.SECURITY -> 1
                StaffRole.BAR_KITCHEN -> 0
                else -> 0
            }
        )
    }
    var stationFilter by remember { mutableStateOf<ServiceStation?>(null) }
    var ledgerSession by remember { mutableStateOf<TableSession?>(null) }

    val openAssistance = remember(domainState.assistanceRequests) {
        domainState.assistanceRequests.filter { !it.acknowledged }
    }

    LazyColumn(
        contentPadding = PaddingValues(top = 12.dp, bottom = 100.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
        modifier = modifier.fillMaxSize()
    ) {
        item {
            Column(
                verticalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier.padding(horizontal = 16.dp)
            ) {
                SectionHeader(
                    title = "Venue Operations",
                    subtitle = "Active role: ${uiState.activeRole.displayName} • ${uiState.activeRole.subtitle}",
                    trailing = {
                        StatusPill(
                            text = domainState.posMode.label,
                            containerColor = if (domainState.posMode == PosIntegrationMode.SANDBOX_TIMEOUT) ErrorSoft else InfoSoft,
                            contentColor = if (domainState.posMode == PosIntegrationMode.SANDBOX_TIMEOUT) ErrorRose else InfoSlate
                        )
                    }
                )

                SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                    val tabs = listOf(
                        "Orders (${domainState.orders.count { !it.status.isTerminal }})",
                        "Entry Check",
                        "Tables (${domainState.sessions.count { !it.isClosed }})"
                    )
                    tabs.forEachIndexed { idx, label ->
                        SegmentedButton(
                            selected = selectedSubTab == idx,
                            onClick = { selectedSubTab = idx },
                            shape = SegmentedButtonDefaults.itemShape(idx, tabs.size),
                            colors = SegmentedButtonDefaults.colors(
                                activeContainerColor = BrassGoldSoft,
                                activeContentColor = BrassGold,
                                inactiveContainerColor = SurfaceMid,
                                inactiveContentColor = WarmMuted
                            ),
                            modifier = Modifier
                                .heightIn(min = 48.dp)
                                .testTag("ops_tab_$idx")
                        ) {
                            Text(label, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                }
            }
        }

        // Guest assistance alerts banner
        if (openAssistance.isNotEmpty() && uiState.activeRole != StaffRole.SECURITY) {
            items(openAssistance, key = { it.id }) { req ->
                Surface(
                    color = TerracottaSoft,
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(1.dp, SavannaTerracotta.copy(alpha = 0.5f)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp)
                ) {
                    Row(
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.padding(12.dp)
                    ) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Outlined.NotificationsActive, contentDescription = null, tint = SavannaTerracotta)
                            Column {
                                Text("Call from ${req.tableCode}", style = MaterialTheme.typography.titleSmall, color = WarmIvory)
                                Text(req.message, style = MaterialTheme.typography.bodySmall, color = WarmMuted)
                            }
                        }
                        TextButton(
                            onClick = { viewModel.acknowledgeAssistance(req.id) },
                            modifier = Modifier.heightIn(min = 48.dp)
                        ) {
                            Text("Ack", color = BrassGold)
                        }
                    }
                }
            }
        }

        when (selectedSubTab) {
            0 -> {
                // Order Queue
                if (uiState.activeRole == StaffRole.SECURITY) {
                    item {
                        EmptyStateCard(
                            icon = Icons.Outlined.Lock,
                            title = "Restricted for Security Role",
                            subtitle = "Security staff only verify entry passes and cannot view full order or sales queues (PRD Section 3.1).",
                            modifier = Modifier.padding(horizontal = 16.dp)
                        )
                    }
                } else {
                    item {
                        LazyRow(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            contentPadding = PaddingValues(horizontal = 16.dp)
                        ) {
                            item {
                                FilterChip(
                                    selected = stationFilter == null,
                                    onClick = { stationFilter = null },
                                    label = { Text("All Stations") },
                                    modifier = Modifier.heightIn(min = 48.dp)
                                )
                            }
                            items(ServiceStation.entries.filter { it != ServiceStation.WAITER_QUEUE }) { st ->
                                FilterChip(
                                    selected = stationFilter == st,
                                    onClick = { stationFilter = st },
                                    label = { Text(st.label) },
                                    modifier = Modifier.heightIn(min = 48.dp)
                                )
                            }
                        }
                    }

                    val ordersToShow = domainState.orders.filter { ord ->
                        stationFilter == null || ord.items.any { it.station == stationFilter }
                    }

                    if (ordersToShow.isEmpty()) {
                        item {
                            EmptyStateCard(
                                icon = Icons.Outlined.ReceiptLong,
                                title = "No tickets in this queue",
                                subtitle = "Submit a Table QR or Waiter order from the Menu tab.",
                                modifier = Modifier.padding(horizontal = 16.dp)
                            )
                        }
                    } else {
                        items(ordersToShow, key = { it.id }) { order ->
                            OrderQueueCard(
                                order = order,
                                nowMillis = uiState.nowMillis,
                                activeRole = uiState.activeRole,
                                onAdvance = { target, reason -> viewModel.advanceOrder(order.id, target, reason) },
                                onRetryPos = { viewModel.retryOrderPos(order.id) },
                                modifier = Modifier.padding(horizontal = 16.dp)
                            )
                        }
                    }
                }
            }

            1 -> {
                // Entry Check (Security / Privacy-Minimised)
                item {
                    val passCandidates = domainState.reservations.filter { it.passToken != null }
                    Surface(
                        color = SurfaceLow,
                        shape = MaterialTheme.shapes.large,
                        border = BorderStroke(1.dp, WarmOutlineSubtle),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp)
                    ) {
                        Column(
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                            modifier = Modifier.padding(16.dp)
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Icon(Icons.Outlined.VerifiedUser, contentDescription = null, tint = BrassGold)
                                Column {
                                    Text("Pass Verification", style = MaterialTheme.typography.titleLarge, color = WarmIvory)
                                    Text(
                                        "One-time atomic check • Privacy-minimised view (no sales/card history)",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = WarmMuted
                                    )
                                }
                            }

                            OutlinedTextField(
                                value = uiState.passInputToken,
                                onValueChange = viewModel::updatePassInput,
                                label = { Text("Enter pass code (e.g., TF-491M-TERR)") },
                                singleLine = true,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("pass_token_input")
                            )

                            Button(
                                onClick = { viewModel.verifyEntryPass() },
                                colors = ButtonDefaults.buttonColors(containerColor = BrassGold, contentColor = OnBrassGold),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(52.dp)
                                    .testTag("verify_pass_button")
                            ) {
                                Icon(Icons.Outlined.QrCodeScanner, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("Verify & Admit Group")
                            }

                            if (passCandidates.isNotEmpty()) {
                                Text("Quick-select pass to test check-in & replay guard:", style = MaterialTheme.typography.labelSmall, color = WarmMuted)
                                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    items(passCandidates, key = { it.id }) { res ->
                                        val token = res.passToken ?: return@items
                                        FilterChip(
                                            selected = uiState.passInputToken == token,
                                            onClick = { viewModel.updatePassInput(token) },
                                            label = {
                                                Text(
                                                    text = "$token (${if (res.passUsedAtMillis != null) "USED" else "READY"})",
                                                    style = MaterialTheme.typography.labelSmall.copy(fontFamily = MonoFontFamily)
                                                )
                                            },
                                            modifier = Modifier.heightIn(min = 48.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                uiState.lastPassVerification?.let { res ->
                    item {
                        val accent = when {
                            res.isValid -> EmeraldVerified
                            res.alreadyUsed -> WarningAmber
                            else -> ErrorRose
                        }
                        val bg = when {
                            res.isValid -> EmeraldSoft
                            res.alreadyUsed -> WarningSoft
                            else -> ErrorSoft
                        }
                        Surface(
                            color = bg,
                            shape = MaterialTheme.shapes.large,
                            border = BorderStroke(1.dp, accent.copy(alpha = 0.6f)),
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp)
                        ) {
                            Column(
                                verticalArrangement = Arrangement.spacedBy(6.dp),
                                modifier = Modifier.padding(18.dp)
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Icon(
                                        imageVector = if (res.isValid) Icons.Outlined.CheckCircle else Icons.Outlined.Block,
                                        contentDescription = null,
                                        tint = accent
                                    )
                                    Text(
                                        text = res.statusLabel,
                                        style = MaterialTheme.typography.titleLarge,
                                        color = accent
                                    )
                                }
                                Text(res.message, style = MaterialTheme.typography.bodyMedium, color = WarmIvory)
                                if (res.partySize != null) {
                                    Text(
                                        text = "Guest: ${res.guestLabel} • Party: ${res.partySize} • ${if (res.isGeneralAdmission) "General Admission" else "Table ${res.tableCode}"}",
                                        style = MaterialTheme.typography.bodySmall.copy(fontFamily = MonoFontFamily),
                                        color = WarmIvory.copy(alpha = 0.9f)
                                    )
                                }
                                if (res.windowText != null) {
                                    Text(
                                        text = "Window: ${res.windowText} EAT",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = WarmMuted
                                    )
                                }
                            }
                        }
                    }
                }
            }

            else -> {
                // Active Table Sessions + Min-Spend Ledger
                val sessions = domainState.sessions
                if (sessions.isEmpty()) {
                    item {
                        EmptyStateCard(
                            icon = Icons.Outlined.TableBar,
                            title = "No table sessions yet",
                            subtitle = "Verify a confirmed pass in Entry Check to open a session.",
                            modifier = Modifier.padding(horizontal = 16.dp)
                        )
                    }
                } else {
                    items(sessions, key = { it.id }) { session ->
                        val earned = viewModel.repository.getEligibleSpendMinor(session.id)
                        Surface(
                            color = SurfaceLow,
                            shape = MaterialTheme.shapes.large,
                            border = BorderStroke(1.dp, if (session.isClosed) WarmOutlineSubtle else BrassGold.copy(alpha = 0.35f)),
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp)
                                .clickable { ledgerSession = session }
                        ) {
                            Column(
                                verticalArrangement = Arrangement.spacedBy(10.dp),
                                modifier = Modifier.padding(16.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column {
                                        Text(
                                            text = "${session.tableCode} • ${session.tableDisplayName}",
                                            style = MaterialTheme.typography.titleMedium,
                                            color = WarmIvory
                                        )
                                        Text(
                                            text = "${session.guestName} (×${session.partySize}) • Seated ${formatElapsed(session.checkedInAtMillis, uiState.nowMillis)} ago",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = WarmMuted
                                        )
                                    }
                                    StatusPill(
                                        text = if (session.isClosed) "CLOSED" else "ACTIVE",
                                        containerColor = if (session.isClosed) SurfaceHigh else EmeraldSoft,
                                        contentColor = if (session.isClosed) WarmMuted else EmeraldVerified
                                    )
                                }
                                MinSpendProgressBar(
                                    earnedMinor = earned,
                                    targetMinor = session.minimumSpendMinor,
                                    depositPaidMinor = session.depositPaidMinor
                                )
                                Row(
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    OutlinedButton(
                                        onClick = { ledgerSession = session },
                                        modifier = Modifier
                                            .weight(1f)
                                            .heightIn(min = 48.dp)
                                    ) {
                                        Icon(Icons.Outlined.MenuBook, contentDescription = null, modifier = Modifier.size(16.dp))
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text("Spend Ledger")
                                    }
                                    if (!session.isClosed) {
                                        Button(
                                            onClick = { viewModel.closeSession(session.id) },
                                            colors = ButtonDefaults.buttonColors(containerColor = SurfaceHighest, contentColor = WarmIvory),
                                            modifier = Modifier
                                                .weight(1f)
                                                .heightIn(min = 48.dp)
                                        ) {
                                            Text("Close & Reconcile")
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    ledgerSession?.let { session ->
        SpendLedgerSheet(
            session = session,
            entries = domainState.spendLedger.filter { it.sessionId == session.id },
            earnedMinor = viewModel.repository.getEligibleSpendMinor(session.id),
            canAdjust = uiState.activeRole == StaffRole.MANAGER || uiState.activeRole == StaffRole.FINANCE,
            onPostAdjustment = { deltaMinor, reason ->
                viewModel.postManualSpendAdjustment(session.id, deltaMinor, reason)
            },
            onDismiss = { ledgerSession = null }
        )
    }
}

@Composable
private fun OrderQueueCard(
    order: Order,
    nowMillis: Long,
    activeRole: StaffRole,
    onAdvance: (OrderStatus, String) -> Unit,
    onRetryPos: () -> Unit,
    modifier: Modifier = Modifier
) {
    val elapsedMinutes = ((nowMillis - order.createdAtMillis) / 60_000L).toInt()
    val isDelayed = !order.status.isTerminal && elapsedMinutes >= 10
    val statusColor = when (order.status) {
        OrderStatus.DELIVERED -> EmeraldVerified
        OrderStatus.FAILED, OrderStatus.CANCELLED, OrderStatus.REFUNDED -> ErrorRose
        OrderStatus.READY -> BrassGold
        else -> if (isDelayed) WarningAmber else InfoSlate
    }

    Surface(
        color = SurfaceLow,
        shape = MaterialTheme.shapes.large,
        border = BorderStroke(1.dp, if (isDelayed) WarningAmber.copy(alpha = 0.6f) else WarmOutlineSubtle),
        modifier = modifier.fillMaxWidth()
    ) {
        Column(
            verticalArrangement = Arrangement.spacedBy(10.dp),
            modifier = Modifier.padding(16.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = order.orderNumber,
                        style = MaterialTheme.typography.titleMedium.copy(fontFamily = MonoFontFamily),
                        color = WarmIvory
                    )
                    StatusPill(order.tableCode, BrassGoldSoft, BrassGold)
                    StatusPill(order.channel.label.uppercase(), SurfaceHigh, WarmMuted)
                }
                Text(
                    text = formatElapsed(order.createdAtMillis, nowMillis),
                    style = MaterialTheme.typography.labelLarge.copy(fontFamily = MonoFontFamily),
                    color = if (isDelayed) WarningAmber else WarmMuted
                )
            }

            Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                order.items.forEach { item ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "${item.quantity}× ${item.productNameSnapshot}",
                            style = MaterialTheme.typography.bodyMedium,
                            color = WarmIvory,
                            modifier = Modifier.weight(1f)
                        )
                        Text(
                            text = item.station.label,
                            style = MaterialTheme.typography.labelSmall,
                            color = WarmMuted
                        )
                    }
                }
            }

            if (order.customerNote.isNotBlank()) {
                Surface(color = SurfaceMid, shape = RoundedCornerShape(10.dp)) {
                    Text(
                        text = "Note: ${order.customerNote}",
                        style = MaterialTheme.typography.bodySmall,
                        color = BrassGold,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 10.dp, vertical = 6.dp)
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    StatusPill(order.status.label.uppercase(), statusColor.copy(alpha = 0.16f), statusColor)
                    if (order.posSyncStatus == PosSyncStatus.FAILED) {
                        StatusPill("POS FAILED", ErrorSoft, ErrorRose)
                    } else if (order.externalPosRef != null) {
                        StatusPill(order.externalPosRef, EmeraldSoft, EmeraldVerified)
                    }
                }
                Text(
                    Money(order.totalAmountMinor).format(),
                    style = MaterialTheme.typography.labelLarge.copy(fontFamily = MonoFontFamily),
                    color = WarmIvory
                )
            }

            if (order.lastError != null) {
                Text(order.lastError, style = MaterialTheme.typography.bodySmall, color = ErrorRose)
            }

            // State-transition actions
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                when (order.status) {
                    OrderStatus.CONFIRMED, OrderStatus.SENT_TO_POS -> {
                        Button(
                            onClick = { onAdvance(OrderStatus.PREPARING, "Kitchen/Bar started preparing.") },
                            colors = ButtonDefaults.buttonColors(containerColor = BrassGold, contentColor = OnBrassGold),
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 48.dp)
                        ) {
                            Text("Start Preparing")
                        }
                    }
                    OrderStatus.ACCEPTED, OrderStatus.PREPARING -> {
                        Button(
                            onClick = { onAdvance(OrderStatus.READY, "Ready for pickup.") },
                            colors = ButtonDefaults.buttonColors(containerColor = BrassGold, contentColor = OnBrassGold),
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 48.dp)
                        ) {
                            Text("Mark Ready")
                        }
                    }
                    OrderStatus.READY, OrderStatus.OUT_FOR_DELIVERY -> {
                        Button(
                            onClick = { onAdvance(OrderStatus.DELIVERED, "Confirmed table delivery; spend ledger updated.") },
                            colors = ButtonDefaults.buttonColors(containerColor = EmeraldVerified, contentColor = EspressoBg),
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 48.dp)
                        ) {
                            Text("Confirm Delivered")
                        }
                    }
                    OrderStatus.FAILED -> {
                        Button(
                            onClick = onRetryPos,
                            colors = ButtonDefaults.buttonColors(containerColor = SavannaTerracotta, contentColor = OnTerracotta),
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 48.dp)
                        ) {
                            Text("Retry POS Sync")
                        }
                    }
                    OrderStatus.DELIVERED -> {
                        if (activeRole == StaffRole.MANAGER || activeRole == StaffRole.FINANCE) {
                            OutlinedButton(
                                onClick = { onAdvance(OrderStatus.REFUND_PENDING, "Manager refund reversal") },
                                colors = ButtonDefaults.outlinedButtonColors(contentColor = ErrorRose),
                                modifier = Modifier
                                    .weight(1f)
                                    .heightIn(min = 48.dp)
                            ) {
                                Text("Refund & Reverse Ledger")
                            }
                        }
                    }
                    else -> Unit
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun SpendLedgerSheet(
    session: TableSession,
    entries: List<SpendLedgerEntry>,
    earnedMinor: Long,
    canAdjust: Boolean,
    onPostAdjustment: (Long, String) -> Unit,
    onDismiss: () -> Unit
) {
    val timeFmt = remember { SimpleDateFormat("HH:mm", Locale.US) }
    var adjReason by remember { mutableStateOf("") }
    var adjAmountText by remember { mutableStateOf("500") }

    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = SurfaceMid) {
        Column(
            verticalArrangement = Arrangement.spacedBy(12.dp),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp)
        ) {
            Text("Append-Only Spend Ledger • ${session.tableCode}", style = MaterialTheme.typography.headlineMedium, color = WarmIvory)
            MinSpendProgressBar(
                earnedMinor = earnedMinor,
                targetMinor = session.minimumSpendMinor,
                depositPaidMinor = session.depositPaidMinor
            )
            HorizontalDivider(color = WarmOutlineSubtle)
            if (entries.isEmpty()) {
                Text(
                    "No qualifying delivered items yet. Only delivered eligible items post to this ledger.",
                    style = MaterialTheme.typography.bodySmall,
                    color = WarmMuted
                )
            } else {
                entries.forEach { entry ->
                    val positive = entry.amountMinor >= 0L
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Top
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(entry.reason, style = MaterialTheme.typography.bodySmall, color = WarmIvory)
                            Text(
                                "${entry.type.label} • ${entry.actor} • ${timeFmt.format(Date(entry.createdAtMillis))}",
                                style = MaterialTheme.typography.labelSmall,
                                color = WarmMuted
                            )
                        }
                        Text(
                            text = (if (positive) "+" else "") + Money(entry.amountMinor).format(),
                            style = MaterialTheme.typography.labelLarge.copy(fontFamily = MonoFontFamily),
                            color = if (positive) EmeraldVerified else ErrorRose
                        )
                    }
                }
            }

            if (canAdjust) {
                HorizontalDivider(color = WarmOutlineSubtle)
                Text("Manager / Finance Adjustment (Audited)", style = MaterialTheme.typography.titleSmall, color = BrassGold)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = adjAmountText,
                        onValueChange = { adjAmountText = it.filter { c -> c.isDigit() || c == '-' }.take(7) },
                        label = { Text("KES") },
                        singleLine = true,
                        modifier = Modifier.width(100.dp)
                    )
                    OutlinedTextField(
                        value = adjReason,
                        onValueChange = { adjReason = it.take(80) },
                        label = { Text("Audit reason (required)") },
                        singleLine = true,
                        modifier = Modifier.weight(1f)
                    )
                }
                Button(
                    onClick = {
                        val major = adjAmountText.toLongOrNull() ?: 0L
                        if (major != 0L) {
                            onPostAdjustment(major * 100L, adjReason)
                            adjReason = ""
                        }
                    },
                    enabled = adjReason.trim().length >= 4 && (adjAmountText.toLongOrNull() ?: 0L) != 0L,
                    colors = ButtonDefaults.buttonColors(containerColor = BrassGold, contentColor = OnBrassGold),
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 48.dp)
                ) {
                    Text("Post Adjustment Entry")
                }
            }
        }
    }
}
