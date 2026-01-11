import { Wallpaper, Category, SearchParams, PaginatedResponse } from './wallpaper';

/**
 * Rate limit information
 */
export interface RateLimit {
  requestsPerMinute: number;
  requestsPerHour?: number;
  currentUsage?: number;
}

/**
 * Source provider status
 */
export interface SourceStatus {
  isEnabled: boolean;
  isAvailable: boolean;
  lastError?: string;
}

/**
 * Abstract source provider interface
 * All wallpaper sources (Wallhaven, Unsplash, Pexels, etc.) must implement this
 */
export interface SourceProvider {
  // Metadata
  readonly id: string; // 'wallhaven', 'unsplash', 'pexels'
  readonly name: string; // 'Wallhaven', 'Unsplash', 'Pexels'
  readonly icon: string; // Icon URL or name
  readonly requiresApiKey: boolean;

  // Core methods
  search(params: SearchParams): Promise<PaginatedResponse<Wallpaper>>;
  getLatest(page: number): Promise<PaginatedResponse<Wallpaper>>;
  getTopRated(page: number): Promise<PaginatedResponse<Wallpaper>>;
  getCategories(): Promise<Category[]>;

  // Image resolution
  resolveFullUrl(wallpaper: Wallpaper): Promise<string>;

  // Optional features
  favorite?(id: string): Promise<void>;
  download?(id: string): Promise<string>;

  // Configuration
  getRateLimit(): RateLimit;
  getStatus(): SourceStatus;
  configure(apiKey?: string): void;
}
