---
description: "Tasks for Pick several Foods at once"
---

# Tasks: Pick several Foods at once

**Input**: `spec.md` and `plan.md` in this folder.

**Spec issue**: #228

**Tests are mandatory.** Every acceptance scenario gets a test task, written first and seen failing before its implementation task (constitution II).

## Slice 1: User Story 1 - Pick several Foods and add them in one go (Priority: P1) 🎯 MVP

**Goal**: the Toggle, selection mode in the picker (hold or **Select**), the bottom bar, and one save adding an Entry of 1 Portion per picked Food with Undo and rollback.

**Covers**: US1.1–US1.11, FR-001, FR-002, FR-003, FR-005, FR-006, FR-007

**Behind Toggle**: `feature-227`

### Tests (write first, see them fail)

- [x] T001 [P] [US1] Vitest: picked-Foods state (order kept, toggle, kept across search), `entriesFromPicks` (Quantity 1, Day, Meal time, `createdAt` in picking order) and `addedFoodsMessage` (today, tomorrow, a later Day, one food), in `src/features/entries/pick-several.test.ts`
- [x] T002 [P] [US1] Testing Library: hold and **Select** start selection, the hold gives the selection haptic, no **Select** with no Foods, taps pick in the list and Recent, picked state to screen readers, the bar's count and disabled state, search keeps picks, ✕ and closing clear (and hand back the history entry), Toggle off/loading/failed is today's picker, in `src/features/entries/picker-sheet.test.tsx`
- [x] T003 [P] [US1] Testing Library: **Add N foods** adds all optimistically in one call, the toast and Undo removing all, a failed save rolling all back with Retry, in `src/features/entries/today-screen.test.tsx`
- [x] T004 [P] [US1] pgTAP: Toggle `feature-227` exists in Testing, in `supabase/tests/database/toggle-pick-several.test.sql`
- [x] T005 [US1] Playwright: hold a Food, tap two more, **Add 3 foods**, see three Entries and the Daily Total, **Undo**, Android back leaving selection with the picker open, and Android back still working after **Add**, in `e2e/pick-several.spec.ts`

### Implementation

- [x] T006 [US1] Migration `pnpm db:new toggle_pick_several`, then `pnpm db:reset && pnpm db:types`
- [x] T007 [US1] `pick-several.ts` (state, `entriesFromPicks`, `addedFoodsMessage`)
- [x] T008 [US1] `pick-several-bar.tsx` and selection mode in `picker-sheet.tsx` (hold via `useLongPress`, **Select** button, Android back via one history entry, cleared and handed back when the picker closes, reset on open), gated by `useToggle("feature-227")`; new `onPickSeveral(entries-to-add input)` prop
- [x] T009 [US1] `logSeveral()` in `today-screen.tsx` with `useAddEntries`, the toast with Undo through `useRemoveEntries`, and Retry on failure

**Checkpoint**: `pnpm validate` passes.

---

## Slice 2: User Story 2 - Set how much of each picked Food before adding (Priority: P2)

**Goal**: a Quantity stepper on each picked Food, used when adding.

**Covers**: US2.1–US2.5, FR-004, FR-006

**Behind Toggle**: `feature-227`

### Tests (write first, see them fail)

- [ ] T010 [P] [US2] Vitest: `setQuantity` within limits, re-picking resets to 1, `entriesFromPicks` uses each Quantity, in `src/features/entries/pick-several.test.ts`
- [ ] T011 [P] [US2] Testing Library: stepper shown on picked rows only, Less/More limits, Quantity kept for a Food hidden by search, each picked Food's Quantity passed to `onPickSeveral`, no stepper with the Toggle off, in `src/features/entries/picker-sheet.test.tsx`
- [ ] T012 [US2] Playwright: pick two Foods, set one to 2, add, see 2 × and 1 × Entries, in `e2e/pick-several.spec.ts`

### Implementation

- [ ] T013 [US2] `setQuantity` in `pick-several.ts`
- [ ] T014 [US2] The stepper on picked rows in `picker-sheet.tsx`, reusing `stepQuantity` and the limits in `domain.ts`

**Checkpoint**: `pnpm validate` passes.

---

## Slices

| Slice | Title | Covers | Tasks | Blocked by | Human review |
|---|---|---|---|---|---|
| 1 | Pick several Foods and add them in one go | US1.1–US1.11 | T001–T009 | — | No |
| 2 | Set how much of each picked Food before adding | US2.1–US2.5 | T010–T014 | 1 | No |
