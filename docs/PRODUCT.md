# Product

A private log for two parents and one baby. It should be usable with one hand, half asleep, with no doubt about whether something was saved or who did it.

## Screens

- **Home.** At the top are the name, the age in days, and a picture in the sun by day or the moon by night. It follows the timer: one for every day, and one each for a running feed, sleep, and tummy time. Parents can choose a photo for each; a missing one falls back to the everyday photo, and without that an animated drawing shows. Tapping it opens the photos. Under it a folder has tabs for Feed, Change, Sleep, and Tummy, and the phone remembers the last one. The open tab and its panel share one soft fill in the color of that kind. At night the fills are only tinted and the marks and labels carry the color. Each tab holds only its own buttons, and each button logs or starts in one tap: Left, Right, and Bottle; Wet, Dirty, and Mixed; Start sleep; or Start, Log 3 min, and Log 5 min for tummy time, because hands are busy while it happens. While a timer runs, the buttons of its kind turn into the timer, with Stop, and with pause and the other side for a breastfeed, or the amount for a bottle: a tap steps it by 10 ml, and tapping the number types one. Tapping the time opens the entry. The folder is near the top, not in thumb reach, so that it and the tab bar are not mis-tapped. Under it scrolls every entry of that kind, newest first, with more loaded at the end of the list: the time since the last one in large type at the top, and the time from each start to the next between the rows. Sleep shows how long the baby has been awake instead, and Tummy shows today's total, with no target. Each day's name has an Add button beside it that opens the form for an entry on that day. Today is always there, also before its first entry. On an earlier day the time starts empty and has to be picked. No list mixes the kinds; *Daily rhythm* on Data shows them together.
- **Data.** From now outwards. *Today so far*: when the next feed is likely, from the usual gap, and today's feeds, milk, changes, sleep, and tummy time against what the last seven days had reached by this time of day. *Daily rhythm*: a week with each day as a bar from midnight to midnight, so habits line up as columns; a tap shows a day's totals, and the arrows go back a week. *Worth noticing*: up to four facts, left out until there is enough to say. *Trends*: the same folders as Home, each with daily bars for 7 or 30 days and its seven-day averages with their change from the week before. Then weight and height against WHO bands, and totals *so far*. A button shares a plain-text summary for a checkup, without the baby's name because the text leaves the app.
- **Care.** Eight soothing sounds, each started and stopped with one tap, that keep playing in the background, and high-contrast cards.
- **Settings.** Baby, baby photos, sharing, sources, language, units, and whether to track sleep and tummy time. Sleep off hides the Sleep tab unless a sleep is running, awake time, and sleep on the Data screen. Tummy time off hides its tab and statistics in the same way. Both apply to this phone only, and nothing logged is removed. Sharing holds the account, household members, invites, and partner notifications.

## Rules

- One timer runs at a time. Starting a feed, a sleep, or tummy time ends whatever was running. Logging a change, or finished tummy time in one tap, ends nothing.
- Nothing pops up after a tap, except when it was not saved. A mistake is fixed by opening the entry. Deleting an entry, leaving a household, and removing someone ask first.
- The dots on each entry show that it can be edited. The whole row opens it.
- A running entry is marked "In progress" in the list, with no time since.
- The feed, change, sleep, and tummy time forms share one layout and write nothing until Save. Leaving with changes asks first. A running entry opens in the same form, without an end, and keeps running.
- Baby photos stay on the phone they were chosen on. They are not synced, and the app says so.
- Buttons are round with a darker edge under them and no outline, unlike fields: solid for the main action, a soft fill for the rest, soft red for Delete.
- A running timer shows as a small pill above the tab bar on every tab, with Stop on it, also while Home's folder shows the same timer with all its controls. Tapping it opens that folder on Home. There is no separate timer screen.
- Joining a partner's log switches this phone to it. A log already on the phone is kept, not mixed in.
- Wording describes what was logged. It never says "too much" or "not enough". The line "Not medical advice" stays.
- Averages skip days with no entries of that kind.
- "Usual" needs three logged days. The next feed is an estimate from the average gap, worded as one, and never a reminder.
- In charts that draw the kinds together, each has its own shape as well as its own color.
- Anything too long to be real is probably a forgotten entry. Feed and change gaps over 12 hours, and awake stretches and single sleeps over 14 hours, and tummy time over 2 hours, stay in the list but out of averages and records. The limits are in `src/domain/limits.ts`.
- Home shows "Not logged lately" instead of a change or awake time over its limit, or a day after the last tummy time. The time since a feed always shows. A sleep that runs past its limit asks "Still sleeping?" and takes the wake time.
- Sleep and awake time per day need three complete days in the week. A day is complete when sleep was logged and no awake stretch over the limit touches it. The time before the first logged sleep counts as such a stretch.
- In statistics, breast records that start within 15 minutes of the previous one ending are one feed. Switching sides still saves two.
- Changes from the week before are neutral: a sign and an amount, in no good or bad color.
- Themes are Night (default) and Day. Night is a cartoon sky in moonlight, and Day is a warm peach nursery, a step below white. Clouds and hills sit behind the content, close to the background color so that text over them stays readable. All colours, sizes, and spacing are tokens in `src/ui/theme.ts`, and a test enforces text contrast of at least 4.5:1.
- The drawn baby and the sun rest while their screen is not open, and do not move when the phone asks for less motion.
- Icons are Lucide, plus three Tabler outlines: diaper, bottle, and sleep. The tummy time icon was drawn for this app.
- English and Korean have the same keys in `src/i18n/index.ts`.

## Not built

- Checks with a screen reader and very large fonts on a real phone.
- Korean titles and notes on the Sources screen (`src/domain/sources.ts`).
- Cancelling an open invite from the app. The server function `revoke_invite` exists.
- Sharing baby photos with a partner.
- Account deletion, iOS, a store listing, widgets, and head circumference.
