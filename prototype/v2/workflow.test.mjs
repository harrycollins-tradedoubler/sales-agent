import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { seedPricing, seedSupply } from './domain.mjs';
import {demoResources} from './handoff.mjs';
import {parseFormExport,normaliseLead} from '../client-intake/intake.mjs';
const exportData=parseFormExport(fs.readFileSync(new URL('../client-intake/form-export.txt',import.meta.url),'utf8'));
const clientRows=exportData.rows.map(r=>normaliseLead(r,exportData.headers,'2026-11-03T12:00:00Z'));
const workflow=JSON.parse(fs.readFileSync(new URL('./appiness-sales-v2.workflow.json',import.meta.url),'utf8'));
const trigger=workflow.nodes.find(node=>node.type==='n8n-nodes-base.formTrigger');
const form=Object.fromEntries(trigger.parameters.formFields.values.map(field=>[field.fieldLabel,field.defaultValue]));

function run(overrides={},review={summary:'Consistent fictional brief.',questions:[],conflicts:[]},draft={coverNote:'Unapproved demo proposal for internal review.',nextSteps:['Obtain human approval.']}) {
  let name=trigger.name, items=[{json:{...form,...overrides}}], stored=null;
  const outputs=new Map([[name,items]]), visited=[];
  const lookup=nodeName=>({first:()=>outputs.get(nodeName)[0],all:()=>outputs.get(nodeName)});
  while(workflow.connections[name]?.main){
    const previous=workflow.nodes.find(node=>node.name===name);
    const port=previous.type==='n8n-nodes-base.if'?(previous.name.startsWith('Imported client')?(items[0].json.brief.sourceKind==='client_form_import'?0:1):(items[0].json.status==='PENDING_SUPPLY'?0:1)):0;
    const edge=workflow.connections[name].main[port]?.[0]; assert.ok(edge,'Expected connected branch');
    name=edge.node; visited.push(name);
    const node=workflow.nodes.find(node=>node.name===name);
    if(node.type==='n8n-nodes-base.code') items=new Function('$input','$','$execution',node.parameters.jsCode)({first:()=>items[0],all:()=>items},lookup,{id:'LOCAL-TEST'});
    else if(node.type==='@n8n/n8n-nodes-langchain.chainLlm') items=[{json:name.startsWith('AI reviews')?(review===null?{error:'model unavailable'}:{text:review}):(draft===null?{error:'model unavailable'}:{text:draft})}];
    else if(node.type==='n8n-nodes-base.dataTable'){
      if(node.parameters.operation==='get') items=(name.includes('client intake')?clientRows.filter(r=>r.submission_id===String(overrides['Imported form submission ID']||'')):name.includes('resources')?demoResources:name.includes('pricing')?[seedPricing]:[seedSupply,{...seedSupply,estimate_id:'LIMIT',scenario:'Limited capacity',max_installs:1200}]).map(json=>({json}));
      else {stored=items[0].json;items=[{json:{...stored,id:1}}];}
    } else if(node.type==='n8n-nodes-base.form')return {stored,result:JSON.parse(stored.payload_json),html:items[0].json.html,visited};
    else assert.equal(node.type,'n8n-nodes-base.if');
    outputs.set(name,items);
  }
  throw Error('No ending');
}

test('serialized form graph retrieves records, calculates and persists the review result',()=>{
  const out=run();
  assert.equal(out.result.clientSpending,5250);assert.equal(out.result.publisherCost,3675);assert.equal(out.result.bdBrief.version,1);assert.equal(out.result.supplyBrief.leadId,out.result.campaignId);assert.equal(out.result.evidence.length,6);
  assert.equal(out.stored.status,'READY_FOR_HUMAN_REVIEW');assert.equal(out.stored.demo_only,true);
  assert.equal(out.result.approved,false);assert.match(out.html,/€5,250\.00/);
  assert.ok(out.visited.includes('Prepare human review'));
});
test('pending Supply follows its branch and saves a prepared, unsent request',()=>{
  const out=run({'Demo scenario':'Supply pending'});
  assert.equal(out.stored.status,'PENDING_SUPPLY');assert.equal(out.result.publisherCost,null);
  assert.equal(out.result.supplyRequestSent,false);assert.ok(out.visited.includes('Prepare Supply request for review'));
});
test('AI conflicts and model failures never turn into ready proposals',()=>{
  assert.equal(run({},null).stored.status,'AI_REVIEW_REQUIRED');
  const conflict=run({},{summary:'Conflicting attribution.',questions:['Confirm attribution.'],conflicts:['Notes say VTA yes.']});
  assert.equal(conflict.stored.status,'NEEDS_INFORMATION');assert.equal(conflict.result.clientSpending,undefined);
  const failedDraft=run({},undefined,null);assert.equal(failedDraft.stored.draft_status,'AI_DRAFT_UNAVAILABLE');
  assert.equal(failedDraft.result.approved,false);
});
test('low capacity is reflected in saved numbers and submitted markup is escaped',()=>{
  const out=run({'Demo scenario':'Limited capacity','Advertiser / app':'<script>bad()</script>'});
  assert.equal(out.result.installs,1200);assert.equal(out.result.unspentBudget,3150);
  assert.ok(!out.html.includes('<script>'));assert.match(out.html,/&lt;script&gt;/);
});
test('form versions and wiring are compatible and no communication tools exist',()=>{
  assert.equal(trigger.typeVersion,2.5);
  for(const node of workflow.nodes)assert.ok(!/httpRequest|jira|outlook|email|slack|agent$/.test(node.type));
  const names=new Set(workflow.nodes.map(node=>node.name));
  for(const ports of Object.values(workflow.connections))for(const edges of Object.values(ports))for(const edgeList of edges)for(const edge of edgeList||[])assert.ok(names.has(edge.node));
});

test('AI prompts use simple field expressions without nested template delimiters',()=>{
  for(const node of workflow.nodes.filter(node=>node.type==='@n8n/n8n-nodes-langchain.chainLlm')){
    const expression=node.parameters.text.slice(3,-2);
    assert.ok(!expression.includes('}}'),'Nested closing braces can terminate an n8n expression early');
  }
});

 test('resource markup is escaped in both rendered draft briefs',()=>{
  const old=demoResources[3].data_json;
  try{demoResources[3].data_json=JSON.stringify({note:'<script>bad()</script>'});const out=run();assert.ok(!out.html.includes('<script>'));assert.match(out.html,/&lt;script&gt;/);}finally{demoResources[3].data_json=old;}
 });

 test('serialized intake normalizes country codes and keeps the submitted format',()=>{
  const out=run({'Market':'DE','Ad format':'Display'});
  assert.equal(out.result.brief.market,'Germany');assert.equal(out.result.bdBrief.volumeForecast.marketCap.limit,80000);
  assert.equal(out.result.marketRangeStatus,'BELOW_REFERENCE_MINIMUM');
  assert.equal(out.result.evidence.find(e=>e.id==='R2').demoOnly,false);
  const ctv=run({'Ad format':'CTV'});assert.equal(ctv.result.status,'PRICING_REVIEW_REQUIRED');assert.equal(ctv.result.supplyBrief.adFormat,'CTV');
 });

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
 test('all 40 imported records reach a saved intake review without AI or fabricated figures',()=>{
  for(const source of clientRows){
   const out=run({'Imported form submission ID':source.submission_id});
   assert.equal(out.result.brief.sourceLeadId,source.lead_id);
   assert.equal(out.result.status,'NEEDS_INFORMATION');assert.equal(out.result.approved,false);
   assert.equal(out.result.clientSpending,undefined);assert.equal(out.result.publisherCost,undefined);
   assert.equal(out.result.bdBrief.appIntelligence,null);assert.equal(out.result.bdBrief.categoryBenchmarks,null);
   assert.equal(out.result.supplyBrief.sent,false);assert.ok(out.result.questions.length);
   assert.ok(!out.visited.includes('AI reviews advertiser brief'));assert.ok(!out.visited.includes('AI drafts internal proposal cover'));
  }
 });
