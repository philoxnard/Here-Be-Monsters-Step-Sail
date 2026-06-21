import { QuestDef, QuestInstance, QuestChoiceDef, QuestRewardDef } from '../types/questDef';
import { QuestEvent } from '../types/questEvent';
import { PlayerData, PendingInteraction } from '../types/player';
import { Quest } from '../types/quest';
import { Pirate } from '../types/pirate';
import { ShipDef } from '../types/ship';
import { STARTER_PIRATES } from '../data/pirates';
import { SHIP_DEFS_BY_ID } from '../data/ships';
import { checkLevelUps, LevelUpInfo } from '../services/leveling';
import { getFlagTier } from '../services/encounterService';

// ── Engine Result ──

export interface QuestEngineResult {
  playerData: PlayerData;
  newInteractions: PendingInteraction[];
  notifications: { title: string; body: string }[];
  questsActivated: string[];
  questsCompleted: string[];
  /** Pirates newly added to pirateCollection this event cycle */
  newPirates: Pirate[];
  /** Ships newly added to ownedShips this event cycle */
  newShips: ShipDef[];
  /** Titles of quests newly added to the quest log this event cycle */
  newQuestTitles: string[];
  /** Total XP per pirate awarded this event cycle (from quest rewards) */
  xpGained: number;
  /** Level-ups that occurred from quest XP rewards this event cycle */
  xpLevelUps: LevelUpInfo[];
}

// ── Core Engine Function ──

export function processEvent(
  playerData: PlayerData,
  event: QuestEvent,
  allQuestDefs: QuestDef[],
): QuestEngineResult {
  let state = { ...playerData, quests: [...playerData.quests] };
  const newInteractions: PendingInteraction[] = [];
  const notifications: { title: string; body: string }[] = [];
  const questsActivated: string[] = [];
  const questsCompleted: string[] = [];
  const newPirates: Pirate[] = [];
  const newShips: ShipDef[] = [];
  const newQuestTitles: string[] = [];
  let xpGained = 0;
  const xpLevelUps: LevelUpInfo[] = [];

  // Step 1: Apply event-specific state changes

  // For flag-scaled walk quests: if the player doesn't have the required flag equipped,
  // advance stepsAtActivation to current so the steps walked without the flag don't count.
  if (event.type === 'steps_updated') {
    const playerFlagTier = getFlagTier(state.activeAreaFlag);
    state.quests = state.quests.map(q => {
      if (q.status === 'active' && q.requiredFlagTier && playerFlagTier < q.requiredFlagTier) {
        const def = allQuestDefs.find(d => d.id === q.id);
        if (def?.objective.type === 'walk') {
          return { ...q, stepsAtActivation: state.totalSteps };
        }
      }
      return q;
    });
  }

  if (event.type === 'battle_won') {
    // Increment battle wins on all active battle_win quests
    const playerFlagTier = getFlagTier(state.activeAreaFlag);
    state.quests = state.quests.map(q => {
      if (q.status === 'active') {
        const def = allQuestDefs.find(d => d.id === q.id);
        if (def?.objective.type === 'battle_win') {
          // Flag-scaled quests require the player to have the qualifying flag equipped
          if (q.requiredFlagTier && playerFlagTier < q.requiredFlagTier) return q;
          return { ...q, battleWinsSinceActivation: q.battleWinsSinceActivation + 1 };
        }
      }
      return q;
    });
  }

  // Step 2: Handle dialogue dismissals — may complete quests
  if (event.type === 'dialogue_dismissed') {
    if (event.dialoguePhase === 'activation') {
      // Player dismissed activation dialogue — quest is now accepted, create instance
      const def = allQuestDefs.find(d => d.id === event.questId);
      if (def) {
        // Create or reset quest instance with counters starting from now
        const existingInstance = state.quests.find(q => q.id === def.id);
        const flagTier = def.flagScaled ? getFlagTier(state.activeAreaFlag) : undefined;
        if (def.repeatable && existingInstance?.status === 'completed') {
          state.quests = state.quests.map(q =>
            q.id === def.id
              ? {
                  ...q,
                  status: 'active' as const,
                  stepsAtActivation: state.totalSteps,
                  battleWinsSinceActivation: 0,
                  activatedAt: new Date().toISOString(),
                  completedAt: undefined,
                  requiredFlagTier: flagTier,
                }
              : q
          );
        } else if (!existingInstance) {
          state.quests = [...state.quests, {
            id: def.id,
            status: 'active' as const,
            stepsAtActivation: state.totalSteps,
            battleWinsSinceActivation: 0,
            activatedAt: new Date().toISOString(),
            requiredFlagTier: flagTier,
          }];
        }

        // Add to quest log
        if (!def.hideFromLog) {
          const existingLog = state.questLog.find(q => q.id === def.id);
          if (def.repeatable && existingLog) {
            state.questLog = state.questLog.map(q =>
              q.id === def.id ? { ...q, status: 'active' as const } : q
            );
          } else if (!existingLog) {
            state.questLog = [...state.questLog, questDefToLogEntry(def)];
            newQuestTitles.push(def.title);
          }
        }

        // Apply activation reward if present
        if (def.activationReward) {
          const r = def.activationReward;
          if (r.monsterBucks) {
            state = {
              ...state,
              monsterBucks: state.monsterBucks + r.monsterBucks,
              lifetimeMBEarned: (state.lifetimeMBEarned ?? 0) + r.monsterBucks,
            };
          }
          if (r.xpPerPirate) {
            const xpPirates = state.pirateCollection.map(p =>
              state.activeCrew.includes(p.id) ? { ...p, xp: p.xp + r.xpPerPirate! } : p
            );
            const levelResult = checkLevelUps(xpPirates, state.activeCrew);
            xpGained += r.xpPerPirate;
            xpLevelUps.push(...levelResult.levelUps);
            state = { ...state, pirateCollection: levelResult.pirates };
          }
          if (r.pirateId) {
            const pirate = STARTER_PIRATES.find(p => p.id === r.pirateId);
            if (pirate && !state.pirateCollection.some(p => p.id === pirate.id)) {
              const newPirate = { ...pirate };
              newPirates.push(newPirate);
              state = {
                ...state,
                pirateCollection: [...state.pirateCollection, newPirate],
                activeCrew: state.activeCrew.length < 4
                  ? [...state.activeCrew, pirate.id]
                  : state.activeCrew,
              };
            }
          }
          if (r.shipId) {
            const ship = SHIP_DEFS_BY_ID[r.shipId];
            if (ship && !state.ownedShips.includes(ship.id)) {
              newShips.push(ship);
              state = { ...state, ownedShips: [...state.ownedShips, ship.id] };
            }
          }
        }

        // Apply activation flags immediately
        if (def.setsActivationFlags) {
          const newFlags = def.setsActivationFlags.filter(f => !state.flags.includes(f));
          if (newFlags.length > 0) {
            state = { ...state, flags: [...state.flags, ...newFlags] };
          }
        }

        // Auto-track or complete
        if (def.objective.type === 'dialogue') {
          if (def.completionDialogue) {
            // Objective met, but gate completion behind completionDialogue
            state.quests = state.quests.map(q =>
              q.id === def.id ? { ...q, status: 'objective_complete' as const } : q
            );
            const cdlg = def.completionDialogue;
            newInteractions.push({
              id: `quest_complete_${def.id}`,
              label: cdlg.label ?? `Complete: ${def.title}`,
              speaker: cdlg.speaker,
              questId: def.id,
              dialoguePhase: 'completion',
              dialogueLines: cdlg.lines,
              choiceDef: def.completionChoice,
            });
          } else {
            const result = completeQuest(state, def);
            state = result.state;
            if (result.completed) {
              questsCompleted.push(def.id);
              if (result.newPirate) newPirates.push(result.newPirate);
              if (result.newShip) newShips.push(result.newShip);
              xpGained += result.xpGained;
              xpLevelUps.push(...result.levelUps);
            }
          }
        } else {
          state = { ...state, trackedQuestId: def.id };
        }
      }
    } else if (event.dialoguePhase === 'completion') {
      // Completion dialogue dismissed — apply rewards and complete
      const def = allQuestDefs.find(d => d.id === event.questId);
      if (def) {
        const result = completeQuest(state, def);
        state = result.state;
        if (result.completed) {
          questsCompleted.push(def.id);
          if (result.newPirate) newPirates.push(result.newPirate);
          if (result.newShip) newShips.push(result.newShip);
          xpGained += result.xpGained;
          xpLevelUps.push(...result.levelUps);
        }
      }
    }
  }

  // Step 3: Handle choice events
  if (event.type === 'choice_made') {
    state.choices = { ...state.choices, [event.choiceId]: event.optionId };
  }

  // Step 4: Check for newly triggerable quests
  // Run multiple passes since completing a dialogue quest or activating a quest
  // might trigger another quest immediately
  let changed = true;
  while (changed) {
    changed = false;
    for (const def of allQuestDefs) {
      if (isActiveOrCompleted(state, def.id, def)) continue;
      if (isAlreadyQueued(state, newInteractions, def.id)) continue;

      if (allTriggersMet(state, def)) {
        questsActivated.push(def.id);
        changed = true;

        if (def.activationDialogue) {
          // Quest giver appears — defer instance creation until dialogue is dismissed
          const dlg = def.activationDialogue;
          newInteractions.push({
            id: `quest_activate_${def.id}`,
            label: dlg.label ?? (dlg.speaker ? `Talk to ${dlg.speaker}` : def.title),
            speaker: dlg.speaker,
            questId: def.id,
            dialoguePhase: 'activation',
            dialogueLines: dlg.lines,
            choiceDef: def.choice,
          });
        } else {
          // No activation dialogue — create instance immediately
          const autoFlagTier = def.flagScaled ? getFlagTier(state.activeAreaFlag) : undefined;
          if (def.repeatable) {
            const existing = state.quests.find(q => q.id === def.id && q.status === 'completed');
            if (existing) {
              state.quests = state.quests.map(q =>
                q === existing
                  ? {
                      ...q,
                      status: 'active' as const,
                      stepsAtActivation: state.totalSteps,
                      battleWinsSinceActivation: 0,
                      activatedAt: new Date().toISOString(),
                      completedAt: undefined,
                      requiredFlagTier: autoFlagTier,
                    }
                  : q
              );
            } else {
              state.quests = [...state.quests, {
                id: def.id,
                status: 'active' as const,
                stepsAtActivation: state.totalSteps,
                battleWinsSinceActivation: 0,
                activatedAt: new Date().toISOString(),
                requiredFlagTier: autoFlagTier,
              }];
            }
          } else {
            state.quests = [...state.quests, {
              id: def.id,
              status: 'active' as const,
              stepsAtActivation: state.totalSteps,
              battleWinsSinceActivation: 0,
              activatedAt: new Date().toISOString(),
              requiredFlagTier: autoFlagTier,
            }];
          }

          // Add to quest log
          if (!def.hideFromLog) {
            const existingLog = state.questLog.find(q => q.id === def.id);
            if (existingLog && def.repeatable) {
              state.questLog = state.questLog.map(q =>
                q.id === def.id ? { ...q, status: 'active' as const } : q
              );
            } else if (!existingLog) {
              state.questLog = [...state.questLog, questDefToLogEntry(def)];
              newQuestTitles.push(def.title);
            }
          }

          // Auto-track or auto-complete
          if (def.objective.type === 'dialogue') {
            const result = completeQuest(state, def);
            state = result.state;
            if (result.completed) {
              questsCompleted.push(def.id);
              if (result.newPirate) newPirates.push(result.newPirate);
              if (result.newShip) newShips.push(result.newShip);
              xpGained += result.xpGained;
              xpLevelUps.push(...result.levelUps);
            }
          } else {
            state = { ...state, trackedQuestId: def.id };
          }
        }

        if (def.activationNotification) {
          notifications.push(def.activationNotification);
        } else if (!def.hideFromLog) {
          notifications.push({
            title: 'New Quest Available!',
            body: def.title,
          });
        }
      }
    }
  }

  // Step 5: Check active quests for objective completion
  for (const quest of state.quests) {
    if (quest.status !== 'active') continue;
    const def = allQuestDefs.find(d => d.id === quest.id);
    if (!def) continue;
    if (def.objective.type === 'dialogue') continue; // handled via dialogue dismiss

    if (isObjectiveMet(state, quest, def)) {
      // Mark as objective_complete so we don't re-trigger
      state.quests = state.quests.map(q =>
        q.id === quest.id ? { ...q, status: 'objective_complete' as const } : q
      );

      if (def.completionDialogue) {
        // Don't complete yet — queue completion dialogue
        if (!isAlreadyQueued(state, newInteractions, def.id)) {
          const cdlg = def.completionDialogue;
          newInteractions.push({
            id: `quest_complete_${def.id}`,
            label: cdlg.label ?? `Complete: ${def.title}`,
            speaker: cdlg.speaker,
            questId: def.id,
            dialoguePhase: 'completion',
            dialogueLines: cdlg.lines,
            choiceDef: def.completionChoice,
          });
        }
      } else {
        // No completion dialogue — auto-complete
        const result = completeQuest(state, def);
        state = result.state;
        if (result.completed) {
          questsCompleted.push(def.id);
          if (result.newPirate) newPirates.push(result.newPirate);
          if (result.newShip) newShips.push(result.newShip);
          xpGained += result.xpGained;
          xpLevelUps.push(...result.levelUps);
        }
      }

      if (def.completionNotification) {
        notifications.push(def.completionNotification);
      } else if (!def.hideFromLog) {
        notifications.push({
          title: 'Quest Ready to Turn In!',
          body: `${def.title} — objective complete!`,
        });
      }
    }
  }

  return { playerData: state, newInteractions, notifications, questsActivated, questsCompleted, newPirates, newShips, newQuestTitles, xpGained, xpLevelUps };
}

// ── Trigger Evaluation ──

function allTriggersMet(state: PlayerData, def: QuestDef): boolean {
  return def.triggers.every(trigger => {
    switch (trigger.type) {
      case 'game_start':
        return true;
      case 'quest_completed':
        return state.quests.some(q => q.id === trigger.questId && q.status === 'completed');
      case 'flag_set':
        return state.flags.includes(trigger.flag);
      case 'choice_made':
        return state.choices[trigger.choiceId] === trigger.optionId;
      case 'min_total_steps':
        return state.totalSteps >= trigger.steps;
    }
  });
}

// ── Objective Checking ──

function isObjectiveMet(state: PlayerData, quest: QuestInstance, def: QuestDef): boolean {
  // Flag-scaled quests require the player to have the qualifying flag equipped
  if (quest.requiredFlagTier && getFlagTier(state.activeAreaFlag) < quest.requiredFlagTier) {
    return false;
  }
  switch (def.objective.type) {
    case 'walk':
      return (state.totalSteps - quest.stepsAtActivation) >= def.objective.steps;
    case 'battle_win':
      return quest.battleWinsSinceActivation >= def.objective.count;
    case 'dialogue':
      return true;
    case 'ship_purchased':
      return state.ownedShips.includes(def.objective.shipId);
    case 'flag_purchased':
      return state.ownedFlags.includes(def.objective.flagId);
    case 'ships_owned':
      return (state.ownedShips.length - 1) >= def.objective.count;
  }
}

// ── Quest Completion ──

function completeQuest(
  state: PlayerData,
  def: QuestDef,
): { state: PlayerData; completed: boolean; newPirate: Pirate | null; newShip: ShipDef | null; xpGained: number; levelUps: LevelUpInfo[] } {
  const quest = state.quests.find(q => q.id === def.id);
  if (!quest || quest.status === 'completed') {
    return { state, completed: false, newPirate: null, newShip: null, xpGained: 0, levelUps: [] };
  }

  // Mark completed
  state = {
    ...state,
    quests: state.quests.map(q =>
      q.id === def.id && q.status !== 'completed'
        ? {
            ...q,
            status: 'completed' as const,
            completedAt: new Date().toISOString(),
            ...(def.repeatable ? {
              completionCount: (q.completionCount ?? 0) + 1,
              stepsAtCompletion: state.totalSteps,
            } : {}),
          }
        : q
    ),
  };

  // Update quest log
  state.questLog = state.questLog.map(q =>
    q.id === def.id ? { ...q, status: 'completed' as const } : q
  );

  // Resolve which reward to apply — completion choice overrides default reward if present
  const chosenReward: QuestRewardDef = (() => {
    if (def.completionChoice && def.rewardsByChoice) {
      const chosenOptionId = state.choices[def.completionChoice.id];
      if (chosenOptionId && def.rewardsByChoice[chosenOptionId]) {
        return def.rewardsByChoice[chosenOptionId];
      }
    }
    return def.reward;
  })();

  // Apply rewards
  let newPirate: Pirate | null = null;
  if (chosenReward.pirateId) {
    const pirate = STARTER_PIRATES.find(p => p.id === chosenReward.pirateId);
    if (pirate && !state.pirateCollection.some(p => p.id === pirate.id)) {
      newPirate = { ...pirate };
      state = {
        ...state,
        pirateCollection: [...state.pirateCollection, newPirate],
        activeCrew: state.activeCrew.length < 4
          ? [...state.activeCrew, pirate.id]
          : state.activeCrew,
      };
    }
  }

  let newShip: ShipDef | null = null;
  if (chosenReward.shipId) {
    const ship = SHIP_DEFS_BY_ID[chosenReward.shipId];
    if (ship && !state.ownedShips.includes(ship.id)) {
      newShip = ship;
      state = { ...state, ownedShips: [...state.ownedShips, ship.id] };
    }
  }
  if (chosenReward.monsterBucks) {
    state = {
      ...state,
      monsterBucks: state.monsterBucks + chosenReward.monsterBucks,
      lifetimeMBEarned: (state.lifetimeMBEarned ?? 0) + chosenReward.monsterBucks,
    };
  }
  let xpGained = 0;
  let levelUps: LevelUpInfo[] = [];
  if (chosenReward.xpPerPirate) {
    const xpAmount = chosenReward.xpPerPirate;
    const xpPirates = state.pirateCollection.map((p) => {
      if (state.activeCrew.includes(p.id)) {
        return { ...p, xp: p.xp + xpAmount };
      }
      return p;
    });
    const levelResult = checkLevelUps(xpPirates, state.activeCrew);
    xpGained = xpAmount;
    levelUps = levelResult.levelUps;
    state = { ...state, pirateCollection: levelResult.pirates };
  }

  // Set flags
  if (def.setsFlags) {
    const newFlags = def.setsFlags.filter(f => !state.flags.includes(f));
    if (newFlags.length > 0) {
      state = { ...state, flags: [...state.flags, ...newFlags] };
    }
  }

  // Clear tracked quest if it was the one that completed
  if (state.trackedQuestId === def.id) {
    state = { ...state, trackedQuestId: null };
  }

  return { state, completed: true, newPirate, newShip, xpGained, levelUps };
}

// ── Helpers ──

function isActiveOrCompleted(state: PlayerData, questId: string, questDef?: QuestDef): boolean {
  const instances = state.quests.filter(q => q.id === questId);
  if (instances.length === 0) return false;

  if (questDef?.repeatable) {
    // Block if there's a non-completed instance (active or objective_complete)
    if (instances.some(q => q.status !== 'completed')) return true;
    // Block if cooldown hasn't been met
    const latest = instances[instances.length - 1];
    const cooldown = questDef.repeatCooldownSteps ?? 0;
    if (latest.stepsAtCompletion !== undefined &&
        state.totalSteps - latest.stepsAtCompletion < cooldown) return true;
    return false; // allow re-activation
  }

  return true; // non-repeatable: any instance blocks
}

function isAlreadyQueued(
  state: PlayerData,
  newInteractions: PendingInteraction[],
  questId: string,
): boolean {
  return state.pendingInteractions.some(
    i => i.questId === questId
  ) || newInteractions.some(
    i => i.questId === questId
  );
}

function questDefToLogEntry(def: QuestDef): Quest {
  const objective = def.objective.type === 'walk'
    ? { type: 'walk' as const, target: def.objective.steps, current: 0 }
    : def.objective.type === 'battle_win'
    ? { type: 'battle_win' as const, target: def.objective.count, current: 0 }
    : def.objective.type === 'ship_purchased' || def.objective.type === 'flag_purchased'
    ? { type: 'purchase' as const, target: 1, current: 0 }
    : def.objective.type === 'ships_owned'
    ? { type: 'ship_count' as const, target: def.objective.count, current: 0 }
    : { type: 'walk' as const, target: 0, current: 0 }; // dialogue gets a dummy objective

  return {
    id: def.id,
    title: def.title,
    description: def.description,
    objective,
    reward: def.reward,
    giver: def.giver,
    story: def.story,
    status: 'active',
    chain: def.chain,
    chainTitle: def.chainTitle,
    isDaily: def.isDaily,
  };
}

// ── Quest Progress Computation (for display) ──

export function computeQuestProgress(
  state: PlayerData,
  allQuestDefs: QuestDef[],
): Quest[] {
  return state.questLog.map(logEntry => {
    const instance = state.quests.find(q => q.id === logEntry.id);
    const def = allQuestDefs.find(d => d.id === logEntry.id);

    // Add completionCount from instance
    let entry = instance?.completionCount
      ? { ...logEntry, completionCount: instance.completionCount }
      : logEntry;

    if (entry.status === 'completed') return entry;

    if (!instance || !def) return entry;

    if (def.objective.type === 'walk') {
      const walked = Math.max(0, state.totalSteps - instance.stepsAtActivation);
      return {
        ...entry,
        objective: {
          ...entry.objective,
          current: Math.min(walked, def.objective.steps),
        },
      };
    } else if (def.objective.type === 'battle_win') {
      return {
        ...entry,
        objective: {
          ...entry.objective,
          current: Math.min(instance.battleWinsSinceActivation, def.objective.count),
        },
      };
    } else if (def.objective.type === 'ship_purchased') {
      return {
        ...entry,
        objective: { type: 'purchase' as const, target: 1, current: state.ownedShips.includes(def.objective.shipId) ? 1 : 0 },
      };
    } else if (def.objective.type === 'flag_purchased') {
      return {
        ...entry,
        objective: { type: 'purchase' as const, target: 1, current: state.ownedFlags.includes(def.objective.flagId) ? 1 : 0 },
      };
    } else if (def.objective.type === 'ships_owned') {
      return {
        ...entry,
        objective: {
          type: 'ship_count' as const,
          target: def.objective.count,
          current: Math.min(state.ownedShips.length - 1, def.objective.count),
        },
      };
    }

    return entry;
  });
}

// ── Tracked Quest Display (for QuestTracker on HomeScreen) ──

export function getDisplayQuest(
  state: PlayerData,
  allQuestDefs: QuestDef[],
): Quest | null {
  if (!state.trackedQuestId) return null;

  const instance = state.quests.find(
    q => q.id === state.trackedQuestId && (q.status === 'active' || q.status === 'objective_complete')
  );
  if (!instance) return null;

  const def = allQuestDefs.find(d => d.id === instance.id);
  if (!def || def.objective.type === 'dialogue') return null;

  const logEntry = state.questLog.find(q => q.id === instance.id);
  if (!logEntry) return null;

  if (def.objective.type === 'walk') {
    const walked = Math.max(0, state.totalSteps - instance.stepsAtActivation);
    return {
      ...logEntry,
      objective: {
        ...logEntry.objective,
        current: Math.min(walked, def.objective.steps),
      },
    };
  } else if (def.objective.type === 'battle_win') {
    return {
      ...logEntry,
      objective: {
        ...logEntry.objective,
        current: Math.min(instance.battleWinsSinceActivation, def.objective.count),
      },
    };
  } else if (def.objective.type === 'ship_purchased') {
    return {
      ...logEntry,
      objective: { type: 'purchase' as const, target: 1, current: state.ownedShips.includes(def.objective.shipId) ? 1 : 0 },
    };
  } else if (def.objective.type === 'flag_purchased') {
    return {
      ...logEntry,
      objective: { type: 'purchase' as const, target: 1, current: state.ownedFlags.includes(def.objective.flagId) ? 1 : 0 },
    };
  } else if (def.objective.type === 'ships_owned') {
    return {
      ...logEntry,
      objective: { type: 'ship_count' as const, target: def.objective.count, current: Math.min(state.ownedShips.length - 1, def.objective.count) },
    };
  }

  return null;
}

// ── Battle Config (for UI) ──

export function getActiveBattleConfig(
  state: PlayerData,
  allQuestDefs: QuestDef[],
): { def: QuestDef; buttonLabel: string } | null {
  for (const instance of state.quests) {
    if (instance.status !== 'active') continue;
    const def = allQuestDefs.find(d => d.id === instance.id);
    if (def?.battleConfig?.forceBattleButton) {
      // Don't show battle button until activation dialogue has been dismissed
      const hasPendingActivation = state.pendingInteractions.some(
        i => i.questId === def.id && i.dialoguePhase === 'activation'
      );
      if (hasPendingActivation) continue;

      return {
        def,
        buttonLabel: def.battleConfig.buttonLabel || 'Battle!',
      };
    }
  }
  return null;
}
