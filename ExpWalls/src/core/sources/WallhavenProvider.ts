/**
 * Wallhaven Provider
 *
 * Ported from chrome/content.js:422-439 (URL generation) and 655-681 (page scraping)
 */
import axios from 'axios';
import {
  SourceProvider,
  RateLimit,
  SourceStatus,
} from '../../types/source';
import {
  Wallpaper,
  Category,
  SearchParams,
  PaginatedResponse,
} from '../../types/wallpaper';

export class WallhavenProvider implements SourceProvider {
  readonly id = 'wallhaven';
  readonly name = 'Wallhaven';
  readonly icon = 'wallhaven-icon'; // TODO: Add actual icon
  readonly requiresApiKey = false;

  private apiKey?: string;
  private baseUrl = 'https://wallhaven.cc/api/v1';
  private isEnabled = true;

  /**
   * Generate possible full-resolution URLs for a wallpaper
   * Ported from chrome/content.js:422-439
   */
  private generatePossibleUrls(wallpaperId: string, thumbUrl?: string, preferPng = false): string[] {
    const prefix = wallpaperId.substring(0, 2);

    // Try to detect file extension from thumb URL
    let extensions = ['jpg', 'png'];
    if (preferPng) {
      extensions = ['png'];
    } else if (thumbUrl && thumbUrl.includes('.png')) {
      extensions = ['png', 'jpg'];
    }

    const urls: string[] = [];
    extensions.forEach(ext => {
      urls.push(`https://w.wallhaven.cc/full/${prefix}/wallhaven-${wallpaperId}.${ext}`);
    });

    return urls;
  }

  /**
   * Resolve full-resolution URL from wallpaper page HTML
   * Ported from chrome/content.js:655-681
   */
  private async resolveFullUrlFromPage(pageUrl: string): Promise<string | null> {
    try {
      const response = await axios.get(pageUrl);
      if (!response.data) {
        return null;
      }

      const html = response.data;

      // Try to find wallpaper URL in HTML
      const idMatch = html.match(/id="wallpaper"[^>]*src="([^"]+)"/i);
      const ogMatch = html.match(/property="og:image" content="([^"]+)"/i);

      const url = idMatch ? idMatch[1] : (ogMatch ? ogMatch[1] : null);
      return url;
    } catch (error) {
      console.error('[WallhavenProvider] Failed to resolve URL from page:', error);
      return null;
    }
  }

  /**
   * Parse Wallhaven API response to Wallpaper type
   */
  private parseWallpaper(data: any): Wallpaper {
    const isPng = data.file_type === 'image/png';

    return {
      id: data.id,
      source: 'wallhaven',
      thumbUrl: data.thumbs.large,
      fullUrls: this.generatePossibleUrls(data.id, data.thumbs.large, isPng),
      pageUrl: data.url,
      resolution: data.resolution,
      colors: data.colors,
      category: data.category,
      tags: data.tags?.map((t: any) => t.name) || [],
      uploader: data.uploader?.username,
      isPng,
    };
  }

  /**
   * Search wallpapers
   */
  async search(params: SearchParams): Promise<PaginatedResponse<Wallpaper>> {
    try {
      const queryParams = new URLSearchParams({
        q: params.query || '',
        page: params.page.toString(),
        ...(params.category && { categories: params.category }),
        ...(params.resolution && { resolutions: params.resolution }),
        ...(params.ratios && { ratios: params.ratios }),
        ...(params.sorting && { sorting: params.sorting }),
        ...(params.order && { order: params.order }),
        ...(this.apiKey && { apikey: this.apiKey }),
      });

      const response = await axios.get(`${this.baseUrl}/search?${queryParams}`);

      return {
        data: response.data.data.map((item: any) => this.parseWallpaper(item)),
        meta: response.data.meta,
      };
    } catch (error) {
      console.error('[WallhavenProvider] Search failed:', error);
      throw error;
    }
  }

  /**
   * Get latest wallpapers
   */
  async getLatest(page: number): Promise<PaginatedResponse<Wallpaper>> {
    return this.search({
      page,
      sorting: 'date_added',
      order: 'desc',
    });
  }

  /**
   * Get top-rated wallpapers
   */
  async getTopRated(page: number): Promise<PaginatedResponse<Wallpaper>> {
    return this.search({
      page,
      sorting: 'toplist',
      order: 'desc',
    });
  }

  /**
   * Get categories
   */
  async getCategories(): Promise<Category[]> {
    // Wallhaven has fixed categories
    return [
      { id: '100', name: 'General' },
      { id: '010', name: 'Anime' },
      { id: '001', name: 'People' },
      { id: '111', name: 'All' },
    ];
  }

  /**
   * Resolve full-resolution URL
   * Tries generated URLs first, then falls back to page scraping
   */
  async resolveFullUrl(wallpaper: Wallpaper): Promise<string> {
    // Try generated URLs first
    for (const url of wallpaper.fullUrls) {
      try {
        const response = await axios.head(url, { timeout: 5000 });
        if (response.status === 200) {
          return url;
        }
      } catch {
        // URL not found, try next
      }
    }

    // Fallback: scrape wallpaper page
    console.log('[WallhavenProvider] Generated URLs failed, falling back to page scraping');
    const scraped = await this.resolveFullUrlFromPage(wallpaper.pageUrl);
    if (scraped) {
      return scraped;
    }

    // Last resort: return first generated URL (might fail, but it's our best guess)
    return wallpaper.fullUrls[0];
  }

  /**
   * Get rate limit info
   */
  getRateLimit(): RateLimit {
    return {
      requestsPerMinute: 45, // Wallhaven API limit
      requestsPerHour: undefined,
    };
  }

  /**
   * Get provider status
   */
  getStatus(): SourceStatus {
    return {
      isEnabled: this.isEnabled,
      isAvailable: true,
    };
  }

  /**
   * Configure provider
   */
  configure(apiKey?: string): void {
    this.apiKey = apiKey;
  }
}
