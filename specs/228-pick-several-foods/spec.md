# Feature Specification: Pick several Foods at once

**Spec issue**: #228

**Feature**: #227

**Created**: 2026-12-01

**Status**: Draft

**Depends on**: `docs/specs/008-daily-logging.md` (the picker and Entries), `docs/specs/014-selection-and-bulk-delete.md` (selection mode, which left the picker out), `docs/specs/015-gestures-and-haptics.md` (the hold and haptics), `specs/174-meal-times/spec.md` (Meal time chips in the picker)

**ADRs**: [0001](../../docs/adr/0001-entries-reference-foods-live.md) (totals are computed, never stored), [0008](../../docs/adr/0008-every-new-feature-ships-behind-a-toggle.md) (every new Feature ships behind a Toggle)

**Input**: Feature description: "I want to be able to select multiple foods at a time when logging my daily food."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Pick several Foods and add them in one go (Priority: P1)

With the Toggle on for them, a User in the picker ("Add to your day") holds a Food, or taps **Select**, and the picker enters selection mode. Tapping Foods (in the list or under Recent) then picks or unpicks them instead of opening the Quantity buttons. A bar at the bottom of the picker reads **Add 3 foods**; tapping it adds one Entry of 1 Portion for each picked Food to the Day, with the chosen Meal time, and closes the picker.

**Why this priority**: it is the whole request.

**Independent Test**: Testing Library covers selection in the picker and adding the Foods together; pgTAP covers the Toggle row; Playwright picks three Foods and sees three Entries.

**Acceptance Scenarios**:

1. **Given** the Toggle is on and the picker is open with Foods, **When** the User holds a Food in the list for about 500 ms (moving more than 10 px cancels it, as in spec 014), **Then** selection mode starts with that Food picked, its Quantity buttons do not open, and the phone gives the selection haptic.
2. **Given** the Toggle is on and the picker shows Foods, **Then** a **Select** button at least 44 px high sits beside the search box; **When** the User taps it, **Then** selection mode starts with nothing picked.
3. **Given** selection mode is on, **When** the User taps a Food in the list or a Recent chip, **Then** that Food is picked or unpicked, a Food picked in one place shows as picked in the other, and each Food shows whether it is picked both visually and to screen readers (`aria-pressed` or a checkbox role).
4. **Given** selection mode is on, **Then** a bar at the bottom of the sheet shows **✕** (Cancel selection) and **Add N foods** ("Add 1 food" for one), which is disabled while nothing is picked; both are at least 44 px high.
5. **Given** Foods are picked, **When** the User changes the search, **Then** the picked Foods stay picked, including ones the search now hides, and the count in **Add N foods** includes them.
6. **Given** Foods are picked, **When** the User taps **Add N foods**, **Then** one Entry of Quantity 1 per picked Food is added to the Day being viewed at once (optimistically), in one save, each with the Meal time chosen in the picker (or none), the picker closes, and the Entries appear in the order the Foods were picked, the last picked at the top.
7. **Given** the Entries were just added, **Then** a toast reads "Added 3 foods" ("Planned 3 foods for tomorrow" or "for <Day>" on a Day after today, matching the single-Entry wording) with **Undo** for 5 seconds; **Undo** removes all of them together.
8. **Given** the save fails, **Then** every added Entry comes back off the Day and the User sees "Couldn't save that" with **Retry**, which adds the same Entries again.
9. **Given** selection mode is on, **When** the User taps **✕** or presses Android back, **Then** selection mode ends with nothing picked and the picker stays open; unpicking the last Food keeps selection mode on with **Add** disabled. **When** they close the picker, **Then** nothing is added and it opens next time with nothing picked and selection mode off.
10. **Given** the Toggle is off, loading or failed, **Then** the picker is as today: no **Select** button, holding a Food does nothing different, and tapping a Food opens its Quantity buttons.
11. **Given** the database, **Then** a Toggle `feature-227` exists in Testing.

---

### User Story 2 - Set how much of each picked Food before adding (Priority: P2)

With the Toggle on and Foods picked, each picked Food in the list shows a small stepper with its Quantity (starting at 1, in the usual half-Portion steps), so the User can add, say, 2 slices of toast and 1 coffee in one go.

**Why this priority**: 1 Portion each covers the common case; changing a Quantity afterwards already works through the Entry's sheet.

**Independent Test**: Testing Library on the stepper and the added Quantities; Playwright adds two Foods with different Quantities.

**Acceptance Scenarios**:

1. **Given** selection mode is on, **When** the User picks a Food, **Then** its row in the list shows **Less** and **More** buttons (at least 44 px) around its Quantity, starting at 1, stepping by half a Portion between the app's minimum and maximum Quantity.
2. **Given** a picked Food's Quantity was changed, **When** the User taps **Add N foods**, **Then** its Entry is added with that Quantity and the others with theirs.
3. **Given** a picked Food's Quantity was changed, **When** the User unpicks and picks it again, **Then** its Quantity starts at 1 again.
4. **Given** a picked Food's Quantity was changed, **When** the search hides its row, **Then** its Quantity is kept and used when adding.
5. **Given** the Toggle is off, **Then** no stepper is shown anywhere.

### Edge Cases

- **No Foods yet**: the picker shows "You have no foods yet" as today, and no **Select** button.
- **Search with no matches** while Foods are picked: "No foods match" shows, and the bar still adds the picked Foods.
- **The same Food twice** in one go is not possible: picking is per Food. A User who wants more adds a larger Quantity (US2) or picks it again later.
- **Planned Entries**: adding several to a Day after today works the same and they count as Planned Entries.
- **Offline**: behaves like logging one Entry today: the save fails and every Entry rolls back.
- **Archived Foods** never appear in the picker, so they cannot be picked.
- **Day swipes** are already off while the picker is open, so the Day cannot change under a selection.
- **Many Foods**: no limit on how many may be picked; one save adds them all or none.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Where Toggle `feature-227` is on, the picker MUST let a User pick several Foods and add one Entry for each in a single action.
- **FR-002**: The added Entries MUST be saved together: all of them or none.
- **FR-003**: Each added Entry MUST take the Day being viewed and the Meal time chosen in the picker; Daily Totals stay computed from Entries (ADR 0001).
- **FR-004**: Where the Toggle is on, a User MUST be able to set each picked Food's Quantity before adding (US2).
- **FR-005**: Where the Toggle is off, loading or failed, the picker MUST behave exactly as today.
- **FR-006**: Every new control MUST be at least 44 px high and sit within thumb reach at the bottom of the sheet; copy MUST be Australian English.
- **FR-007**: A User MUST NOT be able to add Entries for another User's Foods (the existing Entry RLS `with check` already enforces it).

### Key Entities

- **Entry**: unchanged; several are inserted at once with the existing bulk insert used by Undo in spec 014.
- **Toggle** `feature-227`: new row, in Testing.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Adding three Foods at 1 Portion each takes four actions from the open picker (hold, tap, tap, **Add 3 foods**), against eight taps today (a Food and its Quantity, three times, plus two trips back to the picker).
- **SC-002**: Deploying this spec changes nothing any User sees until the Toggle is on for them.
- **SC-003**: Daily Totals and summaries are identical whether Entries were added one at a time or together.

## Out of Scope

- Picking several Foods on the Foods screen to log them (selection there stays for delete, spec 014).
- Saved groups of Foods ("my usual breakfast") or copying a past Day's Entries.
- A different Meal time per picked Food.
- Picking the same Food more than once in one go.

## Ready to try

When you add food to your day, tap **Select** next to the search box (or hold a food), then tap every food you had; they tick as you go, and searching keeps your picks. Tap **Add 3 foods** at the bottom to add them all at once, with the meal time you chose. You can change how much of each you had with the − and + beside each ticked food, and **Undo** on the message takes them all back off.

Guesses made: each food starts at 1 portion, all picked foods share one meal time, and you can't pick the same food twice in one go.

## Assumptions

- "Select several foods at a time" means in the picker, at the moment of logging, not on the Foods screen.
- The requester logs several things per meal and wants fewer trips through the picker; 1 Portion each is the common case.
- Gated with its own Toggle, `feature-227`, as ADR 0008 requires.

## Decisions *(mandatory)*

| # | Question | Decision | Alternatives rejected | Confidence |
|---|---|---|---|---|
| D1 | Where does picking happen? | In the picker sheet, where logging already starts | On the Foods screen (its selection already means delete, spec 014) | high |
| D2 | How does selection start? | Both a hold on a Food (the app's existing gesture, spec 014) and a visible **Select** button, because a hold alone is hard to discover | Hold only (undiscoverable for a new feature); checkboxes always shown (clutters the one-Food path, which stays two taps) | medium |
| D3 | What Quantity does each Entry get? | 1 Portion each in Slice 1; a per-Food stepper in Slice 2 | Asking for each Quantity in a separate step after picking (slower); one Quantity for all (wrong for mixed Foods) | medium |
| D4 | Meal time? | The one chip chosen in the picker applies to every added Entry | A chip per Food (over-built; out of scope) | high |
| D5 | One save or many? | One insert through the existing `useAddEntries` (all or none), optimistic, rolled back on error | One insert per Food (partial failures leave a half-logged meal) | high |
| D6 | Undo? | One **Undo** removes them all with the existing `useRemoveEntries` | One toast per Food (noisy) | high |
| D7 | Order on the Day? | `createdAt` a millisecond apart in picking order, so the list is stable and the last picked is at the top (newest first, as now) | All with one timestamp (unstable order) | medium |
| D8 | Where is the Add button? | A bar fixed at the bottom of the sheet, in thumb reach (AGENTS.md) | In the sheet's header (out of reach) | high |
| D9 | Does picking persist across searches? | Yes, as on the Foods screen (spec 014 AC-4) | Clearing on search (loses work) | high |
| D10 | Same Food twice? | No; picking is a set. Quantity covers more of it | Counting taps as Portions (confusing with the toggle tap) | medium |
| D11 | Schema change? | Only the Toggle row; Entries are unchanged, so the deployed app is unaffected | A new table for multi-add (nothing to store) | high |
| D12 | Slices? | Two, by user story: pick and add at 1 Portion (with the Toggle), then per-Food Quantity | One Slice (bigger review); three (the Toggle alone changes nothing) | medium |
| D13 | Does unpicking the last Food end selection mode, as in spec 014? | No: in the picker selection mode can start empty (**Select**), so it ends only on **✕**, Android back, **Add** or closing the picker. The picker keeps its own ordered set of picked Foods rather than the spec 014 reducer, whose "selecting" means "something is picked" | Reusing `useSelection` unchanged (an empty **Select** would end at once) | medium |

## Risk Assessment *(mandatory)*

| Condition | Yes/No | Why | Slices affected |
|---|---|---|---|
| Adds a third-party integration, secret, environment variable or dashboard step | No | | |
| Irreversible: drops or renames a column or table, or rewrites or deletes User data | No | The migration only inserts a Toggle row | |
| Cannot be proved in CI (real device, real external API, Gemini or Google Health) | No | Testing Library, pgTAP and Playwright cover it; a new Playwright journey (`e2e/pick-several.spec.ts`) proves the hold and the add inside the bottom sheet | |
| Touches sign-in, RLS policies or what one User can see of another | No | Uses the existing Entry insert and its policies unchanged | |
| Changes the guardrails (CI, deploy, hooks, rulesets, AGENTS.md, constitution, workflow) | No | | |
| Contradicts an ADR or needs a new one | No | Follows ADR 0001 and 0008; spec 014 listed picker selection as out of scope at the time, which this supersedes | |
| Size L or XL | No | Two small Slices on the existing picker and selection pieces | |

**Size**: M

**Human review**: Not needed
