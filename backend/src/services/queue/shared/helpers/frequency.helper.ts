// FREQUENCY HELPER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// TYPES
import { IFrequencyConfig } from "@/services/queue/modules/jobs/contract/types.jobs";

/*----------------------------------
- TYPES
----------------------------------*/

export interface IFrequencyData {
  map: Map<string, IFrequencyConfig>;
  sorted: IFrequencyConfig[]; // sorted fastest → slowest by evaluationPeriod
  min: IFrequencyConfig | null; // fastest frequency
  max: IFrequencyConfig | null; // slowest frequency
}

/*----------------------------------
- HELPERS
----------------------------------*/

// Build a map + sorted array + min/max from a raw frequencies array
export const getFrequencies = (frequencies: IFrequencyConfig[] = []): IFrequencyData => {
  const frequencyMap = new Map<string, IFrequencyConfig>();
  frequencies.forEach((freq) => frequencyMap.set(freq.name, freq));

  // Sort ascending by evaluationPeriod (fastest first)
  const sortedFrequencies = [...frequencies].sort(
    (a, b) => a.evaluationPeriod - b.evaluationPeriod
  );

  const minFrequency = sortedFrequencies[0] ?? null;
  const maxFrequency = sortedFrequencies[sortedFrequencies.length - 1] ?? null;

  return {
    map: frequencyMap,
    sorted: sortedFrequencies,
    min: minFrequency,
    max: maxFrequency,
  };
};

// Pick the right frequency based on how long ago the last data was received
export const getFrequencyByLastData = (
  lastDataDate: Date | null,
  sortedFrequencies: IFrequencyConfig[],
  maxFrequency: IFrequencyConfig | null,
  now: Date = new Date()
): IFrequencyConfig | null => {
  if (sortedFrequencies.length === 0) return null;

  if (lastDataDate) {
    const secondsSinceLastData = Math.floor(
      (now.getTime() - lastDataDate.getTime()) / 1000
    );

    // Walk sorted list — pick the first frequency whose period covers the gap
    for (const frequency of sortedFrequencies) {
      if (secondsSinceLastData <= frequency.evaluationPeriod) {
        return frequency;
      }
    }
  }

  // No data yet or gap exceeds all periods — fall back to slowest
  return maxFrequency;
};
