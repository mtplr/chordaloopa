#!/usr/bin/env python3
"""Scarica e prepara i campioni in vendor/samples/. Richiede ffmpeg.

Uso: python3 -I scripts/fetch-samples.py <cartella-download-temporanea>
Le licenze delle fonti sono elencate in vendor/LICENSES.md.
"""
import re
import subprocess
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "vendor" / "samples"
RAW = "https://raw.githubusercontent.com"
VIRTUOSITY = f"{RAW}/sfzinstruments/virtuosity_drums/master/Samples"
FINGER = f"{RAW}/freepats/electric-bass-YR/main/samples/finger"
UPRIGHT = f"{RAW}/sfzinstruments/karoryfer.meatbass/master/Samples/pizz"
GUITAR = f"{RAW}/sfzinstruments/karoryfer.black-and-green-guitars/main/Samples/green/ord"
PIANO = "https://tonejs.github.io/audio/salamander"

# pezzo: (secondi, picco dB del layer forte, file layer piano, file layer forte)
DRUMS = {
    "kick": (0.6, -2, "mid/kick/mid_kick_snon_vl2_rr1", "mid/kick/mid_kick_snon_vl4_rr1"),
    "snare": (0.6, -3, "mid/snare/mid_snare_center_vl12", "mid/snare/mid_snare_center_vl30"),
    "rim": (0.35, -6, "mid/snare/mid_snare_crossstick_vl7", "mid/snare/mid_snare_crossstick_vl13"),
    "hhclosed": (0.25, -11, "mid/hh/mid_hh_closed_vl2_rr1", "mid/hh/mid_hh_closed_vl4_rr1"),
    "hhpedal": (0.3, -12, "mid/hh/mid_hh_pedal_vl2_rr1", "mid/hh/mid_hh_pedal_vl3_rr1"),
    "hhopen": (1.1, -11, "mid/hh/mid_hh_open_vl2_rr1", "mid/hh/mid_hh_open_vl4_rr1"),
    "tomhi": (0.9, -4, "mid/htom/mid_htom_center_vl6", "mid/htom/mid_htom_center_vl13"),
    "tomlow": (1.2, -4, "mid/ltom/mid_ltom_center_vl6", "mid/ltom/mid_ltom_center_vl13"),
    "ride": (2.2, -11, "mid/ride/mid_ride_ride_vl1_rr1", "mid/ride/mid_ride_ride_vl3_rr1"),
    "bell": (1.8, -10, "mid/ride/mid_ride_bell_vl1_rr1", "mid/ride/mid_ride_bell_vl3_rr1"),
    "crash": (3.0, -8, "mid/crash/mid_crash_crash_vl2_rr1", "mid/crash/mid_crash_crash_vl3_rr1"),
}
SHAKER = {
    "shaker": (0.3, -12, "perc/close/shaker/LShaker_Shake1D_rr1_Close", "perc/close/shaker/LShaker_Shake1U_rr1_Close"),
    "tambourine": (0.5, -11, "perc/close/tambourine/Tamb1_Shake_rr1_Close", "perc/close/tambourine/Tamb1_Shake_rr2_Close"),
}


def download(url, work):
    target = work / urllib.parse.unquote(url.split("://", 1)[1]).replace("/", "_")
    if not target.exists():
        print("scarico", url)
        request = urllib.request.Request(url, headers={"User-Agent": "sample-fetcher"})
        with urllib.request.urlopen(request, timeout=60) as response:
            target.write_bytes(response.read())
    return target


def peak_db(path):
    log = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", str(path), "-af",
         "pan=mono|c0=c0,volumedetect", "-f", "null", "-"],
        capture_output=True, text=True, check=True).stderr
    return float(re.search(r"max_volume: (-?[\d.]+) dB", log)[1])


def convert(source, target, seconds, gain, codec):
    target.parent.mkdir(parents=True, exist_ok=True)
    fade = seconds * 0.25
    chain = (f"pan=mono|c0=c0,volume={gain:.2f}dB,silenceremove=start_periods=1:start_threshold=-55dB,atrim=0:{seconds},"
             f"afade=t=out:st={seconds - fade:.3f}:d={fade:.3f}")
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(source),
                    "-af", chain, "-ac", "1", "-ar", "44100", *codec, str(target)], check=True)


WAV = ["-c:a", "pcm_s16le"]
MP3 = ["-c:a", "libmp3lame", "-q:a", "4"]


def main():
    work = Path(sys.argv[1])
    work.mkdir(parents=True, exist_ok=True)

    for name, (seconds, peak, soft, hard) in {**DRUMS, **SHAKER}.items():
        extension = ".wav" if name in SHAKER else ".flac"
        sources = [download(f"{VIRTUOSITY}/{path}{extension}", work) for path in (soft, hard)]
        for source, layer in zip(sources, ("soft", "hard")):
            # il layer debole cambia timbro; il volume lo decide la velocity
            gain = peak - peak_db(source) - (6 if layer == "soft" else 0)
            convert(source, OUT / "drums-acoustic" / f"{name}-{layer}.wav", seconds, gain, WAV)

    # basso elettrico: E1..D#2
    for note in ["E", "F", "F#", "G", "G#", "A", "A#", "B", "C", "C#", "D", "D#"]:
        source = download(f"{FINGER}/{urllib.parse.quote(note)}.flac", work)
        octave = 1 if note in ("E", "F", "F#", "G", "G#", "A", "A#", "B") else 2
        convert(source, OUT / "bass-finger" / f"{note.replace('#', 's')}{octave}.mp3",
                2.5, -3 - peak_db(source), MP3)

    for note in ["c1", "eb1", "gb1", "a1", "c2", "eb2", "gb2", "a2", "c3"]:
        source = download(f"{UPRIGHT}/{note}_vl3_rr1.wav", work)
        convert(source, OUT / "bass-upright" / f"{note}.mp3", 2.5, -3 - peak_db(source), MP3)

    for note in ["e3", "a3", "c4", "eb4", "gb4", "a4", "c5", "eb5", "gb5", "a5"]:
        source = download(f"{GUITAR}/twang_{note}_mf_rr1.wav", work)
        convert(source, OUT / "guitar" / f"{note}.mp3", 2.5, -6 - peak_db(source), MP3)

    for note in ["A1", "C2", "Ds2", "Fs2", "A2", "C3", "Ds3", "Fs3", "A3", "C4", "Ds4", "Fs4", "A4",
                 "C5", "Ds5", "Fs5", "A5", "C6"]:
        source = download(f"{PIANO}/{note}.mp3", work)
        target = OUT / "salamander" / f"{note}.mp3"
        if not target.exists():
            target.write_bytes(source.read_bytes())


if __name__ == "__main__":
    main()
