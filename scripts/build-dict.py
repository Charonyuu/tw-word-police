#!/usr/bin/env python3
"""把 OpenCC 詞庫＋自己補的詞編成 dict.js（給擴充和測試共用）。改了 data/ 就重跑。"""
import json, pathlib
D = pathlib.Path(__file__).resolve().parent.parent / "data"

def read(p):
    for line in (D / p).read_text("utf-8").splitlines():
        if line and not line.startswith("#"):
            k, _, v = line.partition("\t")
            yield k, v.split()

allow = {w for w, _ in read("allow.txt")}
variants = {k: v[0] for k, v in read("opencc/TWVariants.txt") if k not in v}
# 只收「一定是簡體」的字：OpenCC 對應裡不含自己（后→後 后 這種兩岸都用的不算）
s2t = {k: [variants.get(t, t) for t in v] for k, v in read("opencc/STCharacters.txt")
       if k not in v and len(k) == 1 and ord(k) < 0x10000}
phrases = {}
for src in ("opencc/TWPhrases.txt", "extra.txt"):
    for k, v in read(src):
        if k not in v and k not in allow:  # 值含自己＝兩岸都用，不抓
            phrases[k] = v
out = "// 由 scripts/build-dict.py 產生，不要手改。詞庫來源：OpenCC（Apache-2.0）＋ data/extra.txt\n"
out += "globalThis.TWWP_DICT = " + json.dumps({"s2t": s2t, "phrases": phrases}, ensure_ascii=False, separators=(",", ":")) + ";\n"
(D.parent / "src" / "dict.js").write_text(out, "utf-8")
print(f"s2t {len(s2t)} 字、phrases {len(phrases)} 詞")
