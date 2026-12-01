# Implementation Plan: Pick several Foods at once

**Spec**: [spec.md](./spec.md) | **Spec issue**: #228 | **Date**: 2026-12-01

## Summary

Where Toggle `feature-227` is on, the picker (`FoodPickerSheet`) gets a selection mode, started by holding a Food or tapping **Select**. Picked Foods are kept in picking order; a bar at the bottom of the sheet adds one Entry per picked Food through the existing `useAddEntries` (one insert, optimistic, rolled back on error), and **Undo** removes them with `useRemoveEntries`. Slice 2 adds a per-Food Quantity stepper. Off, loading or failed is today's picker.

## Technical Context

- **Stack**: Next.js App Router, React, TanStack Query, shadcn/ui, Tailwind 4
- **New dependencies**: none
- **Data**: one migration inserting Toggle `feature-227` (Testing), title "Pick several Foods at once." (Slice 1). No schema change to `entries`.
- **Server boundaries**: none
- **New environment variables**: none
- **Query keys**: unchanged (`entryKeys.day`); `useAddEntries` and `useRemoveEntries` already patch and roll back the Day
- **Reused pieces**: `useLongPress` (hold, 10 px cancel), `haptic("tap")`, `stepQuantity`/`MIN_QUANTITY`/`MAX_QUANTITY` from `domain.ts`, `MealTimeChips`
- **New pure logic**: `src/features/entries/pick-several.ts`: an ordered picked-Foods state (`start`, `toggle`, `setQuantity`, `clear`), `entriesFromPicks(picks, day, mealTime, now)` with `createdAt` a millisecond apart in picking order, and `addedFoodsMessage(count, day, today)` reusing `dayLabel`/`isPlanned` like `addedMessage`
- **Android back**: while picking, the picker pushes one history entry and ends selection mode on `popstate`; the sheet stays open. The picker stays mounted while closed, so the selection is cleared when it closes (by **Add**, a swipe down or the overlay) and the pushed entry is handed back then, leaving the next Android back working as before
- **Screens and states**: picker idle (today's), picker selecting with 0 picked (**Add** disabled), picker selecting with N picked; with no Foods, no **Select**

## Constitution Check

- [x] I. No new glossary term: Food, Entry, Quantity, Portion, Meal time are used as defined
- [x] II. Every scenario has a test below
- [x] III. Behind `feature-227`; off, loading or failed is today's picker
- [x] IV. Additive Toggle row only; Daily Totals stay computed
- [x] V. No secret
- [x] VI. 44 px controls, the Add bar at the bottom of the sheet, Australian English
- [x] VII. Risk assessment holds (all No, Size M)

## Test Plan

| Scenario | Layer | Test file |
|---|---|---|
| US1.1 | Testing Library, Playwright | `src/features/entries/picker-sheet.test.tsx`, `e2e/pick-several.spec.ts` |
| US1.2 | Testing Library | `src/features/entries/picker-sheet.test.tsx` |
| US1.3 | Testing Library | `src/features/entries/picker-sheet.test.tsx` |
| US1.4 | Testing Library | `src/features/entries/picker-sheet.test.tsx` |
| US1.5 | Vitest, Testing Library | `src/features/entries/pick-several.test.ts`, `src/features/entries/picker-sheet.test.tsx` |
| US1.6 | Vitest, Testing Library, Playwright | `src/features/entries/pick-several.test.ts`, `src/features/entries/today-screen.test.tsx`, `e2e/pick-several.spec.ts` |
| US1.7 | Vitest, Testing Library, Playwright | `src/features/entries/pick-several.test.ts`, `src/features/entries/today-screen.test.tsx`, `e2e/pick-several.spec.ts` |
| US1.8 | Testing Library | `src/features/entries/today-screen.test.tsx` |
| US1.9 | Testing Library, Playwright | `src/features/entries/picker-sheet.test.tsx`, `e2e/pick-several.spec.ts` |
| US1.10 | Testing Library | `src/features/entries/picker-sheet.test.tsx` |
| US1.11 | pgTAP | `supabase/tests/database/toggle-pick-several.test.sql` |
| US2.1 | Testing Library | `src/features/entries/picker-sheet.test.tsx` |
| US2.2 | Vitest, Testing Library, Playwright | `src/features/entries/pick-several.test.ts`, `src/features/entries/picker-sheet.test.tsx`, `e2e/pick-several.spec.ts` |
| US2.3 | Vitest | `src/features/entries/pick-several.test.ts` |
| US2.4 | Testing Library | `src/features/entries/picker-sheet.test.tsx` |
| US2.5 | Testing Library | `src/features/entries/picker-sheet.test.tsx` |

## Migration Plan

1. **Slice 1, `toggle_pick_several`**: `insert into public.toggles (key, title) values ('feature-227', 'Pick several Foods at once.') on conflict do nothing;`. A row only, so the deployed app, which ignores Toggles it does not know, is unaffected.

## Project Structure

```text
specs/228-pick-several-foods/
├── spec.md, plan.md, tasks.md
src/features/entries/pick-several.ts            # picked-Foods state, entriesFromPicks, addedFoodsMessage
src/features/entries/pick-several.test.ts
src/features/entries/pick-several-bar.tsx       # ✕ and "Add N foods" at the bottom of the sheet
src/features/entries/picker-sheet.tsx           # selection mode, gated by useToggle("feature-227"); onPickSeveral prop
src/features/entries/today-screen.tsx           # logSeveral(): useAddEntries, toast with Undo, rollback with Retry
supabase/migrations/<timestamp>_toggle_pick_several.sql
supabase/tests/database/toggle-pick-several.test.sql
e2e/pick-several.spec.ts
```
