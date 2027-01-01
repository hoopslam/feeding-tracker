# Product

A private log for two parents and one baby. It should be usable with one hand, half asleep, with no doubt about whether something was saved or who did it.

## Screens

- **Home.** A folder at the top has tabs for Feed, Change, and Sleep, and the phone remembers the last one. The open tab and its panel share one soft fill in the color of that kind. At night every folder is the same neutral color and only the marks and labels are colored. Each tab holds only its own buttons, and each button logs or starts in one tap: Left, Right, and Bottle; Wet, Dirty, and Mixed; or Start sleep. A ring marks the side to use next. While a feed or sleep runs, its buttons turn into the timer, with Stop, and with pause and the other side for a breastfeed, or the amount for a bottle: a tap steps it by 10 ml, and tapping the number types one. Tapping the time opens the entry. The folder is at the top, not in thumb reach, so that it and the tab bar are not mis-tapped. Under it scroll the eight latest entries of that kind: the time since the last one in large type at the top, and the time from each start to the next between the rows. Sleep shows how long the baby has been awake instead.
- **Logs.** Every entry, in the same folder tabs as Home with All in front, and + to add a past one.
- **Data.** From now outwards. *Today so far*: when the next feed is likely, from the usual gap, and today's feeds, milk, changes, and sleep against what the last seven days had reached by this time of day. *Daily rhythm*: a week with each day as a bar from midnight to midnight, so habits line up as columns; a tap shows a day's totals, and the arrows go back a week. *Worth noticing*: up to four facts, left out until there is enough to say. *Trends*: the same folders as Home, each with daily bars for 7 or 30 days and its seven-day averages with their change from the week before. Then weight and height against WHO bands, and totals *so far*. A button shares a plain-text summary for a checkup, without the baby's name because the text leaves the app.
- **Care.** Eight soothing sounds, each started and stopped with one tap, that keep playing in the background, and high-contrast cards.
- **Settings.** Baby, sharing, sources, language, units, and whether to track sleep. Off hides the Sleep tab unless a sleep is running, awake time, and sleep on the Data screen. It applies to this phone only, and entries stay in Logs. Sharing holds the account, household members, invites, and partner notifications.

## Rules

- One timer runs at a time. Starting a feed ends a sleep, and the other way round. Logging a change touches neither.
- Nothing pops up after a tap, except when it was not saved. A mistake is fixed by opening the entry. Deleting an entry, leaving a household, and removing someone ask first.
- The dots on each entry show that it can be edited. The whole row opens it.
- A running entry is marked "In progress" in Home and Logs, with a ring around its icon and no time since.
- The feed, change, and sleep forms share one layout and write nothing until Save. Leaving with changes asks first. A running entry opens in the same form, without an end, and keeps running.
- Buttons are round and have no outline, unlike fields: solid for the main action, a soft fill for the rest, soft red for Delete.
- On the other tabs a running timer shows as a small pill above the tab bar, with Stop on it. Tapping it goes to Home, where the timer is. There is no separate timer screen.
- Joining a partner's log switches this phone to it. A log already on the phone is kept, not mixed in.
- Wording describes what was logged. It never says "too much" or "not enough". The line "Not medical advice" stays.
- Averages skip days with no entries of that kind.
- "Usual" needs three logged days. The next feed is an estimate from the average gap, worded as one, and never a reminder.
- In charts that draw sleep, feeds, and changes together, each has its own shape as well as its own color.
- Anything too long to be real is probably a forgotten entry. Feed and change gaps over 12 hours, and awake stretches and single sleeps over 14 hours, stay in Logs but out of averages and records. The limits are in `src/domain/limits.ts`.
- Home shows "Not logged lately" instead of a change or awake time over its limit. The time since a feed always shows. A sleep that runs past its limit asks "Still sleeping?" and takes the wake time.
- Sleep and awake time per day need three complete days in the week. A day is complete when sleep was logged and no awake stretch over the limit touches it. The time before the first logged sleep counts as such a stretch.
- In statistics, breast records that start within 15 minutes of the previous one ending are one feed. Switching sides still saves two.
- Changes from the week before are neutral: a sign and an amount, in no good or bad color.
- Themes are Night (default) and Day. Day is a soft lavender, not white or cream, to be easy on the eyes. All colours, sizes, and spacing are tokens in `src/ui/theme.ts`, and a test enforces text contrast of at least 4.5:1.
- Icons are Lucide, plus three Tabler outlines: diaper, bottle, and sleep.
- English and Korean have the same keys in `src/i18n/index.ts`.

## Not built

- Checks with a screen reader and very large fonts on a real phone.
- Korean titles and notes on the Sources screen (`src/domain/sources.ts`).
- Cancelling an open invite from the app. The server function `revoke_invite` exists.
- Account deletion, iOS, a store listing, widgets, and head circumference.
