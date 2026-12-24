package com.example.ui.components

import androidx.annotation.DrawableRes
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import com.example.domain.Money
import com.example.domain.StaffRole
import com.example.ui.theme.*
import kotlin.math.abs

@Composable
fun BundledImage(
    @DrawableRes resId: Int,
    contentDescription: String,
    modifier: Modifier = Modifier,
    contentScale: ContentScale = ContentScale.Crop
) {
    val previewPainter = if (LocalInspectionMode.current) painterResource(resId) else null
    AsyncImage(
        model = resId,
        contentDescription = contentDescription,
        placeholder = previewPainter,
        error = previewPainter,
        contentScale = contentScale,
        modifier = modifier
    )
}

@Composable
fun StatusPill(
    text: String,
    containerColor: Color,
    contentColor: Color,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null
) {
    Surface(
        color = containerColor,
        contentColor = contentColor,
        shape = RoundedCornerShape(999.dp),
        border = BorderStroke(1.dp, contentColor.copy(alpha = 0.25f)),
        modifier = modifier
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
        ) {
            if (icon != null) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    modifier = Modifier.size(13.dp)
                )
            }
            Text(
                text = text,
                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
fun SandboxBannerChip(modifier: Modifier = Modifier) {
    StatusPill(
        text = "SANDBOX",
        containerColor = WarningSoft,
        contentColor = WarningAmber,
        icon = Icons.Outlined.Science,
        modifier = modifier
    )
}

@Composable
fun RoleSwitcherBar(
    activeRole: StaffRole,
    onSelectRole: (StaffRole) -> Unit,
    modifier: Modifier = Modifier
) {
    LazyRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        contentPadding = PaddingValues(horizontal = 16.dp),
        modifier = modifier.fillMaxWidth()
    ) {
        items(StaffRole.entries) { role ->
            val selected = role == activeRole
            FilterChip(
                selected = selected,
                onClick = { onSelectRole(role) },
                label = {
                    Text(
                        text = role.displayName,
                        style = MaterialTheme.typography.labelMedium.copy(
                            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium
                        ),
                        maxLines = 1
                    )
                },
                leadingIcon = {
                    Icon(
                        imageVector = roleIcon(role),
                        contentDescription = null,
                        modifier = Modifier.size(16.dp)
                    )
                },
                colors = FilterChipDefaults.filterChipColors(
                    containerColor = SurfaceMid,
                    labelColor = WarmMuted,
                    iconColor = WarmMuted,
                    selectedContainerColor = BrassGoldSoft,
                    selectedLabelColor = BrassGold,
                    selectedLeadingIconColor = BrassGold
                ),
                border = FilterChipDefaults.filterChipBorder(
                    enabled = true,
                    selected = selected,
                    borderColor = WarmOutlineSubtle,
                    selectedBorderColor = BrassGold.copy(alpha = 0.6f)
                ),
                modifier = Modifier
                    .heightIn(min = 48.dp)
                    .testTag("role_chip_${role.name.lowercase()}")
            )
        }
    }
}

fun roleIcon(role: StaffRole): ImageVector = when (role) {
    StaffRole.GUEST -> Icons.Outlined.RestaurantMenu
    StaffRole.SECURITY -> Icons.Outlined.VerifiedUser
    StaffRole.WAITER -> Icons.Outlined.RoomService
    StaffRole.BAR_KITCHEN -> Icons.Outlined.LocalCafe
    StaffRole.MANAGER -> Icons.Outlined.Insights
    StaffRole.FINANCE -> Icons.Outlined.AccountBalanceWallet
}

/**
 * Displays minimum-spend ledger progress clearly separate from reservation deposits (PRD Section 6.4).
 */
@Composable
fun MinSpendProgressBar(
    earnedMinor: Long,
    targetMinor: Long,
    depositPaidMinor: Long,
    modifier: Modifier = Modifier
) {
    val safeTarget = targetMinor.coerceAtLeast(1L)
    val rawProgress = (earnedMinor.toFloat() / safeTarget.toFloat()).coerceIn(0f, 1f)
    val animatedProgress by animateFloatAsState(
        targetValue = rawProgress,
        animationSpec = spring(dampingRatio = 0.85f, stiffness = 320f),
        label = "min_spend_progress"
    )
    val remaining = (targetMinor - earnedMinor).coerceAtLeast(0L)
    val met = earnedMinor >= targetMinor && targetMinor > 0L

    Column(
        verticalArrangement = Arrangement.spacedBy(8.dp),
        modifier = modifier
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(
                    text = "Qualifying Product Spend",
                    style = MaterialTheme.typography.labelMedium,
                    color = WarmMuted
                )
                Text(
                    text = "${Money(earnedMinor).format()} / ${Money(targetMinor).format()}",
                    style = MaterialTheme.typography.titleMedium.copy(fontFamily = MonoFontFamily),
                    color = if (met) EmeraldVerified else WarmIvory
                )
            }
            StatusPill(
                text = if (met) "TARGET MET" else "${Money(remaining).format()} LEFT",
                containerColor = if (met) EmeraldSoft else BrassGoldSoft,
                contentColor = if (met) EmeraldVerified else BrassGold,
                icon = if (met) Icons.Outlined.CheckCircle else Icons.Outlined.Timelapse
            )
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(10.dp)
                .clip(RoundedCornerShape(999.dp))
                .background(SurfaceHighest)
        ) {
            Box(
                modifier = Modifier
                    .fillMaxHeight()
                    .fillMaxWidth(animatedProgress)
                    .clip(RoundedCornerShape(999.dp))
                    .background(
                        Brush.horizontalGradient(
                            if (met) listOf(EmeraldVerified, EmeraldVerified.copy(alpha = 0.8f))
                            else listOf(SavannaTerracotta, BrassGold)
                        )
                    )
            )
        }

        if (depositPaidMinor > 0L) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Icon(
                    imageVector = Icons.Outlined.Info,
                    contentDescription = null,
                    tint = WarmMuted,
                    modifier = Modifier.size(14.dp)
                )
                Text(
                    text = "Deposit held separately: ${Money(depositPaidMinor).format()} (credited to bill, not double-counted)",
                    style = MaterialTheme.typography.bodySmall,
                    color = WarmMuted
                )
            }
        }
    }
}

/**
 * Deterministic QR-style visual matrix derived from the opaque entry pass token.
 */
@Composable
fun QrPassMatrix(
    token: String,
    contentDescription: String,
    modifier: Modifier = Modifier
) {
    Surface(
        color = WarmIvory,
        shape = RoundedCornerShape(18.dp),
        modifier = modifier
            .border(2.dp, BrassGold, RoundedCornerShape(18.dp))
            .padding(12.dp)
    ) {
        Canvas(
            modifier = Modifier
                .fillMaxSize()
                .aspectRatio(1f)
        ) {
            val grid = 19
            val cell = size.width / grid
            val ink = Color(0xFF141210)

            fun drawFinder(gx: Int, gy: Int) {
                drawRect(ink, Offset(gx * cell, gy * cell), Size(cell * 5, cell * 5))
                drawRect(WarmIvory, Offset((gx + 1) * cell, (gy + 1) * cell), Size(cell * 3, cell * 3))
                drawRect(ink, Offset((gx + 2) * cell, (gy + 2) * cell), Size(cell, cell))
            }

            drawFinder(0, 0)
            drawFinder(grid - 5, 0)
            drawFinder(0, grid - 5)

            var hash = token.hashCode()
            for (y in 0 until grid) {
                for (x in 0 until grid) {
                    val inTopLeft = x < 6 && y < 6
                    val inTopRight = x >= grid - 6 && y < 6
                    val inBottomLeft = x < 6 && y >= grid - 6
                    if (inTopLeft || inTopRight || inBottomLeft) continue

                    val charVal = token.getOrElse((x * 7 + y * 13) % token.length.coerceAtLeast(1)) { 'X' }.code
                    hash = hash * 31 + charVal + x * 17 + y * 29
                    if (abs(hash) % 3 == 0 || (x == grid / 2 && y % 2 == 0)) {
                        drawRect(
                            color = ink,
                            topLeft = Offset(x * cell + 0.5f, y * cell + 0.5f),
                            size = Size(cell - 1f, cell - 1f)
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun SectionHeader(
    title: String,
    subtitle: String? = null,
    modifier: Modifier = Modifier,
    trailing: (@Composable () -> Unit)? = null
) {
    Row(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.headlineMedium,
                color = WarmIvory
            )
            if (!subtitle.isNullOrBlank()) {
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = WarmMuted
                )
            }
        }
        if (trailing != null) {
            Spacer(modifier = Modifier.width(8.dp))
            trailing()
        }
    }
}

@Composable
fun EmptyStateCard(
    icon: ImageVector,
    title: String,
    subtitle: String,
    modifier: Modifier = Modifier
) {
    Surface(
        color = SurfaceLow,
        shape = MaterialTheme.shapes.large,
        border = BorderStroke(1.dp, WarmOutlineSubtle),
        modifier = modifier.fillMaxWidth()
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.padding(vertical = 28.dp, horizontal = 24.dp)
        ) {
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .size(52.dp)
                    .clip(CircleShape)
                    .background(BrassGoldSoft)
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = BrassGold,
                    modifier = Modifier.size(26.dp)
                )
            }
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                color = WarmIvory
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = WarmMuted
            )
        }
    }
}

fun formatElapsed(fromMillis: Long, nowMillis: Long): String {
    val diffSec = ((nowMillis - fromMillis) / 1000L).coerceAtLeast(0L)
    val mins = diffSec / 60L
    val secs = diffSec % 60L
    return if (mins >= 60L) "${mins / 60L}h ${mins % 60L}m" else "${mins}m ${secs.toString().padStart(2, '0')}s"
}

fun formatCountdown(untilMillis: Long, nowMillis: Long): String {
    val remSec = ((untilMillis - nowMillis) / 1000L).coerceAtLeast(0L)
    val mins = remSec / 60L
    val secs = remSec % 60L
    return "${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}"
}
