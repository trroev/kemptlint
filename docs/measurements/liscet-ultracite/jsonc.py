import json,re
def load(p):
    t=open(p).read()
    out=[];i=0;n=len(t);ins=False
    while i<n:
        c=t[i]
        if ins:
            out.append(c)
            if c=='\\': out.append(t[i+1]); i+=2; continue
            if c=='"': ins=False
            i+=1; continue
        if c=='"': ins=True; out.append(c); i+=1; continue
        if t.startswith('//',i):
            while i<n and t[i]!='\n': i+=1
            continue
        if t.startswith('/*',i):
            i=t.index('*/',i)+2; continue
        out.append(c); i+=1
    s=''.join(out)
    s=re.sub(r',(\s*[}\]])',r'\1',s)
    return json.loads(s)
