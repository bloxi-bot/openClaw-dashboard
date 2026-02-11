/**
 * API Server for The Desk
 * Exposes agent status and handles WebSocket connections for real-time updates
 */

import { createServer, IncomingMessage, ServerResponse } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { TheDesk } from '../agents/index.js';
import { RiskAgent } from '../agents/risk.js';
import { ExecutorAgent } from '../agents/executor.js';
import { ScoutAgent } from '../agents/scout.js';
import { getLighterClient } from './lighter.js';

const API_KEY = process.env.DESK_API_KEY || '';
const ALLOWED_ORIGINS = ['http://localhost:3003', 'http://127.0.0.1:3003', 'http://localhost:3001'];
const MAX_WS_MESSAGE_SIZE = 4096; // 4KB max per WS message
const MAX_WS_CLIENTS = 10;

interface WSClient {
  ws: WebSocket;
  subscriptions: Set<string>;
}

export class DeskServer {
  private desk: TheDesk;
  private server: ReturnType<typeof createServer>;
  private wss: WebSocketServer;
  private clients: Map<string, WSClient> = new Map();
  private port: number;

  constructor(desk: TheDesk, port: number = 3001) {
    this.desk = desk;
    this.port = port;

    // Create HTTP server for REST endpoints
    this.server = createServer(this.handleRequest.bind(this));

    // Create WebSocket server
    this.wss = new WebSocketServer({ server: this.server });
    this.wss.on('connection', this.handleConnection.bind(this));
  }

  async start(): Promise<void> {
    return new Promise((resolve) => {
      this.server.listen(this.port, '127.0.0.1', () => {
        console.log(`[SERVER] API running on http://localhost:${this.port}`);
        console.log(`[SERVER] WebSocket on ws://localhost:${this.port}`);
        resolve();
      });
    });
  }

  async stop(): Promise<void> {
    // Close all WebSocket connections
    for (const client of this.clients.values()) {
      client.ws.close();
    }
    this.clients.clear();

    return new Promise((resolve) => {
      this.server.close(() => {
        console.log('[SERVER] Stopped');
        resolve();
      });
    });
  }

  // Broadcast message to all connected clients
  broadcast(type: string, data: unknown): void {
    const message = JSON.stringify({ type, data, timestamp: new Date().toISOString() });
    
    for (const client of this.clients.values()) {
      if (client.ws.readyState === WebSocket.OPEN) {
        if (client.subscriptions.has('all') || client.subscriptions.has(type)) {
          client.ws.send(message);
        }
      }
    }
  }

  // Broadcast current status to all clients
  broadcastStatus(): void {
    this.broadcast("status", this.getFullStatus());
  }

  private checkAuth(req: IncomingMessage): boolean {
    if (!API_KEY) return true; // No key configured = open (dev mode)
    const url = new URL(req.url || '/', `http://localhost:${this.port}`);
    const headerKey = req.headers['x-api-key'] as string;
    const queryKey = url.searchParams.get('key');
    return headerKey === API_KEY || queryKey === API_KEY;
  }

  private handleRequest(req: IncomingMessage, res: ServerResponse): void {
    // CORS — restrict to known origins
    const origin = req.headers.origin || '';
    if (ALLOWED_ORIGINS.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-API-Key');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url || '/', `http://localhost:${this.port}`);

    // /health is public, everything else requires auth
    if (url.pathname !== '/health' && !this.checkAuth(req)) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unauthorized' }));
      return;
    }

    switch (url.pathname) {
      case '/status':
        this.handleStatus(req, res);
        break;
      case '/portfolio':
        this.handlePortfolio(req, res);
        break;
      case '/positions':
        this.handlePositions(req, res);
        break;
      case '/signals':
        this.handleSignals(req, res);
        break;
      case '/trades':
        this.handleTrades(req, res);
        break;
      case '/health':
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'ok' }));
        break;
      default:
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Not found' }));
    }
  }

  private handleStatus(_req: IncomingMessage, res: ServerResponse): void {
    const status = this.getFullStatus();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(status));
  }

  private handlePortfolio(_req: IncomingMessage, res: ServerResponse): void {
    const risk = this.desk.getAgent<RiskAgent>('risk');
    const status = risk?.getStatus() || { equity: 0, drawdown: 0, portfolioHeat: 0, paused: false };
    
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(status));
  }

  private handlePositions(_req: IncomingMessage, res: ServerResponse): void {
    const executor = this.desk.getAgent<ExecutorAgent>('executor');
    const trades = executor?.getActiveTrades() || [];
    
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(trades));
  }

  private handleSignals(_req: IncomingMessage, res: ServerResponse): void {
    const scout = this.desk.getAgent<ScoutAgent>('scout');
    const signals = scout?.getRecentSignals() || [];
    
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(signals));
  }

  private handleTrades(_req: IncomingMessage, res: ServerResponse): void {
    const executor = this.desk.getAgent<ExecutorAgent>('executor');
    const history = executor?.getTradeHistory() || [];
    
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(history));
  }

  private handleConnection(ws: WebSocket, req: IncomingMessage): void {
    // Auth check for WebSocket
    if (API_KEY) {
      const url = new URL(req.url || '/', `http://localhost:${this.port}`);
      const queryKey = url.searchParams.get('key');
      if (queryKey !== API_KEY) {
        ws.close(4001, 'Unauthorized');
        return;
      }
    }

    // Connection limit
    if (this.clients.size >= MAX_WS_CLIENTS) {
      ws.close(4002, 'Too many connections');
      return;
    }

    const clientId = Math.random().toString(36).slice(2);
    
    this.clients.set(clientId, {
      ws,
      subscriptions: new Set(['all']),
    });

    console.log(`[SERVER] Client connected: ${clientId} (${this.clients.size}/${MAX_WS_CLIENTS})`);

    // Send initial status
    ws.send(JSON.stringify({
      type: 'connected',
      data: { clientId },
      timestamp: new Date().toISOString(),
    }));

    // Send full status
    ws.send(JSON.stringify({
      type: 'status',
      data: this.getFullStatus(),
      timestamp: new Date().toISOString(),
    }));

    ws.on('message', (data) => {
      try {
        const raw = data.toString();
        if (raw.length > MAX_WS_MESSAGE_SIZE) return; // Drop oversized messages
        const msg = JSON.parse(raw);
        if (typeof msg.type !== 'string') return; // Basic validation
        this.handleWSMessage(clientId, msg);
      } catch {
        // Ignore invalid messages
      }
    });

    ws.on('close', () => {
      this.clients.delete(clientId);
      console.log(`[SERVER] Client disconnected: ${clientId}`);
    });
  }

  private handleWSMessage(clientId: string, msg: { type: string; data?: unknown }): void {
    const client = this.clients.get(clientId);
    if (!client) return;

    switch (msg.type) {
      case 'subscribe':
        if (typeof msg.data === 'string') {
          client.subscriptions.add(msg.data);
        }
        break;
      case 'unsubscribe':
        if (typeof msg.data === 'string') {
          client.subscriptions.delete(msg.data);
        }
        break;
      case 'ping':
        client.ws.send(JSON.stringify({ type: 'pong', timestamp: new Date().toISOString() }));
        break;
    }
  }

  private getFullStatus() {
    const deskStatus = this.desk.getStatus();
    const risk = this.desk.getAgent<RiskAgent>('risk');
    const executor = this.desk.getAgent<ExecutorAgent>('executor');
    const scout = this.desk.getAgent<ScoutAgent>('scout');

    const riskStatus = risk?.getStatus();
    const activeTrades = executor?.getActiveTrades() || [];
    const tradeHistory = executor?.getTradeHistory() || [];
    const allSignals = this.desk.getRecentSignals() || [];

    // Calculate PnL based on starting capital vs current equity
    const startingCapital = risk?.['startingCapital'] || 1000;
    const equity = riskStatus?.equity || startingCapital;
    const totalPnl = equity - startingCapital;
    const totalPnlPercent = startingCapital > 0 ? (totalPnl / startingCapital) * 100 : 0;

    return {
      portfolio: {
        equity: equity,
        availableBalance: equity * 0.85,
        totalPnl: totalPnl,
        totalPnlPercent: totalPnlPercent,
        drawdown: riskStatus?.drawdown || 0,
        drawdownPercent: riskStatus?.drawdown || 0,
      },
      positions: activeTrades.filter(t => t.status === 'open').map(t => ({
        asset: t.idea.asset,
        side: t.idea.direction,
        size: t.size || 0,
        entryPrice: t.entryPrice || 0,
        currentPrice: t.entryPrice || 0,
        pnl: t.pnl || 0,
        pnlPercent: t.entryPrice && t.pnl ? (t.pnl / (t.size! * t.entryPrice)) * 100 : 0,
      })),
      signals: allSignals.slice(0, 20).map((s, i) => ({
        id: `sig-${i}-${s.timestamp.getTime()}`,
        source: s.source.charAt(0).toUpperCase() + s.source.slice(1),
        asset: s.asset,
        type: s.type,
        message: s.message,
        timestamp: s.timestamp.toISOString(),
      })),
      trades: tradeHistory.slice(0, 20).map(t => ({
        id: t.idea.id,
        asset: t.idea.asset,
        side: t.idea.direction,
        entryPrice: t.entryPrice,
        exitPrice: t.status === 'closed' ? t.entryPrice : undefined,
        size: t.size,
        pnl: t.pnl,
        pnlPercent: t.entryPrice && t.size && t.pnl ? (t.pnl / (t.size * t.entryPrice)) * 100 : 0,
        status: t.status,
        timestamp: t.openedAt?.toISOString() || new Date().toISOString(),
      })),
      agents: deskStatus.agents.map(a => ({
        name: a.name,
        status: a.status as 'running' | 'stopped' | 'error',
      })),
      paused: riskStatus?.paused || false,
      pauseReason: riskStatus?.pauseReason,
    };
  }
}
