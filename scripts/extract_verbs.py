#!/usr/bin/env python3
"""
Extract Japanese verbs and their Minna no Nihongo verb groups (1, 2, 3)
from src/data/vocab.json (read-only) and write src/data/verbs.json.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
VOCAB_PATH = ROOT_DIR / "src" / "data" / "vocab.json"
VERBS_PATH = ROOT_DIR / "src" / "data" / "verbs.json"

E_ROW = set("えけせてねへめれげぜでべぺ")
I_ROW = set("いきしちにひみりぎじび")

# Group 2 (Ichidan) verbs whose masu-stem ends in an i-row syllable
ICHIDAN_I_PAIRS = {
    ("います", "います"),
    ("見ます", "みます"),
    ("着ます", "きます"),
    ("起きます", "おきます"),
    ("降ります", "おります"),
    ("借ります", "かります"),
    ("浴びます", "あびます"),
    ("できます", "できます"),
    ("足ります", "たります"),
    ("過ぎます", "すぎます"),
    ("信じます", "しんじます"),
    ("閉じます", "とじます"),
    ("感じます", "かんじます"),
    ("落ちます", "おちます"),
    ("生きます", "いきます"),
    ("存じます", "ぞんじます"),
}

# Group 1 verbs ending in -します (when notes omit explicit Golongan)
GODAN_SU_FURIGANA = {
    "かします",
    "だします",
    "おします",
    "はなします",
    "けします",
    "かえします",
    "なおします",
    "さがします",
    "こわします",
    "わたします",
    "なくします",
    "むします",
    "おろします",
    "うつします",
    "さします",
    "ひっこします",
    "まわします",
    "うごかします",
    "おこします",
    "おとします",
    "ならします",
    "ぬらします",
    "かわかします",
    "ひやします",
    "わかします",
    "へらします",
    "ふやします",
    "つづけます",
    "とばします",
}

# Fixed polite greetings, expressions, and compound patterns unsuitable for direct verb conjugation drills
SKIP_EXACT = {
    "どうぞよろしくお願いします",
    "これからお世話になります",
    "〜でございます",
    "また今度お願いします",
    "行ってまいります",
    "いただきます",
    "おめでとうございます",
    "あけましておめでとうございます",
    "そろそろ失礼します",
    "お先に失礼します",
    "いってきます",
    "おじゃまします",
    "どうなさいますか",
    "どういうふうになさいますか",
    "〜でいらっしゃいます",
    "お世話になっております",
    "よろしくお願いいたします",
    "似ています",
    "楽しみにしています",
    "お願いします",
    "失礼いたします",
    "ご案内いたします",
    "ご連絡いたします",
    "ご説明いたします",
    "お送りします",
    "お持ちします",
    "お休みになります",
    "お越しになります",
}

SURU_ADVERB_PREFIXES = {"すっきり", "びっくり", "がっかり", "ゆっくり", "はっきり", "のんびり"}

GOLONGAN_RE = re.compile(r"[Gg]olongan\s*(III|II|I|3|2|1)\b")
PARENS_RE = re.compile(r"（[^）]*）|\([^)]*\)")
KANJI_SUFFIX_2PLUS_RE = re.compile(r"[\u4e00-\u9fff]{2,}$")
KATAKANA_SUFFIX_RE = re.compile(r"[\u30a0-\u30ff]$")
SINGLE_KANJI_RE = re.compile(r"^[\u4e00-\u9fff]$")

ROMAN_TO_GROUP = {"I": 1, "II": 2, "III": 3, "1": 1, "2": 2, "3": 3}


def strip_parens(text: str) -> str:
    return PARENS_RE.sub("", text).strip()


def detect_verb_group(jp: str, fu: str, notes: str) -> int | None:
    match = GOLONGAN_RE.search(notes)
    if match:
        return ROMAN_TO_GROUP[match.group(1)]

    stem_fu = fu[:-2]
    last_kana = stem_fu[-1] if stem_fu else ""

    if jp == "来ます" or jp.endswith("来ます"):
        return 3

    if jp == "します" or jp.endswith("をします") or jp.endswith("にします") or jp.endswith("くします"):
        return 3

    if fu in GODAN_SU_FURIGANA:
        return 1

    if (jp, fu) in ICHIDAN_I_PAIRS:
        return 2

    if last_kana in E_ROW:
        return 2

    if jp.endswith("します"):
        prefix_jp = jp[:-3]
        if (
            KANJI_SUFFIX_2PLUS_RE.search(prefix_jp)
            or KATAKANA_SUFFIX_RE.search(prefix_jp)
            or prefix_jp in SURU_ADVERB_PREFIXES
        ):
            return 3
        if SINGLE_KANJI_RE.match(prefix_jp):
            return 1

    if last_kana in I_ROW and last_kana != "し":
        return 1

    return None


def main() -> None:
    with VOCAB_PATH.open("r", encoding="utf-8") as f:
        vocab = json.load(f)

    verbs = []
    skipped = []
    undetected = []

    for item in vocab:
        raw_jp = item.get("japanese", "").strip()
        raw_fu = item.get("furigana", "").strip()
        jp = strip_parens(raw_jp)
        fu = strip_parens(raw_fu)

        if not (jp.endswith("ます") and fu.endswith("ます")):
            continue

        notes = (item.get("notes") or "").strip()
        has_explicit_group = bool(GOLONGAN_RE.search(notes))

        if not has_explicit_group and (jp in SKIP_EXACT or raw_jp in SKIP_EXACT):
            skipped.append((item["id"], item["chapter"], raw_jp, raw_fu))
            continue

        group = detect_verb_group(jp, fu, notes)
        if group is None:
            undetected.append((item["id"], item["chapter"], raw_jp, raw_fu, notes))
            continue

        verbs.append(
            {
                "vocabId": item["id"],
                "chapter": item["chapter"],
                "japanese": jp,
                "furigana": fu,
                "meaning": item["meaning"],
                "group": group,
            }
        )

    with VERBS_PATH.open("w", encoding="utf-8") as f:
        json.dump(verbs, f, ensure_ascii=False, indent=2)
        f.write("\n")

    group_counts = {g: sum(1 for v in verbs if v["group"] == g) for g in (1, 2, 3)}
    print("=== Laporan Ekstraksi Kata Kerja (extract_verbs.py) ===")
    print(f"Total entri vocab dibaca     : {len(vocab)}")
    print(f"Kata kerja berhasil dideteksi: {len(verbs)}")
    print(f"  - Golongan I   (Godan)     : {group_counts[1]}")
    print(f"  - Golongan II  (Ichidan)   : {group_counts[2]}")
    print(f"  - Golongan III (Irregular) : {group_counts[3]}")
    print(f"Ungkapan/pola non-konjugasi  : {len(skipped)} (dilewati)")
    print(f"Golongan tidak terdeteksi    : {len(undetected)}")
    if undetected:
        print("Daftar kata kerja yang golongannya tidak bisa dideteksi:")
        for vid, ch, rjp, rfu, nts in undetected:
            print(f"  - {vid} (Bab {ch}): {rjp} [{rfu}] | notes: {nts}")
    print(f"Output ditulis ke            : {VERBS_PATH.relative_to(ROOT_DIR)}")


if __name__ == "__main__":
    main()
