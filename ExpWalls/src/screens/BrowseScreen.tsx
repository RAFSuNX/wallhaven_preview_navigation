/**
 * Browse Screen
 * Main grid view for browsing wallpapers
 */

import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  FlatList,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  RefreshControl,
  Image,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '../state/hooks';
import {
  setWallpapers,
  appendWallpapers,
  setCurrentIndex,
  setLoading,
  setError,
  incrementPage,
  selectWallpapers,
  selectIsLoading,
  selectError,
  selectCurrentPage,
} from '../state/slices/imagesSlice';
import { getLatestWallpapers } from '../services/api/wallhaven';
import { Wallpaper } from '../types/wallpaper';

const { width } = Dimensions.get('window');
const COLUMN_COUNT = 2;
const SPACING = 8;
const ITEM_WIDTH = (width - SPACING * (COLUMN_COUNT + 1)) / COLUMN_COUNT;

export default function BrowseScreen() {
  const navigation = useNavigation();
  const dispatch = useAppDispatch();

  const wallpapers = useAppSelector(selectWallpapers);
  const isLoading = useAppSelector(selectIsLoading);
  const error = useAppSelector(selectError);
  const currentPage = useAppSelector(selectCurrentPage);

  const [refreshing, setRefreshing] = useState(false);

  // Initial load
  useEffect(() => {
    loadWallpapers(1, true);
  }, []);

  const loadWallpapers = async (page: number, replace: boolean = false) => {
    try {
      dispatch(setLoading(true));
      dispatch(setError(null));

      const response = await getLatestWallpapers(page);

      if (replace) {
        dispatch(setWallpapers(response.data));
      } else {
        dispatch(appendWallpapers(response.data));
      }
    } catch (err) {
      dispatch(setError('Failed to load wallpapers'));
      console.error('[BrowseScreen] Load error:', err);
    } finally {
      dispatch(setLoading(false));
    }
  };

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadWallpapers(1, true);
    setRefreshing(false);
  }, []);

  const handleLoadMore = useCallback(() => {
    if (!isLoading) {
      const nextPage = currentPage + 1;
      dispatch(incrementPage());
      loadWallpapers(nextPage, false);
    }
  }, [isLoading, currentPage]);

  const handleWallpaperPress = (wallpaper: Wallpaper, index: number) => {
    dispatch(setCurrentIndex(index));
    // TODO: Navigate to viewer
    // navigation.navigate('Viewer', { wallpaperId: wallpaper.id, index });
  };

  const renderWallpaper = ({ item, index }: { item: Wallpaper; index: number }) => {
    const aspectRatio = parseAspectRatio(item.resolution);

    return (
      <TouchableOpacity
        style={styles.wallpaperContainer}
        onPress={() => handleWallpaperPress(item, index)}
        activeOpacity={0.8}
      >
        <Image
          source={{ uri: item.thumbUrl }}
          style={[styles.wallpaperImage, { aspectRatio }]}
          resizeMode="cover"
        />
        <View style={styles.wallpaperOverlay}>
          <Text style={styles.wallpaperResolution} numberOfLines={1}>
            {item.resolution}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderFooter = () => {
    if (!isLoading) return null;

    return (
      <View style={styles.footer}>
        <ActivityIndicator size="large" color="#4fc3f7" />
        <Text style={styles.footerText}>Loading...</Text>
      </View>
    );
  };

  const renderEmpty = () => {
    if (isLoading) return null;

    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>
          {error || 'No wallpapers found'}
        </Text>
        {error && (
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => loadWallpapers(1, true)}
          >
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Exp Walls</Text>
        <Text style={styles.subtitle}>Latest wallpapers from Wallhaven</Text>
      </View>

      <FlatList
        data={wallpapers}
        renderItem={renderWallpaper}
        keyExtractor={(item) => item.id}
        numColumns={COLUMN_COUNT}
        contentContainerStyle={styles.gridContainer}
        columnWrapperStyle={styles.row}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.5}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={renderEmpty}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#4fc3f7"
            colors={['#4fc3f7']}
          />
        }
      />
    </SafeAreaView>
  );
}

function parseAspectRatio(resolution: string): number {
  const [width, height] = resolution.split('x').map(Number);
  return width / height || 1;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#222',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  subtitle: {
    fontSize: 13,
    color: '#4fc3f7',
    marginTop: 4,
  },
  gridContainer: {
    padding: SPACING,
  },
  row: {
    justifyContent: 'space-between',
    marginBottom: SPACING,
  },
  wallpaperContainer: {
    width: ITEM_WIDTH,
    backgroundColor: '#111',
    borderRadius: 8,
    overflow: 'hidden',
  },
  wallpaperImage: {
    width: '100%',
    backgroundColor: '#222',
  },
  wallpaperOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    padding: 6,
  },
  wallpaperResolution: {
    fontSize: 11,
    color: '#fff',
    fontWeight: '500',
  },
  footer: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  footerText: {
    marginTop: 10,
    fontSize: 14,
    color: '#666',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 20,
  },
  retryButton: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    backgroundColor: '#333',
    borderRadius: 6,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
});
