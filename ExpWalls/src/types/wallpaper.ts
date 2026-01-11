/**
 * Wallpaper data type - unified across all sources
 */
export interface Wallpaper {
  id: string;
  source: string; // 'wallhaven', 'unsplash', 'pexels', etc.
  thumbUrl: string;
  fullUrls: string[]; // Multiple possible URLs (jpg, png variants)
  pageUrl: string; // Source page URL
  resolution: string; // e.g., "1920x1080"
  colors?: string[]; // Dominant colors
  tags?: string[];
  uploader?: string;
  category?: string;
  isPng?: boolean;
}

/**
 * Category type for browsing
 */
export interface Category {
  id: string;
  name: string;
  thumbUrl?: string;
}

/**
 * Search parameters
 */
export interface SearchParams {
  query?: string;
  page: number;
  perPage?: number;
  category?: string;
  resolution?: string;
  ratios?: string;
  sorting?: 'date_added' | 'relevance' | 'random' | 'views' | 'favorites' | 'toplist';
  order?: 'desc' | 'asc';
}

/**
 * Paginated response
 */
export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}
