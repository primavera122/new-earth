"""Generate AETHRA vocabulary audio with the Alba model used for the prologue."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np
from imageio_ffmpeg import get_ffmpeg_exe
from piper_tts import PiperVoice, SynthesisConfig

parser = argparse.ArgumentParser()
parser.add_argument("model", type=Path)
parser.add_argument("--limit", type=int)
args = parser.parse_args()
voice = PiperVoice.load(args.model)
settings = SynthesisConfig(length_scale=1.07, noise_scale=.48, noise_w_scale=.46)
rate = voice.config.sample_rate
words = list(json.loads(Path("study-ipa.json").read_text(encoding="utf-8")))
words = words[:args.limit]
output = Path("study-audio")
output.mkdir(exist_ok=True)
manifest = {}
gap = np.zeros(round(rate * .12), dtype=np.float32)
for offset in range(0, len(words), 100):
    clips = []
    entries = []
    cursor = 0
    for word in words[offset:offset+100]:
        spelling = word.upper() if word in {"bc", "dvd", "cd", "tv", "cd-rom", "ok"} else word
        raw = np.concatenate([part.audio_float_array for part in voice.synthesize(spelling, settings)])
        audible = np.flatnonzero(np.abs(raw) > .006)
        if not audible.size:
            raise ValueError(f"No speech generated for {word}")
        raw = raw[max(0, audible[0]-900):audible[-1]+1600]
        raw = np.tanh(raw * .18 / max(raw.std(), .001)) * .84
        entries.append((word, cursor / rate, len(raw) / rate))
        clips.extend([raw, gap])
        cursor += len(raw) + len(gap)
    # Use a seekable output so the MP3 carries gapless playback metadata.
    file = output / "speech.tmp.mp3"
    subprocess.run(
        [get_ffmpeg_exe(), "-v", "error", "-y", "-f", "f32le", "-ar", str(rate), "-ac", "1",
         "-i", "-", "-c:a", "libmp3lame", "-b:a", "32k", str(file)],
        input=np.concatenate(clips).astype("<f4").tobytes(), check=True,
    )
    name = hashlib.sha256(file.read_bytes()).hexdigest()[:20] + ".mp3"
    file.replace(output / name)
    for word, start, duration in entries:
        manifest[word] = [name, round(start, 4), round(duration, 4)]
(output / "index.json").write_text(json.dumps(manifest, separators=(",", ":")), encoding="utf-8")
