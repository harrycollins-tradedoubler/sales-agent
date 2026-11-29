from pathlib import Path
p=Path('prototype/v2/workflow.test.mjs');s=p.read_text(encoding='utf-8')
s=s.replace("import {demoResources} from './handoff.mjs';", "import {demoResources} from './handoff.mjs';\nimport {parseFormExport,normaliseLead} from '../client-intake/intake.mjs';\nconst exportData=parseFormExport(fs.readFileSync(new URL('../client-intake/form-export.txt',import.meta.url),'utf8'));\nconst clientRows=exportData.rows.map(r=>normaliseLead(r,exportData.headers,'2026-11-03T12:00:00Z'));")
s=s.replace("const lookup=nodeName=>({first:()=>outputs.get(nodeName)[0]});", "const lookup=nodeName=>({first:()=>outputs.get(nodeName)[0],all:()=>outputs.get(nodeName)});")
s=s.replace("(items[0].json.status==='PENDING_SUPPLY'?0:1)", "(previous.name.startsWith('Imported client')?(items[0].json.brief.sourceKind==='client_form_import'?0:1):(items[0].json.status==='PENDING_SUPPLY'?0:1))")
s=s.replace("name.includes('resources')?demoResources:", "name.includes('client intake')?clientRows.filter(r=>r.submission_id===String(overrides['Imported form submission ID']||'')):name.includes('resources')?demoResources:")
s=s.replace("if(node.parameters.operation==='get') items=", "if(node.parameters.operation==='get') items=")
s=s.replace("}).map(json=>({json}));", "}).map(json=>({json}));")
s+='''
 test('imported client submissions bypass AI, preserve lineage and never inherit demo forecasts',()=>{
  const out=run({'Imported form submission ID':'27'});
  assert.equal(out.result.brief.advertiser,'May');assert.equal(out.result.status,'NEEDS_INFORMATION');
  assert.equal(out.result.clientSpending,undefined);assert.equal(out.result.bdBrief.appIntelligence,null);
  assert.equal(out.stored.draft_status,'INTAKE_REVIEW_ONLY');
  assert.ok(out.result.brief.sourceLeadId.endsWith(':27'));
  assert.ok(!out.visited.includes('AI reviews advertiser brief'));assert.ok(!out.visited.includes('AI drafts internal proposal cover'));
  assert.match(out.html,/REAL CLIENT INTAKE/);assert.ok(out.result.supplyBrief.billedEvents.includes('Sale'));
  const missing=run({'Imported form submission ID':'999'});assert.equal(missing.result.status,'NEEDS_INFORMATION');assert.equal(missing.result.clientSpending,undefined);
 });
'''
p.write_text(s,encoding='utf-8')
