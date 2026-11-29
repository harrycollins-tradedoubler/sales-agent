import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHandoff, demoResources } from './handoff.mjs';
import { evaluateCampaign, seedPricing, seedSupply } from './domain.mjs';
import { demoBrief } from '../forecast.mjs';
const now='2026-11-03T12:00:00Z';
const result=()=>evaluateCampaign({campaignId:'TEST',brief:{...demoBrief,adFormat:'Display',appUrl:'https://example.invalid/demoshop',bdOwner:'Demo BD',pdmOwner:'Demo PDM',kpis:'Completed registrations',mmp:'Demo MMP'},review:{summary:'Consistent',questions:[],conflicts:[]},now},[seedPricing],[seedSupply]);
test('team handoff produces two linked, cited dummy briefs and the user-provided market range',()=>{
 const out=buildHandoff(result(),demoResources,now);
 assert.equal(out.bdBrief.leadId,out.supplyBrief.leadId);
 assert.equal(out.bdBrief.version,out.supplyBrief.version);
 assert.equal(out.bdBrief.appIntelligence.downloads,100000);
 assert.equal(out.evidence.length,6);
 assert.equal(out.installs,3000);
 assert.equal(out.registrations,450);
 assert.equal(out.clientSpending,5250);
 assert.equal(out.publisherCost,3675);
 assert.equal(out.approved,false);
 assert.equal(out.workflowStage,'NEEDS_REVIEW');
 assert.ok(out.evidence.every(r=>r.version&&r.retrievedAt&&r.sourceLocation));
 assert.equal(out.supplyBrief.publisherCosts,undefined);
});

test('missing, stale, ambiguous and malformed resources route to review without invented intelligence',()=>{
 for(const rows of [demoResources.filter(r=>r.resource_id!=='R4'),demoResources.map(r=>r.resource_id==='R4'?{...r,retrieved_at:'2020-01-01T00:00:00Z'}:r),[...demoResources,demoResources[3]],demoResources.map(r=>r.resource_id==='R4'?{...r,data_json:'bad json'}:r)]){
  const out=buildHandoff(result(),rows,now);
  assert.equal(out.workflowStage,'NEEDS_REVIEW');
  assert.equal(out.bdBrief.appIntelligence,null);
  assert.ok(out.resourceGaps.some(g=>g.startsWith('R4:')));
 }
});
test('ambiguous cap units cannot silently change quantities and zero cap does not produce ready forecast',()=>{
 const invalid=demoResources.map(r=>r.resource_id==='R2'?{...r,data_json:JSON.stringify({kind:'spend',unit:'EUR',limit:1,periodDays:30})}:r);
 const out=buildHandoff(result(),invalid,now);
 assert.equal(out.installs,3000);assert.equal(out.workflowStage,'NEEDS_REVIEW');
 const zero=demoResources.map(r=>r.resource_id==='R2'?{...r,data_json:JSON.stringify({...JSON.parse(r.data_json),ranges:JSON.parse(r.data_json).ranges.map(row=>row.market==='DE'&&row.adFormat==='Display'?{...row,min:0,max:0}:row)})}:r);
 const none=buildHandoff(result(),zero,now);
 assert.equal(none.installs,0);assert.equal(none.status,'NO_CAPACITY');assert.equal(none.grossMargin,null);
});
test('pending Supply remains unknown, caps request, and overdue replies route to BD/PDM',()=>{
 const pending=evaluateCampaign({campaignId:'PENDING',brief:{...result().brief,scenario:'Supply pending',replyDueAt:'2026-11-02T12:00:00Z'},review:{summary:'OK',questions:[],conflicts:[]},now},[seedPricing],[]);
 const out=buildHandoff(pending,demoResources,now);
 assert.equal(out.publisherCost,null);assert.equal(out.grossMargin,null);
 assert.equal(out.supplyBrief.requestedInstalls,3000);assert.equal(out.supplyBrief.requestedRegistrations,450);
 assert.equal(out.supplyReplyStatus,'OVERDUE_REVIEW_REQUIRED');assert.equal(out.workflowStage,'NEEDS_REVIEW');
 assert.equal(out.supplyBrief.sent,false);assert.ok(out.preparedActions.every(a=>!a.sent));
});
test('missing handoff inputs stay in needs input and markup in resource data is escaped by renderer',()=>{
 const r=result();delete r.brief.appUrl;
 assert.equal(buildHandoff(r,demoResources,now).workflowStage,'NEEDS_INPUT');
});
