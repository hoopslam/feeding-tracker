"""Build short seamless soothe loops and encode them as stereo AAC-LC.

Android ExoPlayer reports ffmpeg's 22050 Hz mono AAC, and its priming edit
list, as playing while the decoder stays silent. 44.1 kHz stereo AAC-LC with
no edit list is the container the phone actually plays. Rain is a recording,
not made here.
"""

import math
import random
import struct
import subprocess
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "assets" / "audio"
SR = 44100
LOOP = 30
FADE = int(0.6 * SR)


def white(count: int, scale: float = 1) -> list[float]:
    return [random.uniform(-scale, scale) for _ in range(count)]


def pink(count: int) -> list[float]:
    b0 = b1 = b2 = b3 = b4 = b5 = b6 = 0.0
    out: list[float] = []
    for _ in range(count):
        sample = random.uniform(-1, 1)
        b0 = 0.99886 * b0 + sample * 0.0555179
        b1 = 0.99332 * b1 + sample * 0.0750759
        b2 = 0.96900 * b2 + sample * 0.1538520
        b3 = 0.86650 * b3 + sample * 0.3104856
        b4 = 0.55000 * b4 + sample * 0.5329522
        b5 = -0.7616 * b5 - sample * 0.0168980
        out.append(b0 + b1 + b2 + b3 + b4 + b5 + b6 + sample * 0.5362)
        b6 = sample * 0.115926
    return out


def brown(count: int) -> list[float]:
    acc = 0.0
    out: list[float] = []
    for _ in range(count):
        acc = max(-1.0, min(1.0, acc + random.uniform(-1, 1) * 0.04))
        out.append(acc)
    return out


def shush(count: int) -> list[float]:
    slow = 0.0
    out: list[float] = []
    for sample in white(count):
        slow = slow * 0.92 + sample * 0.08
        out.append((sample - slow) * 1.4)
    return out


def heartbeat(count: int) -> list[float]:
    # 62 bpm. The thump carries 140 Hz and a short click so a phone speaker,
    # which cannot reproduce a 50 Hz sine, still makes an audible beat.
    beat = int(round(SR * 60 / 62))
    out = [0.0] * count
    beats = count // beat
    for step in range(beats):
        origin = step * beat
        for at, dur, amp, freq in ((0.02, 0.11, 1.0, 140), (0.16, 0.08, 0.7, 100)):
            begin = origin + int(at * SR)
            length = int(dur * SR)
            for index in range(length):
                if begin + index >= count:
                    break
                t = index / SR
                env = math.exp(-t * 16) * (1 - math.exp(-t * 220))
                click = random.uniform(-1, 1) * math.exp(-t * 80)
                tone = math.sin(2 * math.pi * freq * t)
                out[begin + index] += amp * env * (0.62 * tone + 0.38 * click)
    return out


def rain(count: int) -> list[float]:
    acc = 0.0
    out = [0.0] * count
    for index in range(count):
        acc = acc * 0.97 + random.uniform(-1, 1) * 0.03
        out[index] = acc * 0.55
        if random.random() < 0.018:
            length = min(90, count - index)
            for step in range(length):
                out[index + step] += math.sin(2 * math.pi * 1600 * step / SR) * math.exp(-step / 28) * 0.35
    return out


def fan(count: int) -> list[float]:
    out: list[float] = []
    for index in range(count):
        t = index / SR
        hum = 0.22 * math.sin(2 * math.pi * 55 * t) + 0.08 * math.sin(2 * math.pi * 110 * t)
        whoosh = random.uniform(-1, 1) * (0.28 + 0.12 * math.sin(2 * math.pi * 16 * t))
        out.append(hum + whoosh)
    return out


def normalize(samples: list[float], peak: float = 0.85) -> list[float]:
    loudest = max((abs(sample) for sample in samples), default=1) or 1
    return [sample / loudest * peak for sample in samples]


def seamless(samples: list[float]) -> list[float]:
    if len(samples) <= FADE * 2:
        return samples
    head = samples[:FADE]
    tail = samples[-FADE:]
    body = samples[FADE:-FADE]
    mixed = [tail[index] * (1 - index / FADE) + head[index] * (index / FADE) for index in range(FADE)]
    return mixed + body


def write_wav(path: Path, samples: list[float]) -> None:
    with wave.open(str(path), "w") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(SR)
        frames = b"".join(struct.pack("<h", max(-32767, min(32767, int(sample * 32767)))) for sample in samples)
        handle.writeframes(frames)


def encode(wav_path: Path, m4a_path: Path) -> None:
    subprocess.run(
        [
            "ffmpeg", "-y", "-i", str(wav_path),
            "-af", "loudnorm=I=-16:TP=-1.5:LRA=7",
            "-c:a", "aac", "-profile:a", "aac_low", "-b:a", "128k",
            "-ar", "44100", "-ac", "2",
            "-movflags", "+faststart", "-use_editlist", "0",
            str(m4a_path),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    wav_path.unlink()


def main() -> None:
    ROOT.mkdir(parents=True, exist_ok=True)
    count = SR * (LOOP + 2)
    makers = {
        "brown": lambda: brown(count),
        "heartbeat": lambda: heartbeat(SR * LOOP),
    }
    for name, maker in makers.items():
        random.seed(name)
        samples = normalize(maker())
        if name != "heartbeat":
            samples = seamless(samples)
            samples = samples[: SR * LOOP]
        write_wav(ROOT / f"{name}.wav", samples)
        encode(ROOT / f"{name}.wav", ROOT / f"{name}.m4a")
        print(name, (ROOT / f"{name}.m4a").stat().st_size)


if __name__ == "__main__":
    main()
