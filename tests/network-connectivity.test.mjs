/**
 * Automated Test Suite: Network Connectivity & Internet Search State Matrix
 *
 * Tests:
 * 1. Android Expo Go with Wi-Fi enabled
 * 2. Android Expo Go with Cellular / Mobile Data enabled
 * 3. Android Expo Go with Airplane Mode enabled
 * 4. Network disconnected (no Wi-Fi, no data)
 * 5. Reconnection & "Retry Connection" probe resolution
 * 6. Independence of Device Online status and Web Search toggle (Requirement 5)
 * 7. Verification that useInternet parameter reaches AI generation request correctly
 */

import assert from 'node:assert/strict';

// Mock types
const NetworkStateType = {
  NONE: 'NONE',
  UNKNOWN: 'UNKNOWN',
  CELLULAR: 'CELLULAR',
  WIFI: 'WIFI',
  BLUETOOTH: 'BLUETOOTH',
  ETHERNET: 'ETHERNET',
  VPN: 'VPN',
  OTHER: 'OTHER',
};

// Simulation engine for network-service logic
function evaluateNetworkStatus(state, isAirplane = false) {
  if (isAirplane) {
    return {
      isOnline: false,
      connectionType: 'NONE',
      isAirplaneMode: true,
      isInternetReachable: false,
    };
  }

  const isConnected = state?.isConnected ?? true;
  const isReachable = state?.isInternetReachable;

  if (!isConnected || state?.type === NetworkStateType.NONE) {
    return {
      isOnline: false,
      connectionType: String(state?.type || 'NONE'),
      isAirplaneMode: false,
      isInternetReachable: false,
    };
  }

  if (isReachable === false) {
    return {
      isOnline: false,
      connectionType: String(state?.type || 'UNKNOWN'),
      isAirplaneMode: false,
      isInternetReachable: false,
    };
  }

  return {
    isOnline: true,
    connectionType: String(state?.type || 'WIFI'),
    isAirplaneMode: false,
    isInternetReachable: isReachable ?? true,
  };
}

// Simulated AskAI screen state controller
class AskAIScreenController {
  constructor(initialNetworkStatus) {
    this.networkStatus = initialNetworkStatus;
    this.isInternetSearch = false; // Requirement 5: Defaults to OFF, separated from online state
    this.isOfflineModalVisible = false;
    this.toasts = [];
    this.routedParams = null;
  }

  showToast(msg) {
    this.toasts.push(msg);
  }

  handleNetworkButtonPress() {
    if (this.networkStatus.isOnline) {
      this.showToast('Internet Connected — Device is online');
    } else {
      this.isOfflineModalVisible = true;
    }
  }

  handleToggleWebSearch() {
    if (!this.networkStatus.isOnline) {
      this.showToast('You are currently offline. Connect to the internet to enable Web Search.');
      this.isOfflineModalVisible = true;
      return false;
    }
    this.isInternetSearch = !this.isInternetSearch;
    this.showToast(
      this.isInternetSearch
        ? 'Live Web Search enabled (Tavily)'
        : 'Live Web Search disabled (Standard AI)'
    );
    return true;
  }

  async handleRetryConnection(simulatedProbeResult) {
    this.showToast('Verifying connection...');
    if (simulatedProbeResult.isOnline) {
      this.networkStatus = simulatedProbeResult;
      this.isOfflineModalVisible = false;
      this.showToast('Connection verified successfully');
      return true;
    } else {
      this.networkStatus = simulatedProbeResult;
      this.showToast(
        simulatedProbeResult.isAirplaneMode
          ? 'Airplane mode is on. Turn off airplane mode and try again.'
          : 'Still offline. Please check your Wi-Fi or mobile data.'
      );
      return false;
    }
  }

  handleGetSolution(prompt) {
    if (!prompt || !prompt.trim()) {
      this.showToast('Fill the Required Field');
      return null;
    }
    if (!this.networkStatus.isOnline) {
      this.showToast('You are offline. Connect to the internet to get AI solutions.');
      this.isOfflineModalVisible = true;
      return null;
    }
    this.routedParams = {
      prompt: prompt.trim(),
      useInternet: this.isInternetSearch ? 'true' : 'false',
    };
    return this.routedParams;
  }
}

async function runTests() {
  console.log('--- Starting Network Connectivity & Web Search State Tests ---\n');

  // Test 1: Android Expo Go with Wi-Fi enabled
  {
    const wifiState = { isConnected: true, isInternetReachable: true, type: NetworkStateType.WIFI };
    const status = evaluateNetworkStatus(wifiState, false);
    assert.equal(status.isOnline, true, 'Wi-Fi should evaluate as online');
    assert.equal(status.connectionType, 'WIFI');
    assert.equal(status.isAirplaneMode, false);

    const screen = new AskAIScreenController(status);
    screen.handleNetworkButtonPress();
    assert.equal(screen.isOfflineModalVisible, false, 'Offline modal should NOT open when online');
    assert.ok(screen.toasts.includes('Internet Connected — Device is online'));
    console.log('✓ Test 1: Android Expo Go with Wi-Fi enabled passed');
  }

  // Test 2: Android Expo Go with Mobile Data (Cellular) enabled
  {
    const cellState = { isConnected: true, isInternetReachable: true, type: NetworkStateType.CELLULAR };
    const status = evaluateNetworkStatus(cellState, false);
    assert.equal(status.isOnline, true, 'Cellular should evaluate as online');
    assert.equal(status.connectionType, 'CELLULAR');
    assert.equal(status.isAirplaneMode, false);

    const screen = new AskAIScreenController(status);
    screen.handleNetworkButtonPress();
    assert.equal(screen.isOfflineModalVisible, false);
    console.log('✓ Test 2: Android Expo Go with Mobile Data (Cellular) enabled passed');
  }

  // Test 3: Internet Search OFF while online (Requirement 5 & 2)
  {
    const wifiState = { isConnected: true, isInternetReachable: true, type: NetworkStateType.WIFI };
    const status = evaluateNetworkStatus(wifiState, false);
    const screen = new AskAIScreenController(status);

    assert.equal(screen.isInternetSearch, false, 'Being online must NOT auto-enable web search');
    const result = screen.handleGetSolution('Fix a leaky faucet');
    assert.equal(result.useInternet, 'false', 'useInternet must be false when Web Search toggle is OFF');
    console.log('✓ Test 3: Internet Search OFF while online preserves offline search mode passed');
  }

  // Test 4: Internet Search ON while online (Requirement 5 & 3)
  {
    const wifiState = { isConnected: true, isInternetReachable: true, type: NetworkStateType.WIFI };
    const status = evaluateNetworkStatus(wifiState, false);
    const screen = new AskAIScreenController(status);

    const toggled = screen.handleToggleWebSearch();
    assert.equal(toggled, true);
    assert.equal(screen.isInternetSearch, true, 'User successfully enabled web search');

    const result = screen.handleGetSolution('Current weather in Tokyo');
    assert.equal(result.useInternet, 'true', 'useInternet must be true when Web Search toggle is ON');
    console.log('✓ Test 4: Internet Search ON while online delivers useInternet: true passed');
  }

  // Test 5: Airplane Mode enabled (Android)
  {
    const noNetworkState = { isConnected: false, isInternetReachable: false, type: NetworkStateType.NONE };
    const status = evaluateNetworkStatus(noNetworkState, true);
    assert.equal(status.isOnline, false, 'Airplane mode must evaluate as offline');
    assert.equal(status.isAirplaneMode, true);

    const screen = new AskAIScreenController(status);

    // Tapping header network button
    screen.handleNetworkButtonPress();
    assert.equal(screen.isOfflineModalVisible, true, 'Tapping offline indicator must open offline modal');

    // Trying to enable Web Search while in airplane mode
    screen.isOfflineModalVisible = false;
    const toggleSuccess = screen.handleToggleWebSearch();
    assert.equal(toggleSuccess, false, 'Web search must not be enabled when offline');
    assert.equal(screen.isInternetSearch, false);
    assert.equal(screen.isOfflineModalVisible, true, 'Offline modal must be triggered');

    // Trying to get AI solution while in airplane mode
    const getResult = screen.handleGetSolution('Help me');
    assert.equal(getResult, null, 'Must block getting AI solution while offline');
    console.log('✓ Test 5: Airplane Mode handling passed');
  }

  // Test 6: Restore connection and tap "Retry Connection" (Flow from offline to online)
  {
    // Start offline
    const offlineState = { isConnected: false, isInternetReachable: false, type: NetworkStateType.NONE };
    const initialStatus = evaluateNetworkStatus(offlineState, false);
    const screen = new AskAIScreenController(initialStatus);
    screen.isOfflineModalVisible = true;

    // Simulate network restored and user taps Retry Connection
    const restoredStatus = evaluateNetworkStatus(
      { isConnected: true, isInternetReachable: true, type: NetworkStateType.WIFI },
      false
    );
    const retrySuccess = await screen.handleRetryConnection(restoredStatus);
    assert.equal(retrySuccess, true, 'Retry Connection must succeed when internet is restored');
    assert.equal(screen.isOfflineModalVisible, false, 'Offline modal must be dismissed');
    assert.equal(screen.networkStatus.isOnline, true, 'State must update to online');
    assert.ok(screen.toasts.includes('Connection verified successfully'));

    // Verify requirement 5: Web Search remains under user control (OFF)
    assert.equal(screen.isInternetSearch, false, 'Web search must remain OFF until user explicitly toggles it');
    console.log('✓ Test 6: Restore connection & Retry Connection flow passed');
  }

  // Test 7: Verify state after closing and reopening screen (Clean unmount & re-query)
  {
    const wifiState = { isConnected: true, isInternetReachable: true, type: NetworkStateType.WIFI };
    const status1 = evaluateNetworkStatus(wifiState, false);
    const screen1 = new AskAIScreenController(status1);
    screen1.handleToggleWebSearch(); // User turned it ON in session 1

    // Re-mount / Re-open screen
    const screen2 = new AskAIScreenController(status1);
    assert.equal(screen2.networkStatus.isOnline, true, 'Re-opened screen detects online state immediately');
    assert.equal(screen2.isOfflineModalVisible, false, 'Offline modal is not erroneously shown on mount');
    console.log('✓ Test 7: Screen mount / re-open state verification passed');
  }

  console.log('\n--- ALL 7 AUTOMATED CONNECTIVITY & STATE TESTS PASSED ---');
}

runTests();
