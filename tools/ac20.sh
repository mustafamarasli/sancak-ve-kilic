#!/usr/bin/env bash
# AC-20: oyunda tescilli marka/oyun adı geçmez; arayüz metinleri Türkçe (strings.ts'de İngilizce arayüz kelimesi yok).
set -euo pipefail
cd "$(dirname "$0")/.."
fail=0
brands='age of empires|age of mythology|ensemble studios|microsoft|aoe2|aoe ii|definitive edition|forgotten empires|stronghold|rise of nations|empire earth'
if grep -rniE "$brands" src index.html public/manifest.webmanifest; then
  echo "AC-20: marka adı bulundu" >&2; fail=1
fi
# Arayüz dizgeleri (tırnak içi) İngilizce düğme/menü kelimesi içermesin.
english="'(Start|Back|Settings|Save|Load|Continue|Play|Exit|Victory|Defeat|Cancel|Ready|Loading)[ '!.]"
if grep -nE "$english" src/data/*.ts src/game/*.ts; then
  echo "AC-20: İngilizce arayüz metni bulundu" >&2; fail=1
fi
[ "$fail" = 0 ] && echo "AC-20 tamam: marka adı yok, arayüz metinleri Türkçe"
exit "$fail"
