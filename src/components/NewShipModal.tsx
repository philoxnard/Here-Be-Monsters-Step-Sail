import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ShipDef } from '../types/ship';

interface Props {
  ship: ShipDef;
  onDismiss: () => void;
}

const RIGGING_LABELS: Record<string, string> = {
  SWA: 'SWASHBUCKLING',
  TCH: 'TECHNOLOGY',
  LOR: 'LORE',
  standard: 'STANDARD',
};

const RIGGING_COLORS: Record<string, string> = {
  SWA: '#e74c3c',
  TCH: '#3498db',
  LOR: '#9b59b6',
  standard: '#7f8c8d',
};

export default function NewShipModal({ ship, onDismiss }: Props) {
  const riggingColor = RIGGING_COLORS[ship.rigging] ?? '#7f8c8d';
  const riggingLabel = RIGGING_LABELS[ship.rigging] ?? ship.rigging.toUpperCase();

  const overlay = (
    <View style={styles.overlay}>
      <View style={styles.card}>
        {/* Header banner */}
        <View style={[styles.banner, { borderBottomColor: riggingColor }]}>
          <Text style={styles.bannerText}>NEW SHIP ACQUIRED!</Text>
        </View>

        {/* Ship icon placeholder */}
        <View style={[styles.shipIcon, { borderColor: riggingColor }]}>
          <Text style={[styles.shipIconGlyph, { color: riggingColor }]}>⛵</Text>
        </View>

        <Text style={styles.shipName}>{ship.name}</Text>
        <Text style={[styles.riggingBadge, { color: riggingColor }]}>
          {riggingLabel} RIGGING
        </Text>

        {/* Stats row */}
        <View style={styles.statsRow}>
          <View style={styles.statCell}>
            <Text style={styles.statLabel}>BASE HP</Text>
            <Text style={styles.statValue}>{ship.baseHealth}</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={styles.statLabel}>SPEED</Text>
            <Text style={styles.statValue}>{ship.speed}</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={styles.statLabel}>CANNONS</Text>
            <Text style={styles.statValue}>{ship.cannonPower}</Text>
          </View>
        </View>

        {/* Passives */}
        {ship.passives && ship.passives.length > 0 && (
          <>
            <View style={[styles.divider, { backgroundColor: riggingColor }]} />
            <View style={styles.passivesSection}>
              <Text style={styles.passivesHeader}>SHIP PASSIVE</Text>
              {ship.passives.map((p, i) => (
                <Text key={i} style={styles.passiveText}>{p.description}</Text>
              ))}
            </View>
          </>
        )}

        <View style={[styles.divider, { backgroundColor: riggingColor }]} />

        {/* Hint */}
        <Text style={styles.hintText}>
          Switch to this ship from the Crew screen.
        </Text>

        {/* Dismiss */}
        <TouchableOpacity
          style={[styles.button, { borderColor: riggingColor }]}
          onPress={onDismiss}
          activeOpacity={0.8}
        >
          <Text style={[styles.buttonText, { color: riggingColor }]}>
            Full Speed Ahead!
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (Platform.OS === 'web') {
    return overlay;
  }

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
  shipIcon: {
    width: 80,
    height: 80,
    borderRadius: 12,
    borderWidth: 3,
    backgroundColor: '#0d1b2a',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  shipIconGlyph: {
    fontSize: 36,
  },
  shipName: {
    color: '#e0e0e0',
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  riggingBadge: {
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
  passivesSection: {
    width: '100%',
    alignItems: 'center',
    gap: 4,
  },
  passivesHeader: {
    color: '#888',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  passiveText: {
    color: '#a0c8ff',
    fontSize: 13,
    fontStyle: 'italic',
    textAlign: 'center',
    lineHeight: 18,
  },
  hintText: {
    color: '#666',
    fontSize: 11,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  button: {
    marginTop: 6,
    borderWidth: 2,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 32,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
});
