#!/usr/bin/env python3
"""app.css の余白（padding・margin・gap）と文字の太さが決まった値だけかを調べる。外れた値があれば行を出して 1 で終わる。
使い方：python3 .claude/skills/design/check.py [ファイル]"""
import pathlib
import re
import sys

OK = {0, 2, 4, 6, 8, 10, 12, 16, 20, 24, 28, 32}
# 位置合わせのために決まった値から外してよい所（セレクタ: 理由）
EXCEPT = {
    ".dnote .sertl": "年表の丸と線を、話数の丸と同じ縦の位置に",
    ".dnote .archd": "編の見出しの › を、下の話の丸の真上に",
    ".dnote .archd .arcar": "編の名前を、話の文字の左端に",
}
root = pathlib.Path(__file__).resolve().parents[3]
path = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else root / "app.css"
css = re.sub(r"/\*.*?\*/", lambda m: re.sub(r"[^\n]", " ", m[0]), path.read_text(encoding="utf-8"), flags=re.S)
bad = 0
for rule in re.finditer(r"([^{};]*)\{([^{}]*)\}", css):
    sel = rule[1].strip()
    if sel in EXCEPT:
        continue
    for d in re.finditer(r"(?:^|;)\s*((?:padding|margin|gap|row-gap|column-gap)[a-z-]*)\s*:([^;]+)", rule[2]):
        # 1px は、小さな札の文字の上下（padding）だけ
        ok = OK | {1} if d[1].startswith("padding") else OK
        if any(float(x) not in ok for x in re.findall(r"(?<![\w.])-?(\d*\.?\d+)px", d[2])):
            bad += 1
            line = css.count("\n", 0, rule.start(2) + d.start(1)) + 1
            print(f"{path.name}:{line}  {sel[-60:]}  {d[1]}:{d[2].strip()}")
for w in re.finditer(r"font-weight:\s*(\d+)|font:\s*(\d{3})\b", css):
    if (w[1] or w[2]) not in ("400", "700", "900"):
        bad += 1
        print(f"{path.name}:{css.count(chr(10), 0, w.start()) + 1}  {w[0]}")
print(f"決まりから外れた余白・太さ：{bad}か所")
sys.exit(1 if bad else 0)
