#!/usr/bin/env python3
"""
Skrip validasi read-only untuk seluruh berkas data JSON di src/data/*.json.
Hanya menggunakan pustaka standar Python 3 dan tidak mengubah berkas data apa pun.
"""

from __future__ import annotations

import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "src" / "data"

KANJI_CHAR_RE = re.compile(r"[\u4e00-\u9fff]")
MEANING_SPLIT_RE = re.compile(r"[/,]")


def load_json(path: Path) -> Any:
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def pct(part: int, total: int) -> str:
    if total <= 0:
        return "0.0%"
    return f"{(part / total) * 100:.1f}%"


def normalize_meaning_tokens(meaning: str) -> set[str]:
    normalized = meaning.strip().lower()
    if not normalized:
        return set()
    return {
        part.strip()
        for part in MEANING_SPLIT_RE.split(normalized)
        if part.strip()
    }


def is_blank(value: Any) -> bool:
    return not isinstance(value, str) or not value.strip()


def print_header(title: str) -> None:
    print()
    print("=" * 72)
    print(title)
    print("=" * 72)


def report_sessions(sessions: dict[str, Any]) -> None:
    print_header("1. DISTRIBUSI correctIndex & PANJANG OPSI BENAR (sessions.json)")

    grand_total = 0
    grand_dist: Counter[int] = Counter()
    grand_out_of_range: list[tuple[str, str, int, int]] = []
    grand_strict_longest = 0
    grand_tied_longest = 0

    for session_type in ("choukai", "dokkai"):
        items = sessions.get(session_type, [])
        total = len(items)
        dist: Counter[int] = Counter()
        out_of_range: list[tuple[str, int, int]] = []
        strict_longest = 0
        tied_longest = 0

        for item in items:
            options = item.get("options", [])
            correct_idx = item.get("correctIndex")
            if not isinstance(correct_idx, int) or correct_idx < 0 or correct_idx >= len(options):
                out_of_range.append((str(item.get("id")), correct_idx, len(options)))
                continue

            dist[correct_idx] += 1
            grand_dist[correct_idx] += 1

            correct_len = len(str(options[correct_idx]).strip())
            other_lens = [
                len(str(opt).strip())
                for idx, opt in enumerate(options)
                if idx != correct_idx
            ]
            max_other_len = max(other_lens, default=-1)
            if correct_len > max_other_len:
                strict_longest += 1
                grand_strict_longest += 1
            if correct_len >= max_other_len:
                tied_longest += 1
                grand_tied_longest += 1

        grand_total += total
        for item_id, idx, opt_len in out_of_range:
            grand_out_of_range.append((session_type, item_id, idx, opt_len))

        print(f"\n[{session_type.upper()}] Total soal: {total}")
        for idx in sorted(dist):
            print(f"  - correctIndex == {idx}: {dist[idx]:>3} ({pct(dist[idx], total)})")
        if out_of_range:
            print(f"  - Di luar jangkauan options: {len(out_of_range)} -> {out_of_range[:5]}")
        else:
            print("  - Di luar jangkauan options: 0")
        print(
            f"  - Jawaban benar adalah opsi TERPANJANG (ketat > opsi lain): "
            f"{strict_longest}/{total} ({pct(strict_longest, total)})"
        )
        print(
            f"  - Jawaban benar adalah opsi TERPANJANG (termasuk seri >= opsi lain): "
            f"{tied_longest}/{total} ({pct(tied_longest, total)})"
        )

    print(f"\n[TOTAL GABUNGAN SESI] Total soal: {grand_total}")
    for idx in sorted(grand_dist):
        print(f"  - correctIndex == {idx}: {grand_dist[idx]:>3} ({pct(grand_dist[idx], grand_total)})")
    print(f"  - Di luar jangkauan options: {len(grand_out_of_range)}")
    print(
        f"  - Jawaban benar TERPANJANG (ketat): "
        f"{grand_strict_longest}/{grand_total} ({pct(grand_strict_longest, grand_total)})"
    )
    print(
        f"  - Jawaban benar TERPANJANG (termasuk seri): "
        f"{grand_tied_longest}/{grand_total} ({pct(grand_tied_longest, grand_total)})"
    )


def report_duplicate_ids(datasets: dict[str, list[dict[str, Any]]]) -> None:
    print_header("2. PEMERIKSAAN ID DUPLIKAT")
    global_ids: dict[str, list[str]] = defaultdict(list)

    for name, items in datasets.items():
        local_counts = Counter(str(item.get("id", "")) for item in items)
        local_dups = {item_id: cnt for item_id, cnt in local_counts.items() if cnt > 1}
        missing_id = local_counts.get("", 0)
        for item in items:
            item_id = str(item.get("id", ""))
            if item_id:
                global_ids[item_id].append(name)

        print(f"  - {name:<8} ({len(items):>4} item): ID duplikat internal = {len(local_dups)}, ID kosong = {missing_id}")
        if local_dups:
            sample = list(local_dups.items())[:10]
            print(f"      Contoh duplikat: {sample}")

    cross_dups = {
        item_id: srcs
        for item_id, srcs in global_ids.items()
        if len(srcs) > 1
    }
    print(f"  - Lintas seluruh dataset: {len(cross_dups)} ID duplikat global")
    if cross_dups:
        print(f"      Contoh duplikat global: {list(cross_dups.items())[:10]}")


def report_duplicate_vocab(vocab: list[dict[str, Any]]) -> None:
    print_header("3. VOCAB DENGAN (japanese + furigana) GANDA")

    pair_groups: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
    for item in vocab:
        jp = str(item.get("japanese", "")).strip()
        furi = str(item.get("furigana", "")).strip()
        pair_groups[(jp, furi)].append(item)

    dup_groups = {pair: items for pair, items in pair_groups.items() if len(items) > 1}
    total_dup_entries = sum(len(items) for items in dup_groups.values())
    excess_entries = total_dup_entries - len(dup_groups)

    same_chapter_dups = [
        (pair, items)
        for pair, items in dup_groups.items()
        if len({it.get("chapter") for it in items}) < len(items)
    ]

    print(f"  - Total entri vocab                  : {len(vocab)}")
    print(f"  - Kombinasi unik (japanese+furigana) : {len(pair_groups)}")
    print(f"  - Kelompok ganda                     : {len(dup_groups)} kelompok")
    print(f"  - Total entri terlibat duplikasi     : {total_dup_entries} entri (kelebihan {excess_entries} entri)")
    print(f"  - Duplikat dalam bab yang sama       : {len(same_chapter_dups)} kelompok")

    if dup_groups:
        print("\n  Contoh vocab ganda (maks. 12 kelompok pertama):")
        for (jp, furi), items in list(dup_groups.items())[:12]:
            refs = ", ".join(f"{it.get('id')} (Bab {it.get('chapter')})" for it in items)
            print(f"    * {jp} [{furi}] -> {refs}")


def report_duplicate_meanings(datasets: dict[str, list[dict[str, Any]]], label_keys: dict[str, str]) -> None:
    print_header("4. ARTI GANDA / TUMPANG TINDIH (vocab, kanji, bunpo)")

    for name in ("vocab", "kanji", "bunpo"):
        items = datasets[name]
        text_key = label_keys[name]
        exact_map: dict[str, list[dict[str, Any]]] = defaultdict(list)
        token_map: dict[str, list[dict[str, Any]]] = defaultdict(list)

        for item in items:
            meaning_raw = str(item.get("meaning", ""))
            norm_full = meaning_raw.strip().lower()
            if norm_full:
                exact_map[norm_full].append(item)
            for tok in normalize_meaning_tokens(meaning_raw):
                token_map[tok].append(item)

        exact_dups = {m: grp for m, grp in exact_map.items() if len(grp) > 1}
        token_dups = {t: grp for t, grp in token_map.items() if len(grp) > 1}

        print(f"\n[{name.upper()}] Total item: {len(items)}")
        print(f"  - Arti identik persis (lowercase+trim)       : {len(exact_dups)} arti")
        print(f"  - Token arti tumpang tindih (split '/' & ','): {len(token_dups)} token")

        if exact_dups:
            print("    Contoh arti identik:")
            for m, grp in list(exact_dups.items())[:5]:
                refs = ", ".join(f"{it.get('id')}:{it.get(text_key)}" for it in grp[:4])
                print(f"      * \"{m}\" -> {refs}")

        overlap_only = {
            t: grp
            for t, grp in token_dups.items()
            if len({str(it.get("meaning", "")).strip().lower() for it in grp}) > 1
        }
        if overlap_only:
            print("    Contoh token tumpang tindih antar arti berbeda:")
            for t, grp in list(overlap_only.items())[:5]:
                refs = ", ".join(
                    f"{it.get('id')}:{it.get(text_key)} (\"{it.get('meaning')}\")"
                    for it in grp[:3]
                )
                print(f"      * token \"{t}\" -> {refs}")


def report_kanji_without_chapter(kanji: list[dict[str, Any]]) -> None:
    print_header("5. JUMLAH KANJI TANPA FIELD 'chapter'")

    total = len(kanji)
    without_chapter = [k for k in kanji if k.get("chapter") is None]
    with_chapter = total - len(without_chapter)

    by_level_total: Counter[str] = Counter(str(k.get("level", "?")) for k in kanji)
    by_level_missing: Counter[str] = Counter(str(k.get("level", "?")) for k in without_chapter)

    print(f"  - Total kanji                  : {total}")
    print(f"  - Kanji DENGAN field 'chapter' : {with_chapter} ({pct(with_chapter, total)})")
    print(f"  - Kanji TANPA field 'chapter'  : {len(without_chapter)} ({pct(len(without_chapter), total)})")
    print("  - Rincian per level JLPT:")
    for lvl in ("N5", "N4", "N3"):
        lvl_tot = by_level_total.get(lvl, 0)
        lvl_miss = by_level_missing.get(lvl, 0)
        print(f"      * {lvl}: {lvl_miss}/{lvl_tot} tanpa chapter ({pct(lvl_miss, lvl_tot)})")


def report_missing_furigana(
    vocab: list[dict[str, Any]],
    kanji: list[dict[str, Any]],
    bunpo: list[dict[str, Any]],
    sessions: dict[str, Any],
) -> None:
    print_header("6. ITEM TANPA FURIGANA")

    vocab_missing = [v for v in vocab if is_blank(v.get("furigana"))]
    vocab_kanji_same = [
        v
        for v in vocab
        if KANJI_CHAR_RE.search(str(v.get("japanese", "")))
        and not is_blank(v.get("furigana"))
        and str(v.get("furigana")).strip() == str(v.get("japanese")).strip()
    ]
    vocab_furi_has_kanji = [
        v for v in vocab if KANJI_CHAR_RE.search(str(v.get("furigana", "")))
    ]
    vocab_pure_kana_same = [
        v
        for v in vocab
        if not KANJI_CHAR_RE.search(str(v.get("japanese", "")))
        and str(v.get("furigana", "")).strip() == str(v.get("japanese", "")).strip()
    ]

    bunpo_no_examples = [b for b in bunpo if not b.get("examples")]
    bunpo_ex_total = sum(len(b.get("examples", [])) for b in bunpo)
    bunpo_ex_missing = [
        (b.get("id"), ex)
        for b in bunpo
        for ex in b.get("examples", [])
        if is_blank(ex.get("furigana"))
    ]
    bunpo_ex_kanji_same = [
        (b.get("id"), ex)
        for b in bunpo
        for ex in b.get("examples", [])
        if KANJI_CHAR_RE.search(str(ex.get("japanese", "")))
        and not is_blank(ex.get("furigana"))
        and str(ex.get("furigana")).strip() == str(ex.get("japanese")).strip()
    ]

    choukai_items = sessions.get("choukai", [])
    choukai_missing = [c for c in choukai_items if is_blank(c.get("furigana"))]
    choukai_kanji_same = [
        c
        for c in choukai_items
        if KANJI_CHAR_RE.search(str(c.get("japanese", "")))
        and not is_blank(c.get("furigana"))
        and str(c.get("furigana")).strip() == str(c.get("japanese")).strip()
    ]

    dokkai_items = sessions.get("dokkai", [])
    dokkai_sent_total = sum(len(d.get("sentences", [])) for d in dokkai_items)
    dokkai_sent_missing = [
        (d.get("id"), s)
        for d in dokkai_items
        for s in d.get("sentences", [])
        if is_blank(s.get("furigana"))
    ]
    dokkai_sent_kanji_same = [
        (d.get("id"), s)
        for d in dokkai_items
        for s in d.get("sentences", [])
        if KANJI_CHAR_RE.search(str(s.get("japanese", "")))
        and not is_blank(s.get("furigana"))
        and str(s.get("furigana")).strip() == str(s.get("japanese")).strip()
    ]

    kanji_ex_total = sum(len(k.get("examples", [])) for k in kanji)
    kanji_ex_missing_reading = [
        (k.get("id"), ex)
        for k in kanji
        for ex in k.get("examples", [])
        if is_blank(ex.get("reading"))
    ]
    kanji_no_yomi = [
        k for k in kanji if not k.get("onyomi") and not k.get("kunyomi")
    ]

    print(f"  [VOCAB] Total {len(vocab)} item:")
    print(f"    - Field 'furigana' kosong/hilang                   : {len(vocab_missing)}")
    print(f"    - Mengandung kanji namun furigana == japanese      : {len(vocab_kanji_same)}")
    print(f"    - Field 'furigana' masih mengandung huruf kanji    : {len(vocab_furi_has_kanji)}")
    print(f"    - (Info) Kana murni dengan furigana == japanese    : {len(vocab_pure_kana_same)}")

    print(f"\n  [BUNPO] Total {len(bunpo)} pola ({bunpo_ex_total} contoh kalimat):")
    print(f"    - Pola tanpa contoh kalimat                        : {len(bunpo_no_examples)}")
    print(f"    - Contoh kalimat dengan 'furigana' kosong/hilang   : {len(bunpo_ex_missing)}")
    print(f"    - Contoh berkanji namun furigana == japanese       : {len(bunpo_ex_kanji_same)}")

    print(f"\n  [CHOUKAI] Total {len(choukai_items)} sesi:")
    print(f"    - Item dengan 'furigana' kosong/hilang             : {len(choukai_missing)}")
    print(f"    - Teks berkanji namun furigana == japanese         : {len(choukai_kanji_same)}")

    print(f"\n  [DOKKAI] Total {len(dokkai_items)} bacaan ({dokkai_sent_total} kalimat):")
    print(f"    - Kalimat dengan 'furigana' kosong/hilang          : {len(dokkai_sent_missing)}")
    print(f"    - Kalimat berkanji namun furigana == japanese      : {len(dokkai_sent_kanji_same)}")

    print(f"\n  [KANJI] Total {len(kanji)} karakter ({kanji_ex_total} contoh kata):")
    print(f"    - Contoh kata tanpa 'reading'                      : {len(kanji_ex_missing_reading)}")
    print(f"    - Kanji tanpa onyomi maupun kunyomi                : {len(kanji_no_yomi)}")


def main() -> int:
    json_files = sorted(DATA_DIR.glob("*.json"))
    if not json_files:
        print(f"Error: Tidak ditemukan berkas JSON di {DATA_DIR}", file=sys.stderr)
        return 1

    vocab = load_json(DATA_DIR / "vocab.json")
    kanji = load_json(DATA_DIR / "kanji.json")
    bunpo = load_json(DATA_DIR / "bunpo.json")
    sessions = load_json(DATA_DIR / "sessions.json")

    print("LAPORAN VALIDASI DATA — セナ先生 (Sena Sensei)")
    print(f"Sumber data: {DATA_DIR}")
    print(f"Berkas JSON ditemukan ({len(json_files)}): {', '.join(p.name for p in json_files)}")

    report_sessions(sessions)
    report_duplicate_ids(
        {
            "vocab": vocab,
            "kanji": kanji,
            "bunpo": bunpo,
            "choukai": sessions.get("choukai", []),
            "dokkai": sessions.get("dokkai", []),
        }
    )
    report_duplicate_vocab(vocab)
    report_duplicate_meanings(
        {"vocab": vocab, "kanji": kanji, "bunpo": bunpo},
        {"vocab": "japanese", "kanji": "character", "bunpo": "pattern"},
    )
    report_kanji_without_chapter(kanji)
    report_missing_furigana(vocab, kanji, bunpo, sessions)
    print()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
