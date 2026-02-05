import { Trade, EquityPoint, BacktestMetrics } from '../types/index.js';

/**
 * PerformanceAnalyzer - Calculate trading performance metrics
 */
export class PerformanceAnalyzer {
  /**
   * Calculate comprehensive backtest metrics
   */
  calculate(
    trades: Trade[],
    equityCurve: EquityPoint[],
    startingCapital: number,
    startDate: Date,
    endDate: Date
  ): BacktestMetrics {
    // Basic metrics
    const finalEquity = equityCurve.length > 0
      ? equityCurve[equityCurve.length - 1].equity
      : startingCapital;

    const totalPnl = finalEquity - startingCapital;
    const totalReturn = (totalPnl / startingCapital) * 100;

    // Calculate CAGR
    const daysDiff = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
    const years = daysDiff / 365;
    const cagr = years > 0
      ? (Math.pow(finalEquity / startingCapital, 1 / years) - 1) * 100
      : 0;

    // Calculate drawdown
    const { maxDrawdown, maxDrawdownAmount } = this.calculateDrawdown(equityCurve, startingCapital);

    // Trade statistics
    const closingTrades = trades.filter(t => t.pnl !== undefined);
    const winningTrades = closingTrades.filter(t => (t.pnl || 0) > 0);
    const losingTrades = closingTrades.filter(t => (t.pnl || 0) <= 0);

    const totalTrades = closingTrades.length;
    const winRate = totalTrades > 0 ? (winningTrades.length / totalTrades) * 100 : 0;

    const avgWin = winningTrades.length > 0
      ? winningTrades.reduce((sum, t) => sum + (t.pnl || 0), 0) / winningTrades.length
      : 0;

    const avgLoss = losingTrades.length > 0
      ? losingTrades.reduce((sum, t) => sum + (t.pnl || 0), 0) / losingTrades.length
      : 0;

    const sumWins = winningTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);
    const sumLosses = Math.abs(losingTrades.reduce((sum, t) => sum + (t.pnl || 0), 0));

    const profitFactor = sumLosses > 0 ? sumWins / sumLosses : sumWins > 0 ? Infinity : 0;
    const expectancy = totalTrades > 0
      ? closingTrades.reduce((sum, t) => sum + (t.pnl || 0), 0) / totalTrades
      : 0;

    // Hold time analysis
    const { avgHoldTime, maxHoldTime } = this.calculateHoldTimes(trades);

    // Performance by asset
    const performanceByAsset = this.calculatePerformanceByAsset(closingTrades);

    return {
      finalEquity,
      totalReturn,
      totalPnl,
      cagr,
      maxDrawdown,
      maxDrawdownAmount,
      totalTrades,
      winningTrades: winningTrades.length,
      losingTrades: losingTrades.length,
      winRate,
      avgWin,
      avgLoss,
      profitFactor,
      expectancy,
      avgHoldTime,
      maxHoldTime,
      performanceByAsset,
    };
  }

  /**
   * Calculate maximum drawdown from equity curve
   */
  private calculateDrawdown(
    equityCurve: EquityPoint[],
    startingCapital: number
  ): { maxDrawdown: number; maxDrawdownAmount: number } {
    let maxDrawdown = 0;
    let maxDrawdownAmount = 0;
    let peak = startingCapital;

    for (const point of equityCurve) {
      if (point.equity > peak) {
        peak = point.equity;
      }

      const drawdown = ((peak - point.equity) / peak) * 100;
      const drawdownAmount = peak - point.equity;

      if (drawdown > maxDrawdown) {
        maxDrawdown = drawdown;
        maxDrawdownAmount = drawdownAmount;
      }
    }

    return { maxDrawdown, maxDrawdownAmount };
  }

  /**
   * Calculate average and max hold times
   */
  private calculateHoldTimes(
    trades: Trade[]
  ): { avgHoldTime: string; maxHoldTime: string } {
    // Group trades by order ID to find entry/exit pairs
    const orderGroups = new Map<string, Trade[]>();

    for (const trade of trades) {
      const group = orderGroups.get(trade.orderId) || [];
      group.push(trade);
      orderGroups.set(trade.orderId, group);
    }

    const holdTimes: number[] = [];

    // For each asset, track entry and exit times
    const assetPositions = new Map<string, { entryTime: Date; entryTrade: Trade }>();

    for (const trade of trades.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())) {
      const position = assetPositions.get(trade.asset);

      if (!position) {
        // Opening trade
        if (trade.side === 'buy') {
          assetPositions.set(trade.asset, { entryTime: trade.timestamp, entryTrade: trade });
        }
      } else {
        // Closing trade
        if (trade.pnl !== undefined) {
          const holdTime = trade.timestamp.getTime() - position.entryTime.getTime();
          holdTimes.push(holdTime);
          assetPositions.delete(trade.asset);
        }
      }
    }

    if (holdTimes.length === 0) {
      return { avgHoldTime: '0m', maxHoldTime: '0m' };
    }

    const avgMs = holdTimes.reduce((sum, t) => sum + t, 0) / holdTimes.length;
    const maxMs = Math.max(...holdTimes);

    return {
      avgHoldTime: this.formatDuration(avgMs),
      maxHoldTime: this.formatDuration(maxMs),
    };
  }

  /**
   * Format milliseconds as human-readable duration
   */
  private formatDuration(ms: number): string {
    const minutes = Math.floor(ms / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      const remainingHours = hours % 24;
      return `${days}d ${remainingHours}h`;
    } else if (hours > 0) {
      const remainingMinutes = minutes % 60;
      return `${hours}h ${remainingMinutes}m`;
    } else {
      return `${minutes}m`;
    }
  }

  /**
   * Calculate performance metrics per asset
   */
  private calculatePerformanceByAsset(
    closingTrades: Trade[]
  ): Record<string, { trades: number; winRate: number; pnl: number }> {
    const assetStats = new Map<string, { trades: number; wins: number; pnl: number }>();

    for (const trade of closingTrades) {
      const stats = assetStats.get(trade.asset) || { trades: 0, wins: 0, pnl: 0 };
      stats.trades++;
      stats.pnl += trade.pnl || 0;
      if ((trade.pnl || 0) > 0) {
        stats.wins++;
      }
      assetStats.set(trade.asset, stats);
    }

    const result: Record<string, { trades: number; winRate: number; pnl: number }> = {};

    for (const [asset, stats] of assetStats.entries()) {
      result[asset] = {
        trades: stats.trades,
        winRate: stats.trades > 0 ? (stats.wins / stats.trades) * 100 : 0,
        pnl: stats.pnl,
      };
    }

    return result;
  }
}
