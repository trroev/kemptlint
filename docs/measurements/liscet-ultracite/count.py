import json,sys
from collections import Counter
for n in sys.argv[1:]:
    d=json.load(open(f'measure/{n}.json'))
    c=Counter((x.get('category'),x.get('severity')) for x in d['diagnostics'])
    print(f'== {n}: {len(d["diagnostics"])} diagnostics', json.dumps({k:d["summary"][k] for k in ("errors","warnings","infos")}))
    for (cat,sev),v in sorted(c.items(),key=lambda x:-x[1]): print(f'  {v:5} {sev:8} {cat}')
