#!/bin/zsh
# usage: run.sh <config.json> <out-name>
cd "$(dirname $0)/../liscet-scratch"
cp "$1" biome.json
./node_modules/.bin/biome lint --reporter=json --max-diagnostics=none > ../measure/$2.json 2>/dev/null
echo "exit $?"
cp ../measure/liscet-biome.json.bak biome.json
