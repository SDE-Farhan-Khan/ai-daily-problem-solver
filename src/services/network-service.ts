/**
 * Network Connectivity Service & Hook
 *
 * Provides real-time internet connectivity detection, airplane mode awareness,
 * and reliable reachability verification across Android Expo Go, iOS, and Web.
 *
 * Fully separates device network connectivity (online/offline) from the
 * user's Internet Search feature preference (ON/OFF).
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { Platform } from 'react-native';
import * as Network from 'expo-network';

export interface NetworkStatus {
  isOnline: boolean;
  connectionType: string;
  isAirplaneMode: boolean;
  isInternetReachable: boolean;
}

// Lightweight probe endpoints for active connectivity verification (Retry Connection)
const PROBE_ENDPOINTS = [
  'https://ai-daily-problem-solver-search.gfarhanullah.workers.dev/health',
  'https://clients3.google.com/generate_204',
];

/**
 * Actively tests whether the internet is genuinely reachable via a fast HTTP probe.
 * Times out after timeoutMs to avoid blocking the UI.
 */
export async function verifyActiveInternetReachability(timeoutMs = 3500): Promise<boolean> {
  // If in web browser, navigator.onLine is a strong initial indicator
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && !navigator.onLine) {
    return false;
  }

  for (const url of PROBE_ENDPOINTS) {
    try {
      const response = await fetch(url, {
        method: 'GET',
        cache: 'no-store',
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (response.ok || response.status === 204 || response.status === 200) {
        return true;
      }
    } catch {
      // Try next probe endpoint if the first one fails
    }
  }

  return false;
}

/**
 * Queries current device network status.
 */
export async function getNetworkStatusAsync(): Promise<NetworkStatus> {
  if (Platform.OS === 'web') {
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    return {
      isOnline,
      connectionType: isOnline ? 'WIFI' : 'NONE',
      isAirplaneMode: false,
      isInternetReachable: isOnline,
    };
  }

  try {
    const state = await Network.getNetworkStateAsync();

    let isAirplane = false;
    if (Platform.OS === 'android') {
      try {
        isAirplane = await Network.isAirplaneModeEnabledAsync();
      } catch {
        isAirplane = false;
      }
    }

    if (isAirplane) {
      return {
        isOnline: false,
        connectionType: 'NONE',
        isAirplaneMode: true,
        isInternetReachable: false,
      };
    }

    const isConnected = state.isConnected ?? true;
    const isReachable = state.isInternetReachable;

    // Device has no network connection at all
    if (!isConnected || state.type === Network.NetworkStateType.NONE) {
      return {
        isOnline: false,
        connectionType: String(state.type || 'NONE'),
        isAirplaneMode: false,
        isInternetReachable: false,
      };
    }

    // Network is connected but system reports no internet reachability
    if (isReachable === false) {
      return {
        isOnline: false,
        connectionType: String(state.type || 'UNKNOWN'),
        isAirplaneMode: false,
        isInternetReachable: false,
      };
    }

    // Device is connected and reachable (or reachability is still pending/unknown)
    return {
      isOnline: true,
      connectionType: String(state.type || 'WIFI'),
      isAirplaneMode: false,
      isInternetReachable: isReachable ?? true,
    };
  } catch (err) {
    console.warn('[NetworkService] Failed to read network state:', err);
    // Graceful fallback to avoid locking user out if native module read fails
    return {
      isOnline: true,
      connectionType: 'UNKNOWN',
      isAirplaneMode: false,
      isInternetReachable: true,
    };
  }
}

/**
 * Compares two NetworkStatus objects to determine if a state update is required.
 */
export function areStatusesEqual(a: NetworkStatus, b: NetworkStatus): boolean {
  return (
    a.isOnline === b.isOnline &&
    a.connectionType === b.connectionType &&
    a.isAirplaneMode === b.isAirplaneMode &&
    a.isInternetReachable === b.isInternetReachable
  );
}

/**
 * React hook that monitors real-time network connectivity.
 * Avoids repeated polling: uses native event subscription and active manual verification.
 */
export function useNetworkConnectivity() {
  const [status, setStatus] = useState<NetworkStatus>({
    isOnline: true,
    connectionType: 'UNKNOWN',
    isAirplaneMode: false,
    isInternetReachable: true,
  });
  const [isVerifying, setIsVerifying] = useState(false);
  const isMountedRef = useRef(true);
  const statusRef = useRef(status);
  statusRef.current = status;

  // Stable state updater that suppresses re-renders when data has not changed
  const safeSetStatus = useCallback((next: NetworkStatus) => {
    if (!isMountedRef.current) return;
    setStatus((prev) => (areStatusesEqual(prev, next) ? prev : next));
  }, []);

  const updateStatus = useCallback(
    async (activeProbe = false): Promise<NetworkStatus> => {
      if (!isMountedRef.current) return statusRef.current;

      // Only indicate verifying during manual active probe (e.g. Retry Connection)
      if (activeProbe) {
        setIsVerifying(true);
      }

      try {
        const baseStatus = await getNetworkStatusAsync();

        let finalStatus = baseStatus;
        if (activeProbe && baseStatus.isOnline) {
          const canReach = await verifyActiveInternetReachability(3000);
          finalStatus = {
            ...baseStatus,
            isOnline: canReach,
            isInternetReachable: canReach,
          };
        }

        if (isMountedRef.current) {
          safeSetStatus(finalStatus);
          if (activeProbe) {
            setIsVerifying(false);
          }
        }
        return finalStatus;
      } catch (err) {
        console.warn('[NetworkService] updateStatus error:', err);
        if (isMountedRef.current && activeProbe) {
          setIsVerifying(false);
        }
        return statusRef.current;
      }
    },
    [safeSetStatus]
  );

  const verifyConnection = useCallback(async (): Promise<NetworkStatus> => {
    return await updateStatus(true);
  }, [updateStatus]);

  useEffect(() => {
    isMountedRef.current = true;

    // Initial check on mount
    updateStatus(false);

    // Native event listener on mobile
    let nativeSubscription: { remove: () => void } | null = null;
    if (Platform.OS !== 'web' && typeof Network.addNetworkStateListener === 'function') {
      try {
        nativeSubscription = Network.addNetworkStateListener((event) => {
          if (!isMountedRef.current) return;
          const isConnected = event.isConnected ?? true;
          const isReachable = event.isInternetReachable;
          const isOnline = isConnected && isReachable !== false && event.type !== Network.NetworkStateType.NONE;

          safeSetStatus({
            isOnline,
            connectionType: String(event.type || 'UNKNOWN'),
            isAirplaneMode: false,
            isInternetReachable: isReachable !== false,
          });
        });
      } catch (subErr) {
        console.warn('[NetworkService] addNetworkStateListener error:', subErr);
      }
    }

    // Web browser event listeners
    const handleOnline = () => {
      if (!isMountedRef.current) return;
      safeSetStatus({
        isOnline: true,
        connectionType: 'WIFI',
        isAirplaneMode: false,
        isInternetReachable: true,
      });
    };
    const handleOffline = () => {
      if (!isMountedRef.current) return;
      safeSetStatus({
        isOnline: false,
        connectionType: 'NONE',
        isAirplaneMode: false,
        isInternetReachable: false,
      });
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
    }

    return () => {
      isMountedRef.current = false;
      if (nativeSubscription) {
        nativeSubscription.remove();
      }
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      }
    };
  }, [updateStatus, safeSetStatus]);

  return {
    isOnline: status.isOnline,
    connectionType: status.connectionType,
    isAirplaneMode: status.isAirplaneMode,
    isVerifying,
    verifyConnection,
  };
}
