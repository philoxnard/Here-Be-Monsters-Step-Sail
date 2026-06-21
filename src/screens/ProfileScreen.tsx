import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { PlayerData } from '../types/player';
import { loadPlayerData } from '../storage/playerStorage';

export default function ProfileScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [player, setPlayer] = useState<PlayerData | null>(null);

  useEffect(() => {
    (async () => {
      const data = await loadPlayerData();
      if (data) setPlayer(data);
    })();
  }, []);

  if (!player) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading...</Text>
        <StatusBar style="light" />
      </View>
    );
  }

  const treasureChestsFound = player.quests
    .filter(q => q.id === 'treasure_map' && q.status === 'completed')
    .reduce((sum, q) => sum + (q.completionCount ?? 1), 0);

  const questsCompleted = player.quests.filter(q => q.status === 'completed').length;

  const joinedDate = player.joinedAt
    ? new Date(player.joinedAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Unknown';

  const stats = [
    { label: 'Lifetime Steps', value: player.totalSteps.toLocaleString() },
    { label: 'Treasure Chests', value: treasureChestsFound.toLocaleString() },
    { label: 'Battles Won', value: player.totalBattleWins.toLocaleString() },
    { label: 'Highest Damage', value: player.highestDamageDealt.toLocaleString() },
    { label: 'MB Earned', value: player.lifetimeMBEarned.toLocaleString() },
    { label: 'Pirates Collected', value: player.pirateCollection.length.toLocaleString() },
    { label: 'Quests Completed', value: questsCompleted.toLocaleString() },
    { label: 'Joined', value: joinedDate },
  ];

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Profile</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scrollContent}>
        {/* Avatar placeholder */}
        <View style={styles.avatarContainer}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>&#x2693;</Text>
          </View>
          <Text style={styles.playerLevel}>Level {player.level}</Text>
        </View>

        {/* Stats grid */}
        <View style={styles.statsGrid}>
          {stats.map((stat) => (
            <View key={stat.label} style={styles.statCard}>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {/* How to Play button */}
        <TouchableOpacity
          style={styles.howToPlayButton}
          onPress={() => navigation.navigate('HowToPlay')}
        >
          <Text style={styles.howToPlayText}>How to Play</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
  loadingText: {
    color: '#e0e0e0',
    fontSize: 18,
    textAlign: 'center',
    marginTop: 100,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 50,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#0f3460',
  },
  backButton: {
    width: 60,
  },
  backText: {
    color: '#d4af37',
    fontSize: 16,
    fontWeight: 'bold',
  },
  headerTitle: {
    color: '#d4af37',
    fontSize: 22,
    fontWeight: 'bold',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    alignItems: 'center',
  },
  avatarContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#16213e',
    borderWidth: 3,
    borderColor: '#d4af37',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  avatarText: {
    fontSize: 36,
    color: '#d4af37',
  },
  playerLevel: {
    color: '#a0a0a0',
    fontSize: 16,
    fontWeight: 'bold',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    width: '100%',
  },
  statCard: {
    width: '47%',
    backgroundColor: '#16213e',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#0f3460',
  },
  statValue: {
    color: '#d4af37',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statLabel: {
    color: '#a0a0a0',
    fontSize: 12,
    textAlign: 'center',
  },
  howToPlayButton: {
    backgroundColor: '#16213e',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#0f3460',
    marginTop: 20,
    width: '100%',
  },
  howToPlayText: {
    color: '#d4af37',
    fontSize: 15,
    fontWeight: 'bold',
  },
});
