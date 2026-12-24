package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.domain.ExceptionStatus
import com.example.ui.MainDestination
import com.example.ui.TableFlowViewModel
import com.example.ui.screens.KioskScreen
import com.example.ui.screens.ManagerScreen
import com.example.ui.screens.MenuOrderScreen
import com.example.ui.screens.StaffOpsScreen
import com.example.ui.theme.*

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT)
        )
        setContent {
            TableFlowTheme {
                TableFlowApp()
            }
        }
    }
}

@Composable
private fun TableFlowApp(viewModel: TableFlowViewModel = viewModel()) {
    val domainState by viewModel.domainState.collectAsStateWithLifecycle()
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(uiState.message?.id) {
        val msg = uiState.message ?: return@LaunchedEffect
        snackbarHostState.showSnackbar(
            message = msg.text,
            duration = SnackbarDuration.Short
        )
        viewModel.clearMessage()
    }

    val openOrdersBadge = domainState.orders.count { !it.status.isTerminal }
    val openExceptionsBadge = domainState.exceptions.count { it.status == ExceptionStatus.OPEN }

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val useNavRail = maxWidth >= 600.dp

        Scaffold(
            containerColor = EspressoBg,
            contentWindowInsets = WindowInsets.safeDrawing,
            snackbarHost = {
                SnackbarHost(hostState = snackbarHostState) { data ->
                    Snackbar(
                        snackbarData = data,
                        containerColor = SurfaceHighest,
                        contentColor = WarmIvory,
                        actionColor = BrassGold
                    )
                }
            },
            bottomBar = {
                if (!useNavRail) {
                    NavigationBar(
                        containerColor = ObsidianSurface,
                        contentColor = WarmIvory,
                        tonalElevation = 0.dp
                    ) {
                        MainDestination.entries.forEach { dest ->
                            val selected = uiState.currentDestination == dest
                            val badgeCount = when (dest) {
                                MainDestination.OPS -> openOrdersBadge
                                MainDestination.MANAGER -> openExceptionsBadge
                                else -> 0
                            }
                            NavigationBarItem(
                                selected = selected,
                                onClick = { viewModel.selectDestination(dest) },
                                icon = {
                                    BadgedBox(
                                        badge = {
                                            if (badgeCount > 0) {
                                                Badge(
                                                    containerColor = if (dest == MainDestination.MANAGER) SavannaTerracotta else BrassGold,
                                                    contentColor = EspressoBg
                                                ) {
                                                    Text("$badgeCount")
                                                }
                                            }
                                        }
                                    ) {
                                        Icon(
                                            imageVector = destinationIcon(dest, selected),
                                            contentDescription = dest.label
                                        )
                                    }
                                },
                                label = { Text(dest.label) },
                                colors = NavigationBarItemDefaults.colors(
                                    selectedIconColor = BrassGold,
                                    selectedTextColor = BrassGold,
                                    indicatorColor = BrassGoldSoft,
                                    unselectedIconColor = WarmMuted,
                                    unselectedTextColor = WarmMuted
                                ),
                                modifier = Modifier.testTag("nav_${dest.name.lowercase()}")
                            )
                        }
                    }
                }
            }
        ) { innerPadding ->
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                if (useNavRail) {
                    NavigationRail(
                        containerColor = ObsidianSurface,
                        contentColor = WarmIvory
                    ) {
                        Spacer(modifier = Modifier.height(12.dp))
                        MainDestination.entries.forEach { dest ->
                            val selected = uiState.currentDestination == dest
                            val badgeCount = when (dest) {
                                MainDestination.OPS -> openOrdersBadge
                                MainDestination.MANAGER -> openExceptionsBadge
                                else -> 0
                            }
                            NavigationRailItem(
                                selected = selected,
                                onClick = { viewModel.selectDestination(dest) },
                                icon = {
                                    BadgedBox(
                                        badge = {
                                            if (badgeCount > 0) {
                                                Badge(
                                                    containerColor = if (dest == MainDestination.MANAGER) SavannaTerracotta else BrassGold,
                                                    contentColor = EspressoBg
                                                ) {
                                                    Text("$badgeCount")
                                                }
                                            }
                                        }
                                    ) {
                                        Icon(
                                            imageVector = destinationIcon(dest, selected),
                                            contentDescription = dest.label
                                        )
                                    }
                                },
                                label = { Text(dest.label) },
                                colors = NavigationRailItemDefaults.colors(
                                    selectedIconColor = BrassGold,
                                    selectedTextColor = BrassGold,
                                    indicatorColor = BrassGoldSoft,
                                    unselectedIconColor = WarmMuted,
                                    unselectedTextColor = WarmMuted
                                ),
                                modifier = Modifier.testTag("nav_${dest.name.lowercase()}")
                            )
                        }
                    }
                }

                Box(
                    contentAlignment = Alignment.TopCenter,
                    modifier = Modifier.fillMaxSize()
                ) {
                    val contentModifier = Modifier
                        .fillMaxSize()
                        .widthIn(max = 840.dp)

                    when (uiState.currentDestination) {
                        MainDestination.KIOSK -> KioskScreen(domainState, uiState, viewModel, contentModifier)
                        MainDestination.MENU -> MenuOrderScreen(domainState, uiState, viewModel, contentModifier)
                        MainDestination.OPS -> StaffOpsScreen(domainState, uiState, viewModel, contentModifier)
                        MainDestination.MANAGER -> ManagerScreen(domainState, uiState, viewModel, contentModifier)
                    }
                }
            }
        }
    }
}

private fun destinationIcon(dest: MainDestination, selected: Boolean): ImageVector = when (dest) {
    MainDestination.KIOSK -> if (selected) Icons.Filled.Deck else Icons.Outlined.Deck
    MainDestination.MENU -> if (selected) Icons.Filled.RestaurantMenu else Icons.Outlined.RestaurantMenu
    MainDestination.OPS -> if (selected) Icons.Filled.ReceiptLong else Icons.Outlined.ReceiptLong
    MainDestination.MANAGER -> if (selected) Icons.Filled.Insights else Icons.Outlined.Insights
}
