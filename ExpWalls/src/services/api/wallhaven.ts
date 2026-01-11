/**
 * Wallhaven API Service
 * Handles all Wallhaven API requests
 */

import axios from 'axios';
import { Wallpaper, SearchParams, PaginatedResponse } from '../../types/wallpaper';

const BASE_URL = 'https://wallhaven.cc/api/v1';

interface WallhavenApiWallpaper {
  id: string;
  url: string;
  short_url: string;
  uploader: {
    username: string;
    group: string;
    avatar: {
      large: string;
      medium: string;
      small: string;
      tiny: string;
    };
  };
  views: number;
  favorites: number;
  source: string;
  purity: string;
  category: string;
  dimension_x: number;
  dimension_y: number;
  resolution: string;
  ratio: string;
  file_size: number;
  file_type: string;
  created_at: string;
  colors: string[];
  path: string;
  thumbs: {
    large: string;
    original: string;
    small: string;
  };
  tags: Array<{
    id: number;
    name: string;
    alias: string;
    category_id: number;
    category: string;
    purity: string;
    created_at: string;
  }>;
}

interface WallhavenApiResponse {
  data: WallhavenApiWallpaper[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    query: string | null;
    seed: string | null;
  };
}

/**
 * Parse Wallhaven API wallpaper to app Wallpaper type
 */
function parseWallpaper(apiWallpaper: WallhavenApiWallpaper): Wallpaper {
  const isPng = apiWallpaper.file_type === 'image/png';
  const prefix = apiWallpaper.id.substring(0, 2);

  // Generate possible full URLs
  const fullUrls: string[] = [];
  if (isPng) {
    fullUrls.push(`https://w.wallhaven.cc/full/${prefix}/wallhaven-${apiWallpaper.id}.png`);
  } else {
    fullUrls.push(`https://w.wallhaven.cc/full/${prefix}/wallhaven-${apiWallpaper.id}.jpg`);
    fullUrls.push(`https://w.wallhaven.cc/full/${prefix}/wallhaven-${apiWallpaper.id}.png`);
  }

  return {
    id: apiWallpaper.id,
    source: 'wallhaven',
    thumbUrl: apiWallpaper.thumbs.large,
    fullUrls,
    pageUrl: apiWallpaper.url,
    resolution: apiWallpaper.resolution,
    colors: apiWallpaper.colors,
    tags: apiWallpaper.tags.map(t => t.name),
    uploader: apiWallpaper.uploader.username,
    category: apiWallpaper.category,
    isPng,
  };
}

/**
 * Search wallpapers
 */
export async function searchWallpapers(params: SearchParams): Promise<PaginatedResponse<Wallpaper>> {
  try {
    const queryParams = new URLSearchParams({
      page: params.page.toString(),
      ...(params.query && { q: params.query }),
      ...(params.category && { categories: params.category }),
      ...(params.resolution && { resolutions: params.resolution }),
      ...(params.ratios && { ratios: params.ratios }),
      ...(params.sorting && { sorting: params.sorting }),
      ...(params.order && { order: params.order }),
    });

    const response = await axios.get<WallhavenApiResponse>(
      `${BASE_URL}/search?${queryParams.toString()}`
    );

    return {
      data: response.data.data.map(parseWallpaper),
      meta: response.data.meta,
    };
  } catch (error) {
    console.error('[WallhavenAPI] Search failed:', error);
    throw error;
  }
}

/**
 * Get latest wallpapers
 */
export async function getLatestWallpapers(page: number = 1): Promise<PaginatedResponse<Wallpaper>> {
  return searchWallpapers({
    page,
    sorting: 'date_added',
    order: 'desc',
  });
}

/**
 * Get top wallpapers
 */
export async function getTopWallpapers(page: number = 1): Promise<PaginatedResponse<Wallpaper>> {
  return searchWallpapers({
    page,
    sorting: 'toplist',
    order: 'desc',
  });
}

/**
 * Get random wallpapers
 */
export async function getRandomWallpapers(page: number = 1): Promise<PaginatedResponse<Wallpaper>> {
  return searchWallpapers({
    page,
    sorting: 'random',
  });
}
