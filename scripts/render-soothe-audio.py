"""Build short seamless soothe loops and encode them as mono AAC."""

import math
import random
import struct
import subprocess
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "assets" / "audio"
SR = 22050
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
    beat = int(SR * 60 / 62)
    out = [0.0] * count
    for index in range(count):
        phase = index % beat
        if phase < int(0.09 * SR):
            t = phase / SR
            out[index] = math.sin(2 * math.pi * 52 * t) * math.exp(-t * 28)
        elif int(0.14 * SR) < phase < int(0.22 * SR):
            t = (phase - int(0.14 * SR)) / SR
            out[index] = 0.65 * math.sin(2 * math.pi * 42 * t) * math.exp(-t * 24)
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
        ["ffmpeg", "-y", "-i", str(wav_path), "-c:a", "aac", "-b:a", "48k", "-ac", "1", str(m4a_path)],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    wav_path.unlink()


def main() -> None:
    ROOT.mkdir(parents=True, exist_ok=True)
    count = SR * (LOOP + 2)
    makers = {
        "white": lambda: white(count),
        "pink": lambda: pink(count),
        "brown": lambda: brown(count),
        "shush": lambda: shush(count),
        "heartbeat": lambda: heartbeat(SR * LOOP),
        "rain": lambda: rain(count),
        "fan": lambda: fan(count),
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
