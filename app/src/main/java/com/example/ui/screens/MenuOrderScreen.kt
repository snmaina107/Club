package com.example.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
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
fun MenuOrderScreen(
    domainState: HospitalityState,
    uiState: TableFlowUiState,
    viewModel: TableFlowViewModel,
    modifier: Modifier = Modifier
) {
    val openSessions = remember(domainState.sessions) { domainState.sessions.filter { !it.isClosed } }
    val activeSession = remember(openSessions, uiState.selectedSessionId) {
        openSessions.firstOrNull { it.id == uiState.selectedSessionId } ?: openSessions.firstOrNull()
    }
    val earnedMinor = remember(domainState.spendLedger, activeSession) {
        activeSession?.let { viewModel.repository.getEligibleSpendMinor(it.id) } ?: 0L
    }
    val sessionOrders = remember(domainState.orders, activeSession) {
        activeSession?.let { ses -> domainState.orders.filter { it.sessionId == ses.id } } ?: emptyList()
    }

    val filteredProducts = remember(domainState.products, uiState.selectedMenuCategoryId) {
        if (uiState.selectedMenuCategoryId == null) domainState.products
        else domainState.products.filter { it.categoryId == uiState.selectedMenuCategoryId }
    }

    val cartCount = uiState.cartQuantities.values.sum()
    val cartTotalMinor = remember(uiState.cartQuantities, domainState.products) {
        uiState.cartQuantities.entries.sumOf { (id, qty) ->
            val price = domainState.products.firstOrNull { it.id == id }?.priceMinor ?: 0L
            price * qty.toLong()
        }
    }

    var showCartSheet by remember { mutableStateOf(false) }
    val timeFmt = remember { SimpleDateFormat("HH:mm", Locale.US) }

    Box(modifier = modifier.fillMaxSize()) {
        LazyColumn(
            contentPadding = PaddingValues(bottom = if (cartCount > 0) 150.dp else 100.dp, top = 12.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
            modifier = Modifier.fillMaxSize()
        ) {
            item {
                Column(
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.padding(horizontal = 16.dp)
                ) {
                    SectionHeader(
                        title = "Digital Menu",
                        subtitle = "Synced ${timeFmt.format(Date(domainState.menuLastUpdatedMillis))} • Non-alcoholic craft & grill",
                        trailing = {
                            if (activeSession != null) {
                                FilledTonalIconButton(
                                    onClick = { viewModel.requestAssistance(activeSession.tableCode) },
                                    colors = IconButtonDefaults.filledTonalIconButtonColors(
                                        containerColor = TerracottaSoft,
                                        contentColor = SavannaTerracotta
                                    ),
                                    modifier = Modifier
                                        .size(48.dp)
                                        .testTag("request_assistance_button")
                                ) {
                                    Icon(Icons.Outlined.SupportAgent, contentDescription = "Request waiter assistance")
                                }
                            }
                        }
                    )

                    // Order Channel Switch (same underlying order service!)
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        listOf(OrderChannel.TABLE_QR, OrderChannel.WAITER, OrderChannel.ENTRANCE).forEach { ch ->
                            val selected = uiState.selectedOrderChannel == ch
                            FilterChip(
                                selected = selected,
                                onClick = { viewModel.selectOrderChannel(ch) },
                                label = { Text(ch.label, maxLines = 1) },
                                colors = FilterChipDefaults.filterChipColors(
                                    containerColor = SurfaceMid,
                                    selectedContainerColor = BrassGoldSoft,
                                    selectedLabelColor = BrassGold
                                ),
                                modifier = Modifier.heightIn(min = 48.dp)
                            )
                        }
                    }
                }
            }

            // Active Table Session + Minimum-Spend Progress
            item {
                if (activeSession != null) {
                    Surface(
                        color = SurfaceLow,
                        shape = MaterialTheme.shapes.large,
                        border = BorderStroke(1.dp, BrassGold.copy(alpha = 0.35f)),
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
                                Column {
                                    Text(
                                        text = "Active Session • ${activeSession.tableCode}",
                                        style = MaterialTheme.typography.titleMedium.copy(fontFamily = MonoFontFamily),
                                        color = BrassGold
                                    )
                                    Text(
                                        text = "${activeSession.tableDisplayName} • ${activeSession.guestName} (×${activeSession.partySize})",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = WarmMuted
                                    )
                                }
                                StatusPill(
                                    text = "QR VERIFIED",
                                    containerColor = EmeraldSoft,
                                    contentColor = EmeraldVerified,
                                    icon = Icons.Outlined.QrCodeScanner
                                )
                            }
                            if (openSessions.size > 1) {
                                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    items(openSessions) { ses ->
                                        FilterChip(
                                            selected = ses.id == activeSession.id,
                                            onClick = { viewModel.selectSession(ses.id) },
                                            label = { Text(ses.tableCode) },
                                            modifier = Modifier.heightIn(min = 48.dp)
                                        )
                                    }
                                }
                            }
                            MinSpendProgressBar(
                                earnedMinor = earnedMinor,
                                targetMinor = activeSession.minimumSpendMinor,
                                depositPaidMinor = activeSession.depositPaidMinor
                            )
                        }
                    }
                } else {
                    EmptyStateCard(
                        icon = Icons.Outlined.TableRestaurant,
                        title = "No Active Table Session",
                        subtitle = "Check in a guest pass in Ops → Entry to activate table QR ordering.",
                        modifier = Modifier.padding(horizontal = 16.dp)
                    )
                }
            }

            // Live Order Tracker for Active Session
            if (sessionOrders.isNotEmpty()) {
                item {
                    Column(
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.padding(horizontal = 16.dp)
                    ) {
                        Text("Your Live Orders", style = MaterialTheme.typography.titleSmall, color = WarmMuted)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            items(sessionOrders.take(5), key = { it.id }) { ord ->
                                val statusColor = when (ord.status) {
                                    OrderStatus.DELIVERED -> EmeraldVerified
                                    OrderStatus.FAILED, OrderStatus.CANCELLED, OrderStatus.REFUNDED -> ErrorRose
                                    OrderStatus.READY -> BrassGold
                                    else -> InfoSlate
                                }
                                Surface(
                                    color = SurfaceMid,
                                    shape = RoundedCornerShape(14.dp),
                                    border = BorderStroke(1.dp, statusColor.copy(alpha = 0.4f))
                                ) {
                                    Column(
                                        verticalArrangement = Arrangement.spacedBy(4.dp),
                                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)
                                    ) {
                                        Row(
                                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Text(
                                                ord.orderNumber,
                                                style = MaterialTheme.typography.labelLarge.copy(fontFamily = MonoFontFamily),
                                                color = WarmIvory
                                            )
                                            StatusPill(
                                                text = ord.status.label.uppercase(),
                                                containerColor = statusColor.copy(alpha = 0.16f),
                                                contentColor = statusColor
                                            )
                                        }
                                        Text(
                                            text = "${ord.channel.label} • ${Money(ord.totalAmountMinor).format()} • ${ord.items.sumOf { it.quantity }} item(s)",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = WarmMuted
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Category Pills
            item {
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    contentPadding = PaddingValues(horizontal = 16.dp)
                ) {
                    item {
                        FilterChip(
                            selected = uiState.selectedMenuCategoryId == null,
                            onClick = { viewModel.selectMenuCategory(null) },
                            label = { Text("All") },
                            colors = FilterChipDefaults.filterChipColors(
                                containerColor = SurfaceMid,
                                selectedContainerColor = BrassGold,
                                selectedLabelColor = OnBrassGold
                            ),
                            modifier = Modifier.heightIn(min = 48.dp)
                        )
                    }
                    items(domainState.categories, key = { it.id }) { cat ->
                        FilterChip(
                            selected = uiState.selectedMenuCategoryId == cat.id,
                            onClick = { viewModel.selectMenuCategory(cat.id) },
                            label = { Text(cat.name) },
                            colors = FilterChipDefaults.filterChipColors(
                                containerColor = SurfaceMid,
                                selectedContainerColor = BrassGold,
                                selectedLabelColor = OnBrassGold
                            ),
                            modifier = Modifier.heightIn(min = 48.dp)
                        )
                    }
                }
            }

            // Menu Product Cards
            items(filteredProducts, key = { it.id }) { product ->
                val qty = uiState.cartQuantities[product.id] ?: 0
                MenuProductCard(
                    product = product,
                    quantityInCart = qty,
                    onAdd = { viewModel.addToCart(product.id) },
                    onRemove = { viewModel.decrementCart(product.id) },
                    modifier = Modifier.padding(horizontal = 16.dp)
                )
            }
        }

        // Docked Cart Bar
        AnimatedVisibility(
            visible = cartCount > 0,
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(horizontal = 16.dp, vertical = 14.dp)
        ) {
            Surface(
                color = BrassGold,
                contentColor = OnBrassGold,
                shape = RoundedCornerShape(18.dp),
                shadowElevation = 8.dp,
                onClick = { showCartSheet = true },
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 58.dp)
                    .testTag("view_cart_button")
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 18.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .size(28.dp)
                                .clip(CircleShape)
                                .background(OnBrassGold)
                        ) {
                            Text(
                                text = "$cartCount",
                                style = MaterialTheme.typography.labelLarge.copy(fontFamily = MonoFontFamily),
                                color = BrassGold
                            )
                        }
                        Text(
                            text = "Review ${uiState.selectedOrderChannel.label} Order",
                            style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold)
                        )
                    }
                    Text(
                        text = Money(cartTotalMinor).format(),
                        style = MaterialTheme.typography.titleMedium.copy(
                            fontFamily = MonoFontFamily,
                            fontWeight = FontWeight.Bold
                        )
                    )
                }
            }
        }
    }

    if (showCartSheet) {
        CartCheckoutSheet(
            domainState = domainState,
            uiState = uiState,
            activeSession = activeSession,
            onDismiss = { showCartSheet = false },
            onAdd = viewModel::addToCart,
            onRemove = viewModel::decrementCart,
            onNoteChange = viewModel::updateCheckoutNote,
            onPaymentModeChange = viewModel::updatePaymentMode,
            onSubmit = { viewModel.submitCartOrder { showCartSheet = false } }
        )
    }
}

@Composable
private fun MenuProductCard(
    product: MenuProduct,
    quantityInCart: Int,
    onAdd: () -> Unit,
    onRemove: () -> Unit,
    modifier: Modifier = Modifier
) {
    val imageRes = when (product.featuredImageKey) {
        "mocktail" -> R.drawable.img_mocktail_craft
        "platter" -> R.drawable.img_grill_platter
        else -> null
    }
    val imageCd = when (product.featuredImageKey) {
        "mocktail" -> stringResource(R.string.cd_mocktail_image)
        "platter" -> stringResource(R.string.cd_platter_image)
        else -> product.name
    }

    Surface(
        color = SurfaceLow,
        shape = MaterialTheme.shapes.large,
        border = BorderStroke(
            1.dp,
            if (quantityInCart > 0) BrassGold.copy(alpha = 0.6f) else WarmOutlineSubtle
        ),
        modifier = modifier.fillMaxWidth()
    ) {
        Row(
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.padding(12.dp)
        ) {
            if (imageRes != null) {
                BundledImage(
                    resId = imageRes,
                    contentDescription = imageCd,
                    modifier = Modifier
                        .size(88.dp)
                        .clip(RoundedCornerShape(14.dp))
                )
            } else {
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .size(64.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(SurfaceMid)
                ) {
                    Icon(
                        imageVector = when (product.station) {
                            ServiceStation.MOCKTAIL_BAR -> Icons.Outlined.LocalBar
                            ServiceStation.COFFEE_BAR -> Icons.Outlined.Coffee
                            else -> Icons.Outlined.OutdoorGrill
                        },
                        contentDescription = null,
                        tint = if (product.isAvailable) BrassGold else WarmMuted,
                        modifier = Modifier.size(26.dp)
                    )
                }
            }

            Column(
                verticalArrangement = Arrangement.spacedBy(4.dp),
                modifier = Modifier.weight(1f)
            ) {
                Text(
                    text = product.name,
                    style = MaterialTheme.typography.titleMedium,
                    color = if (product.isAvailable) WarmIvory else WarmMuted,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = product.description,
                    style = MaterialTheme.typography.bodySmall,
                    color = WarmMuted,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = Money(product.priceMinor).format(),
                        style = MaterialTheme.typography.titleSmall.copy(fontFamily = MonoFontFamily),
                        color = BrassGold
                    )
                    if (!product.isAvailable) {
                        StatusPill("SOLD OUT", ErrorSoft, ErrorRose)
                    } else if (!product.qualifiesForMinSpend) {
                        StatusPill("EXCL. MIN SPEND", SurfaceHigh, WarmMuted)
                    }
                }
            }

            if (quantityInCart == 0) {
                FilledTonalIconButton(
                    onClick = onAdd,
                    enabled = product.isAvailable,
                    colors = IconButtonDefaults.filledTonalIconButtonColors(
                        containerColor = BrassGoldSoft,
                        contentColor = BrassGold
                    ),
                    modifier = Modifier
                        .size(48.dp)
                        .testTag("add_product_${product.sku.lowercase()}")
                ) {
                    Icon(Icons.Outlined.Add, contentDescription = "Add ${product.name}")
                }
            } else {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    FilledTonalIconButton(
                        onClick = onAdd,
                        colors = IconButtonDefaults.filledTonalIconButtonColors(
                            containerColor = BrassGold,
                            contentColor = OnBrassGold
                        ),
                        modifier = Modifier.size(48.dp)
                    ) {
                        Icon(Icons.Outlined.Add, contentDescription = "Add one more ${product.name}")
                    }
                    Text(
                        text = "$quantityInCart",
                        style = MaterialTheme.typography.labelLarge.copy(fontFamily = MonoFontFamily),
                        color = BrassGold
                    )
                    IconButton(
                        onClick = onRemove,
                        modifier = Modifier.size(48.dp)
                    ) {
                        Icon(Icons.Outlined.Remove, contentDescription = "Remove one ${product.name}", tint = WarmMuted)
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun CartCheckoutSheet(
    domainState: HospitalityState,
    uiState: TableFlowUiState,
    activeSession: TableSession?,
    onDismiss: () -> Unit,
    onAdd: (String) -> Unit,
    onRemove: (String) -> Unit,
    onNoteChange: (String) -> Unit,
    onPaymentModeChange: (String) -> Unit,
    onSubmit: () -> Unit
) {
    val lines = uiState.cartQuantities.entries.mapNotNull { (id, qty) ->
        domainState.products.firstOrNull { it.id == id }?.let { it to qty }
    }
    val totalMinor = lines.sumOf { (p, q) -> p.priceMinor * q.toLong() }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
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
                Column {
                    Text("Confirm Order", style = MaterialTheme.typography.headlineMedium, color = WarmIvory)
                    Text(
                        text = "${activeSession?.tableCode ?: "No Session"} • Channel: ${uiState.selectedOrderChannel.label}",
                        style = MaterialTheme.typography.bodySmall,
                        color = WarmMuted
                    )
                }
                StatusPill(domainState.posMode.label, InfoSoft, InfoSlate)
            }

            lines.forEach { (product, qty) ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(product.name, style = MaterialTheme.typography.bodyMedium, color = WarmIvory)
                        Text(
                            "${Money(product.priceMinor).format()} × $qty • ${product.station.label}",
                            style = MaterialTheme.typography.labelSmall.copy(fontFamily = MonoFontFamily),
                            color = if (product.isAvailable) WarmMuted else ErrorRose
                        )
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(onClick = { onRemove(product.id) }, modifier = Modifier.size(48.dp)) {
                            Icon(Icons.Outlined.Remove, contentDescription = "Decrease quantity")
                        }
                        Text("$qty", style = MaterialTheme.typography.labelLarge.copy(fontFamily = MonoFontFamily), color = WarmIvory)
                        IconButton(onClick = { onAdd(product.id) }, modifier = Modifier.size(48.dp)) {
                            Icon(Icons.Outlined.Add, contentDescription = "Increase quantity")
                        }
                    }
                }
            }

            OutlinedTextField(
                value = uiState.checkoutNote,
                onValueChange = onNoteChange,
                label = { Text("Note for Bar / Kitchen (max 120 chars)") },
                placeholder = { Text("e.g., No ice, extra lime") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("OPEN_TAB" to "Table Open Tab", "PAY_NOW" to "Pay Now (Sandbox)").forEach { (code, label) ->
                    FilterChip(
                        selected = uiState.checkoutPaymentMode == code,
                        onClick = { onPaymentModeChange(code) },
                        label = { Text(label) },
                        modifier = Modifier.heightIn(min = 48.dp)
                    )
                }
            }

            HorizontalDivider(color = WarmOutlineSubtle)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column {
                    Text("Authoritative Server Total", style = MaterialTheme.typography.labelSmall, color = WarmMuted)
                    Text("Prices revalidated on submit", style = MaterialTheme.typography.bodySmall, color = WarmMuted)
                }
                Text(
                    Money(totalMinor).format(),
                    style = MaterialTheme.typography.headlineMedium.copy(fontFamily = MonoFontFamily),
                    color = BrassGold
                )
            }

            Button(
                onClick = onSubmit,
                enabled = activeSession != null && lines.isNotEmpty(),
                colors = ButtonDefaults.buttonColors(containerColor = BrassGold, contentColor = OnBrassGold),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp)
                    .testTag("submit_order_button")
            ) {
                Text("Place Order • ${Money(totalMinor).format()}")
            }
        }
    }
}
