import json,subprocess,sys,re
S='liscet-scratch/node_modules/@biomejs/biome/configuration_schema.json'
s=json.load(open(S));d=s['$defs']
out={}
for g in ['a11y','complexity','correctness','nursery','performance','security','style','suspicious']:
    ref=[x['$ref'] for x in d['Rules']['properties'][g]['anyOf'] if '$ref' in x][0].split('/')[-1]
    gd=d[ref]
    if 'anyOf' in gd: gd=[d[x['$ref'].split('/')[-1]] for x in gd['anyOf'] if '$ref' in x and 'properties' in d[x['$ref'].split('/')[-1]]][0]
    for r in gd['properties']:
        if r in ('recommended','all','preset'): continue
        out[f'{g}/{r}']=None
names=list(out)
for k in names:
    t=subprocess.run(['liscet-scratch/node_modules/.bin/biome','explain',k.split('/')[1]],capture_output=True,text=True).stdout
    sev=re.search(r'Default severity: (\w+)',t)
    out[k]={'recommended':'This rule is recommended' in t,'severity':sev.group(1) if sev else None}
json.dump(out,open('measure/biome-rules.json','w'),indent=1)
print(len(out),sum(v['recommended'] for v in out.values()))
