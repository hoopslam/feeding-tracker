# Product

A private log for two parents and one baby. It should be usable with one hand, half asleep, with no doubt about whether something was saved or who did it.

## Screens

- **Home.** The running session with its time and controls, or the time since the last feed, change, and sleep. Then the eight latest entries. The dock at the bottom starts Left, Right, Bottle, or Sleep in one tap and logs a change in two. It marks the side to use next. For 30 minutes after a session, Continue reopens it.
- **Logs.** Every entry, filtered by kind, with + to add a past one.
- **Data.** Weight and height against WHO bands, seven-day averages, a 24-hour clock, and daily charts for 7 days, 30 days, or a month.
- **Care.** Soothing sounds that keep playing in the background, and high-contrast cards.
- **Settings.** Baby, sharing, sources, language, units. Sharing holds the account, household members, invites, and partner notifications.

## Rules

- One timer runs at a time. Starting a feed ends a sleep, and the other way round. Logging a change touches neither.
- Starts, stops, changes, and deletes offer Undo for at least ten seconds. Only leaving a household or removing someone asks first.
- Editors save as you type.
- A running timer shows as a pill above the tab bar, except on Home and the timer's own screens, so there is never a second Stop.
- Joining a partner's log switches this phone to it. A log already on the phone is kept, not mixed in.
- Wording describes what was logged. It never says "too much" or "not enough". The line "Not medical advice" stays.
- Averages skip days with no entries of that kind, and feed and change gaps over 12 hours.
- Themes are Night (default) and Day. All colours, sizes, and spacing are tokens in `src/ui/theme.ts`, and a test enforces text contrast of at least 4.5:1.
- Icons are Lucide, plus three Tabler outlines: diaper, bottle, and sleep.
- English and Korean have the same keys in `src/i18n/index.ts`.

## Not built

- Checks with a screen reader and very large fonts on a real phone.
- Korean titles and notes on the Sources screen (`src/domain/sources.ts`).
- Cancelling an open invite from the app. The server function `revoke_invite` exists.
- Account deletion, iOS, a store listing, widgets, and head circumference.
