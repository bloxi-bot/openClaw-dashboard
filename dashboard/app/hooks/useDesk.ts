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
  type: 'long' | 'short' | 'close' | 'market';
  message: string;
  timestamp: string;
  confidence?: number;
}

interface Trade {
  id: string;
  asset: string;
  side: 'long' | 'short';
  entryPrice: number;
  exitPrice?: number;
  size: number;
  pnl?: number;
  pnlPercent?: number;
  status: 'open' | 'closed';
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

const API_KEY = process.env.NEXT_PUBLIC_DESK_API_KEY || '';

const getApiUrl = () => {
  if (typeof window === 'undefined') return 'http://localhost:3001';
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;
  return `${window.location.protocol}//${window.location.hostname}:3001`;
};

export function useDesk() {
  const [status, setStatus] = useState<DeskStatus | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // REST polling — simple and reliable
  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(`${getApiUrl()}/status`, {
        headers: API_KEY ? { 'X-API-Key': API_KEY } : {},
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data && Object.keys(data).length > 0) {
        setStatus(data);
        setConnected(true);
        setError(null);
      }
    } catch {
      setConnected(false);
      setError('API not available');
    }
  }, []);

  useEffect(() => {
    // Fetch immediately, then poll every 3s
    fetchStatus();
    const interval = setInterval(fetchStatus, 3000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  return { status, connected, error };
}
