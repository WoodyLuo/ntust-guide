#!/usr/bin/env python3
"""Add a slow Mandarin recitative vocal to the lo-fi Taiwan Tech anthem."""

import math
import subprocess
import tempfile
import wave
from array import array
from pathlib import Path


ROOT = Path(__file__).parent
INPUT = ROOT / "assets" / "ntust-anthem-lofi.wav"
OUTPUT = ROOT / "assets" / "ntust-anthem-lofi-vocal.wav"
SAMPLE_RATE = 22050
TEMPO = 72
BAR_SECONDS = 4 * 60 / TEMPO
VOICE = "Meijia"
VOICE_RATE = "90"

LYRIC_LINES = [
    "巍巍吾校，臺灣科大；濟濟群英，科技前鋒。",
    "日新月異，推廣教育；千錘百鍊，發展智能。",
    "深研科技，為經濟繁榮努力；砥礪志節，為國家建設獻身。",
    "唯精唯誠，至善至真；同心同德，必勝必成。",
    "濟濟群英，科技前鋒；千錘百鍊，發展智能。",
    "巍巍吾校，臺灣科大；巍巍吾校，臺灣科大。",
]


def read_pcm_voice(path):
    with wave.open(str(path), "rb") as audio:
        channels = audio.getnchannels()
        width = audio.getsampwidth()
        rate = audio.getframerate()
        frames = audio.getnframes()
        raw = audio.readframes(frames)
    if width != 2:
        raise RuntimeError(f"Unsupported voice sample width: {width} bytes")
    values = array("h")
    values.frombytes(raw)
    if channels == 1:
        return rate, array("f", (sample / 32768 for sample in values))
    mono = array("f")
    for index in range(0, count, channels):
        mono.append(sum(values[index:index + channels]) / (32768 * channels))
    return rate, mono


def resample(samples, source_rate, target_rate):
    if source_rate == target_rate:
        return samples
    output_count = round(len(samples) * target_rate / source_rate)
    result = array("f")
    ratio = source_rate / target_rate
    for index in range(output_count):
        source = index * ratio
        low = min(int(source), len(samples) - 1)
        high = min(low + 1, len(samples) - 1)
        fraction = source - low
        result.append(samples[low] * (1 - fraction) + samples[high] * fraction)
    return result


def soften_voice(samples):
    """Gently roll off the TTS brightness and bass rumble for a lo-fi fit."""
    output = array("f")
    previous_input = 0.0
    high_pass_state = 0.0
    low_pass_state = 0.0
    high_pass_alpha = .975
    low_pass_alpha = 1 - math.exp(-2 * math.pi * 5200 / SAMPLE_RATE)
    for sample in samples:
        high_pass_state = high_pass_alpha * (high_pass_state + sample - previous_input)
        previous_input = sample
        low_pass_state += low_pass_alpha * (high_pass_state - low_pass_state)
        output.append(low_pass_state)
    return output


def read_base_track():
    with wave.open(str(INPUT), "rb") as audio:
        channels = audio.getnchannels()
        width = audio.getsampwidth()
        rate = audio.getframerate()
        frames = audio.getnframes()
        raw = audio.readframes(frames)
    if channels != 2 or width != 2 or rate != SAMPLE_RATE:
        raise RuntimeError("The source lo-fi WAV must be 22.05 kHz, 16-bit stereo PCM")
    samples = array("h")
    samples.frombytes(raw)
    return samples, frames


def synthesize_voice_lines(temp_dir):
    lines = []
    for index, text in enumerate(LYRIC_LINES):
        path = Path(temp_dir) / f"line-{index + 1}.wav"
        subprocess.run(
            [
                "say", "-v", VOICE, "-r", VOICE_RATE,
                "--file-format=WAVE", "--data-format=LEI16@22050",
                "-o", str(path), text,
            ],
            check=True,
        )
        sample_rate, samples = read_pcm_voice(path)
        samples = resample(samples, sample_rate, SAMPLE_RATE)
        lines.append(soften_voice(samples))
    return lines


def main():
    base, frame_count = read_base_track()
    left = array("f", (base[index * 2] / 32768 for index in range(frame_count)))
    right = array("f", (base[index * 2 + 1] / 32768 for index in range(frame_count)))
    vocal_left = array("f", [0.0]) * frame_count
    vocal_right = array("f", [0.0]) * frame_count
    placements = []

    with tempfile.TemporaryDirectory(prefix="ntust-vocal-") as temp_dir:
        lines = synthesize_voice_lines(temp_dir)

    # One sung-recitative phrase per four-bar section, following the score's
    # broad phrasing and leaving space for the instrumental to breathe.
    for line_index, line in enumerate(lines):
        start = round((line_index * 4 * BAR_SECONDS + .34) * SAMPLE_RATE)
        end = min(frame_count, start + len(line))
        placements.append((start, end))
        for offset, sample in enumerate(line[:max(0, end - start)]):
            # Subtle double-tracked stereo image, without imitating the reference voice.
            position = start + offset
            vocal_left[position] += sample * .35
            vocal_right[position] += sample * .37

    # Add soft, short echoes to tuck the synthesized recitation into the bed.
    delay_a = int(.115 * SAMPLE_RATE)
    delay_b = int(.245 * SAMPLE_RATE)
    for index in range(frame_count):
        dry_left = vocal_left[index]
        dry_right = vocal_right[index]
        wet_left = dry_left
        wet_right = dry_right
        if index >= delay_a:
            wet_left += vocal_left[index - delay_a] * .16
            wet_right += vocal_right[index - delay_a] * .16
        if index >= delay_b:
            wet_left += vocal_right[index - delay_b] * .07
            wet_right += vocal_left[index - delay_b] * .07
        vocal_left[index] = wet_left
        vocal_right[index] = wet_right

    pcm = array("h")
    fade_frames = int(.28 * SAMPLE_RATE)
    for index in range(frame_count):
        duck = 1.0
        for start, end in placements:
            if start - fade_frames <= index < end + fade_frames:
                if index < start:
                    blend = (index - (start - fade_frames)) / fade_frames
                elif index >= end:
                    blend = (end + fade_frames - index) / fade_frames
                else:
                    blend = 1.0
                duck = min(duck, 1.0 - .24 * max(0.0, min(1.0, blend)))
        for channel, voice in ((left, vocal_left), (right, vocal_right)):
            mixed = channel[index] * duck + voice[index]
            # Soft saturation keeps the center vocal clear without hard clipping.
            mixed = mixed / (1 + abs(mixed) * .16)
            pcm.append(int(max(-.98, min(.98, mixed)) * 32767))

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUTPUT), "wb") as audio:
        audio.setnchannels(2)
        audio.setsampwidth(2)
        audio.setframerate(SAMPLE_RATE)
        audio.writeframes(pcm.tobytes())
    print(f"Wrote {OUTPUT} ({frame_count / SAMPLE_RATE:.1f}s, Mandarin recitative vocals, lo-fi)")


if __name__ == "__main__":
    main()
