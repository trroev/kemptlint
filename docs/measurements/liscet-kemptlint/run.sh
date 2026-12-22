#!/bin/zsh
# usage: run.sh <liscet clone> <config.json> <out.json>: the clone's biome.json is put back afterwards
set -e
config=${2:a} out=${3:a}
cd "$1"
cp biome.json .biome.json.saved
trap 'mv .biome.json.saved biome.json' EXIT
cp "$config" biome.json
# the config is linted too, so format it first
./node_modules/.bin/biome format --write biome.json > /dev/null 2>&1
./node_modules/.bin/biome check --error-on-warnings --reporter=json --max-diagnostics=none > "$out" 2> "$out.err" && echo "exit 0" || echo "exit $?"
