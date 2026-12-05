#!/usr/bin/env python3
"""
Генератор оффлайн-озвучки для «Татар теле» через RHVoice (Talgat).
Озвучивает:
- все слова и целевые предложения из 36 уроков (lessons.js),
- все 39 букв алфавита (alphabet.js),
- все 400 комбинаций Конструктора предложений (sentences.js).
"""

import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "app" / "src" / "main" / "assets"
LESSONS_JS = ASSETS / "js" / "data" / "lessons.js"
ALPHABET_JS = ASSETS / "js" / "data" / "alphabet.js"
SENTENCES_JS = ASSETS / "js" / "data" / "sentences.js"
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
        # Извлекаем компоненты конструктора для генерации всех комбинаций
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

    return sorted(phrases)


def synth_with_rhvoice(text: str, out_ogg: Path, rhvoice_bin: str, ffmpeg_bin: str) -> bool:
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        wav_path = Path(tmp.name)
    try:
        proc = subprocess.run(
            [rhvoice_bin, "-p", "talgat", "-o", str(wav_path)],
            input=text.encode("utf-8"),
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=20,
        )
        if proc.returncode != 0 or not wav_path.exists() or wav_path.stat().st_size == 0:
            return False

        if ffmpeg_bin:
            ff = subprocess.run(
                [
                    ffmpeg_bin, "-y", "-i", str(wav_path),
                    "-c:a", "libopus", "-b:a", "22k", "-vbr", "on",
                    str(out_ogg)
                ],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=20,
            )
            return ff.returncode == 0 and out_ogg.exists()
        shutil.copy2(wav_path, out_ogg.with_suffix(".wav"))
        return True
    except Exception:
        return False
    finally:
        if wav_path.exists():
            wav_path.unlink(missing_ok=True)


def main():
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    phrases = collect_phrases()
    print(f"Found {len(phrases)} unique Tatar words/phrases (lessons + alphabet + sentence builder).")

    rhvoice_bin = shutil.which("RHVoice-test") or shutil.which("rhvoice-test")
    ffmpeg_bin = shutil.which("ffmpeg")

    manifest = {}
    generated = 0

    for text in phrases:
        key = fnv1a_32_hex(text)
        ogg_file = AUDIO_DIR / f"{key}.ogg"
        if ogg_file.exists():
            manifest[key] = f"audio/{ogg_file.name}"
            continue
        if rhvoice_bin and synth_with_rhvoice(text, ogg_file, rhvoice_bin, ffmpeg_bin):
            if ogg_file.exists():
                manifest[key] = f"audio/{ogg_file.name}"
                generated += 1

    MANIFEST_JS.write_text(
        "window.AUDIO_MANIFEST = " + json.dumps(manifest, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8"
    )
    print(f"Generated {generated} new OGG files. Total in manifest: {len(manifest)}.")


if __name__ == "__main__":
    main()
