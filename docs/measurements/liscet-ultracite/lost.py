import json,sys,collections;sys.path.insert(0,'measure');from jsonc import load
R=json.load(open('measure/biome-rules.json'))
def on_set(cfg):
    c=load(cfg);rs=c['linter']['rules'];doms=set((c['linter'].get('domains') or {}).keys())
    exp={}
    for g,v in rs.items():
        if isinstance(v,dict):
            for r,l in v.items(): exp[f'{g}/{r}']=l if isinstance(l,str) else l.get('level')
    on=set()
    for k,m in R.items():
        l=exp.get(k)
        if l is None:
            if m['recommended'] or set(m['domainRecommended'])&doms: on.add(k)
        elif l!='off': on.add(k)
    return on,exp
# ultracite effective: core+react+next explicit, then liscet edits
B='liscet-scratch/node_modules/ultracite/config/biome/'
uexp={}
for p in ['core','react','next']:
    for g,rs in load(B+p+'/biome.jsonc')['linter']['rules'].items():
        if isinstance(rs,dict):
            for r,v in rs.items():
                l=v if isinstance(v,str) else v.get('level')
                if l is not None or f'{g}/{r}' not in uexp: uexp[f'{g}/{r}']=l
for g,rs in load('measure/liscet-biome.json.bak')['linter']['rules'].items():
    for r,v in rs.items(): uexp[f'{g}/{r}']=v if isinstance(v,str) else v.get('level')
uon=set(k for k,m in R.items() if (uexp.get(k) not in (None,'off')) or (uexp.get(k) is None and m['recommended']))
out={'ultracite_on':sorted(uon)}
for o in ['option3-react','option1-react']:
    on,exp=on_set(f'measure/{o}.biome.json')
    out[o]={'on':len(on),'lost':sorted(uon-on),'gained':sorted(on-uon)}
    down=sorted(k for k in uon&on if uexp.get(k)=='error' and k not in exp and R[k]['severity']!='error')
    out[o]['downgraded']=down
    print(o,'on',len(on),'lost',len(uon-on),'gained',len(on-uon),'downgraded',len(down),collections.Counter(R[k]['severity'] for k in down))
print('ultracite on',len(uon))
json.dump(out,open('measure/lost.json','w'),indent=1)
