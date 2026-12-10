#!/usr/bin/env python3
"""
build_library.py - turn novel files into per-chapter files for the
Reverend Insanity Reader site. Works in Termux or any Python 3 (no installs).

USAGE
    python build_library.py INPUT [-o OUTPUT_DIR] [--volume N]

INPUT can be any of these:
    * one chapter file            chapter-2.xhtml
    * a folder of chapter files   epub/OEBPS/Text/        (.xhtml .html .htm .txt .md)
    * one big .txt / .md file with every chapter in it

OUTPUT_DIR   default "library". Use another folder for another language,
             for example:  python build_library.py khmer_files -o library_km
--volume N   volume number for chapters that do not say which volume they are
             in (default: 1, or the volume the chapter already has in the library).

WHAT IT DOES
    * Reads "Chapter N: Title" headings (also "Chapter N - Title", "Ch. N", "# Chapter N").
    * In a big text file it also reads "Volume N: Title" headings.
    * For XHTML/HTML (the files inside an EPUB) it takes the <h1> as the title and
      every <p> as a paragraph, keeps footnote marks like [1] in the text and moves
      the footnote texts into the chapter's "notes".
    * A paragraph that is only "..." stays in the text and the site draws it as a
      scene break.
    * ADDS to what is already in OUTPUT_DIR: a chapter with the same number is
      replaced, other chapters are kept. The index is rebuilt from every chapter
      file found, so you can add chapters one at a time or all at once.

OUTPUT
    library/index.json            small list of every chapter (loads first)
    library/chapters/0001.json    one file per chapter:
        {"number","volume","title","paragraphs":[...],"notes":{"1":"..."}}
"""

import argparse
import html
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

VOLUME_RE = re.compile(
    r"^\s*(?:#+\s*)?(?:volume|vol\.?)\s+(\d+)\s*[:\-–—.]?\s*(.*?)\s*$",
    re.IGNORECASE,
)
CHAPTER_RE = re.compile(
    r"^\s*(?:#+\s*)?(?:chapter|chap\.?|ch\.?)\s+(\d+)\s*[:\-–—.]?\s*(.*?)\s*$",
    re.IGNORECASE,
)
NOTE_START_RE = re.compile(r"^\s*\[(\d+)\]\s*(.*)$", re.DOTALL)
TEXT_EXT = (".txt", ".md")
HTML_EXT = (".xhtml", ".html", ".htm")


def natural_key(path):
    return [int(p) if p.isdigit() else p.lower() for p in re.split(r"(\d+)", path.name)]


def clean(text):
    return re.sub(r"\s+", " ", text).strip()


# ---------------------------------------------------------------- XHTML / HTML
class ChapterHTML(HTMLParser):
    """Collects <h1>/<title> and every <p> (with a flag for footnote paragraphs)."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.title = ""
        self.h1 = ""
        self.paras = []  # (text, is_footnote)
        self._tag = None
        self._buf = []
        self._foot = False
        self._skip = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ("script", "style"):
            self._skip += 1
        if tag in ("title", "h1", "p") and self._tag is None:
            self._tag = tag
            self._buf = []
            blob = " ".join(str(a.get(k, "")) for k in ("role", "epub:type", "class", "id"))
            self._foot = ("footnote" in blob) or ("endnote" in blob)
        elif tag == "br" and self._tag == "p":
            self._buf.append(" ")

    def handle_endtag(self, tag):
        if tag in ("script", "style") and self._skip:
            self._skip -= 1
        if tag == self._tag:
            text = clean("".join(self._buf))
            if tag == "title":
                self.title = text
            elif tag == "h1":
                if not self.h1:
                    self.h1 = text
            elif text:
                self.paras.append((text, self._foot))
            self._tag = None
            self._buf = []
            self._foot = False

    def handle_data(self, data):
        if self._tag and not self._skip:
            self._buf.append(data)


def parse_html(raw):
    p = ChapterHTML()
    p.feed(raw)
    heading = p.h1 or p.title
    m = CHAPTER_RE.match(heading)
    if not m:
        return None
    paragraphs, notes = [], {}
    for text, is_foot in p.paras:
        nm = NOTE_START_RE.match(text)
        if is_foot or (nm and len(text) > 8 and text.endswith("Back")):
            if nm:
                body = re.sub(r"\s*Back\s*$", "", nm.group(2)).strip()
                notes[nm.group(1)] = body
            continue
        paragraphs.append(text)
    ch = {"number": int(m.group(1)), "title": m.group(2).strip(), "paragraphs": paragraphs}
    if notes:
        ch["notes"] = notes
    return ch


# ------------------------------------------------------------------ plain text
def to_paragraphs(lines):
    """Blank-line separated blocks if the file uses them, else one line each."""
    non_empty = [l for l in lines if l.strip()]
    blanks = len(lines) - len(non_empty)
    if not non_empty:
        return []
    if blanks >= len(non_empty) * 0.3:
        paras, buf = [], []
        for line in lines:
            if line.strip():
                buf.append(line.strip())
            elif buf:
                paras.append(" ".join(buf))
                buf = []
        if buf:
            paras.append(" ".join(buf))
        return paras
    return [l.strip() for l in non_empty]


def parse_text(text, default_volume):
    volume_no = default_volume
    volume_titles = {}
    chapters, current = [], None

    def finish():
        nonlocal current
        if current is not None:
            current["paragraphs"] = to_paragraphs(current.pop("lines"))
            notes = {}
            keep = []
            for p in current["paragraphs"]:
                nm = NOTE_START_RE.match(p)
                if nm and len(p) > 8:
                    notes[nm.group(1)] = nm.group(2).strip()
                else:
                    keep.append(p)
            current["paragraphs"] = keep
            if notes:
                current["notes"] = notes
            chapters.append(current)
            current = None

    for raw in text.splitlines():
        line = raw.rstrip()
        c = CHAPTER_RE.match(line)
        v = VOLUME_RE.match(line)
        if v and not c:
            finish()
            volume_no = int(v.group(1))
            volume_titles[volume_no] = v.group(2)
            continue
        if c:
            finish()
            current = {"number": int(c.group(1)), "volume": volume_no,
                       "title": c.group(2).strip(), "lines": []}
            continue
        if current is not None:
            current["lines"].append(line)
    finish()
    return chapters, volume_titles


# ------------------------------------------------------------------- reading
def read_file(path):
    return path.read_text(encoding="utf-8-sig", errors="replace")


def collect_sources(source):
    source = Path(source)
    if source.is_dir():
        files = sorted(
            [p for p in source.rglob("*") if p.suffix.lower() in TEXT_EXT + HTML_EXT],
            key=lambda p: natural_key(p),
        )
        if not files:
            sys.exit("No .xhtml/.html/.txt/.md files found in " + str(source))
        return files
    if not source.is_file():
        sys.exit("Input not found: " + str(source))
    return [source]


def load_chapters(source, default_volume):
    chapters, volume_titles, skipped = [], {}, []
    text_parts = []
    for f in collect_sources(source):
        raw = read_file(f)
        if f.suffix.lower() in HTML_EXT:
            ch = parse_html(raw)
            if ch is None:
                skipped.append(f.name)
            else:
                ch["volume"] = default_volume
                chapters.append(ch)
        else:
            text_parts.append(raw)
    if text_parts:
        got, vt = parse_text("\n\n".join(text_parts), default_volume)
        chapters.extend(got)
        volume_titles.update(vt)
    return chapters, volume_titles, skipped


# --------------------------------------------------------------------- output
def existing_volume(chapters_dir, number):
    f = chapters_dir / "{:04d}.json".format(number)
    if f.is_file():
        try:
            return json.loads(f.read_text(encoding="utf-8")).get("volume")
        except (ValueError, OSError):
            return None
    return None


def rebuild_index(out_dir, chapters_dir, volume_titles):
    old_titles = {}
    idx = out_dir / "index.json"
    if idx.is_file():
        try:
            for v in json.loads(idx.read_text(encoding="utf-8")).get("volumes", []):
                old_titles[v["number"]] = v.get("title", "")
        except (ValueError, OSError, KeyError):
            pass
    old_titles.update({k: v for k, v in volume_titles.items() if v})

    all_ch = []
    for f in sorted(chapters_dir.glob("*.json")):
        try:
            d = json.loads(f.read_text(encoding="utf-8"))
            all_ch.append({"n": int(d["number"]), "t": d.get("title", ""), "v": int(d.get("volume", 1))})
        except (ValueError, KeyError, OSError):
            print("  WARNING unreadable chapter file:", f.name)
    all_ch.sort(key=lambda c: c["n"])

    volumes = {}
    for c in all_ch:
        v = volumes.setdefault(c["v"], {"number": c["v"], "title": old_titles.get(c["v"], ""),
                                        "first": c["n"], "last": c["n"], "count": 0})
        v["first"] = min(v["first"], c["n"])
        v["last"] = max(v["last"], c["n"])
        v["count"] += 1

    index = {"totalChapters": len(all_ch),
             "volumes": [volumes[k] for k in sorted(volumes)],
             "chapters": all_ch}
    idx.write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return all_ch


def main():
    ap = argparse.ArgumentParser(description="Build the chapter library for the reader site.")
    ap.add_argument("input", help="chapter file, folder of chapter files, or one big text file")
    ap.add_argument("-o", "--output", default="library", help="output folder (default: library)")
    ap.add_argument("--volume", type=int, default=None,
                    help="volume number for chapters that do not state one")
    args = ap.parse_args()

    out_dir = Path(args.output)
    chapters_dir = out_dir / "chapters"
    chapters_dir.mkdir(parents=True, exist_ok=True)

    default_volume = args.volume or 1
    chapters, volume_titles, skipped = load_chapters(args.input, default_volume)
    if not chapters:
        sys.exit("No chapter headings found. Expected a heading like 'Chapter 1: Title'.")

    written = []
    for ch in chapters:
        if args.volume is None and ch.get("volume") == default_volume:
            keep = existing_volume(chapters_dir, ch["number"])
            if keep:
                ch["volume"] = keep
        ch.setdefault("volume", default_volume)
        out = {"number": ch["number"], "volume": ch["volume"], "title": ch["title"],
               "paragraphs": ch["paragraphs"]}
        if ch.get("notes"):
            out["notes"] = ch["notes"]
        name = "{:04d}.json".format(ch["number"])
        (chapters_dir / name).write_text(
            json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        written.append(ch)

    all_ch = rebuild_index(out_dir, chapters_dir, volume_titles)

    numbers = [c["n"] for c in all_ch]
    missing = sorted(set(range(min(numbers), max(numbers) + 1)) - set(numbers))
    empty = [c["number"] for c in written if not c["paragraphs"]]
    seen, dupes = set(), set()
    for c in written:
        (dupes if c["number"] in seen else seen).add(c["number"])

    print("Done.")
    print("  Chapters written this run:", len(written))
    print("  Chapters in the library  :", len(all_ch))
    print("  Output folder            :", out_dir)
    if skipped:
        print("  SKIPPED (no 'Chapter N' heading):", ", ".join(skipped[:10]))
    if dupes:
        print("  WARNING same chapter number found twice:", sorted(dupes)[:20])
    if missing:
        print("  WARNING gaps in numbering:", missing[:20], "..." if len(missing) > 20 else "")
    if empty:
        print("  WARNING empty chapters:", empty[:20])


if __name__ == "__main__":
    main()
