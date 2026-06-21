import { Platform } from 'react-native';

if (Platform.OS !== 'web') {
  // Must import at top level for TaskManager.defineTask to work
  const TaskManager = require('expo-task-manager');
  const BackgroundFetch = require('expo-background-fetch');
  const { loadPlayerData } = require('../storage/playerStorage');
  const { getStepsSince } = require('./stepCounter');
  const { sendLocalNotification } = require('./notifications');
  const { generateNextEncounterThreshold } = require('./encounterService');

  const BACKGROUND_FETCH_TASK = 'ENCOUNTER_CHECK_TASK';

  TaskManager.defineTask(BACKGROUND_FETCH_TASK, async () => {
    try {
      const player = await loadPlayerData();
      if (!player || !player.flags.includes('encounters_enabled')) {
        return BackgroundFetch.BackgroundFetchResult.NoData;
      }

      const lastSaved = new Date(player.lastSavedAt);
      const bgSteps = await getStepsSince(lastSaved);
      if (bgSteps <= 0) {
        return BackgroundFetch.BackgroundFetchResult.NoData;
      }

      const projectedTotal = player.totalSteps + bgSteps;
      const stepsSinceLast = projectedTotal - player.lastEncounterStep;
      const threshold = player.nextEncounterThreshold || generateNextEncounterThreshold();

      if (stepsSinceLast >= threshold) {
        await sendLocalNotification(
          'Enemy Spotted!',
          'A hostile ship is approaching! Open the app to engage.'
        );
        return BackgroundFetch.BackgroundFetchResult.NewData;
      }

      return BackgroundFetch.BackgroundFetchResult.NoData;
    } catch (e) {
      console.error('[BackgroundTask] Error:', e);
      return BackgroundFetch.BackgroundFetchResult.Failed;
    }
  });

  var _registerBackgroundFetch = async () => {
    try {
      const BackgroundFetch = require('expo-background-fetch');
      await BackgroundFetch.registerTaskAsync(BACKGROUND_FETCH_TASK, {
        minimumInterval: 15 * 60, // 15 minutes
        stopOnTerminate: false,
        startOnBoot: true,
      });
    } catch (e) {
      console.log('[BackgroundTask] Registration failed:', e);
    }
  };
}

export async function registerBackgroundFetch() {
  if (Platform.OS === 'web') return;
  if (typeof _registerBackgroundFetch === 'function') {
    await _registerBackgroundFetch();
  }
}
