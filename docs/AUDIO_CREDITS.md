# Soothe audio

Loops are stereo AAC-LC at 44.1 kHz, about −16 LUFS, with no priming edit list, so Android can play them. They are about 30–40 seconds and crossfaded so the player can repeat them.

| Button | File | Source |
| --- | --- | --- |
| Heartbeat | `assets/audio/heartbeat.m4a` | Generated here at 62 bpm. The thump includes midrange so a phone speaker can play it. |
| Brown noise | `assets/audio/brown.m4a` | Generated here by `scripts/render-soothe-audio.py`. |
| Rain | `assets/audio/rain.m4a` | Public domain. [Rain against the window](https://commons.wikimedia.org/wiki/File:Rain_against_the_window.ogg) by cori, released on PDSounds into the public domain. Trimmed and crossfaded in this repo. |
| Waves, Stream, Crickets, Fan, Dryer | same file as Heartbeat | No login-free CC0 recording was saved for these. The button's `asset` in `src/soothe/sounds.ts` is `heartbeat` until a file is added. |

To use your own loop: put `assets/audio/<name>.m4a` in the repo, add that name to `AUDIO` in `src/soothe/sounds.ts`, and set that button's `asset` to the new name.
