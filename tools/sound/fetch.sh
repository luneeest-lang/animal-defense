#!/bin/bash
# 소리 원본(모두 CC0)을 받는다. 약 3GB라 저장소에는 두지 않는다. 사용: bash tools/sound/fetch.sh <받을 폴더>
set -e
here=$(cd "$(dirname "$0")" && pwd); mkdir -p "$1/fsd"; cd "$1"
get() { [ -d "$1" ] || git clone -q --filter=blob:none --no-checkout "$2"; git -C "$1" checkout -q "$3"; }
get VSCO-2-CE https://github.com/sgossner/VSCO-2-CE 440300901dfe9275fd84e0b7763af1f8443ae62e
get VCSL https://github.com/sgossner/VCSL c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e
get kenney-interface-sounds https://github.com/Calinou/kenney-interface-sounds 4596a49eaf5a533948d49a47467f606bcdea70ff
while read -r name split id; do [ -s "fsd/$name.wav" ] || curl -sSfL --retry 3 -o "fsd/$name.wav" "https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/$split/$id.wav"; done < "$here/fsd.txt"
