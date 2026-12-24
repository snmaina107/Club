package com.example.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowForward
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.R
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
fun KioskScreen(
    domainState: HospitalityState,
    uiState: TableFlowUiState,
    viewModel: TableFlowViewModel,
    modifier: Modifier = Modifier
) {
    val availableTables = remember(domainState.tables, domainState.reservations, domainState.sessions, uiState.partySize, uiState.nowMillis / 5000L) {
        viewModel.repository.getAvailableTables(uiState.partySize, uiState.nowMillis)
    }

    var selectedTableForBooking by remember { mutableStateOf<VenueTable?>(null) }
    var bookingGeneralAdmission by remember { mutableStateOf(false) }

    val activeHold = remember(domainState.reservations, uiState.activeHoldId) {
        domainState.reservations.firstOrNull { it.id == uiState.activeHoldId }
    }
    val activePayment = remember(domainState.payments, uiState.activePaymentId) {
        domainState.payments.firstOrNull { it.id == uiState.activePaymentId }
    }

    val activePasses = remember(domainState.reservations) {
        domainState.reservations.filter { it.passToken != null }
    }

    LazyColumn(
        contentPadding = PaddingValues(bottom = 110.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
        modifier = modifier.fillMaxSize()
    ) {
        // Hero Banner
        item {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(230.dp)
            ) {
                BundledImage(
                    resId = R.drawable.img_venue_hero,
                    contentDescription = stringResource(R.string.cd_venue_hero),
                    modifier = Modifier.fillMaxSize()
                )
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                colors = listOf(
                                    EspressoBg.copy(alpha = 0.25f),
                                    EspressoBg.copy(alpha = 0.65f),
                                    EspressoBg
                                )
                            )
                        )
                )
                Column(
                    verticalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(16.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        StatusPill(
                            text = "OPEN • ${domainState.branch.operatingHours}",
                            containerColor = EspressoBg.copy(alpha = 0.78f),
                            contentColor = EmeraldVerified,
                            icon = Icons.Outlined.FiberManualRecord
                        )
                        SandboxBannerChip()
                    }
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(
                            text = domainState.branch.venueName,
                            style = MaterialTheme.typography.displaySmall,
                            color = WarmIvory
                        )
                        Text(
                            text = "${domainState.branch.branchName} • ${domainState.branch.address}",
                            style = MaterialTheme.typography.bodySmall,
                            color = WarmMuted
                        )
                    }
                }
            }
        }

        // Role Switcher
        item {
            RoleSwitcherBar(
                activeRole = uiState.activeRole,
                onSelectRole = viewModel::selectRole
            )
        }

        // Mode Segmented Control
        item {
            SingleChoiceSegmentedButtonRow(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp)
            ) {
                val modes = listOf("Reserve Table", "General Entry", "My Passes (${activePasses.size})")
                modes.forEachIndexed { idx, label ->
                    SegmentedButton(
                        selected = uiState.kioskMode == idx,
                        onClick = { viewModel.setKioskMode(idx) },
                        shape = SegmentedButtonDefaults.itemShape(idx, modes.size),
                        colors = SegmentedButtonDefaults.colors(
                            activeContainerColor = BrassGoldSoft,
                            activeContentColor = BrassGold,
                            inactiveContainerColor = SurfaceMid,
                            inactiveContentColor = WarmMuted,
                            activeBorderColor = BrassGold.copy(alpha = 0.6f),
                            inactiveBorderColor = WarmOutlineSubtle
                        ),
                        modifier = Modifier
                            .heightIn(min = 48.dp)
                            .testTag("kiosk_mode_$idx")
                    ) {
                        Text(
                            text = label,
                            style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }
        }

        when (uiState.kioskMode) {
            0 -> {
                // Party Size Stepper Card
                item {
                    Surface(
                        color = SurfaceLow,
                        shape = MaterialTheme.shapes.large,
                        border = BorderStroke(1.dp, WarmOutlineSubtle),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp)
                    ) {
                        Row(
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(16.dp)
                        ) {
                            Column {
                                Text(
                                    text = "Step 1 • Group Size",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = BrassGold
                                )
                                Text(
                                    text = "${uiState.partySize} ${if (uiState.partySize == 1) "Guest" else "Guests"}",
                                    style = MaterialTheme.typography.headlineMedium,
                                    color = WarmIvory
                                )
                                Text(
                                    text = "${availableTables.size} eligible tables right now",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = WarmMuted
                                )
                            }
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                FilledTonalIconButton(
                                    onClick = { viewModel.updatePartySize(-1) },
                                    enabled = uiState.partySize > 1,
                                    modifier = Modifier
                                        .size(48.dp)
                                        .testTag("party_minus_button")
                                ) {
                                    Icon(Icons.Outlined.Remove, contentDescription = "Decrease group size")
                                }
                                Text(
                                    text = "${uiState.partySize}",
                                    style = MaterialTheme.typography.titleLarge.copy(fontFamily = MonoFontFamily),
                                    color = WarmIvory,
                                    modifier = Modifier.widthIn(min = 28.dp)
                                )
                                FilledTonalIconButton(
                                    onClick = { viewModel.updatePartySize(1) },
                                    enabled = uiState.partySize < 12,
                                    colors = IconButtonDefaults.filledTonalIconButtonColors(
                                        containerColor = BrassGoldSoft,
                                        contentColor = BrassGold
                                    ),
                                    modifier = Modifier
                                        .size(48.dp)
                                        .testTag("party_plus_button")
                                ) {
                                    Icon(Icons.Outlined.Add, contentDescription = "Increase group size")
                                }
                            }
                        }
                    }
                }

                // Non-alcohol transparent policy banner
                item {
                    Surface(
                        color = InfoSoft,
                        shape = MaterialTheme.shapes.medium,
                        border = BorderStroke(1.dp, InfoSlate.copy(alpha = 0.25f)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp)
                    ) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(12.dp)
                        ) {
                            Icon(Icons.Outlined.Policy, contentDescription = null, tint = InfoSlate, modifier = Modifier.size(18.dp))
                            Text(
                                text = "Minimum spend applies to qualifying food, mocktails, coffee & juices. Deposits are credited to your final bill — never double-counted.",
                                style = MaterialTheme.typography.bodySmall,
                                color = WarmIvory.copy(alpha = 0.9f)
                            )
                        }
                    }
                }

                // Section Title
                item {
                    SectionHeader(
                        title = "Eligible Tables",
                        subtitle = "Computed live from active holds, bookings & sessions",
                        modifier = Modifier.padding(horizontal = 16.dp)
                    )
                }

                if (availableTables.isEmpty()) {
                    item {
                        EmptyStateCard(
                            icon = Icons.Outlined.EventBusy,
                            title = "No open tables for ${uiState.partySize} guests",
                            subtitle = "Try a smaller group size or choose General Admission for instant entry.",
                            modifier = Modifier.padding(horizontal = 16.dp)
                        )
                    }
                } else {
                    items(availableTables, key = { it.id }) { table ->
                        TableOptionCard(
                            table = table,
                            partySize = uiState.partySize,
                            onSelect = { selectedTableForBooking = table },
                            modifier = Modifier.padding(horizontal = 16.dp)
                        )
                    }
                }
            }

            1 -> {
                // General Admission Path (Journey B)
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
                            verticalArrangement = Arrangement.spacedBy(14.dp),
                            modifier = Modifier.padding(20.dp)
                        ) {
                            Row(
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                StatusPill(
                                    text = "STANDING / BAR LOUNGE",
                                    containerColor = TerracottaSoft,
                                    contentColor = SavannaTerracotta,
                                    icon = Icons.Outlined.ConfirmationNumber
                                )
                                Text(
                                    text = "${Money(domainState.branch.generalAdmissionFeeMinor).format()} / guest",
                                    style = MaterialTheme.typography.titleMedium.copy(fontFamily = MonoFontFamily),
                                    color = BrassGold
                                )
                            }
                            Text(
                                text = "General Admission Entry",
                                style = MaterialTheme.typography.headlineMedium,
                                color = WarmIvory
                            )
                            Text(
                                text = "Immediate venue access with zero minimum-spend commitment. General admission does NOT guarantee a reserved table unless one is allocated by staff.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = WarmMuted
                            )
                            HorizontalDivider(color = WarmOutlineSubtle)
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column {
                                    Text("Guests", style = MaterialTheme.typography.labelSmall, color = WarmMuted)
                                    Text(
                                        text = "${uiState.partySize} × ${Money(domainState.branch.generalAdmissionFeeMinor).format()}",
                                        style = MaterialTheme.typography.titleSmall.copy(fontFamily = MonoFontFamily),
                                        color = WarmIvory
                                    )
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                    FilledTonalIconButton(
                                        onClick = { viewModel.updatePartySize(-1) },
                                        enabled = uiState.partySize > 1,
                                        modifier = Modifier.size(48.dp)
                                    ) {
                                        Icon(Icons.Outlined.Remove, contentDescription = "Decrease guests")
                                    }
                                    FilledTonalIconButton(
                                        onClick = { viewModel.updatePartySize(1) },
                                        enabled = uiState.partySize < 12,
                                        modifier = Modifier.size(48.dp)
                                    ) {
                                        Icon(Icons.Outlined.Add, contentDescription = "Increase guests")
                                    }
                                }
                            }
                            Button(
                                onClick = { bookingGeneralAdmission = true },
                                shape = RoundedCornerShape(14.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = BrassGold, contentColor = OnBrassGold),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(52.dp)
                                    .testTag("start_general_entry_button")
                            ) {
                                Text(
                                    text = "Hold Entry Pass • ${Money(domainState.branch.generalAdmissionFeeMinor * uiState.partySize).format()}",
                                    style = MaterialTheme.typography.labelLarge
                                )
                            }
                        }
                    }
                }
            }

            else -> {
                // Active Entry Passes (Digital Pass + QR Matrix)
                item {
                    SectionHeader(
                        title = "Digital Entry Passes",
                        subtitle = "Present once to Security for atomic check-in",
                        modifier = Modifier.padding(horizontal = 16.dp)
                    )
                }
                if (activePasses.isEmpty()) {
                    item {
                        EmptyStateCard(
                            icon = Icons.Outlined.QrCode2,
                            title = "No passes issued yet",
                            subtitle = "Reserve a table or hold general entry to generate a one-time pass.",
                            modifier = Modifier.padding(horizontal = 16.dp)
                        )
                    }
                } else {
                    items(activePasses, key = { it.id }) { res ->
                        DigitalPassCard(
                            reservation = res,
                            onVerifyAsSecurity = {
                                res.passToken?.let { viewModel.jumpToVerifyPass(it) }
                            },
                            modifier = Modifier.padding(horizontal = 16.dp)
                        )
                    }
                }
            }
        }
    }

    // Commitment Disclosure Dialog (before creating hold)
    if (selectedTableForBooking != null || bookingGeneralAdmission) {
        CommitmentDisclosureDialog(
            table = selectedTableForBooking,
            isGeneralAdmission = bookingGeneralAdmission,
            partySize = uiState.partySize,
            gaFeeMinor = domainState.branch.generalAdmissionFeeMinor,
            holdMinutes = domainState.branch.holdDurationSeconds / 60,
            onDismiss = {
                selectedTableForBooking = null
                bookingGeneralAdmission = false
            },
            onConfirmHold = { guestName, phone ->
                viewModel.startTableHold(
                    tableId = selectedTableForBooking?.id,
                    isGeneralAdmission = bookingGeneralAdmission,
                    guestName = guestName,
                    phone = phone
                )
                selectedTableForBooking = null
                bookingGeneralAdmission = false
            }
        )
    }

    // Active Hold + Sandbox M-Pesa Payment Sheet
    if (activeHold != null) {
        HoldPaymentSheet(
            reservation = activeHold,
            payment = activePayment,
            nowMillis = uiState.nowMillis,
            canTestDuplicate = uiState.lastCallbackEventId != null,
            onInitiatePayment = viewModel::initiateSandboxStkPush,
            onSimulateSuccess = { viewModel.simulateCallback(PaymentStatus.SUCCEEDED) },
            onSimulateDuplicate = { viewModel.simulateCallback(PaymentStatus.SUCCEEDED, reuseLastEventId = true) },
            onSimulateFailure = { viewModel.simulateCallback(PaymentStatus.FAILED) },
            onSimulateAmbiguous = { viewModel.simulateCallback(PaymentStatus.REQUIRES_RECONCILIATION) },
            onCancelHold = viewModel::cancelActiveHold,
            onDone = viewModel::dismissHoldSheet
        )
    }
}

@Composable
private fun TableOptionCard(
    table: VenueTable,
    partySize: Int,
    onSelect: () -> Unit,
    modifier: Modifier = Modifier
) {
    val isVip = table.category == TableCategory.VIP
    Surface(
        color = SurfaceLow,
        shape = MaterialTheme.shapes.large,
        border = BorderStroke(1.dp, if (isVip) BrassGold.copy(alpha = 0.45f) else WarmOutlineSubtle),
        modifier = modifier
            .fillMaxWidth()
            .clickable(onClick = onSelect)
            .testTag("table_card_${table.tableCode.lowercase()}")
    ) {
        Column {
            if (isVip) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(120.dp)
                ) {
                    BundledImage(
                        resId = R.drawable.img_table_vip,
                        contentDescription = stringResource(R.string.cd_vip_table),
                        modifier = Modifier.fillMaxSize()
                    )
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(
                                Brush.verticalGradient(listOf(Color.Transparent, SurfaceLow.copy(alpha = 0.92f)))
                            )
                    )
                    StatusPill(
                        text = "VIP BOOTH",
                        containerColor = BrassGoldSoft.copy(alpha = 0.95f),
                        contentColor = BrassGold,
                        icon = Icons.Outlined.WorkspacePremium,
                        modifier = Modifier
                            .align(Alignment.TopStart)
                            .padding(12.dp)
                    )
                }
            }
            Column(
                verticalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier.padding(16.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.Top
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(
                                text = table.tableCode,
                                style = MaterialTheme.typography.titleMedium.copy(fontFamily = MonoFontFamily),
                                color = BrassGold
                            )
                            Text(
                                text = table.displayName,
                                style = MaterialTheme.typography.titleMedium,
                                color = WarmIvory,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Text(
                            text = "${table.serviceArea} • Up to ${table.capacityMax} guests • ${table.reservationDurationMinutes / 60}h window",
                            style = MaterialTheme.typography.bodySmall,
                            color = WarmMuted
                        )
                    }
                    if (!isVip) {
                        StatusPill(
                            text = table.category.label.uppercase(),
                            containerColor = SurfaceHigh,
                            contentColor = WarmIvory
                        )
                    }
                }

                // Clear separation of Minimum Spend vs Deposit (PRD Section 12.2)
                Row(
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    MetricBox(
                        label = "Min. Spend",
                        value = Money(table.minimumSpendMinor).format(),
                        sub = table.shortfallPolicy.label,
                        modifier = Modifier.weight(1f)
                    )
                    MetricBox(
                        label = "Deposit Due",
                        value = Money(table.depositAmountMinor).format(),
                        sub = "Credited to bill",
                        accent = BrassGold,
                        modifier = Modifier.weight(1f)
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    val note = if (partySize < table.capacityMin) {
                        "Recommended min ${table.capacityMin} guests"
                    } else {
                        "Fits party of $partySize comfortably"
                    }
                    Text(
                        text = note,
                        style = MaterialTheme.typography.labelSmall,
                        color = if (partySize < table.capacityMin) WarningAmber else EmeraldVerified
                    )
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Text(
                            text = "Hold Table",
                            style = MaterialTheme.typography.labelLarge,
                            color = BrassGold
                        )
                        Icon(
                            imageVector = Icons.AutoMirrored.Outlined.ArrowForward,
                            contentDescription = null,
                            tint = BrassGold,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun MetricBox(
    label: String,
    value: String,
    sub: String,
    modifier: Modifier = Modifier,
    accent: Color = WarmIvory
) {
    Surface(
        color = SurfaceMid,
        shape = RoundedCornerShape(12.dp),
        modifier = modifier
    ) {
        Column(modifier = Modifier.padding(10.dp)) {
            Text(label, style = MaterialTheme.typography.labelSmall, color = WarmMuted)
            Text(
                value,
                style = MaterialTheme.typography.titleMedium.copy(fontFamily = MonoFontFamily),
                color = accent
            )
            Text(sub, style = MaterialTheme.typography.labelSmall, color = WarmMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
private fun DigitalPassCard(
    reservation: Reservation,
    onVerifyAsSecurity: () -> Unit,
    modifier: Modifier = Modifier
) {
    val isConfirmed = reservation.status == ReservationStatus.CONFIRMED
    val statusColor = when (reservation.status) {
        ReservationStatus.CONFIRMED -> EmeraldVerified
        ReservationStatus.SEATED, ReservationStatus.CHECKED_IN -> BrassGold
        ReservationStatus.NO_SHOW, ReservationStatus.EXPIRED, ReservationStatus.CANCELLED -> ErrorRose
        else -> WarmMuted
    }
    val statusBg = when (reservation.status) {
        ReservationStatus.CONFIRMED -> EmeraldSoft
        ReservationStatus.SEATED, ReservationStatus.CHECKED_IN -> BrassGoldSoft
        ReservationStatus.NO_SHOW, ReservationStatus.EXPIRED, ReservationStatus.CANCELLED -> ErrorSoft
        else -> SurfaceHigh
    }
    val timeFmt = remember { SimpleDateFormat("HH:mm", Locale.US) }

    Surface(
        color = SurfaceLow,
        shape = MaterialTheme.shapes.large,
        border = BorderStroke(1.dp, statusColor.copy(alpha = 0.4f)),
        modifier = modifier.fillMaxWidth()
    ) {
        Column(
            verticalArrangement = Arrangement.spacedBy(14.dp),
            modifier = Modifier.padding(16.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        text = if (reservation.isGeneralAdmission) "General Admission" else "Table ${reservation.tableCode}",
                        style = MaterialTheme.typography.titleLarge,
                        color = WarmIvory
                    )
                    Text(
                        text = "${reservation.guestName} • Party of ${reservation.partySize} • ${timeFmt.format(Date(reservation.startAtMillis))}",
                        style = MaterialTheme.typography.bodySmall,
                        color = WarmMuted
                    )
                }
                StatusPill(
                    text = reservation.status.label.uppercase(),
                    containerColor = statusBg,
                    contentColor = statusColor
                )
            }

            if (reservation.passToken != null) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(16.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    QrPassMatrix(
                        token = reservation.passToken,
                        contentDescription = stringResource(R.string.cd_qr_pass),
                        modifier = Modifier.size(104.dp)
                    )
                    Column(
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("One-Time Pass Code", style = MaterialTheme.typography.labelSmall, color = WarmMuted)
                        Text(
                            text = reservation.passToken,
                            style = MaterialTheme.typography.titleMedium.copy(
                                fontFamily = MonoFontFamily,
                                fontWeight = FontWeight.Bold
                            ),
                            color = BrassGold
                        )
                        Text(
                            text = if (reservation.passUsedAtMillis != null) {
                                "Consumed at ${timeFmt.format(Date(reservation.passUsedAtMillis))}. Replay blocked."
                            } else {
                                "Deposit held: ${Money(reservation.depositAmountMinor).format()}"
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = WarmMuted
                        )
                        OutlinedButton(
                            onClick = onVerifyAsSecurity,
                            shape = RoundedCornerShape(10.dp),
                            border = BorderStroke(1.dp, if (isConfirmed) EmeraldVerified else WarmOutline),
                            modifier = Modifier
                                .heightIn(min = 48.dp)
                                .testTag("verify_pass_shortcut_${reservation.passToken}")
                        ) {
                            Icon(Icons.Outlined.VerifiedUser, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(if (isConfirmed) "Check In (Security)" else "Test Replay Guard")
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun CommitmentDisclosureDialog(
    table: VenueTable?,
    isGeneralAdmission: Boolean,
    partySize: Int,
    gaFeeMinor: Long,
    holdMinutes: Int,
    onDismiss: () -> Unit,
    onConfirmHold: (String, String) -> Unit
) {
    var guestName by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("+254712") }
    var agreed by remember { mutableStateOf(false) }

    val depositDue = if (isGeneralAdmission) gaFeeMinor * partySize else table?.depositAmountMinor ?: 0L
    val minSpend = if (isGeneralAdmission) 0L else table?.minimumSpendMinor ?: 0L

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = SurfaceMid,
        title = {
            Text(
                text = if (isGeneralAdmission) "General Entry Terms" else "Review Table Commitment",
                style = MaterialTheme.typography.headlineMedium,
                color = WarmIvory
            )
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = if (isGeneralAdmission) "Party of $partySize • No guaranteed reserved seating"
                    else "${table?.tableCode} (${table?.displayName}) • Party of $partySize (max ${table?.capacityMax})",
                    style = MaterialTheme.typography.titleSmall,
                    color = BrassGold
                )
                Surface(color = SurfaceLow, shape = RoundedCornerShape(12.dp)) {
                    Column(
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(12.dp)
                    ) {
                        if (!isGeneralAdmission) {
                            Text("Minimum spend: ${Money(minSpend).format()}", style = MaterialTheme.typography.bodySmall.copy(fontFamily = MonoFontFamily), color = WarmIvory)
                        }
                        Text("Prepayment / deposit: ${Money(depositDue).format()}", style = MaterialTheme.typography.bodySmall.copy(fontFamily = MonoFontFamily), color = BrassGold)
                        Text(
                            text = if (isGeneralAdmission) "Includes entry only. Ordering uses the same live menu."
                            else table?.shortfallPolicy?.disclosure ?: "",
                            style = MaterialTheme.typography.bodySmall,
                            color = WarmMuted
                        )
                        Text(
                            text = "Hold expires automatically in $holdMinutes minutes if unpaid.",
                            style = MaterialTheme.typography.labelSmall,
                            color = WarningAmber
                        )
                    }
                }
                OutlinedTextField(
                    value = guestName,
                    onValueChange = { guestName = it.take(40) },
                    label = { Text("Guest display name (minimal)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = phone,
                    onValueChange = { phone = it.take(16) },
                    label = { Text("M-Pesa contact (+2547...)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 48.dp)
                        .clickable { agreed = !agreed }
                ) {
                    Checkbox(checked = agreed, onCheckedChange = { agreed = it })
                    Text(
                        "I understand the commitment & hold expiry terms.",
                        style = MaterialTheme.typography.bodySmall,
                        color = WarmIvory
                    )
                }
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss, modifier = Modifier.heightIn(min = 48.dp)) {
                Text("Cancel")
            }
        },
        confirmButton = {
            Button(
                onClick = { onConfirmHold(guestName, phone) },
                enabled = agreed,
                colors = ButtonDefaults.buttonColors(containerColor = BrassGold, contentColor = OnBrassGold),
                modifier = Modifier
                    .heightIn(min = 48.dp)
                    .testTag("confirm_hold_button")
            ) {
                Text("Lock Atomic Hold")
            }
        }
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun HoldPaymentSheet(
    reservation: Reservation,
    payment: PaymentRecord?,
    nowMillis: Long,
    canTestDuplicate: Boolean,
    onInitiatePayment: () -> Unit,
    onSimulateSuccess: () -> Unit,
    onSimulateDuplicate: () -> Unit,
    onSimulateFailure: () -> Unit,
    onSimulateAmbiguous: () -> Unit,
    onCancelHold: () -> Unit,
    onDone: () -> Unit
) {
    ModalBottomSheet(
        onDismissRequest = onDone,
        containerColor = SurfaceMid
    ) {
        Column(
            verticalArrangement = Arrangement.spacedBy(12.dp),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = if (reservation.status == ReservationStatus.CONFIRMED) "Reservation Confirmed" else "Checkout Hold & Payment",
                    style = MaterialTheme.typography.headlineMedium,
                    color = WarmIvory
                )
                SandboxBannerChip()
            }

            if (reservation.holdExpiresAtMillis != null && reservation.status.isActiveHoldOrBooking) {
                Surface(color = WarningSoft, shape = RoundedCornerShape(12.dp)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(12.dp)
                    ) {
                        Icon(Icons.Outlined.Timer, contentDescription = null, tint = WarningAmber, modifier = Modifier.size(18.dp))
                        Text(
                            text = "Table locked for you • Hold expires in ${formatCountdown(reservation.holdExpiresAtMillis, nowMillis)}",
                            style = MaterialTheme.typography.labelLarge.copy(fontFamily = MonoFontFamily),
                            color = WarningAmber
                        )
                    }
                }
            }

            Surface(color = SurfaceLow, shape = RoundedCornerShape(14.dp)) {
                Column(
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp)
                ) {
                    Text(
                        text = "${reservation.tableCode ?: "General Entry"} • ${reservation.guestName} (×${reservation.partySize})",
                        style = MaterialTheme.typography.titleMedium,
                        color = WarmIvory
                    )
                    Text(
                        text = "Amount Due: ${Money(reservation.depositAmountMinor).format()} (${reservation.phoneE164})",
                        style = MaterialTheme.typography.bodyMedium.copy(fontFamily = MonoFontFamily),
                        color = BrassGold
                    )
                    if (payment != null) {
                        Text(
                            text = "Ref: ${payment.providerRef} • Status: ${payment.status.label}",
                            style = MaterialTheme.typography.labelSmall.copy(fontFamily = MonoFontFamily),
                            color = when (payment.status) {
                                PaymentStatus.SUCCEEDED -> EmeraldVerified
                                PaymentStatus.FAILED -> ErrorRose
                                PaymentStatus.REQUIRES_RECONCILIATION -> WarningAmber
                                else -> InfoSlate
                            }
                        )
                    }
                }
            }

            when {
                reservation.status == ReservationStatus.CONFIRMED && reservation.passToken != null -> {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        QrPassMatrix(
                            token = reservation.passToken,
                            contentDescription = stringResource(R.string.cd_qr_pass),
                            modifier = Modifier.size(88.dp)
                        )
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text("Verified Pass Issued", style = MaterialTheme.typography.labelSmall, color = EmeraldVerified)
                            Text(
                                reservation.passToken,
                                style = MaterialTheme.typography.titleLarge.copy(fontFamily = MonoFontFamily),
                                color = BrassGold
                            )
                            Text("Deposit recorded separately from product spend.", style = MaterialTheme.typography.bodySmall, color = WarmMuted)
                        }
                    }
                    if (canTestDuplicate) {
                        OutlinedButton(
                            onClick = onSimulateDuplicate,
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 48.dp)
                        ) {
                            Icon(Icons.Outlined.Replay, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Replay Same Callback (Test Idempotency)")
                        }
                    }
                    Button(
                        onClick = onDone,
                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldVerified, contentColor = EspressoBg),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(50.dp)
                    ) {
                        Text("View My Passes")
                    }
                }

                payment == null -> {
                    Text(
                        text = "STK Push initiation is NEVER proof of payment. Confirmation only happens after a validated server-side callback.",
                        style = MaterialTheme.typography.bodySmall,
                        color = WarmMuted
                    )
                    Button(
                        onClick = onInitiatePayment,
                        colors = ButtonDefaults.buttonColors(containerColor = BrassGold, contentColor = OnBrassGold),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(52.dp)
                            .testTag("initiate_stk_button")
                    ) {
                        Icon(Icons.Outlined.PhoneAndroid, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Initiate Sandbox M-Pesa STK Push")
                    }
                    TextButton(
                        onClick = onCancelHold,
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 48.dp)
                    ) {
                        Text("Release Hold & Cancel", color = ErrorRose)
                    }
                }

                else -> {
                    Text(
                        text = "Simulate Safaricom Daraja Callback (Development Only):",
                        style = MaterialTheme.typography.labelLarge,
                        color = WarmIvory
                    )
                    Button(
                        onClick = onSimulateSuccess,
                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldVerified, contentColor = EspressoBg),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(50.dp)
                            .testTag("simulate_payment_success")
                    ) {
                        Text("Confirm Verified Callback (ResultCode 0)")
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        OutlinedButton(
                            onClick = onSimulateAmbiguous,
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 48.dp)
                        ) {
                            Text("Ambiguous", maxLines = 1)
                        }
                        OutlinedButton(
                            onClick = onSimulateFailure,
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = ErrorRose),
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 48.dp)
                        ) {
                            Text("Decline", maxLines = 1)
                        }
                    }
                }
            }
        }
    }
}
