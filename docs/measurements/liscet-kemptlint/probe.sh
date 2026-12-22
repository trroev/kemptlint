#!/bin/bash
cd "$1/probe"; cp "$2" biome.json
for m in apps/*/package.json packages/*/package.json; do p=$(dirname $m); mkdir -p $p/src/zz-probe
echo "$p: $(grep -oE '"(react|next|vitest)": "[^"]*"' $m | tr '\n' ' ')"
cat > $p/src/zz-probe/probe.tsx <<'X'
export const Probe = ({ items }: { items: string[] }) => (
  <ul>
    {items.map((item) => (
      <li>
        <img alt="x" src={item} />
      </li>
    ))}
  </ul>
)
X
cat > $p/src/zz-probe/probe.test.ts <<'X'
import { expect, it } from "vitest"

it.only("focuses", () => {
  expect(1).toBe(1)
})
X
done
b="./node_modules/.bin/biome lint --reporter=json --max-diagnostics=none"
$b > ../out/probe.json 2>/dev/null
# the same, with the domains set by hand
python3 - <<'X'
import json
c=json.load(open('biome.json'));c['linter']={'domains':{'react':'recommended','next':'recommended','test':'recommended'}};json.dump(c,open('biome.json','w'))
X
$b > ../out/probe-domains.json 2>/dev/null
# real versions in place of catalog: in one package
cp "$2" biome.json
sed -i '' -E 's/"react": "catalog:[^"]*"/"react": "^19.0.0"/; s/"next": "catalog:[^"]*"/"next": "^16.0.0"/; s/"vitest": "catalog:[^"]*"/"vitest": "^3.0.0"/' apps/web/package.json packages/ui/package.json
$b > ../out/probe-versions.json 2>/dev/null
exit 0
