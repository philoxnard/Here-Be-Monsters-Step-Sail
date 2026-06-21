import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { PlayerData } from '../types/player';
import { ShopItemDef } from '../types/shopItem';
import { loadPlayerData, savePlayerData } from '../storage/playerStorage';
import { ALL_SHOP_ITEMS } from '../data/shopItems';
import { AREA_FLAG_DEFS } from '../services/encounterService';
import { processEvent } from '../engine/questEngine';
import { ALL_QUEST_DEFS } from '../data/questRegistry';

type Tab = 'all' | 'ships' | 'flags' | 'misc';

const TABS: { id: Tab; label: string }[] = [
  { id: 'all',   label: 'All' },
  { id: 'ships', label: 'Ships' },
  { id: 'flags', label: 'Flags' },
  { id: 'misc',  label: 'Misc' },
];

export default function ShopScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [player, setPlayer] = useState<PlayerData | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('all');

  useFocusEffect(
    React.useCallback(() => {
      (async () => {
        const data = await loadPlayerData();
        if (data) setPlayer(data);
      })();
    }, [])
  );

  async function handleBuy(item: ShopItemDef) {
    if (!player) return;
    if (player.monsterBucks < item.cost) return;
    if (item.owned(player)) return;

    let updated: PlayerData = {
      ...player,
      monsterBucks: player.monsterBucks - item.cost,
    };
    updated = item.applyPurchase(updated);

    // Fire ship_purchased event so quest engine can check completion
    if (item.type === 'ship' && item.shipId) {
      const result = processEvent(updated, { type: 'ship_purchased', shipId: item.shipId }, ALL_QUEST_DEFS);
      updated = result.playerData;
    }

    // Fire flag_purchased event so quest engine can check completion
    if (item.type === 'flag' && item.flagId) {
      const result = processEvent(updated, { type: 'flag_purchased', flagId: item.flagId }, ALL_QUEST_DEFS);
      updated = result.playerData;
    }

    setPlayer(updated);
    await savePlayerData(updated);
  }

  function handleEquipFlag(flagId: string) {
    if (!player) return;
    const updated: PlayerData = { ...player, activeAreaFlag: flagId };
    setPlayer(updated);
    savePlayerData(updated);
  }

  if (!player) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading...</Text>
        <StatusBar style="light" />
      </View>
    );
  }

  const visibleItems = ALL_SHOP_ITEMS.filter(
    (item) => !item.available || item.available(player)
  );

  const filteredItems = visibleItems.filter((item) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'ships') return item.type === 'ship';
    if (activeTab === 'flags') return item.type === 'flag';
    if (activeTab === 'misc') return item.type !== 'ship' && item.type !== 'flag';
    return true;
  });

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Harbour Shop</Text>
        <View style={styles.backButton} />
      </View>

      {/* Currency bar */}
      <View style={styles.currencyBar}>
        <Text style={styles.currencyLabel}>Monster Bucks</Text>
        <Text style={styles.currencyValue}>{player.monsterBucks.toLocaleString()}</Text>
      </View>

      {/* Tabs */}
      <View style={styles.tabRow}>
        {TABS.map((tab) => (
          <TouchableOpacity
            key={tab.id}
            style={[styles.tab, activeTab === tab.id && styles.tabActive]}
            onPress={() => setActiveTab(tab.id)}
          >
            <Text style={[styles.tabText, activeTab === tab.id && styles.tabTextActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {filteredItems.map((item) => {
          const isOwned = item.owned(player);
          const canAfford = player.monsterBucks >= item.cost;
          const isFlag = item.type === 'flag';
          const isEquipped = isFlag && item.flagId === (player.activeAreaFlag ?? 'wimpy');
          const flagDef = isFlag && item.flagId ? AREA_FLAG_DEFS[item.flagId] : null;

          return (
            <View key={item.id} style={styles.itemCard}>
              <View style={styles.itemInfo}>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.itemType}>{item.type.toUpperCase()}</Text>
                <Text style={styles.itemDescription}>{item.description}</Text>
                {flagDef && (
                  <Text style={styles.flagXpNote}>
                    Quest XP reward: {flagDef.questXpReward.toLocaleString()} per pirate
                  </Text>
                )}
              </View>
              <View style={styles.itemAction}>
                {isOwned ? (
                  isFlag ? (
                    <TouchableOpacity
                      style={[styles.equipButton, isEquipped && styles.equippedButton]}
                      onPress={() => !isEquipped && handleEquipFlag(item.flagId!)}
                      disabled={isEquipped}
                    >
                      <Text style={[styles.equipButtonText, isEquipped && styles.equippedButtonText]}>
                        {isEquipped ? 'Equipped' : 'Equip'}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.ownedBadge}>
                      <Text style={styles.ownedText}>Owned</Text>
                    </View>
                  )
                ) : (
                  <TouchableOpacity
                    style={[
                      styles.buyButton,
                      !canAfford && styles.buyButtonDisabled,
                    ]}
                    onPress={() => handleBuy(item)}
                    disabled={!canAfford}
                  >
                    <Text style={[
                      styles.buyButtonText,
                      !canAfford && styles.buyButtonTextDisabled,
                    ]}>
                      Buy
                    </Text>
                    <Text style={[
                      styles.buyButtonCost,
                      !canAfford && styles.buyButtonTextDisabled,
                    ]}>
                      {item.cost.toLocaleString()} MB
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        })}

        {filteredItems.length === 0 && (
          <Text style={styles.emptyText}>No items available yet.</Text>
        )}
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 50,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backButton: {
    width: 60,
  },
  backButtonText: {
    color: '#3498db',
    fontSize: 16,
    fontWeight: 'bold',
  },
  title: {
    color: '#d4af37',
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  currencyBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#16213e',
    marginHorizontal: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#0f3460',
  },
  currencyLabel: {
    color: '#a0a0a0',
    fontSize: 14,
  },
  currencyValue: {
    color: '#d4af37',
    fontSize: 20,
    fontWeight: 'bold',
  },
  tabRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: '#16213e',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#0f3460',
    overflow: 'hidden',
  },
  tab: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: '#0f3460',
  },
  tabText: {
    color: '#666',
    fontSize: 13,
    fontWeight: 'bold',
  },
  tabTextActive: {
    color: '#d4af37',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  itemCard: {
    backgroundColor: '#16213e',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#0f3460',
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemInfo: {
    flex: 1,
    marginRight: 12,
  },
  itemName: {
    color: '#e0e0e0',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  itemType: {
    color: '#888',
    fontSize: 10,
    letterSpacing: 1,
    marginBottom: 6,
  },
  itemDescription: {
    color: '#a0a0a0',
    fontSize: 13,
  },
  flagXpNote: {
    color: '#5a9abf',
    fontSize: 11,
    marginTop: 4,
    fontStyle: 'italic',
  },
  itemAction: {
    alignItems: 'center',
  },
  buyButton: {
    backgroundColor: '#d4af37',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    minWidth: 80,
  },
  buyButtonDisabled: {
    backgroundColor: '#333',
  },
  buyButtonText: {
    color: '#1a1a2e',
    fontSize: 14,
    fontWeight: 'bold',
  },
  buyButtonCost: {
    color: '#1a1a2e',
    fontSize: 11,
    marginTop: 2,
  },
  buyButtonTextDisabled: {
    color: '#666',
  },
  ownedBadge: {
    backgroundColor: '#0f3460',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    minWidth: 80,
    borderWidth: 1,
    borderColor: '#3498db',
  },
  ownedText: {
    color: '#3498db',
    fontSize: 14,
    fontWeight: 'bold',
  },
  equipButton: {
    backgroundColor: '#1a3a4a',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    minWidth: 80,
    borderWidth: 1,
    borderColor: '#2a6080',
  },
  equipButtonText: {
    color: '#5ab8d8',
    fontSize: 14,
    fontWeight: 'bold',
  },
  equippedButton: {
    backgroundColor: '#0f3020',
    borderColor: '#2ecc71',
  },
  equippedButtonText: {
    color: '#2ecc71',
  },
  emptyText: {
    color: '#666',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 40,
  },
});
