# Case study: two phones, one log

Baby Log is used by two parents on two phones. Either one can log while offline, often at night, and both should end up with the same log. This is about the part that was harder than it looked.

## The first design lost data quietly

Up to version 1.3.38, a phone asked the server for rows changed since the newest `updated_at` it had seen, and uploaded its own rows whole. Both are common, and both fail:

- **A skipped row.** In Postgres, `now()` is when a transaction began, not when it committed. A slow write can appear after a faster one while carrying an earlier time. A phone that had already moved past that time never asked for it again.
- **A silent overwrite.** Uploading a whole row replaces whatever is there, so an edit made offline could erase a newer edit from the other phone.

Neither raises an error. The two phones just disagree.

## What replaced it

**A revision number per household.** Every write takes the next number while holding a lock on the household's row, and keeps the lock until it commits. So revision order is commit order. A phone reads the household's current revision first, then fetches rows up to it. All of those are already committed, so moving the cursor there cannot skip one.

**Conditional uploads.** An update applies only if the server's row still has the revision the edit started from. If it does not, the phone merges three ways, using the copy it started from: a field changed on one side keeps that change, and a delete beats an edit. When both changed the same field, the later upload wins.

**An outbox in the same transaction.** A tap saves the row and its pending upload together in SQLite, so neither can exist without the other. Ids are made on the phone, so a retry after a lost response finds the row instead of adding a second one.

**One running timer.** Both parents can start a timer while offline. Whichever started last keeps running, and the other ends at the moment it began. Each phone can work this out alone and reach the same answer.

## How it is tested

The sync engine takes its database, server, clock, and network as inputs. Tests run two copies of it, each on its own SQLite database, against the real migrations on Postgres compiled to WebAssembly.

Each request has a hook before it reaches the server and after the server commits it. Throwing from the second one is a lost response. Running the other phone's actions from a hook puts them exactly between two requests, so a race becomes an ordinary repeatable test. [`tests/sync/sync.test.ts`](../tests/sync/sync.test.ts) names each case.

[`tests/sync/convergence.test.ts`](../tests/sync/convergence.test.ts) then does it at random: 120 steps of adds, edits, deletes, and timers, with dropped connections and actions landing mid-sync, from fixed seeds so a failure can be replayed. At the end both phones must hold the same rows, every row ever created must still exist, exactly the deleted ones must be deleted, and at most one timer may be running.

## What it costs, and what it does not cover

- Writes within one household wait for each other. With two people this does not matter.
- "Later upload wins" can drop one of two edits to the same field. It is predictable, and rare with two users.
- The test Postgres has one connection, so two transactions competing for the lock are not exercised.
- Old app builds still write whole rows, so both phones have to be updated together.

The design is described further in [ARCHITECTURE.md](ARCHITECTURE.md).
