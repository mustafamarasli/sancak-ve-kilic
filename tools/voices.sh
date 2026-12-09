#!/usr/bin/env bash
# Birim cevaplarını Piper TTS ile üretir: public/audio/voices/<medeniyet>/<0..2>.mp3
# Moğol ve Roma kelimesiz naradır (oyun içinde sentezlenir), dosya gerekmez.
#
# Gerekenler: python3 (venv), ffmpeg, internet (ilk çalıştırmada ses modelleri indirilir).
# LİSANS: Piper ses modellerinin lisansı modele göre değişir (MODEL_CARD dosyası).
#   Yayından önce kullanılan her modelin kartını okuyup oyunda kullanıma uygun olduğunu doğrulayın.
#   https://huggingface.co/rhasspy/piper-voices
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
work="${PIPER_WORK:-$root/.piper}"
out="$root/public/audio/voices"
mkdir -p "$work" "$out"

if [ ! -x "$work/venv/bin/piper" ]; then
  python3 -m venv "$work/venv"
  "$work/venv/bin/pip" install --quiet piper-tts
fi
command -v ffmpeg >/dev/null || { echo "ffmpeg gerekli" >&2; exit 1; }

# medeniyet | ses modeli | 3 cevap (| ile ayrılmış)
voices=(
  "ottomans|tr_TR-dfki-medium|Emredersin!|Hemen!|Hazırım!"
  "english|en_GB-alan-medium|Aye, my lord!|At once!|Ready!"
  "french|fr_FR-siwis-medium|Oui, mon seigneur !|Tout de suite !|Prêt !"
  "chinese|zh_CN-huayan-medium|遵命！|马上！|准备好了！"
)

for row in "${voices[@]}"; do
  IFS='|' read -r civ model l0 l1 l2 <<<"$row"
  lang="${model%%-*}"; family="${lang%%_*}"; rest="${model#*-}"; name="${rest%-*}"; quality="${rest##*-}"
  base="https://huggingface.co/rhasspy/piper-voices/resolve/main/$family/$lang/$name/$quality"
  for ext in onnx onnx.json; do
    [ -f "$work/$model.$ext" ] || curl -fsSL -o "$work/$model.$ext" "$base/$model.$ext"
  done
  [ -f "$work/$model.MODEL_CARD" ] || curl -fsSL -o "$work/$model.MODEL_CARD" "$base/MODEL_CARD" || true
  mkdir -p "$out/$civ"
  i=0
  for line in "$l0" "$l1" "$l2"; do
    printf '%s' "$line" | "$work/venv/bin/piper" --model "$work/$model.onnx" --output_file "$work/line.wav"
    ffmpeg -loglevel error -y -i "$work/line.wav" -ac 1 -ar 22050 -b:a 48k "$out/$civ/$i.mp3"
    i=$((i + 1))
  done
  echo "$civ: $model → $out/$civ"
done
echo "Bitti. Model kartları (lisans): $work/*.MODEL_CARD"
