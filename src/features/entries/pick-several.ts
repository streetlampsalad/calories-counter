import { dayLabel, isPlanned } from "./days";
import { MAX_QUANTITY, MIN_QUANTITY } from "./domain";
import type { MealTime } from "./meal-time";
import type { Entry, EntryFood } from "./types";

// A Food picked in the picker, with how many Portions of it to add.
export type PickedFood = { food: EntryFood; quantity: number };

// The Foods picked in the picker (spec 228), in the order they were picked. A Food is in it once.
// Unlike spec 014's Entry selection, unpicking the last Food does not end selection mode.
export type Picks = readonly PickedFood[];

export const noPicks: Picks = [];

// A Food is always picked at 1 Portion, so unpicking and picking it again starts over.
export const startPicks = (food?: EntryFood): Picks =>
  food ? [{ food, quantity: 1 }] : [];

export const clearPicks = (): Picks => noPicks;

export const isPicked = (picks: Picks, foodId: string) =>
  picks.some((picked) => picked.food.id === foodId);

export const togglePick = (picks: Picks, food: EntryFood): Picks =>
  isPicked(picks, food.id)
    ? picks.filter((picked) => picked.food.id !== food.id)
    : [...picks, { food, quantity: 1 }];

// Sets one picked Food's Quantity, kept within the app's limits. A Food that is not picked is ignored.
export const setQuantity = (
  picks: Picks,
  foodId: string,
  quantity: number,
): Picks =>
  picks.map((picked) =>
    picked.food.id === foodId
      ? {
          ...picked,
          quantity: Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, quantity)),
        }
      : picked,
  );

// One Entry per picked Food, of its Quantity. createdAt rises a millisecond per Food, so the Day's
// newest-first order shows the last picked at the top.
export function entriesFromPicks(
  picks: Picks,
  day: string,
  mealTime: MealTime | null,
  now: Date,
): Entry[] {
  return picks.map(({ food, quantity }, index) => ({
    id: crypto.randomUUID(),
    day,
    quantity,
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
