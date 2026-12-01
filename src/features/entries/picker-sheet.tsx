"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SelectionCheck } from "@/components/selection/selection-check";
import { useLongPress } from "@/components/selection/use-long-press";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { filterFoods, formatFoodDetail } from "@/features/foods/domain";
import { FoodSearchBox } from "@/features/foods/food-search-box";
import { useFoods } from "@/features/foods/queries";
import type { Food } from "@/features/foods/types";
import { useToggle } from "@/features/toggles/queries";
import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { shiftDay } from "./days";
import {
  formatQuantity,
  MAX_QUANTITY,
  MIN_QUANTITY,
  stepQuantity,
} from "./domain";
import { defaultMealTime, type MealTime } from "./meal-time";
import { MealTimeChips } from "./meal-time-chips";
import {
  clearPicks,
  isPicked,
  type Picks,
  setQuantity,
  startPicks,
  togglePick,
} from "./pick-several";
import { PickSeveralBar } from "./pick-several-bar";
import { QuantityPicker } from "./quantity-picker";
import { useFoodUsage } from "./queries";
import { rankFoodsByUsage, recentFoods, USAGE_WINDOW_DAYS } from "./usage";

type Props = {
  open: boolean;
  /** The device's date: Foods are ranked by what was eaten up to it, not what is planned after. */
  today: string;
  /** The Day being logged to: today pre-chooses a Meal time from the clock. */
  day: string;
  /** The chosen Food, how many Portions of it, and the Meal time (null when none or Toggle off). */
  onPick: (food: Food, quantity: number, mealTime: MealTime | null) => void;
  /** Several Foods at once (Toggle feature-227): the picked Foods, each with its Quantity, in picking order, and the Meal time. */
  onPickSeveral: (picks: Picks, mealTime: MealTime | null) => void;
  onClose: () => void;
};

type RowProps = {
  food: Food;
  expanded: boolean;
  selecting: boolean;
  picked: boolean;
  /** The picked Food's Quantity, or null when it is not picked. */
  quantity: number | null;
  /** Holding and picking only exist while the Toggle is on. */
  canSelect: boolean;
  onOpen: () => void;
  onPickToggle: () => void;
  onStart: () => void;
  onChoose: (quantity: number) => void;
  onQuantity: (quantity: number) => void;
};

// One Food in the list: a tap opens its Quantity buttons, or while picking several picks it; a
// hold (Toggle on) starts picking with this Food.
function FoodRow({
  food,
  expanded,
  selecting,
  picked,
  quantity,
  canSelect,
  onOpen,
  onPickToggle,
  onStart,
  onChoose,
  onQuantity,
}: RowProps) {
  const press = useLongPress({
    onLongPress: selecting ? onPickToggle : onStart,
    onPress: selecting ? onPickToggle : onOpen,
  });
  const content = (
    <>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="font-medium">{food.name}</span>
        <span className="text-muted-foreground text-sm">
          {formatFoodDetail(food)}
        </span>
      </span>
      {selecting ? <SelectionCheck picked={picked} /> : null}
    </>
  );
  return (
    <li className="border-b last:border-b-0">
      {canSelect ? (
        <button
          type="button"
          {...(selecting
            ? { "aria-pressed": picked }
            : { "aria-expanded": expanded })}
          {...press}
          className={cn(
            "flex min-h-14 w-full select-none items-center justify-between gap-3 py-3 text-left",
          )}
        >
          {content}
        </button>
      ) : (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={onOpen}
          className={cn(
            "flex min-h-14 w-full flex-col items-start justify-center gap-0.5 py-3 text-left",
          )}
        >
          <span className="font-medium">{food.name}</span>
          <span className="text-muted-foreground text-sm">
            {formatFoodDetail(food)}
          </span>
        </button>
      )}
      {selecting && picked && quantity !== null ? (
        <fieldset
          aria-label={`Quantity of ${food.name}`}
          className="m-0 flex min-w-0 items-center justify-center gap-4 border-0 p-0 pb-3"
        >
          <Button
            type="button"
            variant="outline"
            className="size-12 text-xl"
            aria-label="Less"
            disabled={quantity <= MIN_QUANTITY}
            onClick={() => onQuantity(stepQuantity(quantity, -1))}
          >
            −
          </Button>
          <output className="min-w-24 text-center font-medium text-lg">
            {formatQuantity(quantity)} {quantity === 1 ? "portion" : "portions"}
          </output>
          <Button
            type="button"
            variant="outline"
            className="size-12 text-xl"
            aria-label="More"
            disabled={quantity >= MAX_QUANTITY}
            onClick={() => onQuantity(stepQuantity(quantity, 1))}
          >
            +
          </Button>
        </fieldset>
      ) : null}
      {expanded && !selecting ? (
        <div className="pb-4">
          <QuantityPicker onChoose={onChoose} />
        </div>
      ) : null}
    </li>
  );
}

function Message({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center">
      {children}
    </div>
  );
}

export function FoodPickerSheet({
  open,
  today,
  day,
  onPick,
  onPickSeveral,
  onClose,
}: Props) {
  const mealTimesOn = useToggle("feature-173");
  const pickSeveralOn = useToggle("feature-227");
  const { data: foods, isPending, isError, refetch } = useFoods();
  const { data: usage } = useFoodUsage(
    shiftDay(today, -USAGE_WINDOW_DAYS),
    today,
    open,
  );
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [recentId, setRecentId] = useState<string | null>(null);
  const [mealTime, setMealTime] = useState<MealTime | null>(null);
  const [picking, setPicking] = useState(false);
  const [picks, setPicks] = useState<Picks>(clearPicks);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const selecting = pickSeveralOn && picking;
  const pushed = useRef(false);
  const leaving = useRef(false);

  // Every time the picker is opened it starts fresh, not on the last search and open Food. It
  // stays mounted while closed, so closing also ends picking, with nothing picked.
  useEffect(() => {
    if (open) {
      setQuery("");
      setOpenId(null);
      setRecentId(null);
      setMealTime(day === today ? defaultMealTime(new Date()) : null);
    } else {
      setPicking(false);
      setPicks(clearPicks());
    }
  }, [open, day, today]);

  // Declared first, so on unmount it runs before the cleanup below.
  useEffect(() => {
    leaving.current = false;
    return () => {
      leaving.current = true;
    };
  }, []);

  // While picking, the picker owns one history entry, so Android back leaves picking and not the
  // picker (as spec 014 does for Entries). Ended on screen, it hands the entry back.
  useEffect(() => {
    if (!selecting) return;
    window.history.pushState(null, "", window.location.href);
    pushed.current = true;
    const onPop = () => {
      pushed.current = false;
      setPicking(false);
      setPicks(clearPicks());
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      if (pushed.current && !leaving.current) {
        pushed.current = false;
        window.history.back();
      }
    };
  }, [selecting]);

  function startPicking(food?: Food) {
    haptic("tap");
    setOpenId(null);
    setRecentId(null);
    setPicks(startPicks(food));
    setPicking(true);
  }

  function stopPicking() {
    setPicking(false);
    setPicks(clearPicks());
  }

  // Most-logged Foods first; while no one is searching, the latest few are one tap away above.
  const ranked = foods ? rankFoodsByUsage(foods, usage ?? []) : undefined;
  const visible = ranked ? filterFoods(ranked, query) : undefined;
  const recent = foods && !query.trim() ? recentFoods(foods, usage ?? []) : [];
  const recentChoice = recent.find((food) => food.id === recentId);

  function pick(food: Food, quantity: number) {
    onPick(food, quantity, mealTimesOn ? mealTime : null);
    onClose();
  }

  function addPicked() {
    onPickSeveral(picks, mealTimesOn ? mealTime : null);
    onClose();
  }

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      {/* Same variant as the sheet's own `h-auto`, so cn replaces it: a plain h-[85dvh] loses to it. */}
      {/* Focus starts on the title, not the search box: a keyboard that pops up on its own
          covers the Foods that are one tap away. Tapping the search box brings it up. */}
      <SheetContent
        side="bottom"
        initialFocus={titleRef}
        className="data-[side=bottom]:h-[85dvh]"
      >
        <SheetHeader>
          <SheetTitle ref={titleRef} tabIndex={-1} className="outline-none">
            Add to your day
          </SheetTitle>
          <SheetDescription>
            Pick a food, then how much you had.
          </SheetDescription>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 pb-6">
          {mealTimesOn ? (
            <MealTimeChips value={mealTime} onChange={setMealTime} />
          ) : null}

          {foods && foods.length > 0 ? (
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <FoodSearchBox
                  value={query}
                  onChange={(next) => {
                    setQuery(next);
                    setOpenId(null);
                    setRecentId(null);
                  }}
                />
              </div>
              {pickSeveralOn && !selecting ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-12 shrink-0 px-4 text-base"
                  onClick={() => startPicking()}
                >
                  Select
                </Button>
              ) : null}
            </div>
          ) : null}

          <div className="min-h-0 flex-1 overflow-y-auto">
            {recent.length > 0 ? (
              <fieldset className="m-0 mb-3 min-w-0 border-0 p-0">
                <legend className="mb-2 font-medium text-muted-foreground text-sm">
                  Recent
                </legend>
                <div className="flex flex-wrap gap-2">
                  {recent.map((food) => {
                    const selected = selecting
                      ? isPicked(picks, food.id)
                      : recentId === food.id;
                    return (
                      <button
                        key={food.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          if (selecting) {
                            setPicks((current) => togglePick(current, food));
                            return;
                          }
                          setRecentId(selected ? null : food.id);
                          setOpenId(null);
                        }}
                        className={cn(
                          "min-h-11 rounded-full border px-4 text-sm",
                          selected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "bg-background text-foreground",
                        )}
                      >
                        {food.name}
                      </button>
                    );
                  })}
                </div>
                {recentChoice && !selecting ? (
                  <div className="pt-3">
                    <QuantityPicker
                      key={recentChoice.id}
                      onChoose={(quantity) => pick(recentChoice, quantity)}
                    />
                  </div>
                ) : null}
              </fieldset>
            ) : null}

            {isPending ? (
              <div
                aria-hidden="true"
                className="h-14 animate-pulse rounded-lg bg-muted"
              />
            ) : null}

            {isError ? (
              <div
                role="alert"
                className="flex flex-col items-start gap-3 rounded-lg border p-4"
              >
                <p>Couldn't load your foods.</p>
                <Button variant="outline" onClick={() => refetch()}>
                  Try again
                </Button>
              </div>
            ) : null}

            {foods?.length === 0 ? (
              <Message>
                <p className="font-medium">You have no foods yet</p>
                <p className="text-muted-foreground text-sm">
                  Add the things you eat once, then log them in two taps.
                </p>
                <Button
                  render={<Link href="/foods" />}
                  className="h-12 px-6 text-base"
                >
                  Add your first food
                </Button>
              </Message>
            ) : null}

            {foods && foods.length > 0 && visible?.length === 0 ? (
              <Message>
                <p>
                  No foods match{" "}
                  <span className="font-medium">“{query.trim()}”</span>
                </p>
              </Message>
            ) : null}

            {visible && visible.length > 0 ? (
              <ul aria-label="Your foods">
                {visible.map((food) => (
                  <FoodRow
                    key={food.id}
                    food={food}
                    expanded={openId === food.id}
                    selecting={selecting}
                    picked={isPicked(picks, food.id)}
                    quantity={
                      picks.find((p) => p.food.id === food.id)?.quantity ?? null
                    }
                    canSelect={pickSeveralOn}
                    onOpen={() => {
                      setOpenId(openId === food.id ? null : food.id);
                      setRecentId(null);
                    }}
                    onPickToggle={() =>
                      setPicks((current) => togglePick(current, food))
                    }
                    onQuantity={(quantity) =>
                      setPicks((current) =>
                        setQuantity(current, food.id, quantity),
                      )
                    }
                    onStart={() => startPicking(food)}
                    onChoose={(quantity) => pick(food, quantity)}
                  />
                ))}
              </ul>
            ) : null}
          </div>

          {selecting ? (
            <PickSeveralBar
              count={picks.length}
              onCancel={stopPicking}
              onAdd={addPicked}
            />
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
