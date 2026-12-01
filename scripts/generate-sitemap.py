# -*- coding: utf-8 -*-
"""重新產生 sitemap.xml，涵蓋目前 data/laws.json 裡的所有分類、大分類與引導式問答。
每次新增/刪除分類後可以重新跑一次這支腳本：
  PYTHONIOENCODING=utf-8 LC_ALL=en_US.UTF-8 python3 scripts/generate-sitemap.py
"""
import json
import re
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASE_URL = "https://zichi625.github.io/law-tracker"
TODAY = date.today().isoformat()

with open(ROOT / "data" / "laws.json", encoding="utf-8") as f:
    data = json.load(f)

guide_data_js = (ROOT / "guide-data.js").read_text(encoding="utf-8")
# 只取 guides[] 最外層物件的 id（縮排 6 格），略過底下 questions/options 的巢狀 id
GUIDE_IDS = re.findall(r"^ {6}id: '([a-z0-9-]+)'", guide_data_js, re.MULTILINE)

urls = [
    (f"{BASE_URL}/", TODAY),
    (f"{BASE_URL}/myths.html", TODAY),
    (f"{BASE_URL}/tools.html", TODAY),
    (f"{BASE_URL}/tools-annual-leave.html", TODAY),
    (f"{BASE_URL}/tools-severance.html", TODAY),
    (f"{BASE_URL}/tools-overtime.html", TODAY),
    (f"{BASE_URL}/tools-checkup.html", TODAY),
]

for g in data["bigGroups"]:
    urls.append((f"{BASE_URL}/group.html?id={g['id']}", TODAY))

for c in data["categories"]:
    urls.append((f"{BASE_URL}/category.html?cat={c['id']}", TODAY))

for gid in GUIDE_IDS:
    urls.append((f"{BASE_URL}/guide.html?id={gid}", TODAY))

for s in data.get("scenarios", []):
    urls.append((f"{BASE_URL}/scenario.html?id={s['id']}", TODAY))

lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
for loc, lastmod in urls:
    lines.append(f"  <url><loc>{loc}</loc><lastmod>{lastmod}</lastmod></url>")
lines.append("</urlset>")

(ROOT / "sitemap.xml").write_text("\n".join(lines) + "\n", encoding="utf-8")
print(f"寫入 {len(urls)} 筆網址到 sitemap.xml")
