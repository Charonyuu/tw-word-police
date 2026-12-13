#!/bin/bash
# 打包上架用 zip：只放擴充本體＋授權檔，不含 test、promo、詞庫原始檔
set -e
cd "$(dirname "$0")/.."
v=$(python3 -c 'import json;print(json.load(open("manifest.json"))["version"])')
out=${1:-dist}/tw-word-police-$v.zip
mkdir -p "$(dirname "$out")" && rm -f "$out"
zip -qrX "$out" manifest.json src icons LICENSE NOTICE.txt data/opencc/LICENSE -x '*.DS_Store'
echo "$out"
