#!/usr/bin/env python3
"""Render a mellow lo-fi instrumental sketch of the supplied anthem score."""

from array import array
import math
import random
import wave
from pathlib import Path


SAMPLE_RATE = 22050
TEMPO = 72
BEAT_SECONDS = 60 / TEMPO
TABLE_SIZE = 4096
OUTPUT = Path(__file__).parent / "assets" / "ntust-anthem-lofi.wav"

# The supplied jianpu is treated as C major (1 = C4). Short note values keep
# the melody's recognizable contour while leaving room for a laid-back groove.
BARS = [
    [(1, .75), (1, .75), (5, 1.25), (1, 1.25)],
    [(2, 1), (2, .75), (3, .75), (2, 1.5)],
    [(3, 1), (5, 1), (5, .75), (6, 1.25)],
    [(1, .75), (6, .5), (5, .5), (3, .75), (5, 1.5)],
    [(6, 1), (1, 1), (2, .75), (1, 1.25)],
    [(5, .75), (6, .75), (1, .5), (2, .5), (3, 1.5)],
    [(3, .75), (2, .5), (3, .5), (5, 1), (6, 1.25)],
    [(3, .75), (6, .75), (1, .75), (2, .75), (1, 1)],
    [(3, .5), (3, .5), (5, .75), (3, .5), (0, .5), (2, 1.25)],
    [(3, .5), (2, .5), (3, .5), (2, .5), (6, .75), (2, .75), (0, .5)],
    [(1, .75), (1, .5), (2, .5), (1, .75), (0, .5), (6, 1)],
    [(5, .5), (5, .5), (6, .5), (5, .5), (3, .75), (6, .75), (0, .5)],
    [(0, 1), (5, .5), (5, .5), (5, .5), (6, .5), (0, .5), (6, .5)],
    [(6, .5), (6, .5), (1, 1), (0, .5), (6, .5), (1, .5), (6, .5)],
    [(2, 1), (0, .5), (2, .5), (2, 1), (2, 1)],
    [(3, 4)],
    [(1, .75), (1, .75), (5, 1.25), (1, 1.25)],
    [(2, 1), (2, .75), (3, .75), (2, 1.5)],
    [(3, .75), (2, .5), (3, .5), (5, 1), (6, 1.25)],
    [(3, .75), (6, .75), (1, .75), (2, .75), (1, 1)],
    [(5, 1), (5, .75), (3, .75), (5, 1.5)],
    [(2, 1), (2, .75), (3, .75), (2, 1.5)],
    [(5, 1), (5, .75), (3, .75), (5, 1.5)],
    [(2, 1), (2, 1), (0, 1), (3, 1)],
    [(1, 4)],
]

CHORDS = [
    (48, [48, 55, 60, 64]),  # C
    (45, [45, 52, 57, 60]),  # Am
    (41, [41, 48, 53, 57]),  # F
    (43, [43, 50, 55, 59]),  # G
    (45, [45, 52, 57, 60]),
    (40, [40, 47, 52, 55]),  # Em
    (41, [41, 48, 53, 57]),
    (43, [43, 50, 55, 59]),
    (48, [48, 55, 60, 64]),
    (43, [43, 50, 55, 59]),
    (41, [41, 48, 53, 57]),
    (45, [45, 52, 57, 60]),
    (40, [40, 47, 52, 55]),
    (41, [41, 48, 53, 57]),
    (43, [43, 50, 55, 59]),
    (43, [43, 50, 55, 59]),
    (48, [48, 55, 60, 64]),
    (45, [45, 52, 57, 60]),
    (41, [41, 48, 53, 57]),
    (43, [43, 50, 55, 59]),
    (45, [45, 52, 57, 60]),
    (41, [41, 48, 53, 57]),
    (43, [43, 50, 55, 59]),
    (43, [43, 50, 55, 59]),
    (48, [48, 55, 60, 64]),  # C ending
]


def wavetable(partials):
    table = array("f")
    total = sum(abs(amplitude) for _, amplitude in partials)
    for index in range(TABLE_SIZE):
        phase = 2 * math.pi * index / TABLE_SIZE
        value = sum(amplitude * math.sin(harmonic * phase) for harmonic, amplitude in partials)
        table.append(value / total)
    return table


RHODES = wavetable([(1, 1.0), (2, .24), (3, .075), (4, .018)])
LEAD = wavetable([(1, 1.0), (2, .12), (3, .035)])
PAD = wavetable([(1, 1.0), (2, .08), (3, .015)])
BASS = wavetable([(1, 1.0), (2, .12), (3, .025)])


def midi_frequency(note):
    return 440 * (2 ** ((note - 69) / 12))


def pan_gains(pan):
    pan = max(-1.0, min(1.0, pan))
    return math.sqrt((1 - pan) / 2), math.sqrt((1 + pan) / 2)


def add_tone(left, right, start, beats, note, volume, table, pan=0.0,
             attack=.012, decay=.75, release=.20, sustain_floor=.62):
    start_sample = max(0, int(start * SAMPLE_RATE))
    note_samples = max(1, int(beats * BEAT_SECONDS * SAMPLE_RATE))
    release_samples = int(release * 3 * SAMPLE_RATE)
    end_sample = min(len(left), start_sample + note_samples + release_samples)
    if start_sample >= end_sample:
        return
    left_gain, right_gain = pan_gains(pan)
    frequency = midi_frequency(note)
    phase = 0.0
    phase_step = frequency / SAMPLE_RATE
    attack_step = 1 - math.exp(-1 / (SAMPLE_RATE * attack))
    decay_step = math.exp(-1 / (SAMPLE_RATE * decay))
    release_step = math.exp(-1 / (SAMPLE_RATE * max(.035, release * .42)))
    attack_env = 0.0
    sustain_env = 1.0
    release_env = 1.0
    for offset in range(end_sample - start_sample):
        attack_env += (1 - attack_env) * attack_step
        if offset < note_samples:
            sustain_env = max(sustain_floor, sustain_env * decay_step)
        else:
            release_env *= release_step
        envelope = attack_env * sustain_env * release_env * volume
        table_position = phase * TABLE_SIZE
        table_index = int(table_position)
        fraction = table_position - table_index
        sample = table[table_index] * (1 - fraction) + table[(table_index + 1) % TABLE_SIZE] * fraction
        destination = start_sample + offset
        left[destination] += sample * envelope * left_gain
        right[destination] += sample * envelope * right_gain
        phase += phase_step
        if phase >= 1:
            phase -= 1


def add_kick(left, right, start, volume=.26):
    start_sample = int(start * SAMPLE_RATE)
    count = int(.23 * SAMPLE_RATE)
    phase = 0.0
    left_gain, right_gain = pan_gains(-.025)
    for offset in range(count):
        elapsed = offset / SAMPLE_RATE
        frequency = 43 + 55 * math.exp(-elapsed / .032)
        phase += frequency / SAMPLE_RATE
        if phase >= 1:
            phase -= 1
        envelope = math.exp(-elapsed / .11)
        click = (random.random() * 2 - 1) * math.exp(-elapsed / .008) * .12
        sample = (math.sin(phase * 2 * math.pi) + click) * envelope * volume
        index = start_sample + offset
        if index < len(left):
            left[index] += sample * left_gain
            right[index] += sample * right_gain


def add_soft_snare(left, right, start, volume=.075):
    start_sample = int(start * SAMPLE_RATE)
    count = int(.19 * SAMPLE_RATE)
    previous = 0.0
    left_gain, right_gain = pan_gains(.08)
    phase = 0.0
    for offset in range(count):
        elapsed = offset / SAMPLE_RATE
        white = random.random() * 2 - 1
        high_pass = white - previous * .84
        previous = white
        phase += (175 + 65 * math.exp(-elapsed / .045)) / SAMPLE_RATE
        noise = high_pass * math.exp(-elapsed / .055) * .72
        tone = math.sin(phase * 2 * math.pi) * math.exp(-elapsed / .065) * .28
        sample = (noise + tone) * volume
        index = start_sample + offset
        if index < len(left):
            left[index] += sample * left_gain
            right[index] += sample * right_gain


def add_hat(left, right, start, volume=.035, pan=0.0):
    start_sample = int(start * SAMPLE_RATE)
    count = int(.075 * SAMPLE_RATE)
    previous = 0.0
    left_gain, right_gain = pan_gains(pan)
    for offset in range(count):
        elapsed = offset / SAMPLE_RATE
        white = random.random() * 2 - 1
        high_pass = white - previous * .9
        previous = white
        envelope = math.exp(-elapsed / .022)
        sample = high_pass * envelope * volume
        index = start_sample + offset
        if index < len(left):
            left[index] += sample * left_gain
            right[index] += sample * right_gain


def add_chord(left, right, bar_start, chord, beat_offset, duration, volume, table, attack=.035):
    for voice_index, note in enumerate(chord):
        pan = (voice_index - (len(chord) - 1) / 2) * .055
        add_tone(left, right, bar_start + beat_offset, duration, note, volume,
                 table, pan=pan, attack=attack, decay=1.25, release=.22, sustain_floor=.54)


def render():
    random.seed(712)
    total_seconds = len(BARS) * 4 * BEAT_SECONDS + 2.8
    total_samples = int(total_seconds * SAMPLE_RATE)
    left = array("f", [0.0]) * total_samples
    right = array("f", [0.0]) * total_samples
    scale = [0, 2, 4, 5, 7, 9, 11]

    for bar_index, bar in enumerate(BARS):
        bar_start = bar_index * 4 * BEAT_SECONDS
        _, chord = CHORDS[bar_index]

        # Simple, sustained triadic harmony with a soft piano pulse.
        add_chord(left, right, bar_start, chord, 0, 3.95, .015, PAD, attack=.48)
        add_chord(left, right, bar_start, chord, 0, 1.8, .030, RHODES, attack=.055)
        add_chord(left, right, bar_start, chord, 2, 1.55, .018, RHODES, attack=.07)

        root = CHORDS[bar_index][0]
        add_tone(left, right, bar_start, 3.6, root - 12, .12, BASS,
                 pan=-.04, attack=.035, decay=1.3, release=.18, sustain_floor=.42)

        # The jianpu lead stays straight and soft, without swung phrasing.
        beat_position = 0.0
        for degree, duration in bar:
            if degree:
                start = bar_start + beat_position * BEAT_SECONDS
                pitch = 60 + scale[degree - 1]
                phrase_pan = -.10 if bar_index % 2 else .10
                add_tone(left, right, start, max(.20, duration * .94), pitch, .20, LEAD,
                         pan=phrase_pan, attack=.022, decay=.95, release=.20, sustain_floor=.60)
            beat_position += duration

        # A quiet, straight half-time lo-fi beat.
        add_kick(left, right, bar_start, .19)
        add_kick(left, right, bar_start + 2.5 * BEAT_SECONDS, .12)
        add_soft_snare(left, right, bar_start + 2 * BEAT_SECONDS, .072)
        for eighth in range(8):
            beat = eighth * .5
            accent = .023 if eighth in (0, 4) else .014
            add_hat(left, right, bar_start + beat * BEAT_SECONDS, accent,
                    pan=-.10 if eighth % 2 else .10)

    # Fine tape hiss and sparse vinyl crackle, kept well under the music.
    for index in range(total_samples):
        hiss = (random.random() * 2 - 1) * .00135
        left[index] += hiss
        right[index] += hiss * .94
    for _ in range(22):
        crackle_start = random.randrange(total_samples)
        crackle_len = random.randrange(18, 95)
        amplitude = random.uniform(.004, .014)
        for offset in range(crackle_len):
            index = crackle_start + offset
            if index >= total_samples:
                break
            decay = 1 - offset / crackle_len
            click = (1 if offset % 2 else -1) * amplitude * decay
            left[index] += click
            right[index] -= click * .72

    # Gentle tape-like echoes and a soft high-frequency roll-off.
    delay_a = int(.21 * SAMPLE_RATE)
    delay_b = int(.37 * SAMPLE_RATE)
    delay_c = int(.56 * SAMPLE_RATE)
    for index in range(total_samples):
        dry_left = left[index]
        dry_right = right[index]
        wet_left = dry_left
        wet_right = dry_right
        if index >= delay_a:
            wet_left += left[index - delay_a] * .18
            wet_right += right[index - delay_a] * .18
        if index >= delay_b:
            wet_left += right[index - delay_b] * .06
            wet_right += left[index - delay_b] * .06
        if index >= delay_c:
            wet_left += left[index - delay_c] * .035
            wet_right += right[index - delay_c] * .035
        left[index] = wet_left
        right[index] = wet_right

    filter_alpha = 1 - math.exp(-2 * math.pi * 7600 / SAMPLE_RATE)
    filtered_left = 0.0
    filtered_right = 0.0
    for index in range(total_samples):
        filtered_left += filter_alpha * (left[index] - filtered_left)
        filtered_right += filter_alpha * (right[index] - filtered_right)
        left[index] = filtered_left
        right[index] = filtered_right

    peak = 0.0
    for sample in left:
        peak = max(peak, abs(sample))
    for sample in right:
        peak = max(peak, abs(sample))
    gain = .88 / max(peak, .001)

    pcm = array("h")
    fade_in = int(.7 * SAMPLE_RATE)
    fade_out_start = total_samples - int(2.2 * SAMPLE_RATE)
    for index, (left_sample, right_sample) in enumerate(zip(left, right)):
        fade = min(1.0, index / max(1, fade_in))
        if index > fade_out_start:
            fade = min(fade, max(0.0, (total_samples - index) / (total_samples - fade_out_start)))
        for sample in (left_sample, right_sample):
            scaled = sample * gain * fade
            softened = scaled / (1 + abs(scaled) * .12)
            pcm.append(int(max(-1.0, min(1.0, softened)) * 32767))

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    if pcm.itemsize != 2:
        raise RuntimeError("Expected 16-bit PCM samples")
    with wave.open(str(OUTPUT), "wb") as wav:
        wav.setnchannels(2)
        wav.setsampwidth(2)
        wav.setframerate(SAMPLE_RATE)
        wav.writeframes(pcm.tobytes())

    print(f"Wrote {OUTPUT} ({total_seconds:.1f}s, {SAMPLE_RATE} Hz, stereo PCM, {TEMPO} BPM lo-fi)")


if __name__ == "__main__":
    render()
