#!/usr/bin/env python3
"""
Memetakan kanji pada src/data/kanji.json yang belum memiliki field `chapter`
ke bab Minna no Nihongo paling awal tempat karakter tersebut muncul pada
kosakata utama (`category == "main"`) di src/data/vocab.json.

Aturan:
- Tidak menimpa `chapter` yang sudah ada.
- Tidak mengubah `id` maupun field lainnya.
"""

from __future__ import annotations

import json
from collections import Counter
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
VOCAB_PATH = ROOT_DIR / "src" / "data" / "vocab.json"
KANJI_PATH = ROOT_DIR / "src" / "data" / "kanji.json"


def load_json(path: Path) -> Any:
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def insert_chapter_after_examples(item: dict[str, Any], chapter: int) -> dict[str, Any]:
    updated: dict[str, Any] = {}
    inserted = False
    for key, val in item.items():
        updated[key] = val
        if key == "examples":
            updated["chapter"] = chapter
            inserted = True
    if not inserted:
        updated["chapter"] = chapter
    return updated


def main() -> int:
    vocab_list: list[dict[str, Any]] = load_json(VOCAB_PATH)
    kanji_list: list[dict[str, Any]] = load_json(KANJI_PATH)

    earliest_chapter: dict[str, int] = {}
    for vocab in vocab_list:
        if vocab.get("category") != "main":
            continue
        chapter = vocab.get("chapter")
        if not isinstance(chapter, int):
            continue
        for ch in str(vocab.get("japanese", "")):
            if ch not in earliest_chapter or chapter < earliest_chapter[ch]:
                earliest_chapter[ch] = chapter

    already_mapped = 0
    newly_mapped = 0
    total_per_chapter: Counter[int] = Counter()
    newly_per_chapter: Counter[int] = Counter()
    unmapped: list[dict[str, Any]] = []
    updated_kanji: list[dict[str, Any]] = []

    for item in kanji_list:
        existing_chapter = item.get("chapter")
        if existing_chapter is not None:
            already_mapped += 1
            if isinstance(existing_chapter, int):
                total_per_chapter[existing_chapter] += 1
            updated_kanji.append(item)
            continue

        char = str(item.get("character", ""))
        matched_chapter = earliest_chapter.get(char)
        if matched_chapter is not None:
            newly_mapped += 1
            total_per_chapter[matched_chapter] += 1
            newly_per_chapter[matched_chapter] += 1
            updated_kanji.append(insert_chapter_after_examples(item, matched_chapter))
        else:
            unmapped.append(item)
            updated_kanji.append(item)

    with KANJI_PATH.open("w", encoding="utf-8") as fh:
        fh.write(json.dumps(updated_kanji, ensure_ascii=False, indent=2) + "\n")

    total_kanji = len(updated_kanji)
    total_mapped = already_mapped + newly_mapped

    print("=" * 72)
    print("LAPORAN PEMETAAN KANJI KE BAB MINNA (src/data/kanji.json)")
    print("=" * 72)
    print(f"Total kanji di database   : {total_kanji}")
    print(f"Sudah punya chapter awal  : {already_mapped}")
    print(f"Baru berhasil dipetakan   : {newly_mapped}")
    print(f"Total kanji memiliki bab  : {total_mapped}/{total_kanji}")
    print(f"Belum ditemukan di vocab  : {len(unmapped)}")

    print("\n" + "-" * 72)
    print("JUMLAH KANJI BERHASIL DIPETAKAN PER BAB (Bab 1–50)")
    print("-" * 72)
    for ch in range(1, 51):
        tot = total_per_chapter.get(ch, 0)
        new = newly_per_chapter.get(ch, 0)
        print(f"  Bab {ch:02d}: {tot:>2} kanji (baru ditambahkan: {new:>2})")

    print("\n" + "-" * 72)
    print(f"DAFTAR KANJI TANPA BAB / TIDAK DITEMUKAN DI VOCAB UTAMA ({len(unmapped)} kanji)")
    print("-" * 72)
    level_counts = Counter(str(k.get("level", "?")) for k in unmapped)
    print(
        f"Ringkasan per level: N5={level_counts.get('N5', 0)}, "
        f"N4={level_counts.get('N4', 0)}, N3={level_counts.get('N3', 0)}"
    )
    for k in unmapped:
        print(
            f"  - {k.get('character')} [{k.get('level')}] ({k.get('id')}): {k.get('meaning')}"
        )

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
