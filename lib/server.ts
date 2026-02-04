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
import { getHyperliquidClient } from './hyperliquid.js';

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
      this.server.listen(this.port, () => {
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

  private handleRequest(req: IncomingMessage, res: ServerResponse): void {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url || '/', `http://localhost:${this.port}`);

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

  private handleConnection(ws: WebSocket): void {
    const clientId = Math.random().toString(36).slice(2);
    
    this.clients.set(clientId, {
      ws,
      subscriptions: new Set(['all']), // Subscribe to all by default
    });

    console.log(`[SERVER] Client connected: ${clientId}`);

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
        const msg = JSON.parse(data.toString());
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

    return {
      running: deskStatus.running,
      network: getHyperliquidClient().isTestnetMode() ? "testnet" : "mainnet",
      agents: deskStatus.agents,
      portfolio: {
        equity: riskStatus?.equity || 1000,
        availableBalance: (riskStatus?.equity || 1000) * 0.85,
        totalPnl: 0,
        totalPnlPercent: 0,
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
        pnlPercent: 0,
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
        direction: t.idea.direction,
        status: t.status,
        entryPrice: t.entryPrice,
        size: t.size,
        pnl: t.pnl,
        timestamp: t.openedAt?.toISOString() || new Date().toISOString(),
      })),
      paused: riskStatus?.paused || false,
      pauseReason: riskStatus?.pauseReason,
    };
  }
}
