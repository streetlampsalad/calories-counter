import { describe, expect, it } from "vitest";
import {
  addedFoodsMessage,
  clearPicks,
  entriesFromPicks,
  isPicked,
  noPicks,
  setQuantity,
  startPicks,
  togglePick,
} from "./pick-several";

const food = (id: string, calories = 100) => ({
  id,
  name: `Food ${id}`,
  portion: "1 piece",
  calories,
});
const pick = (f: ReturnType<typeof food>, quantity = 1) => ({
  food: f,
  quantity,
});
const [a, b, c] = [food("a"), food("b", 50), food("c")];

describe("picked Foods", () => {
  it("starts with one Food, or with none", () => {
    expect(startPicks(a)).toEqual([{ food: a, quantity: 1 }]);
    expect(startPicks()).toEqual(noPicks);
  });

  it("keeps the order Foods were picked in", () => {
    const picks = togglePick(togglePick(startPicks(b), c), a);
    expect(picks.map((p) => p.food.id)).toEqual(["b", "c", "a"]);
  });

  it("unpicks a picked Food, and never holds one twice", () => {
    const picks = togglePick(togglePick(startPicks(a), b), a);
    expect(picks.map((p) => p.food.id)).toEqual(["b"]);
    expect(isPicked(picks, "a")).toBe(false);
    expect(isPicked(picks, "b")).toBe(true);
  });

  it("unpicking the last Food leaves an empty set, still a set to add to", () => {
    expect(togglePick(startPicks(a), a)).toEqual([]);
  });

  it("clears everything", () => {
    expect(clearPicks()).toEqual([]);
  });
});

describe("setQuantity", () => {
  it("sets the Quantity of one picked Food and keeps the order", () => {
    const picks = setQuantity(togglePick(startPicks(a), b), "a", 2.5);
    expect(picks).toEqual([pick(a, 2.5), pick(b)]);
  });

  it("keeps the Quantity within the app's minimum and maximum", () => {
    const picks = startPicks(a);
    expect(setQuantity(picks, "a", 0)[0].quantity).toBe(0.5);
    expect(setQuantity(picks, "a", 99)[0].quantity).toBe(20);
  });

  it("ignores a Food that is not picked", () => {
    const picks = startPicks(a);
    expect(setQuantity(picks, "zzz", 3)).toEqual(picks);
  });

  it("starts again at 1 when a Food is unpicked and picked again", () => {
    let picks = setQuantity(startPicks(a), "a", 3);
    picks = togglePick(togglePick(picks, a), a);
    expect(picks).toEqual([pick(a)]);
  });
});

describe("entriesFromPicks", () => {
  const now = new Date("2026-11-13T01:00:00.000Z");

  it("makes one Entry of Quantity 1 per Food, on the Day, with the Meal time", () => {
    const entries = entriesFromPicks(
      [pick(a), pick(b)],
      "2026-11-13",
      "lunch",
      now,
    );
    expect(entries).toHaveLength(2);
    expect(entries.map((e) => e.food)).toEqual([a, b]);
    for (const entry of entries) {
      expect(entry.quantity).toBe(1);
      expect(entry.day).toBe("2026-11-13");
      expect(entry.mealTime).toBe("lunch");
    }
    expect(new Set(entries.map((e) => e.id)).size).toBe(2);
  });

  it("uses each picked Food's Quantity", () => {
    const entries = entriesFromPicks(
      [pick(a, 2), pick(b, 0.5), pick(c)],
      "2026-11-13",
      null,
      now,
    );
    expect(entries.map((e) => e.quantity)).toEqual([2, 0.5, 1]);
  });

  it("has no Meal time when none is chosen", () => {
    expect(
      entriesFromPicks([pick(a)], "2026-11-13", null, now)[0].mealTime,
    ).toBeNull();
  });

  it("puts createdAt a millisecond apart in picking order, so the last picked is newest", () => {
    const entries = entriesFromPicks(
      [pick(a), pick(b), pick(c)],
      "2026-11-13",
      null,
      now,
    );
    expect(entries.map((e) => e.createdAt)).toEqual([
      "2026-11-13T01:00:00.000Z",
      "2026-11-13T01:00:00.001Z",
      "2026-11-13T01:00:00.002Z",
    ]);
  });
});

describe("addedFoodsMessage", () => {
  const today = "2026-11-13";
  it("says Added for today and earlier", () => {
    expect(addedFoodsMessage(3, today, today)).toBe("Added 3 foods");
    expect(addedFoodsMessage(2, "2026-11-12", today)).toBe("Added 2 foods");
  });
  it("says food, not foods, for one", () => {
    expect(addedFoodsMessage(1, today, today)).toBe("Added 1 food");
  });
  it("says Planned for tomorrow and a later Day", () => {
    expect(addedFoodsMessage(3, "2026-11-14", today)).toBe(
      "Planned 3 foods for tomorrow",
    );
    expect(addedFoodsMessage(3, "2026-11-16", today)).toMatch(
      /^Planned 3 foods for \S/,
    );
  });
});
