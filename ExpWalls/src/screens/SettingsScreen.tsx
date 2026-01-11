/**
 * Settings Screen
 * App configuration
 */

import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView } from 'react-native';
import { useAppSelector } from '../state/hooks';
import { selectSettings } from '../state/slices/settingsSlice';

export default function SettingsScreen() {
  const settings = useAppSelector(selectSettings);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Settings</Text>
      </View>
      <ScrollView style={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Performance</Text>
          <View style={styles.row}>
            <Text style={styles.label}>Prefetch Ahead</Text>
            <Text style={styles.value}>{settings.prefetchAhead}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Prefetch Behind</Text>
            <Text style={styles.value}>{settings.prefetchBehind}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Memory Per Image</Text>
            <Text style={styles.value}>{settings.memoryPerImage} MB</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Mobile</Text>
          <View style={styles.row}>
            <Text style={styles.label}>WiFi Only Mode</Text>
            <Text style={styles.value}>{settings.wifiOnlyMode ? 'ON' : 'OFF'}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Battery Aware</Text>
            <Text style={styles.value}>{settings.batteryAwareMode ? 'ON' : 'OFF'}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Max Cache Size</Text>
            <Text style={styles.value}>{settings.maxCacheSize} MB</Text>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Exp Walls v1.0.0</Text>
          <Text style={styles.footerSubtext}>Smart wallpaper exploration</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  content: {
    flex: 1,
  },
  section: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#222',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#4fc3f7',
    marginBottom: 15,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  label: {
    fontSize: 16,
    color: '#fff',
  },
  value: {
    fontSize: 16,
    color: '#999',
  },
  footer: {
    padding: 20,
    alignItems: 'center',
    marginTop: 20,
  },
  footerText: {
    fontSize: 14,
    color: '#666',
  },
  footerSubtext: {
    fontSize: 12,
    color: '#444',
    marginTop: 4,
  },
});
