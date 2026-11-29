import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {seedPricing,seedSupply} from './domain.mjs';
import {demoResources} from './handoff.mjs';
import {extraDemoSupply} from './demo-supply-pool.mjs';
import {parseFormExport,normaliseLead} from '../client-intake/intake.mjs';
import {WorkflowValidator} from 'file:///C:/Users/harcol/AppData/Roaming/npm/node_modules/@n8n-as-code/cli/node_modules/@n8n-as-code/skills/dist/services/workflow-validator.js';
const workflow=JSON.parse(fs.readFileSync(new URL('./email-review.workflow.json',import.meta.url),'utf8'));
const exportData=parseFormExport(fs.readFileSync(new URL('../client-intake/form-export.txt',import.meta.url),'utf8'));
const clients=exportData.rows.map(r=>normaliseLead(r,exportData.headers,'2026-11-03T12:00:00Z'));
const initial=workflow.nodes.find(n=>n.name==='Sales submits v2 brief');
const defaults=Object.fromEntries(initial.parameters.formFields.values.map(f=>[f.fieldLabel,f.defaultValue]));
function harness(){
 const records=new Map(),emails=[];
 const run=(trigger,form,options={})=>{
  let name=trigger,items=[{json:form}];const outputs=new Map([[name,items]]),visited=[];
  const lookup=n=>({first:()=>outputs.get(n)?.[0],all:()=>outputs.get(n)||[]});
  while(workflow.connections[name]?.main){
   const prev=workflow.nodes.find(n=>n.name===name);
   const port=prev.type!=='n8n-nodes-base.if'?0:prev.name==='Process this proposal?'?(items[0].json.process?0:1):prev.name.startsWith('Imported client')?(items[0].json.brief.sourceKind==='client_form_import'?0:1):(items[0].json.status==='PENDING_SUPPLY'?0:1);
   const edge=workflow.connections[name].main[port]?.[0];assert.ok(edge,'Missing route '+name);name=edge.node;visited.push(name);
   const node=workflow.nodes.find(n=>n.name===name);
   if(node.type==='n8n-nodes-base.code')items=new Function('$input','$','$execution',node.parameters.jsCode)({first:()=>items[0],all:()=>items},lookup,{id:'TEST'});
   else if(node.type==='n8n-nodes-base.crypto')items=items.map(i=>({json:{...i.json,newToken:'test-private-token'}}));
   else if(node.type==='n8n-nodes-base.dataTable'){
    if(node.parameters.operation==='get'){
     let rows;
     if(name.includes('proposal')){const req=lookup('Capture proposal request').first().json;rows=records.has(req.campaignId)?[records.get(req.campaignId)]:[];}
     else if(name==='Read imported client intake')rows=clients;
     else if(name.includes('pricing'))rows=options.pricing||[seedPricing];
     else if(name.includes('Supply'))rows=options.supply||[seedSupply];
     else rows=demoResources;
     items=(rows.length?rows:[{}]).map(json=>({json:structuredClone(json)}));
    }else{const row=items[0].json;records.set(row.campaign_id,structuredClone(row));items=[{json:{...row,id:1}}];}
   }else if(node.type==='@n8n/n8n-nodes-langchain.chainLlm'){
    items=[{json:node.name.startsWith('AI reviews')?{text:options.review||{summary:'Consistent fictional brief.',questions:[],conflicts:[]}}:{text:{coverNote:'Unapproved test proposal.',nextSteps:['Review assumptions.']}}}];
   }else if(node.type==='n8n-nodes-base.microsoftOutlook'){
    const email=items[0].json.email;assert.equal(node.parameters.toRecipients,'harry.collins@tradedoubler.com');emails.push(email);items=[{json:options.emailFailure?{error:'Delivery failed'}:{}}];
   }else if(node.type==='n8n-nodes-base.form')return {records,emails,visited,html:items[0].json.html};
   else assert.equal(node.type,'n8n-nodes-base.if');
   outputs.set(name,items);
  }
  throw Error('No completion');
 };
 return {records,emails,run,initial:(changes={},options={})=>run('Sales submits v2 brief',{...defaults,'Sales lead reference':'TEST-001',...changes},options),revision:(changes={},options={})=>run('Sales reviews proposal',{campaign:'APP-TEST-001',version:'1',token:'test-private-token',...changes},options)};
}
test('integrated graph sends the initial proposal, recalculates a revision and retains history',()=>{
 const h=harness();h.initial();assert.equal(h.emails.length,1);
 let p=JSON.parse(h.records.get('APP-TEST-001').payload_json);assert.equal(p.proposalVersion,1);assert.equal(p.clientSpending,5250);assert.equal(p.emailDelivery.status,'SENT');
 h.revision({budget:'3500',feedback:'Reduce the test budget.'});p=JSON.parse(h.records.get('APP-TEST-001').payload_json);
 assert.equal(h.records.size,1);assert.equal(p.proposalVersion,2);assert.equal(p.installs,2000);assert.equal(p.clientSpending,3500);assert.equal(p.publisherCost,2450);assert.equal(p.history[0].clientSpending,5250);assert.equal(p.approved,false);assert.equal(h.emails.length,2);
 assert.match(h.emails[1].subject,/v2/);assert.match(h.emails[1].reviewUrl,/version=2/);
});
test('duplicate, stale and invalid-token submissions do not write or send again',()=>{
 const h=harness();h.initial();const first=structuredClone([...h.records]);
 assert.match(h.initial().html,/already has a proposal/);assert.deepEqual([...h.records],first);assert.equal(h.emails.length,1);
 assert.match(h.revision({token:'bad',budget:'7000'}).html,/Invalid review/);assert.equal(h.emails.length,1);
 h.revision({budget:'3500'});const second=structuredClone([...h.records]);
 assert.match(h.revision({budget:'7000'}).html,/out of date/);assert.deepEqual([...h.records],second);assert.equal(h.emails.length,2);
});
test('changed scope rereads current sources and cannot reuse the prior forecast',()=>{
 const h=harness();h.initial();h.revision({market:'France'});
 const p=JSON.parse(h.records.get('APP-TEST-001').payload_json);
 assert.equal(p.status,'PRICING_REVIEW_REQUIRED');assert.equal(p.clientSpending,undefined);assert.equal(p.estimateId,undefined);assert.equal(p.history[0].bdBrief.volumeForecast.marketCap.market,'DE');
 const j=harness();j.initial();j.revision({budget:'3500'},{supply:[]});
 const pending=JSON.parse(j.records.get('APP-TEST-001').payload_json);assert.equal(pending.status,'PENDING_SUPPLY');assert.equal(pending.publisherCost,null);
});
test('a changed billable event cannot inherit install and registration rates',()=>{
 const h=harness();h.initial();h.revision({kpis:'First purchase'});
 const p=JSON.parse(h.records.get('APP-TEST-001').payload_json);assert.equal(p.status,'PRICING_REVIEW_REQUIRED');assert.equal(p.clientSpending,undefined);assert.equal(p.bdBrief.rateRecommendation.event,'First purchase');
});
test('real imported leads remain protected on revision, and unavailable answers require clarification',()=>{
 const h=harness();const first=h.initial({'Imported form submission ID':'27'});assert.ok(!first.visited.includes('AI reviews advertiser brief'));
 h.revision({budget:'7000'});let p=JSON.parse(h.records.get('APP-TEST-001').payload_json);assert.equal(p.brief.sourceKind,'client_form_import');assert.equal(p.clientSpending,undefined);assert.equal(p.draftStatus,'INTAKE_REVIEW_ONLY');
 const j=harness();j.initial();j.revision({budget:'UNAVAILABLE'});p=JSON.parse(j.records.get('APP-TEST-001').payload_json);assert.equal(p.status,'NEEDS_INFORMATION');assert.equal(p.clientSpending,undefined);
});
test('failed email is recorded separately from a saved proposal',()=>{
 const h=harness();const out=h.initial({}, {emailFailure:true});const p=JSON.parse(h.records.get('APP-TEST-001').payload_json);assert.equal(p.emailDelivery.status,'FAILED');assert.match(out.html,/email FAILED/);
});
test('extended dummy pool supports another publisher and zero-capacity screening',()=>{
 const h=harness();h.initial({'Demo scenario':'Alternative publisher'},{supply:[seedSupply,...extraDemoSupply]});
 const p=JSON.parse(h.records.get('APP-TEST-001').payload_json);assert.equal(p.installs,2500);assert.equal(p.publisherCost,2625);assert.equal(p.estimateId,'DEMO-V2-SUPPLY-ALT-B');
 const j=harness();j.initial({'Demo scenario':'No capacity'},{supply:[seedSupply,...extraDemoSupply]});assert.equal(JSON.parse(j.records.get('APP-TEST-001').payload_json).status,'NO_CAPACITY');
});
test('workflow schema, embedded JavaScript and links validate',()=>{
 const validated=new WorkflowValidator().validateWorkflow(workflow);assert.deepEqual(validated.errors,[]);assert.equal(validated.valid,true);
 for(const n of workflow.nodes.filter(n=>n.type==='n8n-nodes-base.code'))assert.doesNotThrow(()=>new Function('$input','$','$execution',n.parameters.jsCode),n.name);
 const names=new Set(workflow.nodes.map(n=>n.name));for(const ports of Object.values(workflow.connections))for(const paths of Object.values(ports))for(const edges of paths)for(const edge of edges||[])assert.ok(names.has(edge.node));
});
test('initial form allows explicit unavailable answers rather than forcing numeric guesses',()=>{
 const budget=initial.parameters.formFields.values.find(f=>f.fieldLabel==='Test budget');assert.equal(budget.fieldType,'text');
 const h=harness();h.initial({'Test budget':'UNAVAILABLE'});const p=JSON.parse(h.records.get('APP-TEST-001').payload_json);assert.equal(p.status,'NEEDS_INFORMATION');assert.equal(p.clientSpending,undefined);
});
test('a reference with spaces is accepted, deduplicated, and an empty reference shows a notice',()=>{
 const h=harness();h.initial({'Sales lead reference':'DEMO- Harry Test'});
 assert.ok(h.records.has('APP-DEMO- HARRY TEST'));assert.equal(h.emails.length,1);
 const duplicate=h.initial({'Sales lead reference':' demo- Harry   Test '});assert.match(duplicate.html,/already has a proposal/);assert.equal(h.emails.length,1);
 const missing=h.initial({'Sales lead reference':' '});assert.match(missing.html,/Enter a Sales lead reference/);assert.equal(h.emails.length,1);
});
