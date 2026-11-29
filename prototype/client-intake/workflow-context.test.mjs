import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseFormExport,normaliseLead} from './intake.mjs';
import {resolveClientContext} from './workflow-context.mjs';
import {demoBrief} from '../forecast.mjs';
const parsed=parseFormExport(fs.readFileSync(new URL('./form-export.txt',import.meta.url),'utf8'));
const leads=parsed.rows.map(r=>normaliseLead(r,parsed.headers,'2026-11-03T12:00:00Z'));
const demo={campaignId:'DEMO',now:'2026-11-03T12:00:00Z',brief:demoBrief};
test('a real submission replaces every demo default and retains its own lineage',()=>{
 const out=resolveClientContext({'Imported form submission ID':'27'},leads,demo);
 assert.equal(out.brief.advertiser,'May');assert.equal(out.brief.sourceKind,'client_form_import');
 assert.equal(out.brief.currency,'');assert.equal(out.brief.durationDays,null);assert.equal(out.brief.platform,'');
 assert.equal(out.brief.bdOwner,'');assert.equal(out.brief.scenario,'Not applicable');
 assert.equal(out.brief.budget,10000);assert.ok(out.brief.intakeQuestions.length);
 assert.ok(out.brief.sourceLeadId.endsWith(':27'));
});

test('blank source ID leaves demo behavior intact; unknown, duplicate and broken sources cannot fall back',()=>{
 assert.equal(resolveClientContext({},leads,demo),demo);
 for(const rows of [[],[...leads,leads[26]],leads.map(r=>r.submission_id==='27'?{...r,payload_json:'bad'}:r)]){
  const out=resolveClientContext({'Imported form submission ID':'27'},rows,demo);
  assert.equal(out.brief.sourceKind,'client_form_import');assert.notEqual(out.brief.advertiser,'DemoShop (fictional)');
  assert.equal(out.brief.budget,null);assert.equal(out.brief.platform,'');assert.ok(out.brief.intakeQuestions.length);
 }
});
import {evaluateCampaign,seedPricing,seedSupply} from '../v2/domain.mjs';
import {buildHandoff,demoResources} from '../v2/handoff.mjs';
test('real client intake cannot consume demo pricing even when all copied fields resemble the demo',()=>{
 const out=evaluateCampaign({...demo,brief:{...demoBrief,sourceKind:'client_form_import',intakeQuestions:[]},review:{summary:'Clear',questions:[],conflicts:[]}},[seedPricing],[seedSupply]);
 assert.equal(out.status,'NEEDS_INFORMATION');assert.equal(out.clientSpending,undefined);
 const handoff=buildHandoff(out,demoResources,demo.now);
 assert.equal(handoff.bdBrief.appIntelligence,null);assert.equal(handoff.bdBrief.categoryBenchmarks,null);
});
