import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Quest } from '../types/quest';

interface Props {
  quest: Quest;
}

export default function QuestTracker({ quest }: Props) {
  const isPurchase = quest.objective.type === 'purchase';
  const progress = isPurchase ? 0 : Math.min(quest.objective.current / quest.objective.target, 1);
  const label =
    quest.objective.type === 'walk'
      ? `${quest.objective.current} / ${quest.objective.target} steps`
      : quest.objective.type === 'ship_count'
      ? `${quest.objective.current} / ${quest.objective.target} ships`
      : `${quest.objective.current} / ${quest.objective.target} wins`;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{quest.title}</Text>
      <Text style={styles.description}>{quest.description}</Text>
      {isPurchase ? (
        <Text style={styles.hintText}>Visit the Harbour Shop</Text>
      ) : (
        <>
          <View style={styles.progressBarBg}>
            <View
              style={[styles.progressBarFill, { width: `${progress * 100}%` }]}
            />
          </View>
          <Text style={styles.progressText}>{label}</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#16213e',
    borderRadius: 12,
    padding: 16,
    width: '100%',
    borderWidth: 1,
    borderColor: '#0f3460',
  },
  title: {
    color: '#d4af37',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  description: {
    color: '#a0a0a0',
    fontSize: 13,
    marginBottom: 10,
  },
  progressBarBg: {
    height: 12,
    backgroundColor: '#333',
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#2ecc71',
    borderRadius: 6,
  },
  progressText: {
    color: '#a0a0a0',
    fontSize: 12,
    textAlign: 'right',
  },
  hintText: {
    color: '#d4af37',
    fontSize: 12,
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 4,
  },
});
