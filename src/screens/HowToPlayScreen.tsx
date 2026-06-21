import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';

interface Section {
  title: string;
  content: string;
}

const SECTIONS: Section[] = [
  {
    title: 'Getting Started',
    content:
      'Walk in real life to earn steps. Steps are the core currency of the game — they unlock encounters, progress quests, and keep your adventure moving. Check your step count on the main screen.',
  },
  {
    title: 'Controls',
    content:
      'The main screen shows your step counter and any active quests. Tap the Quest Log button to see all quests. Tap the Battle button when a sea monster appears. Navigate between screens using the buttons at the bottom of the home screen.',
  },
  {
    title: 'Combat',
    content:
      'Battles are turn-based. Each pirate in your crew acts when their ATB (Active Time Battle) gauge fills. Tap a pirate to use their ability. Your ship fires cannons automatically each turn. Winning battles earns Monster Bucks and XP for your crew.',
  },
  {
    title: 'Quests',
    content:
      'Quests are how you progress the game. Complete objectives (walk steps, win battles, buy items) to earn Monster Bucks and XP. Open the Quest Log to track your progress. Tap "Track" on a quest to see it on the home screen.',
  },
  {
    title: 'Daily Quests',
    content:
      'Daily quests reset each day and offer bonus Monster Bucks. There are three tiers per daily quest — earn more by doing more. Complete all tiers for maximum rewards. Daily quests include walking, battling, and using specific pirates.',
  },
  {
    title: 'Flags & Areas',
    content:
      'Flags determine the area you sail in and the level of monsters you face. Buy flags from the Harbour Shop and equip them via the Crew screen. Higher-tier areas spawn stronger enemies and give better loot. Start with Wimpy Waters and work your way up.',
  },
  {
    title: 'Ships',
    content:
      'Your ship has stats that affect battle. Different ships have different riggings (SWA, TCH, LOR, or Standard) that boost the corresponding crew stats. Buy new ships from the Harbour Shop and switch between them in the Crew screen.',
  },
  {
    title: 'Pirates',
    content:
      'Pirates are the crew members that fight for you. Each pirate has unique stats (SWA, TCH, LOR, SEA, FRD) and an ability. Pirates earn XP from battles and completing quests. A crew of up to 4 pirates fights in each battle. Manage your crew in the Collection screen.',
  },
  {
    title: 'Monster Bucks',
    content:
      'Monster Bucks (MB) are the main currency. Earn them from battles, quest rewards, and daily quests. Spend them at the Harbour Shop on ships, flags, and upgrades.',
  },
];

export default function HowToPlayScreen() {
  const navigation = useNavigation();
  const [expanded, setExpanded] = useState<string | null>(null);

  function toggle(title: string) {
    setExpanded((prev) => (prev === title ? null : title));
  }

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>How to Play</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {SECTIONS.map((section) => {
          const isOpen = expanded === section.title;
          return (
            <TouchableOpacity
              key={section.title}
              activeOpacity={0.7}
              style={[styles.sectionCard, isOpen && styles.sectionCardOpen]}
              onPress={() => toggle(section.title)}
            >
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{section.title}</Text>
                <Text style={styles.sectionArrow}>{isOpen ? '▾' : '▸'}</Text>
              </View>
              {isOpen && (
                <Text style={styles.sectionContent}>{section.content}</Text>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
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
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  sectionCard: {
    backgroundColor: '#16213e',
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#0f3460',
  },
  sectionCardOpen: {
    borderColor: '#d4af37',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    color: '#e0e0e0',
    fontSize: 16,
    fontWeight: 'bold',
  },
  sectionArrow: {
    color: '#d4af37',
    fontSize: 16,
  },
  sectionContent: {
    color: '#a0a0a0',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 12,
  },
});
