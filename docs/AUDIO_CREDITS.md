# Soothe audio

Loops are stereo AAC-LC at 44.1 kHz, about −16 LUFS, with no priming edit list, so Android can play them. Recordings are trimmed and crossfaded so the player can repeat them.

| Button | File | Source |
| --- | --- | --- |
| Heartbeat | `assets/audio/heartbeat.m4a` | Generated here at 62 bpm. The thump includes midrange so a phone speaker can play it. |
| Brown noise | `assets/audio/brown.m4a` | Generated here by `scripts/render-soothe-audio.py`. |
| Waves | `assets/audio/waves.m4a` | David's recording. The file-to-name match is the least certain of this set. |
| Rain | `assets/audio/rain.m4a` | David's recording. Replaces the earlier public-domain rain loop. |
| Water flow | `assets/audio/waterflow.m4a` | David's recording. |
| Train | `assets/audio/train.m4a` | David's recording. |
| Crickets | `assets/audio/crickets.m4a` | David's recording. |

To use your own loop: put `assets/audio/<name>.m4a` in the repo, add that name to `AUDIO` in `src/soothe/sounds.ts`, and set that button's `asset` to the new name.
