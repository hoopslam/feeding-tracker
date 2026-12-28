# Next version (1.5.0): change requests

Written 2026-12-28 against 1.4.0 (versionCode 48). Read [AGENTS.md](../AGENTS.md), [ARCHITECTURE.md](ARCHITECTURE.md) and [PRODUCT.md](PRODUCT.md) first.

**Status: approved by the owner on 2026-12-28.** Build everything in sections 1 to 7. Nothing here is waiting on a decision.

**Where to start:** 1.4.0 is merged into `main`. Work on the local branch `next/1.5.0` in this folder; it is not on GitHub. This file and the two new sound files are not committed yet, so commit them with your work. When the changes are done and the checks pass, push the branch and open a pull request into `main`.

## 1. Home

### 1.1 Move the action row back to the top

Problem: the dock (Left, Right, Bottle, Change, Sleep) sits directly on the tab bar, and both get mis-tapped. The owner accepts the loss of easy one-handed reach. The tab bar stays at the bottom.

```
 Name · age                    sync
 [L]   [R]  [Bottle]  [Change] [Sleep]   <- dock
 Feed 1h 12m        | Change | Awake     <- since-last strip
                    | 40m    | 2h 5m
 (running timer card, if any)
 Today
   ... recent entries ...
 Home  Logs  Data  Care  Settings        <- tab bar, unchanged
```

- In `src/app/(tabs)/index.tsx`, put `Dock` under the header with the strip below it. Both stay put while the list scrolls.
- In `Dock.tsx`, move the border and rounded corners to suit the top position. The change chooser (wet, dirty, both, cancel) still swaps in place.
- The toast stays at the bottom, above the tab bar, and must not cover it.
- Update the dock comment and `PRODUCT.md`, which both say the dock is at the bottom.

### 1.2 One fill colour for all feed buttons

Left or Right looks dark because `Dock.tsx` draws the side that is **not** suggested as an outline. It is the "use this side next" cue, not a left/right colour.

- Fill Left, Right and Bottle with the feed colour at all times.
- Keep the cue another way: the existing "Next" caption plus a ring around the suggested button.
- Remove `outlined` from `SessionGlyph` if nothing else uses it.

### 1.3 Compact since-last strip

Replace the large feed figure and the two half-width blocks in `LastFacts.tsx` with one row.

- Three columns in the same proportions and order as the dock: feed spans 3 of 5 slots, change 1, awake 1.
- Feed: label, value, and detail such as `Right 9m · 7:51 PM`.
- Change and awake: short label, value, and no long detail line.
- **Awake shows only the awake duration.** Remove `Sleep 1h 21m · 3:40 PM`.
- Columns stay in place. With no data, show `—`. While a feed or sleep runs, its column says it is running and does not disappear.
- Each column still opens its entry. Touch height at least 44.
- Check `12h 45m` and the Korean labels on a 360 dp wide screen.
- Keep "Continue <side>" working, below the strip.

## 2. Care: sounds

### 2.1 One-tap play and stop

In `src/app/(tabs)/care.tsx`:

| State | Tap | Result |
| --- | --- | --- |
| Nothing playing | any sound | selects it and starts it |
| Sound A playing | A | stops |
| Sound A playing | B | switches to B and keeps playing |

- Rename the Pause button to **Stop**, with a stop icon. The `stop` string already exists in both languages.
- Stop returns to the start of the loop and clears the lock-screen player.
- Highlight a tile only while its sound plays. When stopped, the Play button plays the last one chosen.
- A pause from the lock screen must leave the screen showing the stopped state.

### 2.2 Two new sounds, 4 x 2 grid

- Add `assets/audio/birds.m4a` (label "Birds", Lucide `Bird`) and `assets/audio/shhh.m4a` (label "Shush", Lucide `Wind`), with Korean labels, to `src/soothe/sounds.ts`.
- **Both files are untracked in git as of this writing.** Commit them. A fresh clone or worktree will not have them.
- **Re-encode them first.** Both are 48 kHz mono. `scripts/render-soothe-audio.py` records that some mono AAC files play silently on Android. Target stereo AAC-LC, 44.1 kHz, about -16 LUFS, no priming edit list, crossfaded loop. Measured now: birds -27 LUFS (much quieter than the rest), shush -21, rain -16.5.
- Grid: four per row, two rows. Check "Heartbeat", "Brown noise", "Water flow" and the Korean labels at that width.
- Add both to `docs/AUDIO_CREDITS.md` (the owner has not said where they came from, so write "source not recorded" and do not guess).

## 3. Data

### 3.1 Order and title

1. **7 day average** (renamed from "Average, last 7 days"; update Korean too)
2. Weight
3. Height
4. Day clock
5. Bottle chart
6. Sleep chart
7. Change chart

### 3.2 Range switch colour

The 7 days / 30 days / month switch uses the chart's colour: sleep blue on Sleep, change green on Change, feed yellow on Bottle. `Choice` in `controls.tsx` hard-codes `colors.feed`; add an optional colour that defaults to it. Add the text contrast pairs to `theme.test.ts`.

### 3.3 Awake per day and longest awake

- **Longest awake**: the longest time from one sleep's end to the next sleep's start in the 7 days, ignoring stretches over the awake limit (section 4).
- **Awake per day**: 24 h minus logged sleep, averaged over complete sleep days only. A complete day has sleep logged and no awake stretch over the limit touching it.
- With fewer than 3 complete days, show "Not enough sleep logged". Do not show a number. Without this rule, unlogged sleep reads as time awake.
- Apply the same complete-day rule to **Sleep per day**. Today one short nap on an otherwise unlogged day counts as that day's whole sleep.

## 4. Forgotten entries

What the code does now:

- Feed and change gaps over 12 h are already left out of the averages (`filteredGapSql` in `activityStats.ts`).
- "Awake between sleeps" has **no** limit, and a gap of nearly two days can count.
- "Longest sleep" has **no** limit, so a timer left running wins.
- Sleep per day counts a running sleep up to now.

Build:

| Value | Left out of averages and records when over |
| --- | --- |
| Feed gap | 12 h (unchanged) |
| Change gap | 12 h (unchanged) |
| Awake stretch | 14 h |
| One sleep | 14 h |

- Put the limits in one place in `src/domain`, and test each boundary.
- Nothing is deleted or edited. The entry stays in Logs and can be fixed there.
- A sleep over the limit also stays out of the sleep chart average.
- Home shows `—` with "not logged lately" instead of an awake or change time over its limit. Feed time always shows.
- A sleep running past the limit shows "Still sleeping?" with a way to set the wake time.

## 5. Less tedious logging

- **Change shortcut after a feed.** The "stopped" message for a feed offers Wet and Dirty chips beside Undo, because a change often happens then.
- **Track sleep switch** in Settings, on by default. Off hides the Sleep button, the awake column, and sleep stats and charts. The dock and strip widen to fill the space. History is kept.

Do **not** build a "Just woke up" entry. The owner decided against it.

Note: starting a feed already ends a running sleep, so nobody has to stop a sleep before feeding. Logging a change does not end it.

## 6. Feed counting

Switching sides saves each side as its own feed (`startSession` in `session.ts`). So "Feeds per day" counts left then right as two feeds, and the short gap between them pulls down "Time between feeds".

In statistics only, treat breast records that start within 15 minutes of the previous one ending as one feed. Stored rows do not change. Add a test that fails today.

## 7. More on the Data screen

All of these come from data already stored. Days are the phone's local calendar days.

| Item | Where | Definition |
| --- | --- | --- |
| Today so far | New card directly under 7 day average | Since midnight: feeds, bottle ml, wet, dirty. |
| Last dirty diaper | In Today so far | Time since the last `poop` or `both` entry. |
| Change from the week before | Beside each 7 day average | Compared with the 7 full days before, under the same rules. Leave out if either week has no value. |
| Night stretch | 7 day average | Longest gap between feed starts that begins between 19:00 and 07:00. The 12 h limit applies. |
| Breastfeeding | 7 day average | Minutes per day and the left/right split. |
| Formula and breast milk | 7 day average | Each one's share of bottle ml. |
| Weight gain per week | Weight card | From the last two weigh-ins at least 7 days apart. Leave out if there are none. |
| Checkup summary | Button at the bottom of Data | Plain text of the latest weight and height and the 7 day averages, sent through the system share sheet. |

Wording describes what was logged and never says "too much" or "not enough" about the baby (see PRODUCT.md). Changes from the week before are neutral, with no good or bad colours.

Home screen widgets, notification controls, reminders, medicine and temperature entries, pumping and other new features are **out of scope**.

## Done when

- `npm run typecheck`, `npm run lint`, `npm test` and `npm run test:ui` pass.
- Each fix has a test that failed before it.
- New strings exist in English and Korean.
- `PRODUCT.md` and `docs/images` match the new screens.
- Version is 1.5.0, versionCode 49.
- Checked on a real Android phone: dock and tab bar with no mis-taps, every sound looping and audible.
