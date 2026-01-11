/**
 * Plugin Manager
 * Manages multiple wallpaper source providers
 */
import { SourceProvider } from '../../types/source';
import { Wallpaper, SearchParams, PaginatedResponse } from '../../types/wallpaper';

export class PluginManager {
  private providers: Map<string, SourceProvider> = new Map();
  private activeProviderIds: Set<string> = new Set();

  /**
   * Register a new source provider
   */
  register(provider: SourceProvider): void {
    this.providers.set(provider.id, provider);
    // Auto-enable by default
    this.activeProviderIds.add(provider.id);
    console.log(`[PluginManager] Registered provider: ${provider.name}`);
  }

  /**
   * Unregister a source provider
   */
  unregister(providerId: string): void {
    this.providers.delete(providerId);
    this.activeProviderIds.delete(providerId);
    console.log(`[PluginManager] Unregistered provider: ${providerId}`);
  }

  /**
   * Get a specific provider by ID
   */
  getProvider(providerId: string): SourceProvider | undefined {
    return this.providers.get(providerId);
  }

  /**
   * Get all registered providers
   */
  getAllProviders(): SourceProvider[] {
    return Array.from(this.providers.values());
  }

  /**
   * Get only active providers
   */
  getActiveProviders(): SourceProvider[] {
    return Array.from(this.activeProviderIds)
      .map(id => this.providers.get(id))
      .filter((p): p is SourceProvider => p !== undefined);
  }

  /**
   * Enable a provider
   */
  enable(providerId: string): void {
    if (this.providers.has(providerId)) {
      this.activeProviderIds.add(providerId);
      console.log(`[PluginManager] Enabled provider: ${providerId}`);
    }
  }

  /**
   * Disable a provider
   */
  disable(providerId: string): void {
    this.activeProviderIds.delete(providerId);
    console.log(`[PluginManager] Disabled provider: ${providerId}`);
  }

  /**
   * Check if a provider is active
   */
  isActive(providerId: string): boolean {
    return this.activeProviderIds.has(providerId);
  }

  /**
   * Fetch from all active providers
   * Useful for unified search across multiple sources
   */
  async fetchFromAll(
    params: SearchParams
  ): Promise<Map<string, PaginatedResponse<Wallpaper>>> {
    const activeProviders = this.getActiveProviders();
    const results = new Map<string, PaginatedResponse<Wallpaper>>();

    await Promise.all(
      activeProviders.map(async provider => {
        try {
          const response = await provider.search(params);
          results.set(provider.id, response);
        } catch (error) {
          console.error(`[PluginManager] Failed to fetch from ${provider.name}:`, error);
          // Continue with other providers even if one fails
        }
      })
    );

    return results;
  }

  /**
   * Get combined results from all active providers
   * Merges wallpapers from all sources into a single array
   */
  async searchAll(params: SearchParams): Promise<Wallpaper[]> {
    const results = await this.fetchFromAll(params);
    const combined: Wallpaper[] = [];

    results.forEach(response => {
      combined.push(...response.data);
    });

    return combined;
  }
}

// Singleton instance
export const pluginManager = new PluginManager();
