import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Entry } from "./types";

// Bug #211: the placeholder shown while a Day loads must sit exactly where its Daily Total lands,
// so nothing shifts when the Entries arrive.

const state = vi.hoisted(() => ({
  today: "2026-11-13" as string | null,
  entries: undefined as Entry[] | undefined,
  goal: null as number | null,
  settingsPending: false,
  search: "",
  pickerProps: undefined as
    | undefined
    | {
        onPickSeveral: (
          picks: {
            food: {
              id: string;
              name: string;
              portion: string;
              calories: number;
            };
            quantity: number;
          }[],
          mealTime: "lunch" | null,
        ) => void;
      },
  addEntries: vi.fn(),
  removeEntries: vi.fn(),
  toast: vi.fn(),
  toastError: vi.fn(),
  dismiss: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: Object.assign((...args: unknown[]) => state.toast(...args), {
    error: (...args: unknown[]) => state.toastError(...args),
    dismiss: (...args: unknown[]) => state.dismiss(...args),
  }),
}));
vi.mock("@/lib/haptics", () => ({ haptic: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(state.search),
}));
vi.mock("./use-today", () => ({ useToday: () => state.today }));
vi.mock("@/features/settings/queries", () => ({
  useSettings: () =>
    state.settingsPending
      ? { data: undefined, isPending: true }
      : { data: { dailyGoal: state.goal }, isPending: false },
}));
vi.mock("@/features/toggles/queries", () => ({ useToggle: () => false }));
vi.mock("@/features/burned/burned-row", () => ({ BurnedRow: () => null }));
vi.mock("./picker-sheet", () => ({
  FoodPickerSheet: (props: typeof state.pickerProps) => {
    state.pickerProps = props;
    return null;
  },
}));
vi.mock("./edit-entry-sheet", () => ({ EditEntrySheet: () => null }));
vi.mock("./queries", () => {
  const mutation = () => ({ mutate: vi.fn() });
  return {
    useDayEntries: () => ({
      data: state.entries,
      isPending: state.entries === undefined,
      isError: false,
      refetch: vi.fn(),
    }),
    useAddEntry: mutation,
    useAddEntries: () => ({ mutate: state.addEntries }),
    useRemoveEntry: mutation,
    useRemoveEntries: () => ({ mutate: state.removeEntries }),
    useUpdateEntryQuantity: mutation,
    useUpdateEntryMealTime: mutation,
  };
});

import { TodayScreen } from "./today-screen";

const toast: Entry = {
  id: "toast",
  day: "2026-11-13",
  quantity: 2,
  createdAt: "2026-11-13T08:00:00Z",
  food: { id: "toast", name: "Toast", portion: "1 slice", calories: 110 },
};

const placeholder = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('[data-slot="daily-total-placeholder"]');
const total = () => screen.getByRole("region", { name: "Daily total" });

describe("Today while the Day loads", () => {
  beforeEach(() => {
    state.today = "2026-11-13";
    state.entries = undefined;
    state.goal = null;
    state.settingsPending = false;
  });

  it.each([
    ["without a Goal", null],
    ["with a Goal", 2200],
  ])("puts the Daily Total exactly where its placeholder was, %s", (_, goal) => {
    state.goal = goal;
    const { container, rerender } = render(<TodayScreen />);
    const loading = placeholder(container);
    if (!loading) throw new Error("No placeholder for the Daily Total");
    const column = loading.parentElement;
    const rows = [...loading.children].map((row) => row.className);

    state.entries = [toast];
    rerender(<TodayScreen />);

    // Nothing above it that the real total lacks, in the same column, with the same rows.
    expect(loading.previousElementSibling).toBeNull();
    expect(total().previousElementSibling).toBeNull();
    expect(total().parentElement).toBe(column);
    expect(total().className).toBe(
      loading.className.replace(" animate-pulse *:invisible", ""),
    );
    expect([...total().children].map((row) => row.className)).toEqual(rows);
  });

  it("keeps the placeholder until Settings are in, so the Goal's row never arrives late", () => {
    state.settingsPending = true;
    state.entries = [toast];
    const { container, rerender } = render(<TodayScreen />);

    expect(placeholder(container)).not.toBeNull();
    expect(
      screen.queryByRole("region", { name: "Daily total" }),
    ).not.toBeInTheDocument();

    state.settingsPending = false;
    state.goal = 2200;
    rerender(<TodayScreen />);

    expect(placeholder(container)).toBeNull();
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("holds the Day header's height before today is known", () => {
    state.today = null;
    state.goal = 2200;
    const { container } = render(<TodayScreen />);
    const loading = placeholder(container);

    expect(loading?.previousElementSibling).toHaveClass("h-11");
    expect(loading?.querySelector('[role="progressbar"]')).not.toBeNull();
  });
});

// Spec 228: Add N foods from the picker adds one Entry of 1 Portion per Food in one save.
describe("Today: adding several Foods from the picker", () => {
  const foods = [
    { id: "a", name: "Apple", portion: "1 piece", calories: 80 },
    { id: "b", name: "Bread", portion: "1 slice", calories: 110 },
    { id: "c", name: "Cheese", portion: "1 slice", calories: 90 },
  ];

  beforeEach(() => {
    state.today = "2026-11-13";
    state.entries = [];
    state.goal = null;
    state.settingsPending = false;
    state.search = "";
    state.addEntries = vi.fn();
    state.removeEntries = vi.fn();
    state.toast = vi.fn(() => "toast-id");
    state.toastError = vi.fn();
    state.dismiss = vi.fn();
  });

  const addAll = (quantities = [1, 1, 1]) => {
    render(<TodayScreen />);
    act(() =>
      state.pickerProps?.onPickSeveral(
        foods.map((food, i) => ({ food, quantity: quantities[i] })),
        "lunch",
      ),
    );
  };
  const added = (): Entry[] => state.addEntries.mock.calls[0][0];

  it("US1.6: adds every Entry in one call, of Quantity 1, newest last picked", () => {
    addAll();

    expect(state.addEntries).toHaveBeenCalledTimes(1);
    expect(
      added().map((e) => [e.food.id, e.quantity, e.day, e.mealTime]),
    ).toEqual([
      ["a", 1, "2026-11-13", "lunch"],
      ["b", 1, "2026-11-13", "lunch"],
      ["c", 1, "2026-11-13", "lunch"],
    ]);
    const times = added().map((e) => Date.parse(e.createdAt));
    expect(times[0]).toBeLessThan(times[1]);
    expect(times[1]).toBeLessThan(times[2]);
  });

  it("US2.2: each Entry has its picked Food's Quantity", () => {
    addAll([2, 0.5, 1]);

    expect(added().map((e) => [e.food.id, e.quantity])).toEqual([
      ["a", 2],
      ["b", 0.5],
      ["c", 1],
    ]);
  });

  it("US1.7: the toast says Added 3 foods, and Undo removes them all together", () => {
    addAll();

    expect(state.toast).toHaveBeenCalledWith(
      "Added 3 foods",
      expect.objectContaining({
        duration: 5000,
        action: expect.objectContaining({ label: "Undo" }),
      }),
    );
    state.toast.mock.calls[0][1].action.onClick();
    expect(state.removeEntries).toHaveBeenCalledTimes(1);
    expect(state.removeEntries.mock.calls[0][0]).toEqual(added());
  });

  it("US1.7: for a Day after today the toast says Planned", () => {
    state.search = "day=2026-11-14";
    addAll();

    expect(state.toast.mock.calls[0][0]).toBe("Planned 3 foods for tomorrow");
  });

  it("US1.8: a failed save shows Couldn't save that with Retry, which adds the same Entries again", () => {
    addAll();
    const { onError } = state.addEntries.mock.calls[0][1];

    onError(new Error("Couldn't save that"));

    expect(state.dismiss).toHaveBeenCalledWith("toast-id");
    expect(state.toastError).toHaveBeenCalledWith(
      "Couldn't save that",
      expect.objectContaining({
        action: expect.objectContaining({ label: "Retry" }),
      }),
    );
    state.toastError.mock.calls[0][1].action.onClick();
    expect(state.addEntries).toHaveBeenCalledTimes(2);
    expect(state.addEntries.mock.calls[1][0]).toEqual(added());
  });
});
