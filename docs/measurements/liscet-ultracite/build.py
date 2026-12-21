import json,sys,copy;sys.path.insert(0,'measure');from jsonc import load
B='liscet-scratch/node_modules/ultracite/config/biome/'
core=load(B+'core/biome.jsonc')
base=copy.deepcopy(core); base['linter']={'enabled':True}
base.pop('$schema',None)
json.dump(base,open('liscet-scratch/kempt-base.json','w'),indent=1)
E='error'
conv={
 'suspicious':{'noExplicitAny':E,'noTsIgnore':E,'noConsole':E},
 'style':{'noNonNullAssertion':E,
   'useConsistentTypeDefinitions':{'level':E,'options':{'style':'type'}},
   'useConsistentArrayType':{'level':E,'options':{'syntax':'generic'}},
   'useImportType':E,'noEnum':E,'noNamespace':E,'noDefaultExport':E,
   'noRestrictedTypes':{'level':E,'options':{'types':{
      'React.FC':{'message':'Type props inline instead of React.FC.'},
      'React.FunctionComponent':{'message':'Type props inline instead of React.FunctionComponent.'},
      'FC':{'message':'Type props inline instead of FC.'}}}},
   'useNamingConvention':{'level':E,'options':{'conventions':[{'selector':{'kind':'typeParameter'},'match':'T([A-Z][A-Za-z0-9]*)?','formats':['PascalCase']}]}}},
 'complexity':{'useMaxParams':{'level':E,'options':{'max':3}}},
 'performance':{'noBarrelFile':E,'noReExportAll':E},
 'nursery':{'useExhaustiveSwitchCases':E,'noUnsafeTypeAssertion':E,'useExplicitType':E},
}
cand={
 'nursery':{'noFloatingPromises':E},
 'style':{'noParameterAssign':E,'useBlockStatements':E,'noNestedTernary':E,'noParameterProperties':E},
 'correctness':{'noNestedComponentDefinitions':E},
 'suspicious':{'noLeakedRender':E},
}
L=load('liscet-scratch/biome.json.orig') if False else None
orig=load('liscet-scratch/biome.json')
json.dump(orig,open('measure/liscet-biome.orig.json','w'),indent=1)
def mk(name,extra):
    c=copy.deepcopy(orig)
    c['extends']=['./kempt-base.json']
    rules=copy.deepcopy(conv)
    for g,rs in extra.items(): rules.setdefault(g,{}).update(rs)
    # liscet's own top-level rule edits that are repo choices (perf offs) kept
    for g,rs in orig['linter']['rules'].items():
        for r,v in rs.items():
            if g=='performance': rules.setdefault(g,{})[r]=v
    rules['recommended']=True
    c['linter']['rules']=rules
    json.dump(c,open(f'measure/{name}.biome.json','w'),indent=1)
mk('option3',{})
mk('option1',cand)
