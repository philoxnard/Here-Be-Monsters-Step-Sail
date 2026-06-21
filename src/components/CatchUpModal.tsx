import React from 'react';
import { Platform, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface Props {
  visible: boolean;
  backgroundSteps: number;
  walkingMB: number;
  autoWins: number;
  totalMB: number;
  totalXP: number;
  hasPendingEncounter: boolean;
  onCollect: () => void;
}

export default function CatchUpModal({
  visible,
  backgroundSteps,
  walkingMB,
  autoWins,
  totalMB,
  totalXP,
  hasPendingEncounter,
  onCollect,
}: Props) {
  if (!visible) return null;

  const grandTotalMB = walkingMB + totalMB;

  const content = (
    <View style={styles.overlay}>
      <View style={styles.card}>
        <Text style={styles.title}>While You Were Away...</Text>

        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Steps Walked</Text>
          <Text style={styles.statValue}>{backgroundSteps.toLocaleString()}</Text>
        </View>

        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Walking Earnings</Text>
          <Text style={[styles.statValue, styles.goldText]}>{walkingMB.toLocaleString()} MB</Text>
        </View>

        {autoWins > 0 && (
          <>
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Battles Auto-Resolved</Text>
              <Text style={styles.statValue}>{autoWins}</Text>
            </View>

            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Battle Earnings</Text>
              <Text style={[styles.statValue, styles.goldText]}>{totalMB.toLocaleString()} MB</Text>
            </View>

            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Crew XP Earned</Text>
              <Text style={styles.statValue}>{totalXP}</Text>
            </View>
          </>
        )}

        <View style={[styles.statRow, styles.totalRow]}>
          <Text style={styles.totalLabel}>Total Earnings</Text>
          <Text style={[styles.totalValue, styles.goldText]}>{grandTotalMB.toLocaleString()} MB</Text>
        </View>

        {hasPendingEncounter && (
          <Text style={styles.encounterNote}>
            One encounter is waiting for your command, Captain!
          </Text>
        )}

        <TouchableOpacity style={styles.collectButton} onPress={onCollect}>
          <Text style={styles.collectText}>Collect!</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (Platform.OS === 'web') {
    return content;
  }

  return (
    <Modal transparent animationType="fade" visible={visible}>
      {content}
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...Platform.select({
      web: {
        position: 'absolute' as const,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 100,
      },
      default: {
        flex: 1,
      },
    }),
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: '#16213e',
    borderRadius: 16,
    padding: 28,
    width: '100%',
    maxWidth: 340,
    borderWidth: 2,
    borderColor: '#d4af37',
    alignItems: 'center',
  },
  title: {
    color: '#d4af37',
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#0f3460',
  },
  statLabel: {
    color: '#a0a0a0',
    fontSize: 15,
  },
  statValue: {
    color: '#e0e0e0',
    fontSize: 16,
    fontWeight: 'bold',
  },
  totalRow: {
    marginTop: 4,
    borderBottomWidth: 0,
  },
  totalLabel: {
    color: '#e0e0e0',
    fontSize: 16,
    fontWeight: 'bold',
  },
  totalValue: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  goldText: {
    color: '#d4af37',
  },
  encounterNote: {
    color: '#e74c3c',
    fontSize: 14,
    fontWeight: 'bold',
    textAlign: 'center',
    marginTop: 16,
  },
  collectButton: {
    backgroundColor: '#d4af37',
    paddingVertical: 14,
    paddingHorizontal: 40,
    borderRadius: 12,
    marginTop: 20,
  },
  collectText: {
    color: '#1a1a2e',
    fontSize: 18,
    fontWeight: 'bold',
  },
});
