/**
 * Slack Reporter for The Desk
 * Posts trade signals and execution updates to Slack via API
 */

import { TradeIdea } from './types.js';

interface SlackBlock {
  type: string;
  text?: { type: string; text: string };
  fields?: { type: string; text: string }[];
  elements?: { type: string; text: string }[];
}

export class SlackReporter {
  private enabled: boolean;
  private token: string;
  private channelId: string;

  constructor() {
    // Read env vars at construction time (after dotenv.config() has run)
    this.token = process.env.SLACK_BOT_TOKEN || '';
    this.channelId = process.env.SLACK_CHANNEL_ID || '';
    this.enabled = !!(this.token && this.channelId);
    
    if (!this.enabled) {
      console.log('[SLACK] Reporter disabled - missing SLACK_BOT_TOKEN or SLACK_CHANNEL_ID');
    } else {
      console.log(`[SLACK] Reporter enabled → channel ${this.channelId}`);
    }
  }

  private async post(text: string, blocks?: SlackBlock[]): Promise<void> {
    if (!this.enabled) return;

    try {
      const response = await fetch('https://slack.com/api/chat.postMessage', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.token}`,
        },
        body: JSON.stringify({
          channel: this.channelId,
          text,
          blocks,
        }),
      });

      const data = await response.json() as { ok: boolean; error?: string };
      if (!data.ok) {
        console.error('[SLACK] Failed to post:', data.error);
      }
    } catch (err) {
      console.error('[SLACK] Error posting:', err);
    }
  }

  /**
   * Post a trade idea from Strategist
   */
  async tradeIdea(idea: TradeIdea): Promise<void> {
    const emoji = idea.direction === 'long' ? '📈' : '📉';
    
    await this.post(
      `${emoji} Trade Idea: ${idea.direction.toUpperCase()} ${idea.asset} @ ${idea.confidence}% confidence`,
      [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `${emoji} *Trade Idea*\n*${idea.direction.toUpperCase()} ${idea.asset}* @ ${idea.confidence}% confidence`,
          },
        },
        {
          type: 'context',
          elements: [
            { type: 'mrkdwn', text: `🧠 Strategist • ${new Date().toLocaleTimeString()}` },
          ],
        },
      ]
    );
  }

  /**
   * Post risk approval/rejection
   */
  async riskDecision(
    asset: string,
    direction: string,
    approved: boolean,
    size?: number,
    reason?: string
  ): Promise<void> {
    const emoji = approved ? '✅' : '❌';
    const status = approved ? 'APPROVED' : 'REJECTED';
    
    let detail = `${direction.toUpperCase()} ${asset}`;
    if (approved && size) detail += ` • Size: *$${size.toFixed(2)}*`;
    if (!approved && reason) detail += `\n_${reason}_`;

    await this.post(
      `${emoji} Risk ${status}: ${direction.toUpperCase()} ${asset}`,
      [
        {
          type: 'section',
          text: { type: 'mrkdwn', text: `${emoji} *Risk ${status}*\n${detail}` },
        },
        {
          type: 'context',
          elements: [
            { type: 'mrkdwn', text: `⚖️ Risk Manager • ${new Date().toLocaleTimeString()}` },
          ],
        },
      ]
    );
  }

  /**
   * Post trade execution result
   */
  async execution(
    asset: string,
    direction: string,
    size: number,
    price: number,
    success: boolean,
    orderId?: string,
    error?: string
  ): Promise<void> {
    if (success) {
      await this.post(
        `⚡ Filled: ${direction.toUpperCase()} ${size.toFixed(4)} ${asset} @ $${price.toFixed(2)}`,
        [
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `⚡ *Order Filled*\n${direction.toUpperCase()} *${size.toFixed(4)} ${asset}* @ $${price.toFixed(2)}`,
            },
          },
          {
            type: 'context',
            elements: [
              { type: 'mrkdwn', text: `Order: \`${orderId || 'sim'}\` • ${new Date().toLocaleTimeString()}` },
            ],
          },
        ]
      );
    } else {
      await this.post(
        `❌ Execution Failed: ${direction.toUpperCase()} ${asset}`,
        [
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `❌ *Execution Failed*\n${direction.toUpperCase()} ${asset}\n_${error}_`,
            },
          },
        ]
      );
    }
  }

  /**
   * Post position close
   */
  async positionClosed(
    asset: string,
    direction: string,
    pnl: number,
    pnlPercent: number,
    reason: string
  ): Promise<void> {
    const emoji = pnl >= 0 ? '💰' : '💸';
    const pnlStr = pnl >= 0 ? `+$${pnl.toFixed(2)}` : `-$${Math.abs(pnl).toFixed(2)}`;
    const pctStr = `${pnlPercent >= 0 ? '+' : ''}${pnlPercent.toFixed(2)}%`;

    await this.post(
      `${emoji} Position Closed: ${asset} | P&L: ${pnlStr} (${pctStr})`,
      [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `${emoji} *Position Closed*\n${direction.toUpperCase()} ${asset}\nP&L: *${pnlStr}* (${pctStr})\n_${reason}_`,
          },
        },
      ]
    );
  }

  /**
   * Post strong market signal from Quant
   */
  async marketSignal(
    asset: string,
    signal: 'bullish' | 'bearish' | 'neutral',
    strength: number,
    factors: string[]
  ): Promise<void> {
    // Only post strong signals
    if (strength < 50) return;

    const emoji = signal === 'bullish' ? '🟢' : signal === 'bearish' ? '🔴' : '⚪';
    
    await this.post(
      `${emoji} ${asset}: ${signal.toUpperCase()} (${strength}%)`,
      [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `${emoji} *${asset}* — ${signal.toUpperCase()} (${strength}%)\n${factors.slice(0, 3).map(f => `• ${f}`).join('\n')}`,
          },
        },
        {
          type: 'context',
          elements: [
            { type: 'mrkdwn', text: `📊 Quant • ${new Date().toLocaleTimeString()}` },
          ],
        },
      ]
    );
  }

  /**
   * Post daily summary
   */
  async dailySummary(
    equity: number,
    pnlToday: number,
    tradesCount: number,
    winRate: number
  ): Promise<void> {
    const emoji = pnlToday >= 0 ? '📈' : '📉';
    const pnlStr = pnlToday >= 0 ? `+$${pnlToday.toFixed(2)}` : `-$${Math.abs(pnlToday).toFixed(2)}`;

    await this.post(
      `📊 Daily Summary | Equity: $${equity.toFixed(2)} | P&L: ${pnlStr}`,
      [
        {
          type: 'header',
          text: { type: 'plain_text', text: '📊 Daily Summary' },
        },
        {
          type: 'section',
          fields: [
            { type: 'mrkdwn', text: `*Equity*\n$${equity.toFixed(2)}` },
            { type: 'mrkdwn', text: `*P&L Today*\n${emoji} ${pnlStr}` },
            { type: 'mrkdwn', text: `*Trades*\n${tradesCount}` },
            { type: 'mrkdwn', text: `*Win Rate*\n${winRate.toFixed(0)}%` },
          ],
        },
        {
          type: 'context',
          elements: [
            { type: 'mrkdwn', text: `🏦 The Desk • ${new Date().toLocaleDateString()}` },
          ],
        },
      ]
    );
  }

  /**
   * Post system status
   */
  async status(message: string, level: 'info' | 'warn' | 'error' = 'info'): Promise<void> {
    const emoji = level === 'error' ? '🚨' : level === 'warn' ? '⚠️' : 'ℹ️';
    await this.post(`${emoji} ${message}`);
  }
}

// Singleton
let reporter: SlackReporter | null = null;

export function getSlackReporter(): SlackReporter {
  if (!reporter) {
    reporter = new SlackReporter();
  }
  return reporter;
}
