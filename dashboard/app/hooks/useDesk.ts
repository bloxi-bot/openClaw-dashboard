'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

interface Position {
  asset: string;
  side: 'long' | 'short';
  size: number;
  entryPrice: number;
  currentPrice: number;
  pnl: number;
  pnlPercent: number;
}

interface Signal {
  id: string;
  source: string;
  asset: string;
  type: string;
  message: string;
  timestamp: string;
}

interface Trade {
  id: string;
  asset: string;
  direction: 'long' | 'short';
  status: 'open' | 'closed' | 'pending';
  entryPrice?: number;
  size?: number;
  pnl?: number;
  timestamp: string;
}

interface DeskStatus {
  portfolio: {
    equity: number;
    availableBalance: number;
    totalPnl: number;
    totalPnlPercent: number;
    drawdown: number;
    drawdownPercent: number;
  };
  positions: Position[];
  signals: Signal[];
  trades: Trade[];
  agents: Array<{
    name: string;
    status: 'running' | 'stopped' | 'error';
    lastTick?: string;
  }>;
  paused: boolean;
  pauseReason?: string;
}

// Use same host as the page for remote access support
const getWsUrl = () => {
  if (typeof window === 'undefined') return 'ws://localhost:3001';
  if (process.env.NEXT_PUBLIC_WS_URL) return process.env.NEXT_PUBLIC_WS_URL;
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.hostname}:3001`;
};

const getApiUrl = () => {
  if (typeof window === 'undefined') return 'http://localhost:3001';
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;
  return `${window.location.protocol}//${window.location.hostname}:3001`;
};

export function useDesk() {
  const [status, setStatus] = useState<DeskStatus | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const restSuccessRef = useRef(false); // Track if REST is working

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    try {
      const ws = new WebSocket(getWsUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('[WS] Connected');
        setConnected(true);
        setError(null);
        restSuccessRef.current = false; // Reset REST fallback flag
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          
          if (msg.type === 'status' && msg.data) {
            // Only update if we have actual data (not empty object)
            if (Object.keys(msg.data).length > 0) {
              setStatus(msg.data);
            }
          } else if (msg.type === 'trade_update') {
            setStatus(prev => {
              if (!prev) return prev;
              return prev;
            });
          } else if (msg.type === 'signal') {
            setStatus(prev => {
              if (!prev) return prev;
              const newSignal = msg.data;
              return {
                ...prev,
                signals: [newSignal, ...prev.signals].slice(0, 20),
              };
            });
          }
        } catch (err) {
          console.error('[WS] Parse error:', err);
        }
      };

      ws.onclose = () => {
        console.log('[WS] Disconnected');
        setConnected(false);
        wsRef.current = null;
        
        // Reconnect after 5 seconds (increased from 3)
        reconnectTimeoutRef.current = setTimeout(() => {
          connect();
        }, 5000);
      };

      ws.onerror = () => {
        // Only set error if REST fallback isn't working
        if (!restSuccessRef.current) {
          setError('WebSocket connection failed');
        }
        ws.close();
      };

    } catch (err) {
      if (!restSuccessRef.current) {
        setError('Failed to connect');
      }
      console.error('[WS] Connection error:', err);
    }
  }, []);

  // Fetch status via REST - primary data source when WS is unavailable
  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(`${getApiUrl()}/status`);
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      setStatus(data);
      restSuccessRef.current = true;
      // Clear error when REST works - we have data!
      setError(null);
    } catch (err) {
      // Only set error if we don't have any data source
      if (!connected && !restSuccessRef.current) {
        setError('API not available');
      }
    }
  }, [connected]);

  useEffect(() => {
    // Try WebSocket first
    connect();
    
    // Fetch via REST immediately and periodically
    fetchStatus();
    const interval = setInterval(fetchStatus, 3000); // Poll every 3s for live updates

    return () => {
      clearInterval(interval);
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      wsRef.current?.close();
    };
  }, [connect, fetchStatus]);

  return { status, connected, error };
}
