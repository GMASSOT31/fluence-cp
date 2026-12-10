#!/bin/sh
# Fabrique l'introduction complète : images (montage.py) + son (son.py) -> ../../intro/
# Usage : sh tools/intro-production/fabriquer.sh   (depuis la racine du dépôt ; ffmpeg, python3 avec numpy, opencv, Pillow)
set -e
ICI=$(cd "$(dirname "$0")" && pwd); OUT="$ICI/../../intro"; TMP=${TMPDIR:-/tmp}/intro-zoo; mkdir -p "$OUT" "$TMP"
python3 -I "$ICI/son.py" "$TMP"
for f in long court; do python3 -I "$ICI/montage.py" $f "$TMP/$f.mkv"; done
enc() { # $1 film  $2 son  $3 nom  $4 crf h264  $5 crf vp9
  ffmpeg -v error -y -i "$TMP/$1.mkv" -i "$TMP/$2.wav" -c:v libx264 -profile:v main -level 3.1 -pix_fmt yuv420p -preset veryslow -crf $4 -g 60 -c:a aac -b:a 112k -ar 48000 -movflags +faststart -shortest "$OUT/$3.mp4"
  ffmpeg -v error -y -i "$TMP/$1.mkv" -i "$TMP/$2.wav" -c:v libvpx-vp9 -pix_fmt yuv420p -b:v 0 -crf $5 -deadline good -cpu-used 1 -row-mt 1 -c:a libopus -b:a 96k -shortest "$OUT/$3.webm"
}
enc long son-long intro-longue 23 34
enc court son-court intro-courte 23 34
# image de secours : le titre posé, vers la fin du film long
ffmpeg -v error -y -ss 5.5 -i "$TMP/long.mkv" -frames:v 1 -c:v libwebp -quality 82 "$OUT/affiche.webp"
ls -la "$OUT"
