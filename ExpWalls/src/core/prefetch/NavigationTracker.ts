/**
 * Navigation Tracker
 *
 * Tracks user navigation patterns to optimize prefetching direction
 * Ported from chrome/content.js:525-559
 */

export interface NavigationEvent {
  direction: 1 | -1 | 0; // Forward/backward/unknown
  time: number;
}

export interface PrefetchRange {
  ahead: number;
  behind: number;
}

export class NavigationTracker {
  private navigationHistory: NavigationEvent[] = [];
  private currentDirection: -1 | 0 | 1 = 0;
  private rapidNavigationActive: boolean = false;
  private rapidNavigationTimeout: NodeJS.Timeout | null = null;
  private lastNavigationTime: number = 0;

  // Constants
  private readonly RAPID_NAVIGATION_WINDOW_MS = 2000; // 2 seconds
  private readonly RAPID_NAVIGATION_MIN_MOVES = 3;
  private readonly RAPID_NAVIGATION_COOLDOWN_MS = 3000;

  /**
   * Track navigation from old index to new index
   * Ported from chrome/content.js:525-559
   */
  trackNavigation(newIndex: number, oldIndex: number): void {
    const direction = newIndex > oldIndex ? 1 : (newIndex < oldIndex ? -1 : 0);
    const now = Date.now();

    // Add to history
    this.navigationHistory.push({ direction, time: now });

    // Keep only last 5 events
    if (this.navigationHistory.length > 5) {
      this.navigationHistory.shift();
    }

    // Detect navigation direction from recent history
    const recentDirections = this.navigationHistory.slice(-3).map(h => h.direction);
    if (recentDirections.every(d => d === 1)) {
      this.currentDirection = 1; // Moving forward
    } else if (recentDirections.every(d => d === -1)) {
      this.currentDirection = -1; // Moving backward
    } else {
      this.currentDirection = 0; // Mixed/unknown
    }

    // Detect rapid navigation (3+ moves within 2 seconds)
    const recentMoves = this.navigationHistory.filter(h => now - h.time < this.RAPID_NAVIGATION_WINDOW_MS);
    if (recentMoves.length >= this.RAPID_NAVIGATION_MIN_MOVES) {
      if (!this.rapidNavigationActive) {
        this.rapidNavigationActive = true;
        console.log('[NavigationTracker] Rapid navigation detected - boosting prefetch');
      }

      // Reset cooldown timer
      if (this.rapidNavigationTimeout) {
        clearTimeout(this.rapidNavigationTimeout);
      }

      this.rapidNavigationTimeout = setTimeout(() => {
        this.rapidNavigationActive = false;
        console.log('[NavigationTracker] Rapid navigation cooldown - returning to normal');
      }, this.RAPID_NAVIGATION_COOLDOWN_MS);
    }

    this.lastNavigationTime = now;
  }

  /**
   * Get optimized prefetch range based on navigation patterns
   * Ported from chrome/content.js:450-461
   */
  getOptimizedPrefetchRange(defaultAhead: number, defaultBehind: number): PrefetchRange {
    // Rapid navigation boost
    if (this.rapidNavigationActive && this.currentDirection === 1) {
      return { ahead: 25, behind: 1 }; // Boost forward
    } else if (this.rapidNavigationActive && this.currentDirection === -1) {
      return { ahead: 1, behind: 10 }; // Boost backward
    }

    // Normal direction-aware prefetching
    if (this.currentDirection === 1) {
      return { ahead: 20, behind: defaultBehind }; // Slight boost forward
    } else if (this.currentDirection === -1) {
      return { ahead: defaultAhead, behind: 5 }; // Slight boost backward
    }

    // Default (no clear direction)
    return { ahead: defaultAhead, behind: defaultBehind };
  }

  /**
   * Check if rapid navigation mode is active
   */
  isRapidNavigationActive(): boolean {
    return this.rapidNavigationActive;
  }

  /**
   * Get current navigation direction
   */
  getCurrentDirection(): -1 | 0 | 1 {
    return this.currentDirection;
  }

  /**
   * Get navigation history
   */
  getNavigationHistory(): NavigationEvent[] {
    return [...this.navigationHistory];
  }

  /**
   * Reset navigation tracking
   */
  reset(): void {
    this.navigationHistory = [];
    this.currentDirection = 0;
    this.rapidNavigationActive = false;
    if (this.rapidNavigationTimeout) {
      clearTimeout(this.rapidNavigationTimeout);
      this.rapidNavigationTimeout = null;
    }
    this.lastNavigationTime = 0;
  }
}
