#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
app="$out/RE-VIEW.app"
bin="$app/Contents/MacOS"
res="$app/Contents/Resources"
icons="$out/RE-VIEW.iconset"
mkdir -p "$bin" "$res/lib" "$icons" dist
cp macos/Info.plist "$app/Contents/"
cp package.json server.js "$res/"
cp lib/*.js "$res/lib/"
cp -R web "$res/"

for arch in arm64 x86_64; do
  xcrun swiftc -O -target "$arch-apple-macos14.0" macos/main.swift -o "$out/app-$arch"
  xcrun swiftc -O -target "$arch-apple-macos14.0" lib/idle-macos.swift -o "$out/idle-$arch"
done
lipo -create "$out"/app-* -output "$bin/RE-VIEW"
lipo -create "$out"/idle-* -output "$bin/idle-macos"
sips -s format png web/mark.svg --out "$out/icon.png" >/dev/null
for size in 16 32 128 256 512; do
  sips -z "$size" "$size" "$out/icon.png" --out "$icons/icon_${size}x${size}.png" >/dev/null
  sips -z "$((size*2))" "$((size*2))" "$out/icon.png" --out "$icons/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns "$icons" -o "$res/RE-VIEW.icns"
codesign --force --sign - "$bin/idle-macos"
codesign --force --sign - "$app"
codesign --verify --deep --strict "$app"
ditto -c -k --sequesterRsrc --keepParent "$app" dist/RE-VIEW-macOS-universal.zip
