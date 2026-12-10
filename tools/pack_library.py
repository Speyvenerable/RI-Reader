#!/usr/bin/env python3
"""pack_library.py - bundle per-chapter files (biglib/chapters/NNNN.json) into
packs of 25 chapters (library/packs/NNN.json) so the site stays under the
artifact file-count limit. Also copies/patches index.json (volume titles).
USAGE: python3 pack_library.py biglib library"""
import json, sys, shutil
from pathlib import Path

SRC, DST = Path(sys.argv[1]), Path(sys.argv[2])
PACK = 25
VOL_TITLES = {
    1: "A Demon's Nature Doesn't Change",
    2: "The Demon Leaves the Mountain",
    3: "The Demon Wreaks Chaos in the World",
    4: "The Demon Lord Rampages Unhindered",
    5: "Demon King's Domination",
    6: "Demon Venerable's Eternal Life",
}
if DST.exists():
    shutil.rmtree(DST)
(DST / "packs").mkdir(parents=True)
packs = {}
for f in sorted((SRC / "chapters").glob("*.json")):
    ch = json.loads(f.read_text(encoding="utf-8"))
    packs.setdefault((ch["number"] - 1) // PACK, {})[str(ch["number"])] = ch
for k, d in packs.items():
    (DST / "packs" / ("%03d.json" % k)).write_text(
        json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
ix = json.loads((SRC / "index.json").read_text(encoding="utf-8"))
for v in ix["volumes"]:
    v["title"] = VOL_TITLES.get(v["number"], v.get("title", ""))
ix["pack"] = PACK
(DST / "index.json").write_text(json.dumps(ix, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(len(packs), "packs,", ix["totalChapters"], "chapters")
