#!/usr/bin/env python3
"""
Генератор ГРОМКОЙ и ЧЁТКОЙ оффлайн-озвучки (MP3 64k, динамическая нормализация + защита от обрезания коротких слов)
для всех 48 уроков, словаря, алфавита и конструктора предложений через RHVoice (татарский голос Talgat).
"""

import json
import re
import shutil
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "app" / "src" / "main" / "assets"
LESSONS_JS = ASSETS / "js" / "data" / "lessons.js"
ALPHABET_JS = ASSETS / "js" / "data" / "alphabet.js"
SENTENCES_JS = ASSETS / "js" / "data" / "sentences.js"
EXTRA_JS = ASSETS / "js" / "data" / "extra_content.js"
DICT_2000_JS = ASSETS / "js" / "data" / "dictionary_2000.js"
AUDIO_DIR = ASSETS / "audio"
MANIFEST_JS = ASSETS / "js" / "data" / "audio_manifest.js"


def normalize_text(text: str) -> str:
    return re.sub(r"\s+", " ", text.strip().lower())


def fnv1a_32_hex(text: str) -> str:
    h = 0x811C9DC5
    for ch in normalize_text(text):
        h ^= ord(ch)
        h = (h * 0x01000193) & 0xFFFFFFFF
    return f"t_{h:08x}"


def collect_phrases() -> list[str]:
    phrases = set()

    if LESSONS_JS.exists():
        content = LESSONS_JS.read_text(encoding="utf-8")
        for m in re.finditer(r'tt:\s*"([^"]+)"', content):
            phrases.add(m.group(1).strip())
        for m in re.finditer(r'target:\s*\[([^\]]+)\]', content):
            parts = re.findall(r'"([^"]+)"', m.group(1))
            if parts:
                phrases.add(" ".join(parts).strip())

    if ALPHABET_JS.exists():
        content = ALPHABET_JS.read_text(encoding="utf-8")
        for m in re.finditer(r'l:\s*"([^"]+)"', content):
            letter = m.group(1).split(" ")[0].strip()
            if letter:
                phrases.add(letter)

    if SENTENCES_JS.exists():
        content = SENTENCES_JS.read_text(encoding="utf-8")
        subs = re.findall(r'\{\s*tt:\s*"([^"]+)",[^\}]*ending:\s*"([^"]+)"\s*\}', content)
        times_block = re.search(r'times:\s*\[([\s\S]*?)\],', content)
        objs_block = re.search(r'objects:\s*\[([\s\S]*?)\],', content)
        times = re.findall(r'tt:\s*"([^"]*)"', times_block.group(1)) if times_block else [""]
        objs = re.findall(r'tt:\s*"([^"]+)"', objs_block.group(1)) if objs_block else []
        verb_forms = re.findall(r'forms:\s*\{([\s\S]*?)\}\s*\}', content)
        for vf in verb_forms:
            fmap = dict(re.findall(r'"(1s|2s|3s|1p)":\s*\{\s*tt:\s*"([^"]+)"', vf))
            for sub_tt, end_key in subs:
                v_tt = fmap.get(end_key)
                if not v_tt:
                    continue
                for t_tt in times:
                    for o_tt in objs:
                        parts = [p for p in (sub_tt, t_tt, o_tt, v_tt) if p]
                        phrases.add(" ".join(parts))

    if EXTRA_JS.exists():
        content = EXTRA_JS.read_text(encoding="utf-8")
        for m in re.finditer(r'(?:tt|full|reply):\s*"([^"]+)"', content):
            val = m.group(1).strip()
            if val:
                phrases.add(val)

    if DICT_2000_JS.exists():
        content = DICT_2000_JS.read_text(encoding="utf-8")
        for m in re.finditer(r'"tt":\s*"([^"]+)"', content):
            val = m.group(1).strip()
            if val:
                phrases.add(val)

    return sorted(phrases)


def synth_loud_mp3(text: str, out_mp3: Path, rhvoice_bin: str, ffmpeg_bin: str) -> bool:
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        wav_path = Path(tmp.name)
    try:
        # Замедляем чуть-чуть (-r -15) и поднимаем громкость (-v 100), чтобы Talgat произносил каждый слог чётко
        # Добавляем точку в конце, чтобы интонация была ровной и короткие слова не проглатывались
        spoken = text if text.endswith(("!", "?", ".")) else (text + ".")
        proc = subprocess.run(
            [rhvoice_bin, "-p", "talgat", "-v", "100", "-o", str(wav_path)],
            input=spoken.encode("utf-8"),
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=25,
        )
        if proc.returncode != 0 or not wav_path.exists() or wav_path.stat().st_size < 100:
            return False

        if ffmpeg_bin:
            # 1) highpass убирает бубнёж, 2) dynaudnorm выравнивает громкость, 3) volume=1.45 делает голос громким,
            # 4) adelay + apad гарантируют, что Android MediaPlayer не «съест» короткие слова типа «өй» или «су»!
            af = "atempo=0.96,highpass=f=85,treble=g=2.5:f=3200,dynaudnorm=p=0.95:m=15:s=5,volume=1.5,adelay=60|60,apad=pad_dur=0.25"
            ff = subprocess.run(
                [
                    ffmpeg_bin, "-y", "-i", str(wav_path),
                    "-af", af,
                    "-ar", "24000", "-ac", "1",
                    "-c:a", "libmp3lame", "-b:a", "64k",
                    str(out_mp3)
                ],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=25,
            )
            return ff.returncode == 0 and out_mp3.exists() and out_mp3.stat().st_size > 200
        shutil.copy2(wav_path, out_mp3.with_suffix(".wav"))
        return True
    except Exception:
        return False
    finally:
        if wav_path.exists():
            wav_path.unlink(missing_ok=True)


def main():
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    phrases = collect_phrases()
    print(f"Found {len(phrases)} unique Tatar words/phrases (75 lessons + alphabet + sentence builder).")

    rhvoice_bin = shutil.which("RHVoice-test") or shutil.which("rhvoice-test")
    ffmpeg_bin = shutil.which("ffmpeg")

    manifest = {}
    generated = 0

    to_gen = []
    for text in phrases:
        key = fnv1a_32_hex(text)
        mp3_file = AUDIO_DIR / f"{key}.mp3"
        if mp3_file.exists() and mp3_file.stat().st_size > 200:
            manifest[key] = f"audio/{mp3_file.name}"
        elif rhvoice_bin:
            to_gen.append((text, key, mp3_file))

    if to_gen:
        def _worker(item):
            t, k, path = item
            ok = synth_loud_mp3(t, path, rhvoice_bin, ffmpeg_bin)
            return (k, f"audio/{path.name}") if (ok and path.exists()) else None

        with ThreadPoolExecutor(max_workers=4) as ex:
            for res in ex.map(_worker, to_gen):
                if res:
                    manifest[res[0]] = res[1]
                    generated += 1

    MANIFEST_JS.write_text(
        "window.AUDIO_MANIFEST = " + json.dumps(manifest, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8"
    )
    print(f"Generated {generated} loud MP3 files. Total in manifest: {len(manifest)}.")


if __name__ == "__main__":
    main()
