# Pirate Walking Game - Design Document

## Overview
A walking game where players collect pirates, build crews, and engage in turn-based ATB combat. Progress is made both passively (while walking) and actively (engaging with battles).

## Architecture
- **Offline-first**: No server required for MVP. All game data bundled in the app, player progress stored locally via AsyncStorage.
- **No account required**: Players download and play immediately. Account creation is opt-in (future) for cloud save backup only.
- **Tech stack**: React Native + Expo, TypeScript, AsyncStorage

## Currency
- **Monster Bucks**: Primary currency. Earned from walking (100 +/- 15 MB per 100 steps, RNG per payout) and battle rewards.

## Pirate Stats
| Stat | Abbr | Purpose |
|------|------|---------|
| Swashbuckling | SWA | Melee damage |
| Seafaring | SEA | Cannons, healing, ship HP |
| Friendship | FRD | Buffs, teamwork |
| Heartiness | HRT | HP |
| Gumption | GUM | Turn order speed (30-70 range) |
| Technology | TCH | Heavy weapons |
| Lore | LOR | Magic, debuffs |

## ATB Combat System

### Turn Meters
- GUM determines turn meter fill rate
- GUM range is tight (30-70) to prevent lockout
- Visible meters enable manipulation abilities

### Actions
- **Pirate Abilities**: Each pirate has one unique ability with a cooldown (1-4 turns). Types: damage, heal, buff, debuff. Scaled by the pirate's relevant stat.
- **Fire Cannons (Ship Basic Attack)**: Always available, no cooldown. Tied to the ship itself — fires a broadside cannon volley. Deals 40% of ship attack stat as damage, reduced by enemy defense. This ensures the player always has an action available even when all pirate abilities are on cooldown.

### Damage Formula
- Ability: `power * (scaleStat / 50) * levelMultiplier * attackBuff - defense * 0.3`
- Fire Cannons: `shipAttack * 0.4 * attackBuff - defense * 0.3`
- Minimum 1 damage

### Battle Rewards
- Victory: 50-150 Monster Bucks, 25 XP per pirate
- Defeat: 10-20 Monster Bucks, 10 XP per pirate

### Battle Engagement Types (future)
- Manual battle: 100% rewards
- Quick battle: 60% immediate rewards, 100% quest progress
- Auto battle: 30% immediate rewards, 100% quest progress
- All battle types count equally for quest completion

## Encounters
- Step-based spawning: every 500 steps (post-tutorial)
- Enemy crew scales to player level
- No encounters during tutorial

## Tutorial Flow
1. **Stage 0**: Welcome dialogue, receive Sword Beast (1st pirate)
2. **Stage 1**: Walk 200 steps -> Doc Remedy joins (2nd pirate)
3. **Stage 2**: First battle (weak enemies) -> win -> Jolly Rodish joins (3rd pirate)
4. **Stage 3**: Choose quest path:
   - "Walk 300 steps" -> Barnacle Bill (cannon/tank)
   - "Win a battle" -> Mystic Morgan (magic/buff)
5. **Stage 4**: Complete chosen quest -> 4th pirate joins, tutorial complete
6. Unchosen pirate available via later quest encounter

## Pirates (Starter)
| Name | Rarity | Specialty | Ability |
|------|--------|-----------|---------|
| Sword Beast | Common | High SWA | Cutlass Slash (damage, CD 2) |
| Barnacle Bill | Common | High SEA | Cannon Blast (damage, CD 3) |
| Jolly Rodish | Common | High GUM | Quick Strike (damage, CD 1) |
| Doc Remedy | Common | High FRD+HRT | Patch Up (heal, CD 3) |
| Mystic Morgan | Common | High LOR | War Cry (buff, CD 4) |

## Crews & Ships
- Crews of 4 pirates
- Ship stats aggregated from crew: maxHp (HRT*5 + SEA*2), attack (SWA + TCH), defense (SEA + FRD), speed (avg GUM), magic (LOR)
- Ships provide passive buffs (future)
- Pirates level up from battle XP (+5% stats per level)

## Target Content (Launch)
- 30-35 pirates (18 common, 12 rare, 5 legendary)
- 20-30 quests
- 5-8 ships

## Daily Quests (Future)
- 3 quests with tiered rewards:
  - Daily Walk: 3k/6k/10k steps
  - Daily Combat: 2/5/10 wins
  - Special Quest: Rotates daily

## Post-MVP
- PvP, social features, geofencing
- Trading, guilds, events
- Ship ultimates, crafting
- Cloud save (opt-in account creation)
