import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { BattleState, BattleShip, BattlePirate, BattleShipStats, ActiveStatBuff } from '../types/battle';
import { PlayerData } from '../types/player';
import { loadPlayerData, savePlayerData } from '../storage/playerStorage';
import { getCrewFromCollection } from '../services/crew';
import {
  createBattleState,
  tickTurnMeters,
  executeAbility,
  executeBasicAttack,
  calculateRewards,
} from '../services/battleEngine';
import { executeEnemyTurn } from '../services/enemyAI';
import { SHIP_DEFS_BY_ID } from '../data/ships';
import { AbilityEffect } from '../types/pirate';
import { checkLevelUps, LevelUpInfo } from '../services/leveling';

type Props = NativeStackScreenProps<RootStackParamList, 'Battle'>;

// ── Layout constants ────────────────────────────────────────────────────────
const PIRATE_SZ = 88;
const PIRATE_VERT_OFFSET = 0;                // 0 = true corners; positive = shift inward toward center
const SHIP_H = 200;                           // visible ship body height (tall, vertical silhouette)
const CONTAINER_H = SHIP_H + PIRATE_SZ;      // 288
const CONTAINER_W = 192;                      // explicit narrow width so ship reads as vertical
// Ships interleave: overlap enough that pirate rows don't collide (zero-gap = 2*PIRATE_SZ)
const SHIP_OVERLAP = 2 * PIRATE_SZ + 12;    // 188 — 12px gap between the two middle pirate rows

// ── Helpers ─────────────────────────────────────────────────────────────────
function summarizeEffects(effects: AbilityEffect[]): string {
  return effects
    .map((e) => {
      switch (e.type) {
        case 'damage':     return `${e.power} damage`;
        case 'heal':       return `${e.power} heal`;
        case 'buff':       return `+${e.amount}% ATK (${e.turns}t)`;
        case 'debuff':     return `-${e.amount}% enemy ATK (${e.turns}t)`;
        case 'stat_buff':  return `+${e.amount}% ${e.stat} [${e.target}] (${e.turns}t)`;
        case 'stat_debuff':return `-${e.amount}% enemy ${e.stat} (${e.turns}t)`;
        case 'meter_gain': return `+${e.amount} ATB`;
      }
    })
    .join(', ');
}

const STAT_NAMES: Record<string, string> = {
  SWA: 'Swashbuckling', SEA: 'Seafaring', FRD: 'Friendship',
  TCH: 'Technology',    LOR: 'Lore',
};

const RIGGING_NAMES: Record<string, string> = {
  SWA: 'Swashbuckling', TCH: 'Technology', LOR: 'Lore', standard: 'Standard',
};

/** Read an aggregate stat from BattleShipStats by key string. */
function getAggregateStat(stats: BattleShipStats, stat: string): number {
  switch (stat) {
    case 'SWA': return stats.totalSWA;
    case 'TCH': return stats.totalTCH;
    case 'LOR': return stats.totalLOR;
    case 'SEA': return stats.totalSEA;
    case 'FRD': return stats.totalFRD;
    default: return 0;
  }
}

// ── Tooltip types ────────────────────────────────────────────────────────────
type AbilityTooltip = {
  kind: 'ability';
  name: string;
  owner: string;
  effectsSummary: string;
  offensiveStat: string;
  defensiveStat: string;
  cooldown: number;
  description: string;
  onCooldown: boolean;
};

type ShipTooltip = {
  kind: 'ship';
  name: string;
  rigging: string;
  baseSpeed: number;
  cannonPower: number;
  currentHp: number;
  maxHp: number;
  shipLevel: number;
  totalSWA: number;
  totalSEA: number;
  totalFRD: number;
  totalTCH: number;
  totalLOR: number;
  passiveDescriptions: string[];
};

type PirateTooltip = {
  kind: 'pirate';
  name: string;
  level: number;
  SWA: number;
  SEA: number;
  FRD: number;
  TCH: number;
  LOR: number;
  /** 'buff' = green, 'debuff' = red, absent = neutral */
  statColors: Partial<Record<string, 'buff' | 'debuff'>>;
  /** turns remaining for each affected stat */
  buffTurns: Partial<Record<string, number>>;
  /** Ship-wide buffs/debuffs (aggregate stat, not individual) — shown as a separate note */
  shipBuffNotes: string[];
};

type CannonTooltip = {
  kind: 'cannon';
  cannonPower: number;
  rigging: string;
  totalSWA: number;
  totalSEA: number;
  totalFRD: number;
  totalTCH: number;
  totalLOR: number;
};

type TooltipData = AbilityTooltip | ShipTooltip | PirateTooltip | CannonTooltip;

// ── Sub-components ───────────────────────────────────────────────────────────

function AnimatedHealthBar({
  hpRatio,
  currentHp,
  maxHp,
  color,
}: {
  hpRatio: Animated.Value;
  currentHp: number;
  maxHp: number;
  color: string;
}) {
  const width = hpRatio.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View style={styles.healthBarBg}>
      <Animated.View style={[styles.healthBarFill, { width, backgroundColor: color }]} />
      <Text style={styles.healthBarText}>{currentHp} / {maxHp}</Text>
    </View>
  );
}

function TurnMeter({ value }: { value: number }) {
  return (
    <View style={styles.meterRow}>
      <Text style={styles.meterLabel}>Turn</Text>
      <View style={styles.meterBg}>
        <View style={[styles.meterFill, { width: `${Math.min(100, value)}%` as any }]} />
      </View>
    </View>
  );
}

// Pirate square shown at each corner of a ship.
// Friendly pirates: tap to fire ability (if it's player turn and not on cooldown).
// Enemy pirates:    tap or long-press to show ability tooltip.
function PirateSquare({
  bp,
  isPlayer,
  isPlayerTurn,
  shipActiveBuffs,
  shipStats,
  onUse,
  onTooltip,
  onTooltipClear,
}: {
  bp: BattlePirate | null;
  isPlayer: boolean;
  isPlayerTurn: boolean;
  shipActiveBuffs: ActiveStatBuff[];
  shipStats: BattleShipStats;
  onUse: (abilityId: string) => void;
  onTooltip: (data: TooltipData) => void;
  onTooltipClear: () => void;
}) {
  if (!bp) {
    // Empty crew slot — render a dimmed placeholder so layout stays consistent
    return <View style={[styles.pirateSquare, styles.pirateEmpty]} />;
  }

  const { pirate, cooldowns } = bp;
  const ability = pirate.ability;
  const cd = cooldowns[ability.id] ?? 0;
  const onCooldown = cd > 0;
  const canUse = isPlayer && isPlayerTurn && !onCooldown;

  // Pirate-scoped buffs: affect this pirate's individual stats
  const pirateBuffs = shipActiveBuffs.filter(
    (b) => b.scope === 'pirate' && b.pirateId === pirate.id
  );
  const statColors: PirateTooltip['statColors'] = {};
  const buffTurns: PirateTooltip['buffTurns'] = {};
  for (const buff of pirateBuffs) {
    const current = pirate.stats[buff.stat as keyof typeof pirate.stats];
    if (current > buff.originalValue) statColors[buff.stat] = 'buff';
    else if (current < buff.originalValue) statColors[buff.stat] = 'debuff';
    buffTurns[buff.stat] = buff.turnsRemaining;
  }

  // Ship-scoped buffs: affect the aggregate stat — show on all pirates
  const shipScopeBuffs = shipActiveBuffs.filter((b) => b.scope === 'ship');
  const shipBuffNotes: string[] = [];
  let shipHasBuff = false;
  let shipHasDebuff = false;
  for (const buff of shipScopeBuffs) {
    const current = getAggregateStat(shipStats, buff.stat);
    const isBuff = current > buff.originalValue;
    const isDebuff = current < buff.originalValue;
    if (isBuff) shipHasBuff = true;
    if (isDebuff) shipHasDebuff = true;
    const arrow = isBuff ? '▲' : isDebuff ? '▼' : '–';
    shipBuffNotes.push(`Ship ${buff.stat} ${arrow} (${buff.turnsRemaining}t)`);
  }

  const hasBuff   = Object.values(statColors).some((c) => c === 'buff')   || shipHasBuff;
  const hasDebuff = Object.values(statColors).some((c) => c === 'debuff') || shipHasDebuff;
  const hasStatus = pirateBuffs.length > 0 || shipScopeBuffs.length > 0;

  const pirateTooltip: PirateTooltip = {
    kind: 'pirate',
    name: pirate.name,
    level: pirate.level,
    SWA: pirate.stats.SWA,
    SEA: pirate.stats.SEA,
    FRD: pirate.stats.FRD,
    TCH: pirate.stats.TCH,
    LOR: pirate.stats.LOR,
    statColors,
    buffTurns,
    shipBuffNotes,
  };

  const hasPortrait = !!pirate.portrait;

  return (
    <Pressable
      style={[
        styles.pirateSquare,
        hasPortrait
          ? styles.piratePortraitMode
          : [
              isPlayer ? styles.piratePlayer : styles.pirateEnemy,
              onCooldown ? styles.pirateOnCooldown : (canUse && styles.pirateCanUse),
            ],
      ]}
      onPress={() => onTooltip(pirateTooltip)}
      onLongPress={() => onTooltip(pirateTooltip)}
      onPressOut={() => Platform.OS !== 'web' && onTooltipClear()}
      {...(Platform.OS === 'web'
        ? { onHoverIn: () => onTooltip(pirateTooltip), onHoverOut: () => onTooltipClear() }
        : {})}
    >
      {hasPortrait ? (
        <Image
          source={pirate.portrait}
          style={[styles.piratePortrait, onCooldown && styles.piratePortraitDimmed]}
        />
      ) : (
        <Text style={styles.pirateInitials} numberOfLines={1}>
          {pirate.name.slice(0, 2).toUpperCase()}
        </Text>
      )}
      {onCooldown && (
        <View style={styles.cooldownBadge}>
          <Text style={styles.cooldownBadgeText}>{cd}</Text>
        </View>
      )}
      {hasStatus && (
        <View style={[
          styles.statusDot,
          hasBuff && !hasDebuff ? styles.statusDotBuff :
          hasDebuff && !hasBuff ? styles.statusDotDebuff :
          styles.statusDotMixed,
        ]} />
      )}
    </Pressable>
  );
}

// Corner positions for the 4 pirate slots — offset inward so portraits sit inside the ship body
const CORNER_STYLES: { top?: number; bottom?: number; left?: number; right?: number }[] = [
  { top: PIRATE_VERT_OFFSET, left: 0 },
  { top: PIRATE_VERT_OFFSET, right: 0 },
  { bottom: PIRATE_VERT_OFFSET, left: 0 },
  { bottom: PIRATE_VERT_OFFSET, right: 0 },
];

// Ship view: a vertical rectangle (the ship body) with pirate squares
// superimposed at the four corners, each overlapping the ship edge by half
// their size. Tap the ship body to fire cannons; tap a pirate to use ability.
function ShipView({
  ship,
  isPlayer,
  align,
  phase,
  onPirateUse,
  onShipTap,
  onTooltip,
  onTooltipClear,
}: {
  ship: BattleShip;
  isPlayer: boolean;
  align: 'flex-start' | 'flex-end';
  phase: BattleState['phase'];
  onPirateUse: (abilityId: string) => void;
  onShipTap: () => void;
  onTooltip: (data: TooltipData) => void;
  onTooltipClear: () => void;
}) {
  const isPlayerTurn = phase === 'player_turn';
  const canFire = isPlayer && isPlayerTurn;

  const shipTooltip: ShipTooltip = {
    kind: 'ship',
    name: ship.stats.name,
    rigging: ship.stats.rigging,
    baseSpeed: ship.stats.baseSpeed,
    cannonPower: ship.stats.cannonPower,
    currentHp: ship.currentHp,
    maxHp: ship.stats.maxHp,
    shipLevel: ship.stats.shipLevel,
    totalSWA: ship.stats.totalSWA,
    totalSEA: ship.stats.totalSEA,
    totalFRD: ship.stats.totalFRD,
    totalTCH: ship.stats.totalTCH,
    totalLOR: ship.stats.totalLOR,
    passiveDescriptions: (ship.stats.passives ?? []).map((p) => p.description),
  };

  return (
    <View style={[styles.shipContainer, { alignSelf: align }]}>
      {/* Ship body rectangle — inset by PIRATE_SZ/2 so pirates sit on the corners */}
      <Pressable
        style={[
          styles.shipBody,
          isPlayer ? styles.shipBodyPlayer : styles.shipBodyEnemy,
          canFire && styles.shipBodyActive,
        ]}
        onPress={canFire ? onShipTap : undefined}
        onLongPress={() => onTooltip(shipTooltip)}
        onPressOut={() => Platform.OS !== 'web' && onTooltipClear()}
        {...(Platform.OS === 'web'
          ? { onHoverIn: () => onTooltip(shipTooltip), onHoverOut: () => onTooltipClear() }
          : {})}
      >
        {ship.stats.portrait && (
          <Image source={ship.stats.portrait} style={styles.shipPortrait} />
        )}
        <Text style={[styles.shipBodyName, canFire && styles.shipBodyNameActive]}>
          {ship.stats.name}
        </Text>
        {canFire && <Text style={styles.shipFireLabel}>TAP</Text>}
      </Pressable>

      {/* Pirates superimposed at the four corners */}
      {([0, 1, 2, 3] as const).map((slot) => (
        <View key={slot} style={[styles.pirateCorner, CORNER_STYLES[slot]]}>
          <PirateSquare
            bp={ship.crew[slot] ?? null}
            isPlayer={isPlayer}
            isPlayerTurn={isPlayerTurn}
            shipActiveBuffs={ship.activeStatBuffs}
            shipStats={ship.stats}
            onUse={onPirateUse}
            onTooltip={onTooltip}
            onTooltipClear={onTooltipClear}
          />
        </View>
      ))}
    </View>
  );
}

// Tooltip panel rendered as an absolute overlay at the screen top.
function TooltipPanel({ data }: { data: TooltipData }) {
  if (data.kind === 'ability') {
    return (
      <View style={styles.tooltipPanel} pointerEvents="none">
        <View style={styles.tooltipHeader}>
          <Text style={styles.tooltipTitle}>{data.name}</Text>
          {data.onCooldown && <Text style={styles.tooltipCooldownTag}>ON COOLDOWN</Text>}
        </View>
        <Text style={styles.tooltipOwner}>{data.owner}</Text>
        {!!data.description && (
          <Text style={styles.tooltipDesc}>{data.description}</Text>
        )}
        <Text style={styles.tooltipLine}>Effect: {data.effectsSummary}</Text>
        <Text style={styles.tooltipLine}>
          Atk: {data.offensiveStat} · Def: {data.defensiveStat} ·{' '}
          CD: {data.cooldown === 0 ? 'None' : `${data.cooldown}t`}
        </Text>
      </View>
    );
  }

  if (data.kind === 'pirate') {
    const statColor = (s: string) =>
      data.statColors[s] === 'buff'   ? '#2ecc71' :
      data.statColors[s] === 'debuff' ? '#e74c3c' : '#909090';
    const statSuffix = (s: string) =>
      data.buffTurns[s] ? ` (${data.buffTurns[s]}t)` : '';
    const chip = (s: string, v: number) => (
      <Text key={s} style={{ color: statColor(s) }}>{s} {v}{statSuffix(s)}</Text>
    );
    return (
      <View style={styles.tooltipPanel} pointerEvents="none">
        <View style={styles.tooltipHeader}>
          <Text style={styles.tooltipTitle}>{data.name}</Text>
          <Text style={styles.tooltipOwner}>Lv {data.level}</Text>
        </View>
        <Text style={styles.tooltipLine}>
          {chip('SWA', data.SWA)}<Text style={styles.tooltipDot}> · </Text>
          {chip('SEA', data.SEA)}<Text style={styles.tooltipDot}> · </Text>
          {chip('FRD', data.FRD)}
        </Text>
        <Text style={styles.tooltipLine}>
          {chip('TCH', data.TCH)}<Text style={styles.tooltipDot}> · </Text>
          {chip('LOR', data.LOR)}
        </Text>
        {data.shipBuffNotes.length > 0 && (
          <Text style={styles.tooltipShipBuffNote}>{data.shipBuffNotes.join(' · ')}</Text>
        )}
      </View>
    );
  }

  if (data.kind === 'cannon') {
    return (
      <View style={styles.tooltipPanel} pointerEvents="none">
        <Text style={styles.tooltipTitle}>Cannon Fire</Text>
        <Text style={styles.tooltipLine}>
          Power: {data.cannonPower} · Rigging: {RIGGING_NAMES[data.rigging] ?? data.rigging}
        </Text>
        <Text style={styles.tooltipLine}>
          SWA {data.totalSWA} · SEA {data.totalSEA} · FRD {data.totalFRD}
        </Text>
        <Text style={styles.tooltipLine}>
          TCH {data.totalTCH} · LOR {data.totalLOR}
        </Text>
      </View>
    );
  }

  // Ship tooltip
  return (
    <View style={styles.tooltipPanel} pointerEvents="none">
      <View style={styles.tooltipHeader}>
        <Text style={styles.tooltipTitle}>{data.name}</Text>
        <Text style={styles.tooltipOwner}>Lv {data.shipLevel}</Text>
      </View>
      <Text style={styles.tooltipLine}>
        Rigging: {RIGGING_NAMES[data.rigging] ?? data.rigging} · Cannon: {data.cannonPower} · Speed: {data.baseSpeed}
      </Text>
      <Text style={styles.tooltipLine}>HP: {data.currentHp} / {data.maxHp}</Text>
      <Text style={styles.tooltipLine}>
        SWA {data.totalSWA} · SEA {data.totalSEA} · FRD {data.totalFRD} · TCH {data.totalTCH} · LOR {data.totalLOR}
      </Text>
      {data.passiveDescriptions.length > 0 && (
        <>
          <Text style={[styles.tooltipLine, styles.tooltipPassiveHeader]}>Passives:</Text>
          {data.passiveDescriptions.map((desc, i) => (
            <Text key={i} style={styles.tooltipPassive}>{desc}</Text>
          ))}
        </>
      )}
    </View>
  );
}

// ── Ability Tray ─────────────────────────────────────────────────────────────
function AbilityTray({
  playerShip,
  phase,
  isAnimating,
  pendingContinue,
  log,
  logScrollRef,
  onAbility,
  onCannon,
  onContinue,
  onRun,
  onTooltip,
  onTooltipClear,
}: {
  playerShip: BattleShip;
  phase: BattleState['phase'];
  isAnimating: boolean;
  pendingContinue: boolean;
  log: string[];
  logScrollRef: React.RefObject<ScrollView>;
  onAbility: (abilityId: string) => void;
  onCannon: () => void;
  onContinue: () => void;
  onRun: () => void;
  onTooltip: (data: TooltipData) => void;
  onTooltipClear: () => void;
}) {
  const isPlayerTurn = phase === 'player_turn' && !isAnimating && !pendingContinue;

  const cannonTooltip: CannonTooltip = {
    kind: 'cannon',
    cannonPower: playerShip.stats.cannonPower,
    rigging: playerShip.stats.rigging,
    totalSWA: playerShip.stats.totalSWA,
    totalSEA: playerShip.stats.totalSEA,
    totalFRD: playerShip.stats.totalFRD,
    totalTCH: playerShip.stats.totalTCH,
    totalLOR: playerShip.stats.totalLOR,
  };

  const phaseColor =
    phase === 'player_turn' && !pendingContinue && !isAnimating ? '#2ecc71' :
    phase === 'enemy_turn' ? '#e74c3c' : '#555';

  const phaseLabel =
    phase === 'player_turn' && !pendingContinue && !isAnimating ? 'YOUR TURN' :
    phase === 'enemy_turn' ? "ENEMY'S TURN" :
    'Charging...';

  return (
    <View style={styles.abilityTray}>
      {/* Log sits at the top of the tray */}
      <View style={styles.trayLog}>
        <ScrollView ref={logScrollRef}>
          {log.slice(-8).map((entry, i) => (
            <Text key={i} style={styles.logEntry}>{entry}</Text>
          ))}
        </ScrollView>
      </View>

      {/* Header: phase label (or Continue) + utility buttons */}
      <View style={styles.trayHeader}>
        {pendingContinue ? (
          <TouchableOpacity style={styles.trayContinueBtn} onPress={onContinue}>
            <Text style={styles.trayContinueBtnText}>Continue →</Text>
          </TouchableOpacity>
        ) : (
          <Text style={[styles.trayPhaseLabel, { color: phaseColor }]}>{phaseLabel}</Text>
        )}
        <TouchableOpacity
          style={[styles.trayRunBtn, !isPlayerTurn && styles.trayRunBtnDisabled]}
          onPress={onRun}
          disabled={!isPlayerTurn}
        >
          <Text style={[styles.traySmallBtnText, !isPlayerTurn && styles.traySmallBtnTextDisabled]}>Run</Text>
        </TouchableOpacity>
      </View>

      {/* Card row: 2x2 ability grid on left, tall cannon button on right */}
      <View style={styles.trayCardRow}>
        <View style={styles.trayAbilityGrid}>
          {([0, 1, 2, 3] as const).map((slot) => {
            const bp = playerShip.crew[slot] ?? null;
            if (!bp) {
              return <View key={slot} style={[styles.trayCard, styles.trayCardEmpty]} />;
            }
            const { pirate, cooldowns } = bp;
            const cd = cooldowns[pirate.ability.id] ?? 0;
            const onCooldown = cd > 0;
            const canUse = isPlayerTurn && !onCooldown;
            const abilityTooltip: AbilityTooltip = {
              kind: 'ability',
              name: pirate.ability.name,
              owner: pirate.name,
              effectsSummary: summarizeEffects(pirate.ability.effects),
              offensiveStat: STAT_NAMES[pirate.ability.offensiveStat] || pirate.ability.offensiveStat,
              defensiveStat: STAT_NAMES[pirate.ability.defensiveStat] || pirate.ability.defensiveStat,
              cooldown: pirate.ability.cooldown,
              description: pirate.ability.description,
              onCooldown,
            };
            return (
              <Pressable
                key={slot}
                style={[
                  styles.trayCard,
                  styles.trayAbilityCard,
                  canUse && styles.trayCardReady,
                  onCooldown && styles.trayCardOnCooldown,
                ]}
                onPress={canUse ? () => onAbility(pirate.ability.id) : undefined}
                onLongPress={() => onTooltip(abilityTooltip)}
                onPressOut={() => Platform.OS !== 'web' && onTooltipClear()}
                {...(Platform.OS === 'web'
                  ? { onHoverIn: () => onTooltip(abilityTooltip), onHoverOut: () => onTooltipClear() }
                  : {})}
              >
                <Text style={styles.trayCardPirate}>{pirate.name}</Text>
                <Text style={styles.trayCardName}>{pirate.ability.name}</Text>
                {onCooldown && <Text style={styles.trayCardCd}>{cd}t</Text>}
              </Pressable>
            );
          })}
        </View>

        {/* Tall cannon button on the right */}
        <Pressable
          style={[styles.trayCannonCard, isPlayerTurn && styles.trayCardReady]}
          onPress={isPlayerTurn ? onCannon : undefined}
          onLongPress={() => onTooltip(cannonTooltip)}
          onPressOut={() => Platform.OS !== 'web' && onTooltipClear()}
          {...(Platform.OS === 'web'
            ? { onHoverIn: () => onTooltip(cannonTooltip), onHoverOut: () => onTooltipClear() }
            : {})}
        >
          <Text style={styles.trayCannonIcon}>💣</Text>
          <Text style={[styles.trayCardName, isPlayerTurn && styles.trayCardNameReady]}>
            Cannons
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

// ── Main Screen ──────────────────────────────────────────────────────────────
export default function BattleScreen({ navigation, route }: Props) {
  const { enemyCrew, enemyShipId } = route.params;
  const [battle, setBattle] = useState<BattleState | null>(null);
  const [player, setPlayer] = useState<PlayerData | null>(null);
  const [rewarded, setRewarded] = useState(false);
  const [levelUps, setLevelUps] = useState<LevelUpInfo[]>([]);
  const [rewardMb, setRewardMb] = useState(0);
  const [rewardXp, setRewardXp] = useState(0);
  const [tooltip, setTooltip] = useState<TooltipData | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const [pendingContinue, setPendingContinue] = useState(false);
  const [displayedLog, setDisplayedLog] = useState<string[]>([]);
  const battleRef = useRef<BattleState | null>(null);
  const tickInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const logScrollRef = useRef<ScrollView>(null);
  const playerHpAnim = useRef(new Animated.Value(1)).current;
  const enemyHpAnim = useRef(new Animated.Value(1)).current;
  const prevPlayerHp = useRef<number | null>(null);
  const prevEnemyHp = useRef<number | null>(null);

  // Initialize battle
  useEffect(() => {
    (async () => {
      const data = await loadPlayerData();
      if (!data) return;

      const updated = { ...data, inBattle: true };
      await savePlayerData(updated);
      setPlayer(updated);

      const playerCrew = getCrewFromCollection(updated.pirateCollection, updated.activeCrew);
      const playerShipDef = SHIP_DEFS_BY_ID[updated.shipId] || SHIP_DEFS_BY_ID['starter_sloop'];
      const enemyShipDef =
        route.params.enemyShipDef ??
        SHIP_DEFS_BY_ID[enemyShipId] ??
        SHIP_DEFS_BY_ID['enemy_sloop'];

      setBattle(createBattleState(playerCrew, playerShipDef, enemyCrew, enemyShipDef, route.params.isTutorial ?? false));
    })();
  }, []);

  // Keep battleRef current for animation callbacks (avoids stale closures)
  useEffect(() => { battleRef.current = battle; }, [battle]);

  // Sync HP animated values when battle first loads; initialise displayedLog
  useEffect(() => {
    if (!battle) return;
    playerHpAnim.setValue(battle.playerShip.currentHp / battle.playerShip.stats.maxHp);
    enemyHpAnim.setValue(battle.enemyShip.currentHp / battle.enemyShip.stats.maxHp);
    prevPlayerHp.current = battle.playerShip.currentHp;
    prevEnemyHp.current = battle.enemyShip.currentHp;
    setDisplayedLog([...battle.log]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!battle]);

  // Animate health bars when HP changes, block input while draining
  useEffect(() => {
    if (!battle) return;
    const pHp = battle.playerShip.currentHp;
    const eHp = battle.enemyShip.currentHp;
    const pChanged = prevPlayerHp.current !== null && prevPlayerHp.current !== pHp;
    const eChanged = prevEnemyHp.current !== null && prevEnemyHp.current !== eHp;
    prevPlayerHp.current = pHp;
    prevEnemyHp.current = eHp;
    if (!pChanged && !eChanged) return;

    setIsAnimating(true);
    const anims: Animated.CompositeAnimation[] = [];
    if (pChanged) {
      anims.push(Animated.timing(playerHpAnim, {
        toValue: Math.max(0, pHp / battle.playerShip.stats.maxHp),
        duration: 900,
        useNativeDriver: false,
      }));
    }
    if (eChanged) {
      anims.push(Animated.timing(enemyHpAnim, {
        toValue: Math.max(0, eHp / battle.enemyShip.stats.maxHp),
        duration: 900,
        useNativeDriver: false,
      }));
    }
    Animated.parallel(anims).start(() => {
      setIsAnimating(false);
      setDisplayedLog([...(battleRef.current?.log ?? [])]);
    });
  }, [battle?.playerShip.currentHp, battle?.enemyShip.currentHp]);

  // Auto-tick turn meters during filling phase (pauses during HP animation and pending continue)
  useEffect(() => {
    if (!battle || battle.phase !== 'filling' || isAnimating || pendingContinue) {
      if (tickInterval.current) {
        clearInterval(tickInterval.current);
        tickInterval.current = null;
      }
      return;
    }
    tickInterval.current = setInterval(() => {
      setBattle((prev) => (prev ? tickTurnMeters(prev) : prev));
    }, 16);
    return () => {
      if (tickInterval.current) clearInterval(tickInterval.current);
    };
  }, [battle?.phase, isAnimating, pendingContinue]);

  // Auto-execute enemy turn, then pause for continue
  useEffect(() => {
    if (!battle || battle.phase !== 'enemy_turn') return;
    const timeout = setTimeout(() => {
      setBattle((prev) => (prev ? executeEnemyTurn(prev) : prev));
      setPendingContinue(true);
    }, 1500);
    return () => clearTimeout(timeout);
  }, [battle?.phase]);

  // Clear tooltip on phase change
  useEffect(() => {
    setTooltip(null);
  }, [battle?.phase]);

  // Auto-scroll log to bottom when displayed entries update
  useEffect(() => {
    logScrollRef.current?.scrollToEnd({ animated: true });
  }, [displayedLog.length]);

  // Average crew level of a ship — used to scale XP rewards (Pokémon-style).
  function enemyAvgLevel(ship: BattleShip) {
    const crewSize = Math.max(1, ship.crew.length);
    return Math.max(1, Math.round(ship.stats.shipLevel / crewSize));
  }

  // Save battle result (called when battle ends)
  const saveBattleResult = useCallback(
    async (battlePhase: 'victory' | 'defeat', lastDmg?: number, enemyLevel = 5) => {
      if (!player || rewarded) return;

      const earlyUpdate: PlayerData = {
        ...player,
        pendingBattleResult: battlePhase === 'victory' ? 'win' : 'loss',
        inBattle: false,
      };
      await savePlayerData(earlyUpdate);

      const rewards = calculateRewards(battlePhase === 'victory', enemyLevel);
      setRewardMb(rewards.monsterBucks);
      setRewardXp(rewards.xpPerPirate);
      const updatedPirates = player.pirateCollection.map((p) =>
        player.activeCrew.includes(p.id) ? { ...p, xp: p.xp + rewards.xpPerPirate } : p
      );
      const levelResult = checkLevelUps(updatedPirates, player.activeCrew);

      const updatedPlayer: PlayerData = {
        ...earlyUpdate,
        monsterBucks: player.monsterBucks + rewards.monsterBucks,
        pirateCollection: levelResult.pirates,
        pendingEncounter: null,
        totalBattleWins:
          battlePhase === 'victory'
            ? (player.totalBattleWins ?? 0) + 1
            : player.totalBattleWins ?? 0,
        lifetimeMBEarned: (player.lifetimeMBEarned ?? 0) + rewards.monsterBucks,
        highestDamageDealt: Math.max(player.highestDamageDealt ?? 0, lastDmg ?? 0),
      };

      if (levelResult.levelUps.length > 0) setLevelUps(levelResult.levelUps);
      setPlayer(updatedPlayer);
      setRewarded(true);
      await savePlayerData(updatedPlayer);
    },
    [player, rewarded]
  );

  // Handle battle end from enemy turns (can't call saveBattleResult inline there)
  useEffect(() => {
    if (!battle || !player || rewarded) return;
    if (battle.phase !== 'victory' && battle.phase !== 'defeat') return;
    saveBattleResult(battle.phase, battle.lastDamageDealt, enemyAvgLevel(battle.enemyShip));
  }, [battle?.phase]);

  const handleAbility = useCallback(
    (abilityId: string) => {
      if (!battle || battle.phase !== 'player_turn' || isAnimating) return;
      const newBattle = executeAbility(battle, abilityId, true);
      setBattle(newBattle);
      // If no HP changed there's no animation — reveal log immediately
      const hpChanged =
        newBattle.playerShip.currentHp !== battle.playerShip.currentHp ||
        newBattle.enemyShip.currentHp !== battle.enemyShip.currentHp;
      if (!hpChanged) setDisplayedLog([...newBattle.log]);
      if (newBattle.lastDamageDealt > 0 && player) {
        const newHigh = Math.max(player.highestDamageDealt ?? 0, newBattle.lastDamageDealt);
        if (newHigh > (player.highestDamageDealt ?? 0)) {
          setPlayer((prev) => (prev ? { ...prev, highestDamageDealt: newHigh } : prev));
        }
      }
      // Always pause for Continue — lets player read the log even when battle ends.
      setPendingContinue(true);
      if (newBattle.phase === 'victory' || newBattle.phase === 'defeat') {
        saveBattleResult(newBattle.phase, newBattle.lastDamageDealt, enemyAvgLevel(newBattle.enemyShip));
      }
    },
    [battle, player, saveBattleResult, isAnimating]
  );

  const handleShipAttack = useCallback(() => {
    if (!battle || battle.phase !== 'player_turn' || isAnimating) return;
    const newBattle = executeBasicAttack(battle, true);
    setBattle(newBattle);
    const hpChanged =
      newBattle.playerShip.currentHp !== battle.playerShip.currentHp ||
      newBattle.enemyShip.currentHp !== battle.enemyShip.currentHp;
    if (!hpChanged) setDisplayedLog([...newBattle.log]);
    if (newBattle.lastDamageDealt > 0 && player) {
      const newHigh = Math.max(player.highestDamageDealt ?? 0, newBattle.lastDamageDealt);
      if (newHigh > (player.highestDamageDealt ?? 0)) {
        setPlayer((prev) => (prev ? { ...prev, highestDamageDealt: newHigh } : prev));
      }
    }
    // Always pause for Continue — lets player read the log even when battle ends.
    setPendingContinue(true);
    if (newBattle.phase === 'victory' || newBattle.phase === 'defeat') {
      saveBattleResult(newBattle.phase, newBattle.lastDamageDealt, enemyAvgLevel(newBattle.enemyShip));
    }
  }, [battle, player, saveBattleResult, isAnimating]);

  const handleRunAway = useCallback(async () => {
    if (!battle || battle.phase !== 'player_turn' || isAnimating || pendingContinue) return;
    if (player) {
      const updated = { ...player, inBattle: false, pendingEncounter: null };
      await savePlayerData(updated);
    }
    navigation.goBack();
  }, [battle, player, isAnimating, pendingContinue, navigation]);

  const handleContinue = useCallback(() => {
    setPendingContinue(false);
  }, []);

  // ── Render ────────────────────────────────────────────────────────────────

  if (!battle) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Preparing battle...</Text>
        <StatusBar style="light" />
      </View>
    );
  }

  const isOver = battle.phase === 'victory' || battle.phase === 'defeat';
  // Lock input during HP animation and while waiting for player to tap Continue
  const effectivePhase = (isAnimating || pendingContinue) ? 'filling' : battle.phase;

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* All content above the log lives in a flex:1 wrapper so the log is pinned */}
      <View style={styles.battleContent}>

      {/* ── Enemy fleet ─────────────────────────────── */}
      <View style={styles.fleetSection}>
        <View style={styles.shipHeader}>
          <Text style={styles.shipHeaderName} numberOfLines={1}>
            {battle.enemyShip.stats.name}
          </Text>
          <Text style={styles.shipHeaderLevel}>Lv {battle.enemyShip.stats.shipLevel}</Text>
          <Text style={styles.shipHeaderHp}>
            {battle.enemyShip.currentHp} / {battle.enemyShip.stats.maxHp} HP
          </Text>
        </View>
        <AnimatedHealthBar
          hpRatio={enemyHpAnim}
          currentHp={battle.enemyShip.currentHp}
          maxHp={battle.enemyShip.stats.maxHp}
          color="#e74c3c"
        />
        <TurnMeter value={battle.enemyShip.turnMeter} />
        {/* ShipView is generic — in the future, map over enemyShips[] here */}
        <ShipView
          ship={battle.enemyShip}
          isPlayer={false}
          align="flex-end"
          phase={effectivePhase}
          onPirateUse={() => {}}
          onShipTap={() => {}}
          onTooltip={setTooltip}
          onTooltipClear={() => setTooltip(null)}
        />
      </View>

      {/* ── Player fleet ─────────────────────────────── */}
      {/* box-none: container is transparent to events, children still receive them */}
      <View style={[styles.fleetSection, { marginTop: -SHIP_OVERLAP }]} pointerEvents="box-none">
        <ShipView
          ship={battle.playerShip}
          isPlayer={true}
          align="flex-start"
          phase={effectivePhase}
          onPirateUse={handleAbility}
          onShipTap={handleShipAttack}
          onTooltip={setTooltip}
          onTooltipClear={() => setTooltip(null)}
        />
        <View style={{ marginTop: 8 }}>
          <AnimatedHealthBar
            hpRatio={playerHpAnim}
            currentHp={battle.playerShip.currentHp}
            maxHp={battle.playerShip.stats.maxHp}
            color="#2ecc71"
          />
        </View>
        <TurnMeter value={battle.playerShip.turnMeter} />
        <View style={styles.shipHeader}>
          <Text style={styles.shipHeaderName} numberOfLines={1}>
            {battle.playerShip.stats.name}
          </Text>
          <Text style={styles.shipHeaderLevel}>Lv {battle.playerShip.stats.shipLevel}</Text>
          <Text style={styles.shipHeaderHp}>
            {battle.playerShip.currentHp} / {battle.playerShip.stats.maxHp} HP
          </Text>
        </View>
      </View>

      </View>{/* end battleContent */}

      {/* ── Ability tray (contains log at top) ── */}
      {/* Keep tray visible even when battle is over so the player can read the final log entry */}
      {(!isOver || pendingContinue) && (
        <AbilityTray
          playerShip={battle.playerShip}
          phase={effectivePhase}
          isAnimating={isAnimating}
          pendingContinue={pendingContinue}
          log={displayedLog}
          logScrollRef={logScrollRef}
          onAbility={handleAbility}
          onCannon={handleShipAttack}
          onContinue={handleContinue}
          onRun={handleRunAway}
          onTooltip={setTooltip}
          onTooltipClear={() => setTooltip(null)}
        />
      )}

      {/* ── Tooltip overlay (absolute, over enemy ship at top) ── */}
      {tooltip && <TooltipPanel data={tooltip} />}

      {/* ── Victory / Defeat overlay ─────────────────── */}
      {isOver && !isAnimating && !pendingContinue && (
        <View style={styles.resultOverlay}>
          <Text
            style={[
              styles.resultText,
              battle.phase === 'victory' ? styles.victoryText : styles.defeatText,
            ]}
          >
            {battle.phase === 'victory' ? 'VICTORY!' : 'DEFEAT'}
          </Text>
          {rewarded && (
            <>
              <Text style={styles.rewardText}>+{rewardMb} Monster Bucks</Text>
              {battle.playerShip.crew
                .filter((bp): bp is NonNullable<typeof bp> => bp !== null)
                .map((bp) => {
                  const lu = levelUps.find((l) => l.pirateId === bp.pirate.id);
                  return (
                    <Text
                      key={bp.pirate.id}
                      style={[styles.xpRowText, lu && styles.xpRowLevelUp]}
                    >
                      +{rewardXp} XP — {bp.pirate.name}
                      {lu ? `  ★ Lv ${lu.oldLevel} → ${lu.newLevel}` : ''}
                    </Text>
                  );
                })}
            </>
          )}
          <TouchableOpacity style={styles.returnButton} onPress={() => navigation.goBack()}>
            <Text style={styles.returnButtonText}>Return to Port</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
    paddingHorizontal: 12,
    paddingTop: 50,
    paddingBottom: 40,
  },
  loadingText: {
    color: '#e0e0e0',
    fontSize: 18,
    textAlign: 'center',
    marginTop: 100,
  },

  battleContent: {
    flex: 1,
  },

  // ── Fleet sections ─────────────────────────────────
  fleetSection: {
    marginBottom: 2,
  },
  shipHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  shipHeaderName: {
    color: '#d4af37',
    fontSize: 14,
    fontWeight: 'bold',
    flex: 1,
  },
  shipHeaderLevel: {
    color: '#d4af37',
    fontSize: 12,
    marginLeft: 6,
  },
  shipHeaderHp: {
    color: '#a0a0a0',
    fontSize: 12,
    marginLeft: 8,
  },

  // ── Health + Turn bars ─────────────────────────────
  healthBarBg: {
    height: 22,
    backgroundColor: '#222',
    borderRadius: 11,
    overflow: 'hidden',
    justifyContent: 'center',
    marginBottom: 4,
  },
  healthBarFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 11,
  },
  healthBarText: {
    color: '#fff',
    fontSize: 11,
    textAlign: 'center',
    fontWeight: 'bold',
  },
  meterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  meterLabel: {
    color: '#888',
    fontSize: 11,
    width: 28,
  },
  meterBg: {
    flex: 1,
    height: 8,
    backgroundColor: '#222',
    borderRadius: 4,
    overflow: 'hidden',
  },
  meterFill: {
    height: '100%',
    backgroundColor: '#3498db',
    borderRadius: 4,
  },

  // ── Ship container ─────────────────────────────────
  // Narrow, tall container — the ship body is the vertical rectangle inside.
  // Pirates sit at the four corners, half-overlapping the ship edges.
  shipContainer: {
    width: CONTAINER_W,
    height: CONTAINER_H,
    position: 'relative',
  },
  shipBody: {
    position: 'absolute',
    top: PIRATE_SZ / 2,
    bottom: PIRATE_SZ / 2,
    left: PIRATE_SZ / 2,
    right: PIRATE_SZ / 2,
    borderRadius: 12,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  shipBodyPlayer: {
    backgroundColor: '#0d2137',
    borderColor: '#1a4a6e',
  },
  shipBodyEnemy: {
    backgroundColor: '#200c0c',
    borderColor: '#5b1a1a',
  },
  shipBodyActive: {
    borderColor: '#3498db',
    backgroundColor: '#0d2a45',
  },
  shipBodyName: {
    color: '#6a8faa',
    fontSize: 11,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  shipBodyNameActive: {
    color: '#a0c8e8',
  },
  shipPortrait: {
    width: 48,
    height: 48,
    borderRadius: 6,
    opacity: 0.85,
  },
  shipFireLabel: {
    color: '#3498db',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
    textAlign: 'center',
  },
  pirateCorner: {
    position: 'absolute',
    width: PIRATE_SZ,
    height: PIRATE_SZ,
  },

  // ── Pirate squares ─────────────────────────────────
  pirateSquare: {
    width: PIRATE_SZ,
    height: PIRATE_SZ,
    borderRadius: 8,
    borderWidth: 2,
    backgroundColor: '#1a1a2e',
    borderColor: '#2a2a3e',
    justifyContent: 'center',
    alignItems: 'center',
  },
  piratePortrait: {
    width: '100%',
    height: '100%',
    borderRadius: 6,
  },
  piratePortraitMode: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    overflow: 'hidden',
  },
  piratePortraitDimmed: {
    opacity: 0.45,
  },
  pirateEmpty: {
    opacity: 0.2,
    borderStyle: 'dashed',
  },
  piratePlayer: {
    backgroundColor: '#0f2a40',
    borderColor: '#1a5276',
  },
  pirateEnemy: {
    backgroundColor: '#2a0f0f',
    borderColor: '#6e1a1a',
  },
  pirateCanUse: {
    borderColor: '#3498db',
    backgroundColor: '#0a2540',
  },
  pirateOnCooldown: {
    backgroundColor: '#1c2833',
    borderColor: '#2c3e50',
  },
  pirateInitials: {
    color: '#c0c0c0',
    fontSize: 14,
    fontWeight: 'bold',
  },
  cooldownBadge: {
    position: 'absolute',
    bottom: 3,
    right: 3,
    backgroundColor: '#e74c3c',
    borderRadius: 8,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cooldownBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  // Status dot — top-left of portrait; placeholder until icon is designed
  statusDot: {
    position: 'absolute',
    top: 3,
    left: 3,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusDotBuff:   { backgroundColor: '#2ecc71' },
  statusDotDebuff: { backgroundColor: '#e74c3c' },
  statusDotMixed:  { backgroundColor: '#f39c12' },

  // ── Battle log ─────────────────────────────────────
  logBox: {
    height: 54,
    backgroundColor: '#16213e',
    borderRadius: 8,
    padding: 8,
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#1a3a5c',
  },
  logEntry: {
    color: '#b0b8c8',
    fontSize: 14,
    lineHeight: 19,
  },

  // ── Action row ─────────────────────────────────────
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  phaseText: {
    flex: 1,
    color: '#d4af37',
    fontSize: 11,
    fontStyle: 'italic',
  },
  actionBtn: {
    backgroundColor: '#4a1a1a',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#6b2a2a',
  },
  inspectBtn: {
    backgroundColor: '#1a3a4a',
    borderColor: '#2a5a6b',
  },
  actionBtnText: {
    color: '#e0e0e0',
    fontSize: 12,
    fontWeight: 'bold',
  },

  // ── Tooltip panel (absolute, over enemy ship at top) ─
  tooltipPanel: {
    position: 'absolute',
    top: 50,
    left: 0,
    right: 0,
    backgroundColor: '#0d1b2a',
    borderBottomWidth: 2,
    borderBottomColor: '#d4af37',
    paddingHorizontal: 14,
    paddingVertical: 10,
    zIndex: 20,
  },
  tooltipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  tooltipTitle: {
    color: '#d4af37',
    fontSize: 15,
    fontWeight: 'bold',
  },
  tooltipCooldownTag: {
    color: '#e74c3c',
    fontSize: 9,
    fontWeight: 'bold',
    backgroundColor: '#2a0808',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  tooltipOwner: {
    color: '#c8d0e0',
    fontSize: 13,
    marginBottom: 4,
  },
  tooltipDesc: {
    color: '#d0d0d0',
    fontSize: 12,
    fontStyle: 'italic',
    marginBottom: 4,
    lineHeight: 17,
  },
  tooltipLine: {
    color: '#909090',
    fontSize: 12,
    marginTop: 2,
  },
  tooltipDot: {
    color: '#505050',
  },
  tooltipShipBuffNote: {
    color: '#a0b8d0',
    fontSize: 11,
    marginTop: 3,
    fontStyle: 'italic',
  },
  tooltipPassiveHeader: {
    color: '#d4af37',
    marginTop: 4,
  },
  tooltipPassive: {
    color: '#a0b8c8',
    fontSize: 11,
    fontStyle: 'italic',
    marginTop: 1,
    lineHeight: 15,
  },

  // ── Turn banner ────────────────────────────────────
  turnBanner: {
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 8,
    marginTop: 6,
    borderWidth: 1,
  },
  turnBannerPlayer: {
    backgroundColor: 'rgba(46, 204, 113, 0.1)',
    borderColor: '#27ae60',
  },
  turnBannerEnemy: {
    backgroundColor: 'rgba(231, 76, 60, 0.1)',
    borderColor: '#c0392b',
  },
  turnBannerText: {
    fontSize: 14,
    fontWeight: 'bold',
    letterSpacing: 2,
  },

  // ── Continue button ────────────────────────────────
  continueBtn: {
    backgroundColor: '#1a4a6e',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#2980b9',
    shadowColor: '#2980b9',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 6,
  },
  continueBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 1,
  },

  // ── Victory / Defeat overlay ───────────────────────
  resultOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 30,
  },
  resultText: {
    fontSize: 40,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  victoryText: { color: '#2ecc71' },
  defeatText:  { color: '#e74c3c' },
  rewardText: {
    color: '#d4af37',
    fontSize: 18,
    marginBottom: 8,
  },
  xpRowText: {
    color: '#a0c8ff',
    fontSize: 13,
    marginBottom: 3,
  },
  xpRowLevelUp: {
    color: '#2ecc71',
    fontWeight: 'bold',
  },
  returnButton: {
    marginTop: 24,
    backgroundColor: '#0f3460',
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1a5276',
  },
  returnButtonText: {
    color: '#e0e0e0',
    fontSize: 16,
    fontWeight: 'bold',
  },

  // ── Ability tray ───────────────────────────────────
  abilityTray: {
    backgroundColor: '#0d1b2a',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1a3a5c',
    overflow: 'hidden',
  },
  trayLog: {
    height: 44,
    backgroundColor: '#16213e',
    borderBottomWidth: 1,
    borderBottomColor: '#1a3a5c',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  trayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#1a3a5c',
  },
  trayPhaseLabel: {
    flex: 1,
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  trayContinueBtn: {
    flex: 1,
    backgroundColor: '#1a4a6e',
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 6,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#2980b9',
  },
  trayContinueBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: 'bold',
  },
  trayRunBtn: {
    backgroundColor: '#1a2a3a',
    paddingHorizontal: 20,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#2a3a4a',
  },
  traySmallBtn: {
    backgroundColor: '#1a2a3a',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#2a3a4a',
  },
  traySmallBtnText: {
    color: '#7a8a9a',
    fontSize: 11,
    fontWeight: 'bold',
  },
  trayRunBtnDisabled: {
    opacity: 0.35,
  },
  traySmallBtnTextDisabled: {
    color: '#3a4a5a',
  },
  trayCardRow: {
    flexDirection: 'row',
    padding: 5,
    gap: 5,
  },
  trayAbilityGrid: {
    flex: 3,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  trayCard: {
    // Each ability card takes half the grid width minus gap
    width: '47.5%',
    minHeight: 72,
    borderRadius: 8,
    borderWidth: 1,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trayCannonCard: {
    flex: 1,
    backgroundColor: '#1a0f0f',
    borderColor: '#4a2020',
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  trayAbilityCard: {
    backgroundColor: '#0d1f33',
    borderColor: '#1a3050',
  },
  trayCardEmpty: {
    backgroundColor: 'transparent',
    borderColor: '#1a2030',
    borderStyle: 'dashed',
    opacity: 0.3,
  },
  trayCardReady: {
    borderColor: '#3498db',
    backgroundColor: '#0a2540',
  },
  trayCardOnCooldown: {
    opacity: 0.45,
  },
  trayCannonIcon: {
    fontSize: 18,
    marginBottom: 2,
  },
  trayCardPirate: {
    color: '#5a9abf',
    fontSize: 11,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 2,
  },
  trayCardName: {
    color: '#a0b8c8',
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  trayCardNameReady: {
    color: '#e0e0e0',
  },
  trayCardCd: {
    color: '#e74c3c',
    fontSize: 10,
    fontWeight: 'bold',
    marginTop: 2,
  },
});
