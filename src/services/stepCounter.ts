import { Pedometer } from 'expo-sensors';
import { Subscription } from 'expo-sensors/build/Pedometer';

export type StepCallback = (steps: number) => void;

let subscription: Subscription | null = null;

export async function isPedometerAvailable(): Promise<boolean> {
  return Pedometer.isAvailableAsync();
}

export async function requestPedometerPermission(): Promise<boolean> {
  const { status } = await Pedometer.requestPermissionsAsync();
  return status === 'granted';
}

export function subscribeToSteps(callback: StepCallback): () => void {
  let lastSteps: number | null = null;

  subscription = Pedometer.watchStepCount((result) => {
    // On first callback, establish a baseline so we only count new steps.
    // This handles Android reporting a large cumulative total on first fire.
    if (lastSteps === null) {
      lastSteps = result.steps;
      return;
    }
    const delta = result.steps - lastSteps;
    lastSteps = result.steps;
    if (delta > 0) callback(delta);
  });

  return () => {
    if (subscription) {
      subscription.remove();
      subscription = null;
    }
  };
}

export async function getStepsSince(date: Date): Promise<number> {
  const result = await Pedometer.getStepCountAsync(date, new Date());
  return result.steps;
}
