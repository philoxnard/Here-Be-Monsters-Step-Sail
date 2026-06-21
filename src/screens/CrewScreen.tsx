import React, { useState } from 'react';
import {
  Image,
  Platform,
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
import { ShipDef } from '../types/ship';
import { loadPlayerData, savePlayerData } from '../storage/playerStorage';
import { getCrewFromCollection, aggregateCrewStats } from '../services/crew';
import { xpProgress, MAX_LEVEL } from '../services/leveling';
import { PIRATE_DEFS_BY_ID } from '../data/pirates';
import { SHIP_DEFS_BY_ID } from '../data/ships';
import { AREA_FLAG_DEFS } from '../services/encounterService';

// ── Ship layout constants ─────────────────────────────────────────────────────
const CREW_TILE_SZ = 72;
const CREW_SHIP_H = 190;                            // visible ship body height
const CREW_CONTAINER_H = CREW_SHIP_H + CREW_TILE_SZ; // 262
const CREW_CONTAINER_W = 190;                       // narrow enough to look vertical

const CREW_CORNERS: { top?: number; bottom?: number; left?: number; right?: number }[] = [
  { top: 0, left: 0 },
  { top: 0, right: 0 },
  { bottom: 0, left: 0 },
  { bottom: 0, right: 0 },
];

const STAT_NAMES: Record<StatKey, string> = {
  SWA: 'Swashbuckling',
  SEA: 'Seafaring',
  FRD: 'Friendship',
  TCH: 'Technology',
  LOR: 'Lore',
};

const STAT_ORDER: StatKey[] = ['SWA', 'TCH', 'LOR', 'SEA', 'FRD'];

const RARITY_COLORS: Record<string, string> = {
  common: '#a0a0a0',
  rare: '#3498db',
  legendary: '#d4af37',
};

export default function CrewScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [player, setPlayer] = useState<PlayerData | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showShipPicker, setShowShipPicker] = useState(false);
  const [showFlagPicker, setShowFlagPicker] = useState(false);

  useFocusEffect(
    React.useCallback(() => {
      (async () => {
        const data = await loadPlayerData();
        if (data) setPlayer(data);
      })();
    }, [])
  );

  async function handleChangeShip(shipId: string) {
    if (!player) return;
    const updated = { ...player, shipId };
    setPlayer(updated);
    setShowShipPicker(false);
    await savePlayerData(updated);
  }

  async function handleEquipFlag(flagId: string) {
    if (!player) return;
    const updated = { ...player, activeAreaFlag: flagId };
    setPlayer(updated);
    setShowFlagPicker(false);
    await savePlayerData(updated);
  }

  if (!player) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading...</Text>
        <StatusBar style="light" />
      </View>
    );
  }

  const crew = getCrewFromCollection(player.pirateCollection, player.activeCrew);
  const shipDef = SHIP_DEFS_BY_ID[player.shipId] || SHIP_DEFS_BY_ID['starter_sloop'];
  const shipStats = crew.length > 0 ? aggregateCrewStats(shipDef, crew) : null;
  const hasMultipleShips = player.ownedShips.length > 1;
  const hasMultipleFlags = player.ownedFlags.length > 1;
  const activeFlagId = player.activeAreaFlag ?? 'wimpy';
  const activeFlagDef = AREA_FLAG_DEFS[activeFlagId];
  const activeFlagName = activeFlagDef
    ? `${activeFlagId.charAt(0).toUpperCase() + activeFlagId.slice(1)} Waters`
    : 'Wimpy Waters';

  const lure = player.activeLure;
  const lureActive = lure !== null && player.totalSteps < lure.expiresAtStep;
  const lureStepsLeft = lureActive ? lure!.expiresAtStep - player.totalSteps : 0;

  function toggleExpand(id: string) {
    setExpandedId((prev) => (prev === id ? null : id));
  }

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Your Crew</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Ship Stats */}
        {shipStats && (
          <View style={styles.shipCard}>
            <Text style={styles.shipTitle}>{shipDef.name}</Text>
            {shipDef.passives && shipDef.passives.length > 0 && (
              <View style={styles.passivesContainer}>
                {shipDef.passives.map((passive, i) => (
                  <Text key={i} style={styles.passiveText}>{passive.description}</Text>
                ))}
              </View>
            )}
            <View style={styles.shipStatsGrid}>
              <ShipStatItem label="HP" value={shipStats.maxHp} />
              <ShipStatItem label="Lv" value={shipStats.shipLevel} />
              <ShipStatItem label="SPD" value={Math.floor(shipStats.speed)} />
              <ShipStatItem label="Rig" value={shipStats.rigging === 'standard' ? 'Std' : shipStats.rigging} isText />
              <ShipStatItem label="SWA" value={shipStats.totalSWA} />
              <ShipStatItem label="TCH" value={shipStats.totalTCH} />
              <ShipStatItem label="LOR" value={shipStats.totalLOR} />
              <ShipStatItem label="SEA" value={shipStats.totalSEA} />
              <ShipStatItem label="FRD" value={shipStats.totalFRD} />
            </View>
            {hasMultipleShips && (
              <TouchableOpacity
                style={[
                  styles.changeShipButton,
                  player.inBattle && styles.changeShipButtonDisabled,
                ]}
                onPress={() => setShowShipPicker(true)}
                disabled={player.inBattle}
              >
                <Text style={[
                  styles.changeShipButtonText,
                  player.inBattle && styles.changeShipButtonTextDisabled,
                ]}>
                  {player.inBattle ? 'Cannot change ship during battle' : 'Change Ship'}
                </Text>
              </TouchableOpacity>
            )}

            {/* Flag row */}
            <View style={styles.flagRow}>
              <Text style={styles.flagLabel}>Flag</Text>
              <Text style={styles.flagValue}>{activeFlagName}</Text>
            </View>
            {hasMultipleFlags && (
              <TouchableOpacity
                style={[
                  styles.changeShipButton,
                  player.inBattle && styles.changeShipButtonDisabled,
                ]}
                onPress={() => setShowFlagPicker(true)}
                disabled={player.inBattle}
              >
                <Text style={[
                  styles.changeShipButtonText,
                  player.inBattle && styles.changeShipButtonTextDisabled,
                ]}>
                  {player.inBattle ? 'Cannot change area during battle' : 'Change Area'}
                </Text>
              </TouchableOpacity>
            )}

            {/* Lure row */}
            <View style={styles.flagRow}>
              <Text style={styles.flagLabel}>Lure</Text>
              {lureActive ? (
                <Text style={styles.lureActiveText}>
                  {lure!.name} — {lureStepsLeft.toLocaleString()} steps left
                </Text>
              ) : (
                <Text style={styles.lureInactiveText}>None active</Text>
              )}
            </View>
          </View>
        )}

        {/* Crew section title */}
        <Text style={styles.sectionTitle}>
          Active Crew ({crew.length}/4)
        </Text>

        {/* Ship with crew — tap a pirate to expand their card */}
        <CrewShipCross
          crew={crew}
          expandedId={expandedId}
          onToggle={toggleExpand}
          shipDef={shipDef}
        />

        {/* Expanded pirate detail card */}
        {expandedId !== null &&
          crew
            .filter((p) => p.id === expandedId)
            .map((pirate) => (
              <PirateCardExpanded
                key={pirate.id}
                pirate={pirate}
                onCollapse={() => setExpandedId(null)}
              />
            ))}

        {crew.length === 0 && (
          <Text style={styles.emptyText}>No pirates in your crew yet.</Text>
        )}

        {/* View all pirates button */}
        <TouchableOpacity style={styles.collectionButton} onPress={() => navigation.navigate('Collection')}>
          <Text style={styles.collectionButtonText}>View All Pirates</Text>
          <Text style={styles.collectionButtonSub}>
            {player.pirateCollection.length} pirate{player.pirateCollection.length !== 1 ? 's' : ''} collected
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Ship picker overlay */}
      {showShipPicker && (
        <ShipPickerOverlay
          ownedShipIds={player.ownedShips}
          currentShipId={player.shipId}
          onSelect={handleChangeShip}
          onClose={() => setShowShipPicker(false)}
        />
      )}

      {/* Flag picker overlay */}
      {showFlagPicker && (
        <FlagPickerOverlay
          ownedFlagIds={player.ownedFlags}
          currentFlagId={activeFlagId}
          onSelect={handleEquipFlag}
          onClose={() => setShowFlagPicker(false)}
        />
      )}
    </View>
  );
}

// ── Crew ship cross components ───────────────────────────────────────────────

function CrewPirateTile({
  pirate,
  isActive,
  onPress,
}: {
  pirate: Pirate | null;
  isActive: boolean;
  onPress: () => void;
}) {
  if (!pirate) {
    return <View style={[styles.crewTile, styles.crewTileEmpty]} />;
  }
  const rarityColor = RARITY_COLORS[pirate.rarity] || '#a0a0a0';
  return (
    <TouchableOpacity
      style={[styles.crewTile, isActive && styles.crewTileActive]}
      onPress={onPress}
    >
      {pirate.portrait ? (
        <Image source={pirate.portrait} style={styles.crewTilePortrait} />
      ) : (
        <Text style={[styles.crewTileRarity, { color: rarityColor }]}>
          {pirate.rarity.charAt(0).toUpperCase()}
        </Text>
      )}
    </TouchableOpacity>
  );
}

function CrewShipCross({
  crew,
  expandedId,
  onToggle,
  shipDef,
}: {
  crew: Pirate[];
  expandedId: string | null;
  onToggle: (id: string) => void;
  shipDef: ShipDef;
}) {
  return (
    <View style={styles.crewCrossContainer}>
      {/* Vertical ship body rectangle */}
      <View style={styles.crewShipBody}>
        {shipDef.portrait && (
          <Image source={shipDef.portrait} style={styles.crewShipPortrait} />
        )}
        <Text style={styles.crewShipName}>{shipDef.name}</Text>
      </View>

      {/* Crew tiles superimposed at the four corners */}
      {([0, 1, 2, 3] as const).map((slot) => (
        <View
          key={slot}
          style={[{ position: 'absolute', width: CREW_TILE_SZ, height: CREW_TILE_SZ }, CREW_CORNERS[slot]]}
        >
          <CrewPirateTile
            pirate={crew[slot] ?? null}
            isActive={expandedId === (crew[slot]?.id ?? null)}
            onPress={() => { if (crew[slot]) onToggle(crew[slot].id); }}
          />
        </View>
      ))}
    </View>
  );
}

function ShipPickerOverlay({
  ownedShipIds,
  currentShipId,
  onSelect,
  onClose,
}: {
  ownedShipIds: string[];
  currentShipId: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <View style={styles.pickerOverlay}>
      <View style={styles.pickerContent}>
        <Text style={styles.pickerTitle}>Select Ship</Text>
        <ScrollView style={styles.pickerScroll}>
          {ownedShipIds.map((id) => {
            const ship = SHIP_DEFS_BY_ID[id];
            if (!ship) return null;
            const isCurrent = id === currentShipId;
            return (
              <TouchableOpacity
                key={id}
                style={[styles.pickerItem, isCurrent && styles.pickerItemCurrent]}
                onPress={() => onSelect(id)}
              >
                <View style={styles.pickerItemInfo}>
                  <Text style={styles.pickerItemName}>
                    {ship.name}
                    {isCurrent ? ' (Current)' : ''}
                  </Text>
                  <Text style={styles.pickerItemMeta}>
                    HP {ship.baseHealth} | SPD {ship.speed} | Rig: {ship.rigging === 'standard' ? 'Standard' : ship.rigging}
                  </Text>
                  {ship.passives && ship.passives.map((p, i) => (
                    <Text key={i} style={styles.pickerItemPassive}>{p.description}</Text>
                  ))}
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        <TouchableOpacity style={styles.pickerCloseButton} onPress={onClose}>
          <Text style={styles.pickerCloseText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function FlagPickerOverlay({
  ownedFlagIds,
  currentFlagId,
  onSelect,
  onClose,
}: {
  ownedFlagIds: string[];
  currentFlagId: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <View style={styles.pickerOverlay}>
      <View style={styles.pickerContent}>
        <Text style={styles.pickerTitle}>Select Area</Text>
        <ScrollView style={styles.pickerScroll}>
          {ownedFlagIds.map((id) => {
            const flagDef = AREA_FLAG_DEFS[id];
            if (!flagDef) return null;
            const isCurrent = id === currentFlagId;
            const displayName = id === 'wimpy'
              ? 'Wimpy Waters'
              : `${id.charAt(0).toUpperCase() + id.slice(1)} Waters`;
            return (
              <TouchableOpacity
                key={id}
                style={[styles.pickerItem, isCurrent && styles.pickerItemCurrent]}
                onPress={() => onSelect(id)}
              >
                <View style={styles.pickerItemInfo}>
                  <Text style={styles.pickerItemName}>
                    {displayName}{isCurrent ? ' (Equipped)' : ''}
                  </Text>
                  <Text style={styles.pickerItemMeta}>
                    Enemy levels {flagDef.minLevel}–{flagDef.maxLevel}
                  </Text>
                </View>
                {!isCurrent && (
                  <View style={styles.pickerEquipBadge}>
                    <Text style={styles.pickerEquipText}>Equip</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        <TouchableOpacity style={styles.pickerCloseButton} onPress={onClose}>
          <Text style={styles.pickerCloseText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function ShipStatItem({ label, value, isText }: { label: string; value: number | string; isText?: boolean }) {
  return (
    <View style={styles.shipStatItem}>
      <Text style={styles.shipStatLabel}>{label}</Text>
      <Text style={styles.shipStatValue}>{isText ? value : value}</Text>
    </View>
  );
}


/** Full expanded pirate detail card */
function PirateCardExpanded({
  pirate,
  onCollapse,
}: {
  pirate: Pirate;
  onCollapse: () => void;
}) {
  const rarityColor = RARITY_COLORS[pirate.rarity] || '#a0a0a0';
  const xp = xpProgress(pirate);

  return (
    <View style={styles.pirateCard}>
      {/* Name & info row */}
      <TouchableOpacity style={styles.pirateHeader} onPress={onCollapse}>
        <View>
          <Text style={styles.pirateName}>{pirate.name}</Text>
          <Text style={[styles.pirateRarity, { color: rarityColor }]}>
            {pirate.rarity.charAt(0).toUpperCase() + pirate.rarity.slice(1)}
          </Text>
        </View>
        <View style={styles.levelBadge}>
          <Text style={styles.levelText}>Lv {pirate.level}</Text>
        </View>
      </TouchableOpacity>

      {/* XP progress bar */}
      <View style={styles.xpBarContainerExpanded}>
        <View
          style={[
            styles.xpBarFillExpanded,
            { width: xp.isMaxLevel ? '100%' : `${Math.min(100, (xp.currentXp / xp.xpNeeded) * 100)}%` },
          ]}
        />
        <Text style={styles.xpBarTextExpanded}>
          {xp.isMaxLevel ? 'MAX LEVEL' : `XP: ${xp.currentXp} / ${xp.xpNeeded}`}
        </Text>
      </View>

      {/* Stats grid */}
      <View style={styles.statsGrid}>
        {STAT_ORDER.map((key) => {
          const effective = pirate.stats[key];
          const def = PIRATE_DEFS_BY_ID[pirate.id];
          const base = def ? def.stats[key] : effective;
          const isScaled = pirate.level > 1 && effective !== base;
          return (
            <View key={key} style={styles.statRow}>
              <Text style={styles.statAbbr}>{key}</Text>
              <Text style={styles.statName}>{STAT_NAMES[key]}</Text>
              <Text style={styles.statValue}>
                {effective}
                {isScaled && (
                  <Text style={styles.statBase}> ({base})</Text>
                )}
              </Text>
            </View>
          );
        })}
      </View>

      {/* Ability */}
      <View style={styles.abilitySection}>
        <Text style={styles.abilityTitle}>{pirate.ability.name}</Text>
        <Text style={styles.abilityDesc}>{pirate.ability.description}</Text>
        <View style={styles.abilityMeta}>
          <Text style={styles.abilityMetaText}>
            Atk: {pirate.ability.offensiveStat} / Def: {pirate.ability.defensiveStat}
          </Text>
          <Text style={styles.abilityMetaText}>
            CD: {pirate.ability.cooldown} turn{pirate.ability.cooldown !== 1 ? 's' : ''}
          </Text>
        </View>
      </View>

      {/* Swap button (placeholder) */}
      <TouchableOpacity style={styles.swapButton} disabled>
        <Text style={styles.swapButtonText}>Swap Crew Member</Text>
      </TouchableOpacity>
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },

  // Ship stats card
  shipCard: {
    backgroundColor: '#16213e',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#0f3460',
    marginBottom: 20,
  },
  shipTitle: {
    color: '#d4af37',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
    textAlign: 'center',
  },
  passivesContainer: {
    marginBottom: 10,
    alignItems: 'center',
  },
  passiveText: {
    color: '#3498db',
    fontSize: 12,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  shipStatsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
    gap: 8,
  },
  shipStatItem: {
    alignItems: 'center',
    minWidth: 60,
  },
  shipStatLabel: {
    color: '#a0a0a0',
    fontSize: 12,
  },
  shipStatValue: {
    color: '#e0e0e0',
    fontSize: 20,
    fontWeight: 'bold',
  },
  changeShipButton: {
    backgroundColor: '#0f3460',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#1a5276',
  },
  changeShipButtonDisabled: {
    backgroundColor: '#2c2c2c',
    borderColor: '#444',
  },
  changeShipButtonText: {
    color: '#3498db',
    fontSize: 14,
    fontWeight: 'bold',
  },
  changeShipButtonTextDisabled: {
    color: '#666',
  },

  // Section title
  sectionTitle: {
    color: '#a0a0a0',
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  // ── Crew ship view ───────────────────────────────────
  crewCrossContainer: {
    width: CREW_CONTAINER_W,
    height: CREW_CONTAINER_H,
    position: 'relative',
    alignSelf: 'center',
    marginBottom: 20,
  },
  crewShipBody: {
    position: 'absolute',
    top: CREW_TILE_SZ / 2,
    bottom: CREW_TILE_SZ / 2,
    left: CREW_TILE_SZ / 2,
    right: CREW_TILE_SZ / 2,
    borderRadius: 14,
    borderWidth: 2,
    backgroundColor: '#16213e',
    borderColor: '#0f3460',
    justifyContent: 'center',
    alignItems: 'center',
  },
  crewShipName: {
    color: '#6a8faa',
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  crewShipPortrait: {
    width: 64,
    height: 64,
    borderRadius: 8,
    marginBottom: 6,
    opacity: 0.9,
  },
  crewTilePortrait: {
    width: CREW_TILE_SZ - 4,
    height: CREW_TILE_SZ - 4,
    borderRadius: 6,
  },
  crewTile: {
    width: CREW_TILE_SZ,
    height: CREW_TILE_SZ,
    backgroundColor: '#16213e',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#0f3460',
    padding: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  crewTileActive: {
    borderColor: '#d4af37',
    backgroundColor: '#1a2a46',
  },
  crewTileEmpty: {
    borderStyle: 'dashed',
    borderColor: '#333',
    backgroundColor: '#1a1a2e',
    opacity: 0.35,
  },
  crewTileRarity: {
    fontSize: 10,
    fontWeight: 'bold',
    position: 'absolute',
    top: 6,
    right: 8,
  },
  crewTileName: {
    color: '#e0e0e0',
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'center',
    lineHeight: 16,
    marginBottom: 2,
  },
  crewTileLevel: {
    color: '#d4af37',
    fontSize: 12,
    fontWeight: 'bold',
  },

  // 2x2 crew grid (kept for reference)
  crewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  snapshot: {
    backgroundColor: '#16213e',
    borderRadius: 10,
    padding: 12,
    width: '47%',
    flexGrow: 1,
    borderWidth: 1,
    borderColor: '#0f3460',
  },
  snapshotName: {
    color: '#e0e0e0',
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  snapshotMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  snapshotRarity: {
    fontSize: 11,
  },
  snapshotLevel: {
    color: '#d4af37',
    fontSize: 12,
    fontWeight: 'bold',
  },
  xpBarContainer: {
    height: 12,
    backgroundColor: '#333',
    borderRadius: 6,
    overflow: 'hidden',
    justifyContent: 'center',
    marginBottom: 6,
  },
  xpBarFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#3498db',
    borderRadius: 6,
  },
  xpBarText: {
    color: '#fff',
    fontSize: 9,
    textAlign: 'center',
    fontWeight: 'bold',
  },
  snapshotStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 6,
  },
  snapshotStat: {
    color: '#a0a0a0',
    fontSize: 12,
    width: '50%',
  },
  snapshotAbility: {
    color: '#888',
    fontSize: 11,
    fontStyle: 'italic',
  },
  snapshotEmpty: {
    backgroundColor: '#1a1a2e',
    borderRadius: 10,
    padding: 12,
    width: '47%',
    flexGrow: 1,
    borderWidth: 1,
    borderColor: '#333',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 100,
  },
  emptySlotText: {
    color: '#444',
    fontSize: 14,
  },

  // Mini row (when one card is expanded)
  miniRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  miniCard: {
    flex: 1,
    backgroundColor: '#16213e',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#0f3460',
    alignItems: 'center',
  },
  miniName: {
    color: '#e0e0e0',
    fontSize: 12,
    fontWeight: 'bold',
  },
  miniLevel: {
    color: '#d4af37',
    fontSize: 11,
  },

  // Expanded pirate card
  pirateCard: {
    backgroundColor: '#16213e',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#0f3460',
    marginBottom: 12,
  },
  pirateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  pirateName: {
    color: '#e0e0e0',
    fontSize: 18,
    fontWeight: 'bold',
  },
  pirateRarity: {
    fontSize: 13,
    marginTop: 2,
  },
  levelBadge: {
    alignItems: 'flex-end',
  },
  levelText: {
    color: '#d4af37',
    fontSize: 16,
    fontWeight: 'bold',
  },
  xpBarContainerExpanded: {
    height: 18,
    backgroundColor: '#333',
    borderRadius: 9,
    overflow: 'hidden',
    justifyContent: 'center',
    marginBottom: 12,
  },
  xpBarFillExpanded: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#3498db',
    borderRadius: 9,
  },
  xpBarTextExpanded: {
    color: '#fff',
    fontSize: 11,
    textAlign: 'center',
    fontWeight: 'bold',
  },

  // Stats
  statsGrid: {
    marginBottom: 12,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 3,
  },
  statAbbr: {
    color: '#d4af37',
    fontSize: 12,
    fontWeight: 'bold',
    width: 36,
  },
  statName: {
    color: '#a0a0a0',
    fontSize: 13,
    flex: 1,
  },
  statValue: {
    color: '#e0e0e0',
    fontSize: 14,
    fontWeight: 'bold',
    textAlign: 'right',
    minWidth: 50,
  },
  statBase: {
    color: '#666',
    fontSize: 12,
    fontWeight: 'normal',
  },

  // Ability
  abilitySection: {
    backgroundColor: '#0f3460',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  abilityTitle: {
    color: '#e0e0e0',
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  abilityDesc: {
    color: '#a0a0a0',
    fontSize: 13,
    fontStyle: 'italic',
    marginBottom: 6,
  },
  abilityMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  abilityMetaText: {
    color: '#888',
    fontSize: 12,
  },

  // Swap button
  swapButton: {
    backgroundColor: '#2c2c2c',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#444',
  },
  swapButtonText: {
    color: '#666',
    fontSize: 13,
    fontWeight: 'bold',
  },

  // View all pirates button
  collectionButton: {
    backgroundColor: '#0f3460',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1a5276',
    marginTop: 20,
  },
  collectionButtonText: {
    color: '#e0e0e0',
    fontSize: 15,
    fontWeight: 'bold',
  },
  collectionButtonSub: {
    color: '#888',
    fontSize: 12,
    marginTop: 2,
  },

  emptyText: {
    color: '#666',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 20,
  },

  // Ship picker overlay
  pickerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  pickerContent: {
    backgroundColor: '#16213e',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxHeight: '70%',
    borderWidth: 1,
    borderColor: '#0f3460',
  },
  pickerTitle: {
    color: '#d4af37',
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 16,
  },
  pickerScroll: {
    maxHeight: 300,
  },
  pickerItem: {
    backgroundColor: '#1a1a2e',
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#333',
  },
  pickerItemCurrent: {
    borderColor: '#d4af37',
    borderWidth: 2,
  },
  pickerItemInfo: {},
  pickerItemName: {
    color: '#e0e0e0',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  pickerItemMeta: {
    color: '#a0a0a0',
    fontSize: 12,
    marginBottom: 4,
  },
  pickerItemPassive: {
    color: '#3498db',
    fontSize: 12,
    fontStyle: 'italic',
  },
  pickerCloseButton: {
    backgroundColor: '#333',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  pickerCloseText: {
    color: '#e0e0e0',
    fontSize: 15,
    fontWeight: 'bold',
  },

  // Flag row in ship card
  flagRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#1a3a5a',
  },
  flagLabel: {
    color: '#a0a0a0',
    fontSize: 13,
  },
  flagValue: {
    color: '#d4af37',
    fontSize: 13,
    fontWeight: 'bold',
  },
  lureActiveText: {
    color: '#2ecc71',
    fontSize: 13,
    fontWeight: 'bold',
  },
  lureInactiveText: {
    color: '#555',
    fontSize: 13,
    fontStyle: 'italic',
  },

  // Flag picker equip badge
  pickerEquipBadge: {
    backgroundColor: '#0f3460',
    borderRadius: 6,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#1a5276',
  },
  pickerEquipText: {
    color: '#3498db',
    fontSize: 12,
    fontWeight: 'bold',
  },
});
