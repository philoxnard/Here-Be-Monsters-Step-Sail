import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  AppStateStatus,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useNavigation, useFocusEffect, useIsFocused } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../App';
import { PlayerData, PendingInteraction, GenericDialogueEntry } from '../types/player';
import { Pirate } from '../types/pirate';
import { DialogueLine } from '../types/questDef';
import { Quest } from '../types/quest';
import { DailyQuest } from '../types/dailyQuest';
import { QuestEvent } from '../types/questEvent';
import { ALL_QUEST_DEFS } from '../data/questRegistry';
import {
  processEvent,
  getDisplayQuest,
  computeQuestProgress,
  getActiveBattleConfig,
} from '../engine/questEngine';
import {
  getDefaultPlayerData,
  loadPlayerData,
  savePlayerData,
} from '../storage/playerStorage';
import {
  checkAndResetDailies,
  processDailySteps,
  processDailyBattleWin,
  DailyNotification,
} from '../data/dailyQuests';
import {
  isPedometerAvailable,
  requestPedometerPermission,
  subscribeToSteps,
  getStepsSince,
} from '../services/stepCounter';
import { convertStepsToMonsterBucks, convertStepsToXp } from '../services/resources';
import {
  checkForEncounter,
  checkForQuestGiver,
  generateWeakEnemyCrew,
  generateNextEncounterThreshold,
  generateNextQuestGiverThreshold,
  processCatchUpBattles,
  getActiveAreaFlag,
  CatchUpResult,
} from '../services/encounterService';
import { calculateRewards } from '../services/battleEngine';
import { checkLevelUps, LevelUpInfo } from '../services/leveling';
import TutorialDialogue from '../components/TutorialDialogue';
import NewPirateModal from '../components/NewPirateModal';
import NewShipModal from '../components/NewShipModal';
import { ShipDef } from '../types/ship';
import QuestTracker from '../components/QuestTracker';
import QuestChoice from '../components/QuestChoice';
import QuestLog from '../components/QuestLog';
import DevControls from '../components/DevControls';
import {
  requestNotificationPermission,
  sendLocalNotification,
} from '../services/notifications';
import { registerBackgroundFetch } from '../services/backgroundTask';
import CatchUpModal from '../components/CatchUpModal';

const DEV_MODE = true;

function dailyQuestToDisplayQuest(dq: DailyQuest): Quest {
  const tierIndex = dq.currentTier < dq.tiers.length ? dq.currentTier : dq.tiers.length - 1;
  const target = dq.tiers[tierIndex].target;
  const tierLabel = `Tier ${tierIndex + 1}/${dq.tiers.length}`;
  return {
    id: dq.id,
    title: `${dq.title} (${tierLabel})`,
    description: dq.description,
    objective: {
      type: dq.type === 'walk' ? 'walk' : 'battle_win',
      target,
      current: Math.min(dq.progress, target),
    },
    reward: { monsterBucks: dq.tiers[tierIndex].rewardMB },
    status: 'active',
    isDaily: true,
  };
}

export default function HomeScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [player, setPlayer] = useState<PlayerData | null>(null);
  const [sessionSteps, setSessionSteps] = useState(0);
  const [pedometerAvailable, setPedometerAvailable] = useState<boolean | null>(
    null
  );
  const playerRef = useRef<PlayerData | null>(null);
  const inBattleRef = useRef(false);
  const isFocused = useIsFocused();

  // Interaction & dialogue state
  const [showDialogue, setShowDialogue] = useState(false);
  const [dialogueSpeaker, setDialogueSpeaker] = useState<string | undefined>('');
  const [dialogueLines, setDialogueLines] = useState<DialogueLine[]>([]);
  const [activeInteraction, setActiveInteraction] = useState<PendingInteraction | null>(null);
  const [showQuestChoice, setShowQuestChoice] = useState(false);
  const [showQuestLog, setShowQuestLog] = useState(false);
  const [catchUpResult, setCatchUpResult] = useState<CatchUpResult | null>(null);
  const [showGenericDialogue, setShowGenericDialogue] = useState(false);
  const [activeGenericDialogue, setActiveGenericDialogue] = useState<GenericDialogueEntry | null>(null);
  const [newPirateQueue, setNewPirateQueue] = useState<Pirate[]>([]);
  const [newShipQueue, setNewShipQueue] = useState<ShipDef[]>([]);
  const [questBanner, setQuestBanner] = useState<string | null>(null);
  const questBannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const questBannerOpacity = useRef(new Animated.Value(0)).current;
  const questBannerTimerStarted = useRef(false);
  const [xpBanner, setXpBanner] = useState<{ amount: number; levelUps: LevelUpInfo[] } | null>(null);
  const [quickBattleResult, setQuickBattleResult] = useState<{ mb: number; xp: number; levelUps: LevelUpInfo[] } | null>(null);
  const xpBannerOpacity = useRef(new Animated.Value(0)).current;
  const xpBannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [dailyBannerQueue, setDailyBannerQueue] = useState<DailyNotification[]>([]);
  const [dailyBanner, setDailyBanner] = useState<DailyNotification | null>(null);
  const dailyBannerOpacity = useRef(new Animated.Value(0)).current;
  const dailyBannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep ref in sync
  useEffect(() => {
    playerRef.current = player;
  }, [player]);

  // Start the quest banner fade timer only after blocking overlays have closed.
  // This prevents the countdown from burning while a NewPirateModal / QuestChoice / etc.
  // is covering the bubble.
  useEffect(() => {
    if (!questBanner) {
      questBannerTimerStarted.current = false;
      return;
    }
    const overlayOpen =
      newPirateQueue.length > 0 ||
      newShipQueue.length > 0 ||
      showQuestChoice;
    if (overlayOpen || questBannerTimerStarted.current) return;

    questBannerTimerStarted.current = true;
    if (questBannerTimer.current) clearTimeout(questBannerTimer.current);
    questBannerTimer.current = setTimeout(() => {
      Animated.timing(questBannerOpacity, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }).start(() => setQuestBanner(null));
    }, 1500);
  }, [questBanner, newPirateQueue.length, newShipQueue.length, showQuestChoice]);

  // Pop and display daily quest tier notifications one at a time
  useEffect(() => {
    if (dailyBanner || dailyBannerQueue.length === 0) return;
    const [first, ...rest] = dailyBannerQueue;
    setDailyBannerQueue(rest);
    setDailyBanner(first);
    dailyBannerOpacity.setValue(1);
    if (dailyBannerTimer.current) clearTimeout(dailyBannerTimer.current);
    dailyBannerTimer.current = setTimeout(() => {
      Animated.timing(dailyBannerOpacity, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }).start(() => setDailyBanner(null));
    }, 3000);
  }, [dailyBanner, dailyBannerQueue]);

  // Pop pending generic dialogues when no quest dialogue is showing
  useEffect(() => {
    if (!player) return;
    if (showDialogue || showGenericDialogue) return;
    if (player.pendingGenericDialogues.length === 0) return;
    const [first, ...rest] = player.pendingGenericDialogues;
    setActiveGenericDialogue(first);
    setShowGenericDialogue(true);
    const updated = { ...player, pendingGenericDialogues: rest };
    setPlayer(updated);
    savePlayerData(updated);
  }, [player?.pendingGenericDialogues?.length, showDialogue, showGenericDialogue]);

  // ── Helpers ──

  function sendDailyNotifications(notifications: DailyNotification[]) {
    for (const notif of notifications) {
      sendLocalNotification(notif.title, notif.body);
    }
    if (notifications.length > 0) {
      setDailyBannerQueue(prev => [...prev, ...notifications]);
    }
  }

  // ── Engine wrapper ──

  function runEngine(data: PlayerData, event: QuestEvent): PlayerData {
    const result = processEvent(data, event, ALL_QUEST_DEFS);
    let updated = result.playerData;

    // Queue new interactions (deduplication handled by engine)
    for (const interaction of result.newInteractions) {
      if (!updated.pendingInteractions.some(i => i.id === interaction.id)) {
        updated = { ...updated, pendingInteractions: [...updated.pendingInteractions, interaction] };
      }
    }

    // Send notifications
    for (const notif of result.notifications) {
      sendLocalNotification(notif.title, notif.body);
    }

    // Queue newly awarded pirates for the congratulations modal
    if (result.newPirates.length > 0) {
      setNewPirateQueue(prev => [...prev, ...result.newPirates]);
    }
    if (result.newShips.length > 0) {
      setNewShipQueue(prev => [...prev, ...result.newShips]);
    }

    if (result.newQuestTitles.length > 0) {
      const label = result.newQuestTitles.length === 1
        ? result.newQuestTitles[0]
        : `${result.newQuestTitles[0]} (+${result.newQuestTitles.length - 1} more)`;
      if (questBannerTimer.current) clearTimeout(questBannerTimer.current);
      questBannerOpacity.setValue(1);
      questBannerTimerStarted.current = false;
      setQuestBanner(label);
    }

    if (result.xpGained > 0) {
      if (xpBannerTimer.current) clearTimeout(xpBannerTimer.current);
      xpBannerOpacity.setValue(1);
      setXpBanner({ amount: result.xpGained, levelUps: result.xpLevelUps });
      xpBannerTimer.current = setTimeout(() => {
        Animated.timing(xpBannerOpacity, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }).start(() => setXpBanner(null));
      }, 3000);
    }

    return updated;
  }

  // ── Load player data on mount ──

  useEffect(() => {
    (async () => {
      let data = await loadPlayerData();
      if (!data) {
        data = getDefaultPlayerData();
      }

      const permitted = await requestPedometerPermission();
      const available = permitted && await isPedometerAvailable();
      setPedometerAvailable(available);

      let backgroundSteps = 0;
      let walkingMB = 0;
      if (available) {
        try {
          const lastSaved = new Date(data.lastSavedAt);
          backgroundSteps = await getStepsSince(lastSaved);
        } catch (e) {
          console.warn('[HomeScreen] Could not read step count (permission denied?):', e);
        }
        if (backgroundSteps > 0) {
          data = { ...data, totalSteps: data.totalSteps + backgroundSteps };
          const mbBefore = data.monsterBucks;
          data = convertStepsToMonsterBucks(data);
          data = convertStepsToXp(data);
          walkingMB = data.monsterBucks - mbBefore;
          if (walkingMB > 0) {
            data = { ...data, lifetimeMBEarned: data.lifetimeMBEarned + walkingMB };
          }
        }
      }

      data = { ...data, lastSessionStart: new Date().toISOString() };

      // Process pending battle result from BattleScreen
      if (data.pendingBattleResult) {
        const wasWin = data.pendingBattleResult === 'win';
        const event: QuestEvent = wasWin
          ? { type: 'battle_won' }
          : { type: 'battle_lost' };
        data = { ...data, pendingBattleResult: null };
        data = runEngine(data, event);
        if (wasWin) {
          const dbResult = processDailyBattleWin(data);
          data = dbResult.player;
          sendDailyNotifications(dbResult.notifications);
        }
      }

      // Run game_start to trigger initial quests
      data = runEngine(data, { type: 'game_start' });

      // Also run steps_updated in case walk quests need checking
      data = runEngine(data, { type: 'steps_updated', totalSteps: data.totalSteps });

      // Check and reset daily quests if needed
      const dailyResult = checkAndResetDailies(data);
      data = dailyResult.player;
      sendDailyNotifications(dailyResult.notifications);

      // Update daily step progress
      const dsResult = processDailySteps(data);
      data = dsResult.player;
      sendDailyNotifications(dsResult.notifications);

      // Process catch-up battles from background steps
      if (backgroundSteps > 0) {
        if (!data.pendingEncounter) {
          const catchUp = processCatchUpBattles(data, backgroundSteps);
          data = catchUp.player;
          setCatchUpResult({ ...catchUp, walkingMB });
        } else {
          // No encounters to catch up, but still show walking summary
          setCatchUpResult({
            player: data, backgroundSteps, walkingMB, autoWins: 0, totalMB: 0, totalXP: 0,
          });
        }

        // Check if a quest giver spawned during background walking
        const questGiverInteraction = checkForQuestGiver(data, ALL_QUEST_DEFS);
        if (questGiverInteraction) {
          data = {
            ...data,
            pendingInteractions: [...data.pendingInteractions, questGiverInteraction],
            lastQuestGiverStep: data.totalSteps,
            nextQuestGiverThreshold: generateNextQuestGiverThreshold(),
          };
          sendLocalNotification(
            'A stranger approaches!',
            questGiverInteraction.speaker
              ? `${questGiverInteraction.speaker} wants to talk.`
              : 'Someone wants to talk.'
          );
        }
      }

      setPlayer(data);
      await savePlayerData(data);

      await requestNotificationPermission();
      await registerBackgroundFetch();
    })();
  }, []);

  // Subscribe to live step updates
  useEffect(() => {
    if (!pedometerAvailable || !player) return;

    const unsubscribe = subscribeToSteps((delta) => {
      setSessionSteps((prev) => prev + delta);
      setPlayer((prev) => {
        if (!prev) return prev;
        const updated = {
          ...prev,
          totalSteps: prev.totalSteps + delta,
        };
        const afterConvert = convertStepsToXp(convertStepsToMonsterBucks(updated));
        const mbGained = afterConvert.monsterBucks - prev.monsterBucks;
        if (mbGained > 0) {
          return { ...afterConvert, lifetimeMBEarned: afterConvert.lifetimeMBEarned + mbGained };
        }
        return afterConvert;
      });
    });

    return unsubscribe;
  }, [pedometerAvailable, player !== null]);

  // Check quest progress and encounters on step changes
  useEffect(() => {
    if (!player) return;
    // Don't save while another screen is in focus — their saves take precedence
    if (!isFocused) return;

    // Run engine for step-based quest triggers/progress
    const result = processEvent(player, { type: 'steps_updated', totalSteps: player.totalSteps }, ALL_QUEST_DEFS);
    const hasChanges = result.newInteractions.length > 0 ||
      result.questsActivated.length > 0 ||
      result.questsCompleted.length > 0;

    if (hasChanges) {
      let updated = result.playerData;
      for (const interaction of result.newInteractions) {
        if (!updated.pendingInteractions.some(i => i.id === interaction.id)) {
          updated = { ...updated, pendingInteractions: [...updated.pendingInteractions, interaction] };
        }
      }
      for (const notif of result.notifications) {
        sendLocalNotification(notif.title, notif.body);
      }
      const dsResult = processDailySteps(updated);
      updated = dsResult.player;
      sendDailyNotifications(dsResult.notifications);
      setPlayer(updated);
      savePlayerData(updated);
      checkEncounters(updated);
      checkQuestGivers(updated);
    } else {
      // Still update daily step progress even if quest engine had no changes
      const dsResult = processDailySteps(player);
      let dsPlayer = dsResult.player;
      if (dsPlayer !== player) {
        sendDailyNotifications(dsResult.notifications);
        setPlayer(dsPlayer);
        savePlayerData(dsPlayer);
      }
      checkEncounters(dsPlayer);
      checkQuestGivers(dsPlayer);
    }
  }, [player?.totalSteps]);

  // Reload on focus (returning from battle)
  useFocusEffect(
    React.useCallback(() => {
      inBattleRef.current = false;
      (async () => {
        let data = await loadPlayerData();
        if (data) {
          // Process pending battle result
          if (data.pendingBattleResult) {
            const wasWin = data.pendingBattleResult === 'win';
            const event: QuestEvent = wasWin
              ? { type: 'battle_won' }
              : { type: 'battle_lost' };
            data = { ...data, pendingBattleResult: null };
            data = runEngine(data, event);
            if (wasWin) {
              const dbResult = processDailyBattleWin(data);
              data = dbResult.player;
              sendDailyNotifications(dbResult.notifications);
            }
            await savePlayerData(data);
          }
          // Check daily quest reset on focus
          const dailyResult = checkAndResetDailies(data);
          data = dailyResult.player;
          sendDailyNotifications(dailyResult.notifications);
          const dsResult = processDailySteps(data);
          data = dsResult.player;
          sendDailyNotifications(dsResult.notifications);
          setPlayer(data);
        }
      })();
    }, [])
  );

  // Save on app background
  useEffect(() => {
    const handleAppStateChange = async (nextState: AppStateStatus) => {
      if (nextState === 'background' || nextState === 'inactive') {
        if (playerRef.current && !inBattleRef.current) await savePlayerData(playerRef.current);
      } else if (nextState === 'active' && playerRef.current) {
        const lastSaved = new Date(playerRef.current.lastSavedAt);
        const available = await isPedometerAvailable();
        if (available) {
          const bgSteps = await getStepsSince(lastSaved);
          if (bgSteps > 0) {
            let updated = {
              ...playerRef.current,
              totalSteps: playerRef.current.totalSteps + bgSteps,
            };
            const mbBefore = updated.monsterBucks;
            updated = convertStepsToMonsterBucks(updated);
            updated = convertStepsToXp(updated);
            const wMB = updated.monsterBucks - mbBefore;
            if (wMB > 0) {
              updated = { ...updated, lifetimeMBEarned: updated.lifetimeMBEarned + wMB };
            }

            if (!updated.pendingEncounter) {
              const catchUp = processCatchUpBattles(updated, bgSteps);
              updated = catchUp.player;
              setCatchUpResult({ ...catchUp, walkingMB: wMB });
            } else {
              setCatchUpResult({
                player: updated, backgroundSteps: bgSteps, walkingMB: wMB,
                autoWins: 0, totalMB: 0, totalXP: 0,
              });
            }

            // Check if a quest giver spawned during background walking
            const questGiverInteraction = checkForQuestGiver(updated, ALL_QUEST_DEFS);
            if (questGiverInteraction) {
              updated = {
                ...updated,
                pendingInteractions: [...updated.pendingInteractions, questGiverInteraction],
                lastQuestGiverStep: updated.totalSteps,
                nextQuestGiverThreshold: generateNextQuestGiverThreshold(),
              };
              sendLocalNotification(
                'A stranger approaches!',
                questGiverInteraction.speaker
                  ? `${questGiverInteraction.speaker} wants to talk.`
                  : 'Someone wants to talk.'
              );
            }

            setPlayer(updated);
            savePlayerData(updated);
          }
        }
      }
    };
    const sub = AppState.addEventListener('change', handleAppStateChange);
    return () => sub.remove();
  }, []);

  // Auto-save (only while HomeScreen is focused)
  useEffect(() => {
    const interval = setInterval(() => {
      if (playerRef.current && !inBattleRef.current && isFocused) savePlayerData(playerRef.current);
    }, 30000);
    return () => clearInterval(interval);
  }, [isFocused]);

  // ── Interaction handlers ──

  function handleInteractionPress(interaction: PendingInteraction) {
    // When the player taps an activation NPC, reset the quest giver step timer
    // so that steps walked while the NPC was ignored don't count toward the next spawn.
    if (interaction.dialoguePhase === 'activation' && player) {
      const timerReset = { ...player, lastQuestGiverStep: player.totalSteps };
      setPlayer(timerReset);
      savePlayerData(timerReset);
    }
    setDialogueSpeaker(interaction.speaker);
    setDialogueLines(interaction.dialogueLines);
    setActiveInteraction(interaction);
    setShowDialogue(true);
  }

  function handleDialogueComplete() {
    setShowDialogue(false);
    if (!activeInteraction || !player) return;

    // Remove the interaction from the queue
    let updated: PlayerData = {
      ...player,
      pendingInteractions: player.pendingInteractions.filter(
        i => i.id !== activeInteraction.id
      ),
    };

    // If the interaction has a choice, show the choice UI
    // Keep activeInteraction alive so handleQuestChoice can read choiceDef/questId
    if (activeInteraction.choiceDef) {
      setPlayer(updated);
      savePlayerData(updated);
      setShowQuestChoice(true);
      return;
    }

    // Run engine with dialogue_dismissed event
    updated = runEngine(updated, {
      type: 'dialogue_dismissed',
      questId: activeInteraction.questId,
      dialoguePhase: activeInteraction.dialoguePhase,
    });

    // Check if dailies were just unlocked
    const dailyResult = checkAndResetDailies(updated);
    updated = dailyResult.player;
    sendDailyNotifications(dailyResult.notifications);
    if (dailyResult.isFirstTime) {
      const dsResult = processDailySteps(updated);
      updated = dsResult.player;
      sendDailyNotifications(dsResult.notifications);
    }

    setActiveInteraction(null);
    setPlayer(updated);
    savePlayerData(updated);
  }

  function handleQuestChoice(optionId: string) {
    if (!player || !activeInteraction?.choiceDef) return;
    setShowQuestChoice(false);

    const choiceDef = activeInteraction.choiceDef;

    // Order matters:
    // - Activation choice: dismiss first (creates quest instance), then record choice
    //   (so follow-up quests trigger via choice_made after the instance exists)
    // - Completion choice: record choice first (so completeQuest can read it), then dismiss
    let updated: PlayerData;
    if (activeInteraction.dialoguePhase === 'completion') {
      updated = runEngine(player, {
        type: 'choice_made',
        choiceId: choiceDef.id,
        optionId,
      });
      updated = runEngine(updated, {
        type: 'dialogue_dismissed',
        questId: activeInteraction.questId,
        dialoguePhase: 'completion',
      });
    } else {
      updated = runEngine(player, {
        type: 'dialogue_dismissed',
        questId: activeInteraction.questId,
        dialoguePhase: activeInteraction.dialoguePhase,
      });
      updated = runEngine(updated, {
        type: 'choice_made',
        choiceId: choiceDef.id,
        optionId,
      });
    }

    // Check if dailies were just unlocked
    const dailyResult = checkAndResetDailies(updated);
    updated = dailyResult.player;
    sendDailyNotifications(dailyResult.notifications);
    if (dailyResult.isFirstTime) {
      const dsResult = processDailySteps(updated);
      updated = dsResult.player;
      sendDailyNotifications(dsResult.notifications);
    }

    setActiveInteraction(null);
    setPlayer(updated);
    savePlayerData(updated);
  }

  function checkEncounters(data: PlayerData) {
    if (!data.flags.includes('encounters_enabled')) return;
    if (data.pendingEncounter) return;

    const encounter = checkForEncounter(data);
    if (encounter) {
      const updated = {
        ...data,
        pendingEncounter: encounter,
        lastEncounterStep: data.totalSteps,
        nextEncounterThreshold: generateNextEncounterThreshold(),
      };
      setPlayer(updated);
      savePlayerData(updated);
      sendLocalNotification(
        'Enemy Spotted!',
        'A hostile ship is approaching! Open the app to engage.'
      );
    }
  }

  function checkQuestGivers(data: PlayerData) {
    const interaction = checkForQuestGiver(data, ALL_QUEST_DEFS);
    if (interaction) {
      const updated = {
        ...data,
        pendingInteractions: [...data.pendingInteractions, interaction],
        lastQuestGiverStep: data.totalSteps,
        nextQuestGiverThreshold: generateNextQuestGiverThreshold(),
      };
      setPlayer(updated);
      savePlayerData(updated);
      sendLocalNotification(
        'A stranger approaches!',
        interaction.speaker ? `${interaction.speaker} wants to talk.` : 'Someone wants to talk.'
      );
    }
  }

  function handleTrackQuest(questId: string | null) {
    if (!player) return;
    const updated = { ...player, trackedQuestId: questId };
    setPlayer(updated);
    savePlayerData(updated);
  }

  function handleBattlePress() {
    if (!player) return;

    inBattleRef.current = true;

    const battleConfig = getActiveBattleConfig(player, ALL_QUEST_DEFS);
    if (battleConfig) {
      const enemyCrew = generateWeakEnemyCrew(player.activeCrew.length);
      navigation.navigate('Battle', {
        enemyCrew,
        enemyShipId: 'tutorial_dinghy',
        isTutorial: true,
      });
    } else if (player.pendingEncounter) {
      navigation.navigate('Battle', {
        enemyCrew: player.pendingEncounter.enemyCrew,
        enemyShipId: player.pendingEncounter.enemyShipId,
        enemyShipDef: player.pendingEncounter.enemyShipDef,
      });
    }
  }

  function handleQuickBattle() {
    if (!player) return;

    const flagDef = getActiveAreaFlag(player);
    const quickBattleLevel = Math.floor((flagDef.minLevel + flagDef.maxLevel) / 2);
    const rewards = calculateRewards(true, quickBattleLevel);
    const halfBucks = Math.floor(rewards.monsterBucks / 2);
    const halfXp = Math.floor(rewards.xpPerPirate / 2);

    const xpPirates = player.pirateCollection.map((p) => {
      if (player.activeCrew.includes(p.id)) {
        return { ...p, xp: p.xp + halfXp };
      }
      return p;
    });

    const levelResult = checkLevelUps(xpPirates, player.activeCrew);

    let updated: PlayerData = {
      ...player,
      monsterBucks: player.monsterBucks + halfBucks,
      pirateCollection: levelResult.pirates,
      pendingEncounter: null,
      pendingBattleResult: 'win',
      totalBattleWins: player.totalBattleWins + 1,
      lifetimeMBEarned: player.lifetimeMBEarned + halfBucks,
    };

    // Process the battle win through the engine
    updated = { ...updated, pendingBattleResult: null };
    updated = runEngine(updated, { type: 'battle_won' });
    const dbResult = processDailyBattleWin(updated);
    updated = dbResult.player;
    sendDailyNotifications(dbResult.notifications);

    setPlayer(updated);
    savePlayerData(updated);
    setQuickBattleResult({ mb: halfBucks, xp: halfXp, levelUps: levelResult.levelUps });
  }

  function handleSimulateSteps(count: number) {
    setPlayer((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, totalSteps: prev.totalSteps + count };
      const afterConvert = convertStepsToXp(convertStepsToMonsterBucks(updated));
      const mbGained = afterConvert.monsterBucks - prev.monsterBucks;
      if (mbGained > 0) {
        return { ...afterConvert, lifetimeMBEarned: afterConvert.lifetimeMBEarned + mbGained };
      }
      return afterConvert;
    });
  }

  function handleSimulateAway(steps: number) {
    if (!player) return;
    // Add the steps first, then run catch-up as if they happened in the background
    let updated = { ...player, totalSteps: player.totalSteps + steps };
    const mbBefore = updated.monsterBucks;
    updated = convertStepsToMonsterBucks(updated);
    updated = convertStepsToXp(updated);
    const wMB = updated.monsterBucks - mbBefore;
    if (wMB > 0) {
      updated = { ...updated, lifetimeMBEarned: updated.lifetimeMBEarned + wMB };
    }

    const catchUp = processCatchUpBattles(updated, steps);
    updated = catchUp.player;
    setCatchUpResult({ ...catchUp, walkingMB: wMB });
    setPlayer(updated);
    savePlayerData(updated);
  }

  async function handleResetData() {
    const fresh = getDefaultPlayerData();
    const initialized = runEngine(fresh, { type: 'game_start' });
    setPlayer(initialized);
    setSessionSteps(0);
    await savePlayerData(initialized);
  }

  if (!player) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading...</Text>
        <StatusBar style="light" />
      </View>
    );
  }

  // Compute display data from engine
  const engineDisplayQuest = getDisplayQuest(player, ALL_QUEST_DEFS);
  const displayQuestLog = computeQuestProgress(player, ALL_QUEST_DEFS);

  // Check if tracked quest is a daily quest
  const trackedDaily = player.dailyQuests.find(
    q => q.id === player.trackedQuestId && !q.completed
  );
  const displayQuest: Quest | null = trackedDaily
    ? dailyQuestToDisplayQuest(trackedDaily)
    : engineDisplayQuest;

  // Battle button logic
  const activeBattleConfig = getActiveBattleConfig(player, ALL_QUEST_DEFS);
  const showBattleButton =
    !!activeBattleConfig ||
    (player.flags.includes('encounters_enabled') && !!player.pendingEncounter);

  const battleButtonLabel = activeBattleConfig
    ? activeBattleConfig.buttonLabel
    : player.pendingEncounter
    ? 'Enemy Approaching!'
    : 'Battle!';

  const canQuickBattle =
    player.flags.includes('encounters_enabled') && !!player.pendingEncounter;

  // Get active choice def for QuestChoice modal
  const activeChoiceDef = activeInteraction?.choiceDef;

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      <View style={styles.topBar}>
        <TouchableOpacity style={styles.profileButton} onPress={() => navigation.navigate('Profile')}>
          <Text style={styles.profileButtonText}>&#x2693;</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Pirate Walking Game</Text>
        <View style={styles.profileButton} />
      </View>

      <View style={styles.statsContainer}>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Today</Text>
          <Text style={styles.statValue}>
            {(player.totalSteps - player.dailyStepsAtStart).toLocaleString()}
          </Text>
        </View>

        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Monster Bucks</Text>
          <Text style={[styles.statValue, styles.goldText]}>
            {player.monsterBucks.toLocaleString()}
          </Text>
        </View>
      </View>

      {/* Active quest tracker */}
      {displayQuest && (
        <View style={styles.questContainer}>
          <QuestTracker quest={displayQuest} />
        </View>
      )}

      {/* Pending interactions — show only the first; rest surface after each dismissal */}
      {player.pendingInteractions.length > 0 && (() => {
        const interaction = player.pendingInteractions[0];
        const isCompletion = interaction.dialoguePhase === 'completion';
        return (
          <View style={styles.interactionsContainer}>
            <TouchableOpacity
              style={[
                styles.interactionButton,
                isCompletion && styles.interactionButtonCompletion,
              ]}
              onPress={() => handleInteractionPress(interaction)}
            >
              <Text style={[
                styles.interactionText,
                isCompletion && styles.interactionTextCompletion,
              ]}>
                {interaction.label}
              </Text>
              {player.pendingInteractions.length > 1 && (
                <Text style={[
                  styles.interactionQueue,
                  isCompletion && styles.interactionQueueCompletion,
                ]}>
                  +{player.pendingInteractions.length - 1} more
                </Text>
              )}
            </TouchableOpacity>
          </View>
        );
      })()}

      {/* Battle buttons */}
      {showBattleButton && (
        <View style={styles.battleRow}>
          <TouchableOpacity
            style={[
              styles.battleButton,
              player.pendingEncounter && styles.battleButtonAlert,
            ]}
            onPress={handleBattlePress}
          >
            <Text style={styles.battleButtonText}>{battleButtonLabel}</Text>
          </TouchableOpacity>
          {canQuickBattle && (
            <TouchableOpacity
              style={styles.quickBattleButton}
              onPress={handleQuickBattle}
            >
              <Text style={styles.quickBattleText}>Quick</Text>
              <Text style={styles.quickBattleSubtext}>Half rewards</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Menu buttons */}
      {/* XP earned banner — auto-fades after 3s */}
      {xpBanner && (
        <Animated.View style={[styles.xpBanner, { opacity: xpBannerOpacity }]} pointerEvents="none">
          <Text style={styles.xpBannerAmount}>+{xpBanner.amount} XP</Text>
          {xpBanner.levelUps.map((lu) => (
            <Text key={lu.pirateId} style={styles.xpBannerLevelUp}>
              {lu.pirateName} ★ Lv {lu.oldLevel} → {lu.newLevel}
            </Text>
          ))}
        </Animated.View>
      )}

      <View style={styles.menuRow}>
        <TouchableOpacity style={styles.menuButton} onPress={() => navigation.navigate('Crew')}>
          <Text style={styles.menuButtonText}>Inspect Crew</Text>
        </TouchableOpacity>
        <View style={styles.questLogButtonWrapper}>
          {questBanner && (
            <Animated.View style={[styles.questBubble, { opacity: questBannerOpacity }]}>
              <Text style={styles.questBubbleLabel}>NEW QUEST</Text>
              <Text style={styles.questBubbleTitle} numberOfLines={1}>{questBanner}</Text>
            </Animated.View>
          )}
          <TouchableOpacity
            style={styles.menuButton}
            onPress={() => {
              if (questBannerTimer.current) clearTimeout(questBannerTimer.current);
              setQuestBanner(null);
              questBannerOpacity.setValue(0);
              setShowQuestLog(true);
            }}
          >
            <Text style={styles.menuButtonText}>Quest Log</Text>
          </TouchableOpacity>
        </View>
      </View>
      <View style={styles.menuRow}>
        <TouchableOpacity style={styles.menuButton} onPress={() => navigation.navigate('Collection')}>
          <Text style={styles.menuButtonText}>Collection</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.menuButton} onPress={() => {}}>
          <Text style={styles.menuButtonText}>Inventory</Text>
        </TouchableOpacity>
      </View>
      {player.flags.includes('encounters_enabled') && (
        <View style={styles.menuRow}>
          <TouchableOpacity
            style={styles.menuButton}
            onPress={() => navigation.navigate('Shop')}
          >
            <Text style={styles.menuButtonText}>Harbour Shop</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.sessionInfo}>
        <Text style={styles.sessionText}>
          Steps this session: {sessionSteps}
        </Text>
        {pedometerAvailable === false && (
          <Text style={styles.warningText}>
            Pedometer not available on this device
          </Text>
        )}
      </View>

      {/* Daily quest tier completion banner */}
      {dailyBanner && (
        <Animated.View style={[styles.dailyBanner, { opacity: dailyBannerOpacity }]} pointerEvents="none">
          <Text style={styles.dailyBannerLabel}>DAILY QUEST</Text>
          <Text style={styles.dailyBannerTitle}>{dailyBanner.title}</Text>
          <Text style={styles.dailyBannerReward}>{dailyBanner.body}</Text>
        </Animated.View>
      )}

      {/* Tutorial dialogue modal */}
      <TutorialDialogue
        visible={showDialogue}
        defaultSpeaker={dialogueSpeaker}
        lines={dialogueLines}
        onComplete={handleDialogueComplete}
      />

      {/* Generic dialogue modal (flag expiry, tips, etc.) */}
      <TutorialDialogue
        visible={showGenericDialogue}
        defaultSpeaker={activeGenericDialogue?.speaker}
        lines={activeGenericDialogue?.lines ?? []}
        onComplete={() => {
          setShowGenericDialogue(false);
          setActiveGenericDialogue(null);
        }}
      />

      {/* New pirate congratulations modal — shows one at a time, queued */}
      {newPirateQueue.length > 0 && (
        <NewPirateModal
          pirate={newPirateQueue[0]}
          onDismiss={() => setNewPirateQueue(prev => prev.slice(1))}
        />
      )}

      {/* New ship congratulations modal — queued after pirate modals */}
      {newPirateQueue.length === 0 && newShipQueue.length > 0 && (
        <NewShipModal
          ship={newShipQueue[0]}
          onDismiss={() => setNewShipQueue(prev => prev.slice(1))}
        />
      )}

      {/* Quest choice modal */}
      {activeChoiceDef && (
        <QuestChoice
          visible={showQuestChoice}
          choiceDef={activeChoiceDef}
          onChoose={handleQuestChoice}
        />
      )}

      {/* Catch-up modal */}
      <CatchUpModal
        visible={!!catchUpResult}
        backgroundSteps={catchUpResult?.backgroundSteps ?? 0}
        walkingMB={catchUpResult?.walkingMB ?? 0}
        autoWins={catchUpResult?.autoWins ?? 0}
        totalMB={catchUpResult?.totalMB ?? 0}
        totalXP={catchUpResult?.totalXP ?? 0}
        hasPendingEncounter={!!player.pendingEncounter}
        onCollect={() => setCatchUpResult(null)}
      />

      {/* Quick battle result overlay */}
      {quickBattleResult && (
        <View style={styles.quickResultOverlay}>
          <View style={styles.quickResultCard}>
            <Text style={styles.quickResultTitle}>Quick Battle!</Text>
            <View style={styles.quickResultRow}>
              <Text style={styles.quickResultLabel}>Monster Bucks</Text>
              <Text style={styles.quickResultValue}>+{quickBattleResult.mb.toLocaleString()} MB</Text>
            </View>
            <View style={styles.quickResultRow}>
              <Text style={styles.quickResultLabel}>XP per crew member</Text>
              <Text style={styles.quickResultValue}>+{quickBattleResult.xp} XP</Text>
            </View>
            {quickBattleResult.levelUps.map((lu) => (
              <Text key={lu.pirateId} style={styles.quickResultLevelUp}>
                {lu.pirateName} levelled up! {lu.oldLevel} → {lu.newLevel}
              </Text>
            ))}
            <TouchableOpacity
              style={styles.quickResultDismiss}
              onPress={() => setQuickBattleResult(null)}
            >
              <Text style={styles.quickResultDismissText}>Collect</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Quest log modal */}
      <QuestLog
        visible={showQuestLog}
        quests={displayQuestLog}
        dailyQuests={player.dailyQuests}
        trackedQuestId={player.trackedQuestId}
        onTrack={handleTrackQuest}
        onClose={() => setShowQuestLog(false)}
      />

      {/* Dev controls - only in development */}
      {DEV_MODE && (
        <DevControls
          onSimulateSteps={handleSimulateSteps}
          onSimulateAway={handleSimulateAway}
          onResetData={handleResetData}
          totalSteps={player.totalSteps}
          questInfo={`Quests: ${player.quests.filter(q => q.status === 'active').length} active | Flags: ${player.flags.join(', ') || 'none'}`}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  loadingText: {
    color: '#e0e0e0',
    fontSize: 18,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginBottom: 20,
  },
  profileButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#16213e',
    borderWidth: 2,
    borderColor: '#d4af37',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileButtonText: {
    fontSize: 20,
    color: '#d4af37',
  },
  title: {
    flex: 1,
    fontSize: 24,
    fontWeight: 'bold',
    color: '#d4af37',
    textAlign: 'center',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    width: '100%',
  },
  statBox: {
    backgroundColor: '#16213e',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    minWidth: 100,
    borderWidth: 1,
    borderColor: '#0f3460',
  },
  statLabel: {
    color: '#a0a0a0',
    fontSize: 14,
    marginBottom: 8,
  },
  statValue: {
    color: '#e0e0e0',
    fontSize: 24,
    fontWeight: 'bold',
  },
  goldText: {
    color: '#d4af37',
  },
  questContainer: {
    width: '100%',
    marginTop: 16,
  },
  interactionsContainer: {
    width: '100%',
    gap: 8,
    marginTop: 16,
  },
  interactionButton: {
    backgroundColor: '#0f3460',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#d4af37',
    alignItems: 'center',
  },
  interactionText: {
    color: '#d4af37',
    fontSize: 16,
    fontWeight: 'bold',
  },
  interactionButtonCompletion: {
    backgroundColor: '#0d2a18',
    borderColor: '#2ecc71',
  },
  interactionTextCompletion: {
    color: '#2ecc71',
  },
  interactionQueue: {
    color: '#a08820',
    fontSize: 11,
    marginTop: 2,
  },
  interactionQueueCompletion: {
    color: '#1a8a4a',
  },
  questLogButtonWrapper: {
    flex: 1,
    position: 'relative',
  },
  questBubble: {
    position: 'absolute',
    bottom: 46,
    left: 0,
    right: 0,
    backgroundColor: '#0d2a18',
    borderWidth: 1,
    borderColor: '#2ecc71',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    alignItems: 'center',
    zIndex: 20,
  },
  questBubbleLabel: {
    color: '#2ecc71',
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 1.5,
  },
  questBubbleTitle: {
    color: '#e0e0e0',
    fontSize: 13,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  battleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 20,
    width: '100%',
  },
  battleButton: {
    backgroundColor: '#c0392b',
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 12,
  },
  battleButtonAlert: {
    backgroundColor: '#e74c3c',
  },
  battleButtonText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  quickBattleButton: {
    backgroundColor: '#1a3a4a',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2a5a6b',
  },
  quickBattleText: {
    color: '#e0e0e0',
    fontSize: 16,
    fontWeight: 'bold',
  },
  quickBattleSubtext: {
    color: '#888',
    fontSize: 10,
  },
  menuRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
    width: '100%',
  },
  menuButton: {
    flex: 1,
    backgroundColor: '#16213e',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#0f3460',
  },
  menuButtonText: {
    color: '#e0e0e0',
    fontSize: 15,
    fontWeight: 'bold',
  },
  sessionInfo: {
    marginTop: 20,
    alignItems: 'center',
  },
  sessionText: {
    color: '#a0a0a0',
    fontSize: 14,
  },
  warningText: {
    color: '#e74c3c',
    fontSize: 12,
    marginTop: 8,
  },
  quickResultOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  quickResultCard: {
    backgroundColor: '#16213e',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    borderWidth: 2,
    borderColor: '#d4af37',
    alignItems: 'center',
  },
  quickResultTitle: {
    color: '#d4af37',
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  quickResultRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 8,
  },
  quickResultLabel: {
    color: '#a0a0a0',
    fontSize: 15,
  },
  quickResultValue: {
    color: '#e0e0e0',
    fontSize: 15,
    fontWeight: 'bold',
  },
  quickResultLevelUp: {
    color: '#2ecc71',
    fontSize: 14,
    fontWeight: 'bold',
    marginTop: 6,
  },
  quickResultDismiss: {
    backgroundColor: '#d4af37',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 40,
    marginTop: 20,
  },
  quickResultDismissText: {
    color: '#1a1a2e',
    fontSize: 16,
    fontWeight: 'bold',
  },
  dailyBanner: {
    position: 'absolute',
    top: 60,
    left: 20,
    right: 20,
    backgroundColor: '#0d2a18',
    borderWidth: 2,
    borderColor: '#2ecc71',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    zIndex: 50,
  },
  dailyBannerLabel: {
    color: '#2ecc71',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1.5,
    marginBottom: 2,
  },
  dailyBannerTitle: {
    color: '#e0e0e0',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  dailyBannerReward: {
    color: '#d4af37',
    fontSize: 14,
    fontWeight: 'bold',
    marginTop: 2,
  },
  xpBanner: {
    width: '100%',
    backgroundColor: '#0d2040',
    borderWidth: 1,
    borderColor: '#3a7ad4',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginBottom: 8,
    alignItems: 'center',
  },
  xpBannerAmount: {
    color: '#a0c8ff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  xpBannerLevelUp: {
    color: '#2ecc71',
    fontSize: 13,
    fontWeight: 'bold',
    marginTop: 2,
  },
});
