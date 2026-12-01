import { dayLabel, isPlanned } from "./days";
import type { MealTime } from "./meal-time";
import type { Entry, EntryFood } from "./types";

// The Foods picked in the picker (spec 228), in the order they were picked. A set: a Food is in it
// once. Unlike spec 014's Entry selection, unpicking the last Food does not end selection mode.
export type Picks = readonly EntryFood[];

export const noPicks: Picks = [];

export const startPicks = (food?: EntryFood): Picks => (food ? [food] : []);

export const clearPicks = (): Picks => noPicks;

export const isPicked = (picks: Picks, foodId: string) =>
  picks.some((food) => food.id === foodId);

export const togglePick = (picks: Picks, food: EntryFood): Picks =>
  isPicked(picks, food.id)
    ? picks.filter((picked) => picked.id !== food.id)
    : [...picks, food];

// One Entry of 1 Portion per picked Food. createdAt rises a millisecond per Food, so the Day's
// newest-first order shows the last picked at the top.
export function entriesFromPicks(
  picks: Picks,
  day: string,
  mealTime: MealTime | null,
  now: Date,
): Entry[] {
  return picks.map((food, index) => ({
    id: crypto.randomUUID(),
    day,
    quantity: 1,
    createdAt: new Date(now.getTime() + index).toISOString(),
    mealTime,
    food: {
      id: food.id,
      name: food.name,
      portion: food.portion,
      calories: food.calories,
    },
  }));
}

// The toast after adding several, worded like the single-Entry one.
export function addedFoodsMessage(
  count: number,
  day: string,
  today: string,
): string {
  const what = `${count} ${count === 1 ? "food" : "foods"}`;
  if (!isPlanned(day, today)) return `Added ${what}`;
  const label = dayLabel(day, today);
  return `Planned ${what} for ${label === "Tomorrow" ? "tomorrow" : label}`;
}
