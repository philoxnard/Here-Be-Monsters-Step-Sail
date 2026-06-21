import React, { useState } from 'react';
import {
  Image,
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
import { Pirate, StatKey } from '../types/pirate';
import { PlayerData } from '../types/player';
import { loadPlayerData, savePlayerData } from '../storage/playerStorage';
import { getCrewFromCollection } from '../services/crew';
import { xpProgress } from '../services/leveling';
import { SHIP_DEFS_BY_ID } from '../data/ships';

const RARITY_COLORS: Record<string, string> = {
  common: '#a0a0a0',
  rare: '#3498db',
  legendary: '#d4af37',
};

const RIGGING_COLORS: Record<string, string> = {
  SWA: '#e74c3c',
  TCH: '#3498db',
  LOR: '#9b59b6',
  standard: '#a0a0a0',
};

const STAT_ORDER: StatKey[] = ['SWA', 'TCH', 'LOR', 'SEA', 'FRD'];

type SortMode = 'alpha' | 'level' | 'acquired';
type Tab = 'pirates' | 'ships';

export default function CollectionScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [player, setPlayer] = useState<PlayerData | null>(null);
  const [selected, setSelected] = useState<Pirate | null>(null);
  const [swapMode, setSwapMode] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('alpha');
  const [tab, setTab] = useState<Tab>('pirates');
  const [selectedShipId, setSelectedShipId] = useState<string | null>(null);

  useFocusEffect(
    React.useCallback(() => {
      (async () => {
        const data = await loadPlayerData();
        if (data) setPlayer(data);
      })();
    }, [])
  );

  async function handleAdd(pirate: Pirate) {
    if (!player) return;
    if (player.activeCrew.length < 4) {
      const updated = { ...player, activeCrew: [...player.activeCrew, pirate.id] };
      setPlayer(updated);
      await savePlayerData(updated);
      closeSheet();
    } else {
      setSwapMode(true);
    }
  }

  async function handleSwap(outId: string) {
    if (!player || !selected) return;
    const updated = {
      ...player,
      activeCrew: player.activeCrew.map((id) => (id === outId ? selected.id : id)),
    };
    setPlayer(updated);
    await savePlayerData(updated);
    closeSheet();
  }

  async function handleRemove(pirate: Pirate) {
    if (!player) return;
    const updated = {
      ...player,
      activeCrew: player.activeCrew.filter((id) => id !== pirate.id),
    };
    setPlayer(updated);
    await savePlayerData(updated);
    closeSheet();
  }

  function closeSheet() {
    setSelected(null);
    setSwapMode(false);
  }

  async function handleEquipShip(shipId: string) {
    if (!player) return;
    const updated = { ...player, shipId };
    setPlayer(updated);
    await savePlayerData(updated);
    setSelectedShipId(null);
  }

  if (!player) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading...</Text>
        <StatusBar style="light" />
      </View>
    );
  }

  const currentCrew = getCrewFromCollection(player.pirateCollection, player.activeCrew);

  const sortedCollection = (() => {
    const arr = [...player.pirateCollection];
    if (sortMode === 'alpha') return arr.sort((a, b) => a.name.localeCompare(b.name));
    if (sortMode === 'level') return arr.sort((a, b) => b.level - a.level);
    return arr; // 'acquired' — original order
  })();

  const SORT_BUTTONS: { id: SortMode; label: string }[] = [
    { id: 'alpha', label: 'A–Z' },
    { id: 'level', label: 'Level' },
    { id: 'acquired', label: 'Acquired' },
  ];

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Collection</Text>
        <Text style={styles.headerCount}>
          {tab === 'pirates'
            ? `${player.pirateCollection.length} pirate${player.pirateCollection.length !== 1 ? 's' : ''}`
            : `${player.ownedShips.length} ship${player.ownedShips.length !== 1 ? 's' : ''}`}
        </Text>
      </View>

      {/* Tab bar */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabButton, tab === 'pirates' && styles.tabButtonActive]}
          onPress={() => setTab('pirates')}
        >
          <Text style={[styles.tabButtonText, tab === 'pirates' && styles.tabButtonTextActive]}>
            Pirates
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabButton, tab === 'ships' && styles.tabButtonActive]}
          onPress={() => setTab('ships')}
        >
          <Text style={[styles.tabButtonText, tab === 'ships' && styles.tabButtonTextActive]}>
            Ships
          </Text>
        </TouchableOpacity>
      </View>

      {/* Sort controls — pirates only */}
      {tab === 'pirates' && (
        <View style={styles.sortRow}>
          {SORT_BUTTONS.map((btn) => (
            <TouchableOpacity
              key={btn.id}
              style={[styles.sortButton, sortMode === btn.id && styles.sortButtonActive]}
              onPress={() => setSortMode(btn.id)}
            >
              <Text style={[styles.sortButtonText, sortMode === btn.id && styles.sortButtonTextActive]}>
                {btn.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {tab === 'pirates' && (
          <>
            {sortedCollection.map((pirate) => {
              const onCrew = player.activeCrew.includes(pirate.id);
              const rarityColor = RARITY_COLORS[pirate.rarity] ?? '#a0a0a0';
              const xp = xpProgress(pirate);
              const xpPct = xp.isMaxLevel ? 100 : Math.min(100, (xp.currentXp / xp.xpNeeded) * 100);

              return (
                <TouchableOpacity
                  key={pirate.id}
                  style={[styles.row, onCrew && styles.rowOnCrew]}
                  onPress={() => { setSelected(pirate); setSwapMode(false); }}
                  activeOpacity={0.75}
                >
                  {/* Portrait */}
                  <View style={styles.portraitWrap}>
                    {pirate.portrait ? (
                      <Image source={pirate.portrait} style={styles.portrait} />
                    ) : (
                      <View style={[styles.portraitPlaceholder, { borderColor: rarityColor }]}>
                        <Text style={[styles.portraitLetter, { color: rarityColor }]}>
                          {pirate.name.charAt(0)}
                        </Text>
                      </View>
                    )}
                    {onCrew && <View style={styles.onCrewDot} />}
                  </View>

                  {/* Stat block */}
                  <View style={styles.statBlock}>
                    <Text style={styles.pirateName} numberOfLines={1}>{pirate.name}</Text>
                    <Text style={[styles.rarityLevel, { color: rarityColor }]}>
                      {pirate.rarity.charAt(0).toUpperCase() + pirate.rarity.slice(1)} · Lv {pirate.level}
                    </Text>
                    <View style={styles.xpBarBg}>
                      <View style={[styles.xpBarFill, { width: `${xpPct}%` }]} />
                    </View>
                    <View style={styles.statsGrid}>
                      {STAT_ORDER.map((key) => (
                        <View key={key} style={styles.statCell}>
                          <Text style={styles.statKey}>{key}</Text>
                          <Text style={styles.statVal}>{pirate.stats[key]}</Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  {/* Ability */}
                  <View style={styles.abilityBlock}>
                    <Text style={styles.abilityName} numberOfLines={1}>{pirate.ability.name}</Text>
                    <Text style={styles.abilityDesc} numberOfLines={3}>{pirate.ability.description}</Text>
                    <Text style={styles.abilityCd}>CD: {pirate.ability.cooldown}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}

            {player.pirateCollection.length === 0 && (
              <Text style={styles.emptyText}>No pirates collected yet.</Text>
            )}
          </>
        )}

        {tab === 'ships' && (
          <>
            {player.ownedShips.map((shipId) => {
              const ship = SHIP_DEFS_BY_ID[shipId];
              if (!ship) return null;
              const isActive = player.shipId === shipId;
              const riggingColor = RIGGING_COLORS[ship.rigging] ?? '#a0a0a0';

              return (
                <TouchableOpacity
                  key={shipId}
                  style={[styles.shipRow, isActive && styles.shipRowActive]}
                  onPress={() => setSelectedShipId(shipId)}
                  activeOpacity={0.75}
                >
                  {/* Portrait */}
                  <View style={styles.shipPortraitWrap}>
                    {ship.portrait ? (
                      <Image source={ship.portrait} style={styles.shipPortrait} />
                    ) : (
                      <View style={[styles.shipPortraitPlaceholder, { borderColor: riggingColor }]}>
                        <Text style={[styles.shipPortraitLetter, { color: riggingColor }]}>
                          {ship.name.charAt(0)}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Info */}
                  <View style={styles.shipInfo}>
                    <View style={styles.shipNameRow}>
                      <Text style={styles.shipName} numberOfLines={1}>{ship.name}</Text>
                      <View style={[styles.riggingBadge, { borderColor: riggingColor }]}>
                        <Text style={[styles.riggingBadgeText, { color: riggingColor }]}>
                          {ship.rigging}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.shipStatsRow}>
                      <Text style={styles.shipStat}>HP {ship.baseHealth}+{ship.healthGrowth}/lv</Text>
                      <Text style={styles.shipStat}>SPD {ship.speed}</Text>
                      <Text style={styles.shipStat}>PWR {ship.cannonPower}</Text>
                    </View>
                    {ship.passives?.map((p, i) => (
                      <Text key={i} style={styles.shipPassive}>{p.description}</Text>
                    ))}
                    {!ship.passives?.length && (
                      <Text style={styles.shipPassiveNone}>No passive</Text>
                    )}
                  </View>

                  {isActive && (
                    <View style={styles.activeShipBadge}>
                      <Text style={styles.activeShipBadgeText}>ACTIVE</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}

            {player.ownedShips.length === 0 && (
              <Text style={styles.emptyText}>No ships collected yet.</Text>
            )}
          </>
        )}
      </ScrollView>

      {/* Bottom sheet overlay */}
      {selected && (
        <View style={styles.overlay}>
          <TouchableOpacity style={styles.overlayBackdrop} onPress={closeSheet} />
          <View style={styles.sheet}>
            {!swapMode ? (
              <>
                <Text style={styles.sheetTitle}>{selected.name}</Text>
                {player.activeCrew.includes(selected.id) ? (
                  <>
                    <Text style={styles.sheetSub}>Currently on your ship</Text>
                    <TouchableOpacity style={styles.sheetBtn} onPress={() => handleRemove(selected)}>
                      <Text style={styles.sheetBtnText}>Remove from Crew</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <TouchableOpacity
                    style={[styles.sheetBtn, styles.sheetBtnPrimary]}
                    onPress={() => handleAdd(selected)}
                  >
                    <Text style={[styles.sheetBtnText, styles.sheetBtnTextPrimary]}>
                      {player.activeCrew.length < 4 ? 'Add to Crew' : 'Swap Crew Member'}
                    </Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={styles.sheetCancel} onPress={closeSheet}>
                  <Text style={styles.sheetCancelText}>Cancel</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={styles.sheetTitle}>Replace who?</Text>
                <Text style={styles.sheetSub}>Pick a crew member to replace with {selected.name}</Text>
                {currentCrew.map((p) => (
                  <TouchableOpacity key={p.id} style={styles.swapRow} onPress={() => handleSwap(p.id)}>
                    {p.portrait ? (
                      <Image source={p.portrait} style={styles.swapPortrait} />
                    ) : (
                      <View style={styles.swapPortraitEmpty}>
                        <Text style={styles.swapPortraitLetter}>{p.name.charAt(0)}</Text>
                      </View>
                    )}
                    <View style={styles.swapInfo}>
                      <Text style={styles.swapName}>{p.name}</Text>
                      <Text style={styles.swapLevel}>Lv {p.level}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity style={styles.sheetCancel} onPress={closeSheet}>
                  <Text style={styles.sheetCancelText}>Cancel</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      )}

      {/* Ship bottom sheet */}
      {selectedShipId && (() => {
        const ship = SHIP_DEFS_BY_ID[selectedShipId];
        const isActive = player.shipId === selectedShipId;
        const riggingColor = RIGGING_COLORS[ship?.rigging] ?? '#a0a0a0';
        if (!ship) return null;
        return (
          <View style={styles.overlay}>
            <TouchableOpacity style={styles.overlayBackdrop} onPress={() => setSelectedShipId(null)} />
            <View style={styles.sheet}>
              <Text style={styles.sheetTitle}>{ship.name}</Text>
              <Text style={[styles.sheetSub, { color: riggingColor }]}>
                {ship.rigging === 'standard' ? 'Standard Rigging' : `${ship.rigging} Rigging`}
              </Text>
              {isActive ? (
                <View style={[styles.sheetBtn, { backgroundColor: '#0f2a1a', borderColor: '#2ecc71' }]}>
                  <Text style={[styles.sheetBtnText, { color: '#2ecc71' }]}>Currently Equipped</Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={[styles.sheetBtn, styles.sheetBtnPrimary]}
                  onPress={() => handleEquipShip(selectedShipId)}
                >
                  <Text style={[styles.sheetBtnText, styles.sheetBtnTextPrimary]}>Equip Ship</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.sheetCancel} onPress={() => setSelectedShipId(null)}>
                <Text style={styles.sheetCancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      })()}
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
  headerCount: {
    color: '#666',
    fontSize: 13,
    width: 60,
    textAlign: 'right',
  },

  sortRow: {
    flexDirection: 'row',
    marginHorizontal: 12,
    marginBottom: 4,
    gap: 6,
  },
  sortButton: {
    flex: 1,
    backgroundColor: '#16213e',
    borderRadius: 8,
    paddingVertical: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#0f3460',
  },
  sortButtonActive: {
    backgroundColor: '#0f3460',
    borderColor: '#d4af37',
  },
  sortButtonText: {
    color: '#666',
    fontSize: 12,
    fontWeight: 'bold',
  },
  sortButtonTextActive: {
    color: '#d4af37',
  },

  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    paddingBottom: 40,
  },

  // ── Pirate row ────────────────────────────────────────────────────────────
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16213e',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#0f3460',
    marginBottom: 8,
    padding: 10,
  },
  rowOnCrew: {
    borderColor: '#2ecc71',
    backgroundColor: '#0f2a1a',
  },

  // Portrait
  portraitWrap: {
    width: 56,
    height: 56,
    marginRight: 10,
    position: 'relative',
  },
  portrait: {
    width: 56,
    height: 56,
    borderRadius: 8,
  },
  portraitPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: 8,
    borderWidth: 2,
    backgroundColor: '#1a1a2e',
    alignItems: 'center',
    justifyContent: 'center',
  },
  portraitLetter: {
    fontSize: 22,
    fontWeight: 'bold',
  },
  onCrewDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#2ecc71',
    borderWidth: 1,
    borderColor: '#0f2a1a',
  },

  // Stat block
  statBlock: {
    flex: 1,
    marginRight: 8,
  },
  pirateName: {
    color: '#e0e0e0',
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 1,
  },
  rarityLevel: {
    fontSize: 11,
    marginBottom: 4,
  },
  xpBarBg: {
    height: 4,
    backgroundColor: '#333',
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 5,
  },
  xpBarFill: {
    height: '100%',
    backgroundColor: '#3498db',
    borderRadius: 2,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
  },
  statCell: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '40%',
    gap: 3,
  },
  statKey: {
    color: '#d4af37',
    fontSize: 10,
    fontWeight: 'bold',
    width: 26,
  },
  statVal: {
    color: '#c0c0c0',
    fontSize: 10,
  },

  // Ability block
  abilityBlock: {
    width: 100,
  },
  abilityName: {
    color: '#e0e0e0',
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  abilityDesc: {
    color: '#888',
    fontSize: 10,
    fontStyle: 'italic',
    lineHeight: 13,
    marginBottom: 3,
  },
  abilityCd: {
    color: '#5ab8d8',
    fontSize: 10,
  },

  emptyText: {
    color: '#666',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 40,
  },

  // ── Bottom sheet overlay ──────────────────────────────────────────────────
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'flex-end',
  },
  overlayBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  sheet: {
    backgroundColor: '#16213e',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderWidth: 1,
    borderColor: '#0f3460',
    padding: 20,
    paddingBottom: 36,
  },
  sheetTitle: {
    color: '#e0e0e0',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  sheetSub: {
    color: '#888',
    fontSize: 13,
    marginBottom: 14,
  },
  sheetBtn: {
    backgroundColor: '#333',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#555',
  },
  sheetBtnPrimary: {
    backgroundColor: '#d4af37',
    borderColor: '#d4af37',
  },
  sheetBtnText: {
    color: '#e0e0e0',
    fontSize: 15,
    fontWeight: 'bold',
  },
  sheetBtnTextPrimary: {
    color: '#1a1a2e',
  },
  sheetCancel: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  sheetCancelText: {
    color: '#666',
    fontSize: 14,
  },

  // Swap pick rows
  swapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#333',
  },
  swapPortrait: {
    width: 40,
    height: 40,
    borderRadius: 6,
    marginRight: 12,
  },
  swapPortraitEmpty: {
    width: 40,
    height: 40,
    borderRadius: 6,
    marginRight: 12,
    backgroundColor: '#0f3460',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swapPortraitLetter: {
    color: '#a0a0a0',
    fontSize: 16,
    fontWeight: 'bold',
  },
  swapInfo: {},
  swapName: {
    color: '#e0e0e0',
    fontSize: 14,
    fontWeight: 'bold',
  },
  swapLevel: {
    color: '#d4af37',
    fontSize: 12,
  },

  // ── Ship rows ─────────────────────────────────────────────────────────────
  shipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16213e',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#0f3460',
    marginBottom: 8,
    padding: 10,
  },
  shipRowActive: {
    borderColor: '#d4af37',
    backgroundColor: '#1e1a0e',
  },
  shipPortraitWrap: {
    width: 64,
    height: 64,
    marginRight: 12,
  },
  shipPortrait: {
    width: 64,
    height: 64,
    borderRadius: 8,
  },
  shipPortraitPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 8,
    borderWidth: 2,
    backgroundColor: '#1a1a2e',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shipPortraitLetter: {
    fontSize: 26,
    fontWeight: 'bold',
  },
  shipInfo: {
    flex: 1,
  },
  shipNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  shipName: {
    color: '#e0e0e0',
    fontSize: 15,
    fontWeight: 'bold',
    flex: 1,
  },
  riggingBadge: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  riggingBadgeText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  shipStatsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 4,
  },
  shipStat: {
    color: '#a0a0a0',
    fontSize: 11,
  },
  shipPassive: {
    color: '#c8a0e8',
    fontSize: 11,
    fontStyle: 'italic',
  },
  shipPassiveNone: {
    color: '#555',
    fontSize: 11,
    fontStyle: 'italic',
  },
  activeShipBadge: {
    backgroundColor: '#1e1a0e',
    borderWidth: 1,
    borderColor: '#d4af37',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginLeft: 8,
  },
  activeShipBadgeText: {
    color: '#d4af37',
    fontSize: 10,
    fontWeight: 'bold',
  },

  // ── Tab bar ───────────────────────────────────────────────────────────────
  tabBar: {
    flexDirection: 'row',
    marginHorizontal: 12,
    marginBottom: 8,
    backgroundColor: '#16213e',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#0f3460',
    overflow: 'hidden',
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
  },
  tabButtonActive: {
    backgroundColor: '#0f3460',
    borderBottomWidth: 2,
    borderBottomColor: '#d4af37',
  },
  tabButtonText: {
    color: '#666',
    fontSize: 14,
    fontWeight: 'bold',
  },
  tabButtonTextActive: {
    color: '#d4af37',
  },
});
