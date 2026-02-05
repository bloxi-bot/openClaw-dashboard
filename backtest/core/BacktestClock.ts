/**
 * BacktestClock - Controls time deterministically during backtesting
 * Replaces wall-clock time with simulated time for reproducible results
 */
export class BacktestClock {
  private currentTime: Date;

  constructor(startTime: Date) {
    this.currentTime = new Date(startTime);
  }

  /**
   * Get current simulation time
   */
  now(): Date {
    return new Date(this.currentTime);
  }

  /**
   * Advance clock by milliseconds
   */
  advance(ms: number): void {
    this.currentTime = new Date(this.currentTime.getTime() + ms);
  }

  /**
   * Jump clock to specific timestamp
   */
  advanceTo(timestamp: Date): void {
    if (timestamp < this.currentTime) {
      throw new Error(`Cannot advance to past time: ${timestamp} < ${this.currentTime}`);
    }
    this.currentTime = new Date(timestamp);
  }

  /**
   * Reset clock to specific time
   */
  reset(time: Date): void {
    this.currentTime = new Date(time);
  }

  /**
   * Get current time in milliseconds since epoch
   */
  getTime(): number {
    return this.currentTime.getTime();
  }

  /**
   * Format current time as ISO string
   */
  toISOString(): string {
    return this.currentTime.toISOString();
  }
}
