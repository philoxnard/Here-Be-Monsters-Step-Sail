import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Pirate } from '../types/pirate';

interface Props {
  pirate: Pirate;
  onDismiss: () => void;
}

const RARITY_COLORS: Record<string, string> = {
  common:    '#7f8c8d',
  rare:      '#2980b9',
  legendary: '#d4af37',
};

const RARITY_LABELS: Record<string, string> = {
  common:    'COMMON',
  rare:      'RARE',
  legendary: 'LEGENDARY',
};

const STAT_ORDER = ['SWA', 'SEA', 'FRD', 'TCH', 'LOR'] as const;
const STAT_LABELS: Record<string, string> = {
  SWA: 'SWA', SEA: 'SEA', FRD: 'FRD', TCH: 'TCH', LOR: 'LOR',
};

export default function NewPirateModal({ pirate, onDismiss }: Props) {
  const rarityColor = RARITY_COLORS[pirate.rarity] ?? '#888';

  // Use an absolute-positioned View instead of Modal so it stays inside the
  // phone frame container on web (Modal escapes the frame on web).
  const overlay = (
    <View style={styles.overlay}>
      <View style={styles.card}>
        {/* Header banner */}
        <View style={[styles.banner, { borderBottomColor: rarityColor }]}>
          <Text style={styles.bannerText}>NEW CREW MEMBER!</Text>
        </View>

        {/* Portrait placeholder + name */}
        <View style={[styles.portrait, { borderColor: rarityColor }]}>
          <Text style={[styles.portraitInitial, { color: rarityColor }]}>
            {pirate.name.charAt(0)}
          </Text>
        </View>

        <Text style={styles.pirateName}>{pirate.name}</Text>
        <Text style={[styles.rarityBadge, { color: rarityColor }]}>
          {RARITY_LABELS[pirate.rarity] ?? pirate.rarity.toUpperCase()}
        </Text>

        {/* Stats row */}
        <View style={styles.statsRow}>
          {STAT_ORDER.map((key) => (
            <View key={key} style={styles.statCell}>
              <Text style={styles.statLabel}>{STAT_LABELS[key]}</Text>
              <Text style={styles.statValue}>{pirate.stats[key]}</Text>
            </View>
          ))}
        </View>

        {/* Divider */}
        <View style={[styles.divider, { backgroundColor: rarityColor }]} />

        {/* Ability */}
        <View style={styles.abilitySection}>
          <View style={styles.abilityHeader}>
            <Text style={styles.abilityName}>{pirate.ability.name}</Text>
            <Text style={styles.abilityCd}>
              {pirate.ability.cooldown === 0 ? 'No CD' : `CD ${pirate.ability.cooldown}`}
            </Text>
          </View>
          {!!pirate.ability.description && (
            <Text style={styles.abilityDesc} numberOfLines={3}>
              {pirate.ability.description}
            </Text>
          )}
        </View>

        {/* Dismiss */}
        <TouchableOpacity
          style={styles.button}
          onPress={onDismiss}
          activeOpacity={0.75}
        >
          <Text style={styles.buttonText}>
            Welcome Aboard!
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // On web, Modal escapes the phone frame — render as absolute overlay instead.
  if (Platform.OS === 'web') {
    return overlay;
  }

  // On native, wrap in a proper Modal for accessibility / back-button support.
  const { Modal } = require('react-native');
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onDismiss}>
      {overlay}
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 50,
    padding: 20,
  },
  card: {
    width: '100%',
    backgroundColor: '#16213e',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#1a3a6e',
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  banner: {
    width: '100%',
    borderBottomWidth: 2,
    paddingBottom: 10,
    marginBottom: 4,
    alignItems: 'center',
  },
  bannerText: {
    color: '#e0e0e0',
    fontSize: 13,
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  portrait: {
    width: 80,
    height: 80,
    borderRadius: 12,
    borderWidth: 3,
    backgroundColor: '#0d1b2a',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  portraitInitial: {
    fontSize: 36,
    fontWeight: 'bold',
  },
  pirateName: {
    color: '#e0e0e0',
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  rarityBadge: {
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 2,
    marginTop: -4,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    backgroundColor: '#0d1b2a',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 4,
    marginTop: 4,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
  },
  statLabel: {
    color: '#888',
    fontSize: 10,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  statValue: {
    color: '#d0d8e8',
    fontSize: 15,
    fontWeight: 'bold',
  },
  divider: {
    height: 1,
    width: '80%',
    opacity: 0.4,
  },
  abilitySection: {
    width: '100%',
    gap: 4,
  },
  abilityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  abilityName: {
    color: '#d4af37',
    fontSize: 15,
    fontWeight: 'bold',
  },
  abilityCd: {
    color: '#888',
    fontSize: 12,
  },
  abilityDesc: {
    color: '#a0a8b8',
    fontSize: 12,
    lineHeight: 17,
    fontStyle: 'italic',
  },
  button: {
    marginTop: 6,
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 32,
    backgroundColor: '#27ae60',
    shadowColor: '#2ecc71',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 6,
  },
  buttonText: {
    fontSize: 17,
    fontWeight: 'bold',
    letterSpacing: 1,
    color: '#ffffff',
    textAlign: 'center',
  },
});
