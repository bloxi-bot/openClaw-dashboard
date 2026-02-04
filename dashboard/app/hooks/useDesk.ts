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
  network?: "testnet" | "mainnet";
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

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    try {
      const ws = new WebSocket(getWsUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('[WS] Connected');
        setConnected(true);
        setError(null);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          
          if (msg.type === 'status' && msg.data) {
            setStatus(msg.data);
          } else if (msg.type === 'trade_update') {
            // Handle incremental trade updates
            setStatus(prev => {
              if (!prev) return prev;
              // Could update specific trade here
              return prev;
            });
          } else if (msg.type === 'signal') {
            // Handle new signals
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
        
        // Reconnect after 3 seconds
        reconnectTimeoutRef.current = setTimeout(() => {
          connect();
        }, 3000);
      };

      ws.onerror = () => {
        setError('WebSocket connection failed');
        ws.close();
      };

    } catch (err) {
      setError('Failed to connect');
      console.error('[WS] Connection error:', err);
    }
  }, []);

  // Fallback: fetch status via REST if WS not connected
  const fetchStatus = useCallback(async () => {
    if (connected) return; // Skip if WS is connected
    
    try {
      const res = await fetch(`${getApiUrl()}/status`);
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      setStatus(data);
      setError(null);
    } catch (err) {
      // Don't overwrite WS error
      if (!connected) {
        setError('API not available - using mock data');
      }
    }
  }, [connected]);

  useEffect(() => {
    connect();
    
    // Also try REST API as fallback
    fetchStatus();
    const interval = setInterval(fetchStatus, 10000);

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
