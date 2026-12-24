package com.example.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp

private val TableFlowColorScheme = darkColorScheme(
    primary = BrassGold,
    onPrimary = OnBrassGold,
    primaryContainer = BrassGoldSoft,
    onPrimaryContainer = BrassGold,
    secondary = SavannaTerracotta,
    onSecondary = OnTerracotta,
    secondaryContainer = TerracottaSoft,
    onSecondaryContainer = SavannaTerracotta,
    tertiary = EmeraldVerified,
    onTertiary = EspressoBg,
    tertiaryContainer = EmeraldSoft,
    onTertiaryContainer = EmeraldVerified,
    background = EspressoBg,
    onBackground = WarmIvory,
    surface = ObsidianSurface,
    onSurface = WarmIvory,
    surfaceVariant = SurfaceHigh,
    onSurfaceVariant = WarmMuted,
    surfaceContainerLowest = EspressoBg,
    surfaceContainerLow = SurfaceLow,
    surfaceContainer = SurfaceMid,
    surfaceContainerHigh = SurfaceHigh,
    surfaceContainerHighest = SurfaceHighest,
    outline = WarmOutline,
    outlineVariant = WarmOutlineSubtle,
    error = ErrorRose,
    onError = EspressoBg,
    errorContainer = ErrorSoft,
    onErrorContainer = ErrorRose
)

private val TableFlowShapes = Shapes(
    small = RoundedCornerShape(10.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(22.dp),
    extraLarge = RoundedCornerShape(28.dp)
)

@Composable
fun TableFlowTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = TableFlowColorScheme,
        typography = TableFlowTypography,
        shapes = TableFlowShapes,
        content = content
    )
}
