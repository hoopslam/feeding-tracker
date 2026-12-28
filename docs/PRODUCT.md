# Product

A private log for two parents and one baby. It should be usable with one hand, half asleep, with no doubt about whether something was saved or who did it.

## Screens

- **Home.** The dock at the top starts Left, Right, Bottle, or Sleep in one tap and logs a change in two. A ring and "Next" mark the side to use next. It is at the top, not in thumb reach, so that it and the tab bar are not mis-tapped. Under it, a strip shows the time since the last feed and change, and how long the baby has been awake. Both stay put while the rest scrolls: the running session with its time and controls, then the eight latest entries. For 30 minutes after a session, Continue reopens it.
- **Logs.** Every entry, filtered by kind, with + to add a past one.
- **Data.** Seven-day averages with their change from the week before, today so far, weight and height against WHO bands, a 24-hour clock, and daily charts for 7 days, 30 days, or a month. A button shares a plain-text summary for a checkup, without the baby's name because the text leaves the app.
- **Care.** Eight soothing sounds, each started and stopped with one tap, that keep playing in the background, and high-contrast cards.
- **Settings.** Baby, sharing, sources, language, units, and whether to track sleep. Off hides the Sleep button, Continue for a sleep, awake time, sleep statistics, and the day clock's sleep ring. It applies to this phone only, and entries stay in Logs. Sharing holds the account, household members, invites, and partner notifications.

## Rules

- One timer runs at a time. Starting a feed ends a sleep, and the other way round. Logging a change touches neither.
- Starts, stops, changes, and deletes offer Undo for at least ten seconds. Only leaving a household or removing someone asks first.
- Stopping a feed also offers Wet and Dirty, because a change often follows.
- Editors save as you type.
- A running timer shows as a pill above the tab bar, except on Home and the timer's own screens, so there is never a second Stop.
- Joining a partner's log switches this phone to it. A log already on the phone is kept, not mixed in.
- Wording describes what was logged. It never says "too much" or "not enough". The line "Not medical advice" stays.
- Averages skip days with no entries of that kind.
- Anything too long to be real is probably a forgotten entry. Feed and change gaps over 12 hours, and awake stretches and single sleeps over 14 hours, stay in Logs but out of averages and records. The limits are in `src/domain/limits.ts`.
- Home shows "not logged lately" instead of a change or awake time over its limit. The time since a feed always shows. A sleep that runs past its limit asks "Still sleeping?" and takes the wake time.
- Sleep and awake time per day need three complete days in the week. A day is complete when sleep was logged and no awake stretch over the limit touches it. The time before the first logged sleep counts as such a stretch.
- In statistics, breast records that start within 15 minutes of the previous one ending are one feed. Switching sides still saves two.
- Changes from the week before are neutral: a sign and an amount, in no good or bad color.
- Themes are Night (default) and Day. All colours, sizes, and spacing are tokens in `src/ui/theme.ts`, and a test enforces text contrast of at least 4.5:1.
- Icons are Lucide, plus three Tabler outlines: diaper, bottle, and sleep.
- English and Korean have the same keys in `src/i18n/index.ts`.

## Not built

- Checks with a screen reader and very large fonts on a real phone.
- Korean titles and notes on the Sources screen (`src/domain/sources.ts`).
- Cancelling an open invite from the app. The server function `revoke_invite` exists.
- Account deletion, iOS, a store listing, widgets, and head circumference.
