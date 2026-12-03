#!/usr/bin/env bash
set -euo pipefail

src=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$src/.." && pwd)
: "${ANDROID_PLATFORM_JAR:?Set the path to android.jar}"
: "${ANDROID_BUILD_TOOLS:?Set the Android build-tools directory}"
: "${THREE_DIR:?Set the three@0.180.0 installation directory}"
: "${VALLEI_SIGNING_KEY:?Set the path to the APK signing keystore}"
: "${VALLEI_SIGNING_PASSWORD:?Set the APK signing password}"
out=${1:?Specify the output APK path}
mkdir -p "$(dirname "$out")"
out=$(cd "$(dirname "$out")" && pwd)/$(basename "$out")
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
assets="$work/assets"
mkdir -p "$assets"/{preview/assets,preview/engine,vendor/three/build,vendor/three/examples/jsm/{environments,loaders,utils}} "$work/classes" "$work/dex"
cp "$repo"/valley-play.{html,css,mjs} "$repo"/valley-walk.mjs "$repo"/valley-avatar.mjs "$repo"/valley-npcs.mjs "$repo"/valley-{work,skills,first-person,sky,economy}.mjs "$assets/"
cp "$repo"/tropical-{world,motion,grass,shrubs,surfaces,lanterns}.js "$assets/"
mkdir -p "$assets/assets/vallei"
cp "$repo"/assets/vallei/{grasbodem-hd.webp,graspollen-hd.glb,struiken-hd.glb,bouwmaterialen-hd.webp} "$assets/assets/vallei/"
sed -i 's|https://cdn.jsdelivr.net/npm/three@0.180.0/|./vendor/three/|g' "$assets/valley-play.html"
cp "$repo"/preview/assets/paddenstoelpersonage.glb "$assets/preview/assets/"
cp "$repo"/preview/engine/{park-motion,frog-hops,tree-frog,oak,heritage-lantern}.mjs "$assets/preview/engine/"
cp "$THREE_DIR"/build/three.{module,core}.js "$assets/vendor/three/build/"
cp "$THREE_DIR"/examples/jsm/environments/RoomEnvironment.js "$assets/vendor/three/examples/jsm/environments/"
cp "$THREE_DIR"/examples/jsm/loaders/GLTFLoader.js "$assets/vendor/three/examples/jsm/loaders/"
cp "$THREE_DIR"/examples/jsm/utils/{BufferGeometryUtils,SkeletonUtils}.js "$assets/vendor/three/examples/jsm/utils/"
cp "$THREE_DIR/LICENSE" "$assets/vendor/three/"
sed -e 's/be.ai3dstudio.stadspark/be.ai3dstudio.vallei.kijkmodus/' -e 's/park-play.html/valley-play.html/' \
  -e '/setJavaScriptEnabled(true);/a\        web.getSettings().setDomStorageEnabled(true);' \
  "$repo/stadspark-android/MainActivity.java" > "$work/MainActivity.java"
"$ANDROID_BUILD_TOOLS/aapt2" compile --dir "$src/res" -o "$work/res.zip"
"$ANDROID_BUILD_TOOLS/aapt2" link -I "$ANDROID_PLATFORM_JAR" --manifest "$src/AndroidManifest.xml" -A "$assets" -o "$work/unsigned.apk" "$work/res.zip"
"${JAVA_HOME:+$JAVA_HOME/bin/}javac" -source 8 -target 8 -bootclasspath "$ANDROID_PLATFORM_JAR" -d "$work/classes" "$work/MainActivity.java"
"${JAVA_HOME:+$JAVA_HOME/bin/}jar" cf "$work/classes.jar" -C "$work/classes" .
"$ANDROID_BUILD_TOOLS/d8" --min-api 26 --lib "$ANDROID_PLATFORM_JAR" --output "$work/dex" "$work/classes.jar"
(cd "$work/dex" && zip -q "$work/unsigned.apk" classes.dex)
"$ANDROID_BUILD_TOOLS/zipalign" -f -p 4 "$work/unsigned.apk" "$work/aligned.apk"
"$ANDROID_BUILD_TOOLS/apksigner" sign --ks "$VALLEI_SIGNING_KEY" --ks-pass env:VALLEI_SIGNING_PASSWORD --out "$out" "$work/aligned.apk"
"$ANDROID_BUILD_TOOLS/apksigner" verify --verbose "$out"
