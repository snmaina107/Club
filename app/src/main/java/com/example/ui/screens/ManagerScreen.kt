package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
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
fun ManagerScreen(
    domainState: HospitalityState,
    uiState: TableFlowUiState,
    viewModel: TableFlowViewModel,
    modifier: Modifier = Modifier
) {
    var selectedSubTab by remember { mutableIntStateOf(0) }
    val kpis = remember(
        domainState.reservations,
        domainState.orders,
        domainState.sessions,
        domainState.deposits,
        domainState.exceptions,
        domainState.posMode
    ) {
        viewModel.repository.computeManagerKpis()
    }
    val timeFmt = remember { SimpleDateFormat("HH:mm:ss", Locale.US) }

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
                    title = "Manager Console",
                    subtitle = kpis.sourceAttribution,
                    trailing = { SandboxBannerChip() }
                )

                SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                    val tabs = listOf("KPIs", "Issues (${kpis.openExceptionsCount})", "Config", "Audit")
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
                                .testTag("manager_tab_$idx")
                        ) {
                            Text(label, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                }
            }
        }

        when (selectedSubTab) {
            0 -> {
                // North-Star Metrics Grid (PRD Section 1.3 & 21.3)
                item {
                    Column(
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.padding(horizontal = 16.dp)
                    ) {
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            KpiCard(
                                label = "Median Time to 1st Order",
                                value = kpis.medianTimeToFirstOrderMinutes?.let { "${it} min" } ?: "Unavailable",
                                note = "North-star CX metric",
                                accent = EmeraldVerified,
                                modifier = Modifier.weight(1f)
                            )
                            KpiCard(
                                label = "Rev / Admitted Guest",
                                value = kpis.revenuePerAdmittedGuestMinor?.let { Money(it).format() } ?: "Unavailable",
                                note = "${kpis.admittedGuests} admitted guest(s)",
                                accent = BrassGold,
                                modifier = Modifier.weight(1f)
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            KpiCard(
                                label = "Product Revenue",
                                value = Money(kpis.totalProductRevenueMinor).format(),
                                note = "${kpis.totalOrders} orders (${kpis.deliveredOrders} delivered)",
                                modifier = Modifier.weight(1f)
                            )
                            KpiCard(
                                label = "Deposits Held (Sep.)",
                                value = Money(kpis.totalDepositsHeldMinor).format(),
                                note = "Not double-counted",
                                accent = InfoSlate,
                                modifier = Modifier.weight(1f)
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            KpiCard(
                                label = "Avg Order Value",
                                value = kpis.averageOrderValueMinor?.let { Money(it).format() } ?: "—",
                                note = "Purchase conv: ${kpis.purchaseConversionPercent?.let { "$it%" } ?: "—"}",
                                modifier = Modifier.weight(1f)
                            )
                            KpiCard(
                                label = "Fulfilment Median",
                                value = kpis.medianFulfilmentMinutes?.let { "${it} min" } ?: "—",
                                note = "No-shows: ${kpis.noShowCount} (${kpis.noShowRatePercent ?: 0}%)",
                                accent = if (kpis.noShowCount > 0) WarningAmber else EmeraldVerified,
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }

                // Revenue by Channel Bar Chart (Custom Canvas)
                item {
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
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("Revenue by Order Channel", style = MaterialTheme.typography.titleMedium, color = WarmIvory)
                                StatusPill("${kpis.tableUtilisationPercent}% TABLES LIVE", BrassGoldSoft, BrassGold)
                            }

                            val entries = kpis.revenueByChannel.entries.toList()
                            val maxVal = (entries.maxOfOrNull { it.value } ?: 1L).coerceAtLeast(1L)

                            Canvas(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(110.dp)
                            ) {
                                val gap = 24f
                                val barWidth = (size.width - gap * (entries.size - 1)) / entries.size.coerceAtLeast(1)
                                entries.forEachIndexed { idx, (channel, amount) ->
                                    val barColor = when (channel) {
                                        OrderChannel.TABLE_QR -> BrassGold
                                        OrderChannel.WAITER -> SavannaTerracotta
                                        else -> EmeraldVerified
                                    }
                                    val frac = (amount.toFloat() / maxVal.toFloat()).coerceIn(0.05f, 1f)
                                    val h = size.height * frac
                                    val x = idx * (barWidth + gap)
                                    drawRoundRect(
                                        color = SurfaceHighest,
                                        topLeft = Offset(x, 0f),
                                        size = Size(barWidth, size.height),
                                        cornerRadius = CornerRadius(14f, 14f)
                                    )
                                    drawRoundRect(
                                        color = if (amount == 0L) barColor.copy(alpha = 0.25f) else barColor,
                                        topLeft = Offset(x, size.height - h),
                                        size = Size(barWidth, h),
                                        cornerRadius = CornerRadius(14f, 14f)
                                    )
                                }
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                entries.forEach { (ch, amt) ->
                                    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.weight(1f)) {
                                        Text(ch.label, style = MaterialTheme.typography.labelSmall, color = WarmMuted)
                                        Text(
                                            Money(amt).format(),
                                            style = MaterialTheme.typography.labelMedium.copy(fontFamily = MonoFontFamily),
                                            color = WarmIvory
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            1 -> {
                // Reconciliation Exceptions Queue
                if (domainState.exceptions.isEmpty()) {
                    item {
                        EmptyStateCard(
                            icon = Icons.Outlined.TaskAlt,
                            title = "All reconciled!",
                            subtitle = "Zero payment, POS, or minimum-spend exceptions open.",
                            modifier = Modifier.padding(horizontal = 16.dp)
                        )
                    }
                } else {
                    items(domainState.exceptions, key = { it.id }) { exc ->
                        var note by remember { mutableStateOf("Verified against sandbox log") }
                        val isOpen = exc.status == ExceptionStatus.OPEN
                        Surface(
                            color = SurfaceLow,
                            shape = MaterialTheme.shapes.large,
                            border = BorderStroke(1.dp, if (isOpen) WarningAmber.copy(alpha = 0.45f) else WarmOutlineSubtle),
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp)
                        ) {
                            Column(
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                                modifier = Modifier.padding(16.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    StatusPill(
                                        text = exc.type.label.uppercase(),
                                        containerColor = if (isOpen) WarningSoft else EmeraldSoft,
                                        contentColor = if (isOpen) WarningAmber else EmeraldVerified
                                    )
                                    exc.amountMinor?.let {
                                        Text(
                                            Money(it).format(),
                                            style = MaterialTheme.typography.titleSmall.copy(fontFamily = MonoFontFamily),
                                            color = WarmIvory
                                        )
                                    }
                                }
                                Text(exc.title, style = MaterialTheme.typography.titleMedium, color = WarmIvory)
                                Text(exc.detail, style = MaterialTheme.typography.bodySmall, color = WarmMuted)
                                Text("Ref: ${exc.targetRef} • Owner: ${exc.owner}", style = MaterialTheme.typography.labelSmall.copy(fontFamily = MonoFontFamily), color = WarmMuted)

                                if (isOpen) {
                                    OutlinedTextField(
                                        value = note,
                                        onValueChange = { note = it.take(100) },
                                        label = { Text("Resolution note") },
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                    Button(
                                        onClick = { viewModel.resolveException(exc.id, note) },
                                        colors = ButtonDefaults.buttonColors(containerColor = BrassGold, contentColor = OnBrassGold),
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .heightIn(min = 48.dp)
                                    ) {
                                        Text("Mark Resolved (Audited)")
                                    }
                                } else {
                                    Text(
                                        text = "Resolved by ${exc.resolvedBy}: ${exc.resolutionNote}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = EmeraldVerified
                                    )
                                }
                            }
                        }
                    }
                }
            }

            2 -> {
                // Live POS Mode, Table Config & Menu Availability
                item {
                    Surface(
                        color = SurfaceLow,
                        shape = MaterialTheme.shapes.large,
                        border = BorderStroke(1.dp, WarmOutlineSubtle),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp)
                    ) {
                        Column(
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.padding(16.dp)
                        ) {
                            Text("POS Connector Mode", style = MaterialTheme.typography.titleMedium, color = WarmIvory)
                            Text("Test standalone operation, synced sandbox POS, or recoverable timeout failures.", style = MaterialTheme.typography.bodySmall, color = WarmMuted)
                            PosIntegrationMode.entries.forEach { mode ->
                                val selected = domainState.posMode == mode
                                Surface(
                                    color = if (selected) BrassGoldSoft else SurfaceMid,
                                    shape = RoundedCornerShape(12.dp),
                                    border = BorderStroke(1.dp, if (selected) BrassGold else WarmOutlineSubtle),
                                    onClick = { viewModel.setPosMode(mode) },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(min = 52.dp)
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                                        modifier = Modifier.padding(12.dp)
                                    ) {
                                        RadioButton(selected = selected, onClick = { viewModel.setPosMode(mode) })
                                        Column {
                                            Text(mode.label, style = MaterialTheme.typography.titleSmall, color = if (selected) BrassGold else WarmIvory)
                                            Text(mode.description, style = MaterialTheme.typography.bodySmall, color = WarmMuted)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                item {
                    SectionHeader("Table Inventory", "Toggle bookable or tune min spend", modifier = Modifier.padding(horizontal = 16.dp))
                }
                items(domainState.tables, key = { it.id }) { tbl ->
                    Surface(
                        color = SurfaceLow,
                        shape = RoundedCornerShape(16.dp),
                        border = BorderStroke(1.dp, WarmOutlineSubtle),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp)
                    ) {
                        Column(
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.padding(14.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column {
                                    Text("${tbl.tableCode} • ${tbl.displayName}", style = MaterialTheme.typography.titleSmall, color = WarmIvory)
                                    Text("Max ${tbl.capacityMax} • ${tbl.category.label}", style = MaterialTheme.typography.bodySmall, color = WarmMuted)
                                }
                                Switch(
                                    checked = tbl.isBookable,
                                    onCheckedChange = { viewModel.toggleTableBookable(tbl.id) }
                                )
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    "Min spend: ${Money(tbl.minimumSpendMinor).format()}",
                                    style = MaterialTheme.typography.labelLarge.copy(fontFamily = MonoFontFamily),
                                    color = BrassGold
                                )
                                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                    FilledTonalIconButton(
                                        onClick = { viewModel.adjustTableMinSpend(tbl.id, -50_000L) },
                                        modifier = Modifier.size(48.dp)
                                    ) {
                                        Icon(Icons.Outlined.Remove, contentDescription = "Decrease min spend by 500 KES")
                                    }
                                    FilledTonalIconButton(
                                        onClick = { viewModel.adjustTableMinSpend(tbl.id, 50_000L) },
                                        modifier = Modifier.size(48.dp)
                                    ) {
                                        Icon(Icons.Outlined.Add, contentDescription = "Increase min spend by 500 KES")
                                    }
                                }
                            }
                        }
                    }
                }

                item {
                    SectionHeader("Menu Stock & Eligibility", "Sold-out items block checkout instantly", modifier = Modifier.padding(horizontal = 16.dp))
                }
                items(domainState.products, key = { it.id }) { prod ->
                    Surface(
                        color = SurfaceLow,
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(1.dp, WarmOutlineSubtle),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp)
                    ) {
                        Row(
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(12.dp)
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(prod.name, style = MaterialTheme.typography.titleSmall, color = WarmIvory)
                                Text(
                                    "${Money(prod.priceMinor).format()} • Min-spend: ${if (prod.qualifiesForMinSpend) "Yes" else "No"}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = WarmMuted
                                )
                            }
                            FilterChip(
                                selected = prod.qualifiesForMinSpend,
                                onClick = { viewModel.toggleProductMinSpend(prod.id) },
                                label = { Text("Min\$") },
                                modifier = Modifier
                                    .padding(end = 6.dp)
                                    .heightIn(min = 48.dp)
                            )
                            Switch(
                                checked = prod.isAvailable,
                                onCheckedChange = { viewModel.toggleProductAvailability(prod.id) }
                            )
                        }
                    }
                }
            }

            else -> {
                // Immutable Audit Log
                items(domainState.auditLogs, key = { it.id }) { log ->
                    Surface(
                        color = SurfaceLow,
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(1.dp, WarmOutlineSubtle),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp)
                    ) {
                        Column(
                            verticalArrangement = Arrangement.spacedBy(3.dp),
                            modifier = Modifier.padding(14.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(
                                    log.action,
                                    style = MaterialTheme.typography.labelLarge.copy(fontFamily = MonoFontFamily),
                                    color = BrassGold
                                )
                                Text(
                                    timeFmt.format(Date(log.createdAtMillis)),
                                    style = MaterialTheme.typography.labelSmall.copy(fontFamily = MonoFontFamily),
                                    color = WarmMuted
                                )
                            }
                            Text(
                                "${log.actorRole.displayName} → ${log.target}",
                                style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                                color = WarmIvory
                            )
                            Text(log.reason, style = MaterialTheme.typography.bodySmall, color = WarmMuted)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun KpiCard(
    label: String,
    value: String,
    note: String,
    modifier: Modifier = Modifier,
    accent: Color = WarmIvory
) {
    Surface(
        color = SurfaceLow,
        shape = MaterialTheme.shapes.large,
        border = BorderStroke(1.dp, WarmOutlineSubtle),
        modifier = modifier
    ) {
        Column(
            verticalArrangement = Arrangement.spacedBy(4.dp),
            modifier = Modifier.padding(14.dp)
        ) {
            Text(label, style = MaterialTheme.typography.labelSmall, color = WarmMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(
                value,
                style = MaterialTheme.typography.titleLarge.copy(fontFamily = MonoFontFamily, fontWeight = FontWeight.Bold),
                color = accent,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(note, style = MaterialTheme.typography.labelSmall, color = WarmMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}
