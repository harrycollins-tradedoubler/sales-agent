import test from 'node:test';
import assert from 'node:assert/strict';
import {processTurn} from './conversation.mjs';
test('a multi-turn brief asks for missing details and creates a priced version with pending supply',()=>{
 let t=processTurn(null,{action:'create',changes:{advertiser:'Demo Wolt',campaignName:'Germany acquisition'}},'new brief');
 assert.match(t.output,/market|GEO/i);assert.equal(t.state.campaigns.length,0);
 t=processTurn(t.state,{action:'update',selector:'Germany',changes:{market:'Germany',budget:3500}},'Germany, budget EUR3500');
 assert.equal(t.state.campaigns.length,1);
 const campaign=t.state.campaigns[0];assert.equal(campaign.id,'CHAT-001');assert.equal(campaign.revisions.length,1);
 assert.equal(campaign.revisions[0].figures.status,'PENDING_SUPPLY');
 assert.equal(campaign.revisions[0].figures.affordableInstalls,2000);
 assert.equal(campaign.revisions[0].figures.grossProfit,null);
});
test('revisions preview before saving, calculate figures, and preserve the previous version',()=>{
 let t=processTurn(null,{action:'create',changes:{advertiser:'Demo Wolt',campaignName:'Germany',market:'Germany',budget:3500,supplyStatus:'demo_available'}},'create');
 assert.equal(t.state.campaigns[0].revisions[0].figures.grossProfit,1050);
 t=processTurn(t.state,{action:'update',changes:{budget:5250},note:'Larger budget'},'increase budget');
 assert.equal(t.state.campaigns[0].revisions.length,1);assert.equal(t.state.pending.figures.installs,3000);
 assert.equal(t.state.pending.figures.grossProfit,1575);
 t=processTurn(t.state,{action:'confirm'},'confirm');
 assert.equal(t.state.campaigns[0].revisions.length,2);assert.equal(t.state.campaigns[0].revisions[0].brief.budget,3500);
 t=processTurn(t.state,{action:'update',changes:{maxInstalls:1200}},'capacity 1200');
 assert.equal(t.state.pending.figures.clientSpending,2100);assert.equal(t.state.pending.figures.publisherCost,1470);
 assert.equal(t.state.pending.figures.unspentBudget,3150);
 t=processTurn(t.state,{action:'cancel'},'cancel');assert.equal(t.state.pending,null);assert.equal(t.state.campaigns[0].revisions.length,2);
});
test('multiple campaigns remain isolated and an ambiguous advertiser never updates either campaign',()=>{
 let t=processTurn(null,{action:'create',changes:{advertiser:'Demo Wolt',campaignName:'Germany',market:'Germany',budget:3500}},'create');
 t=processTurn(t.state,{action:'create',changes:{advertiser:'Demo Wolt',campaignName:'France',market:'France',budget:7000}},'create');
 t=processTurn(t.state,{action:'update',selector:'Demo Wolt',changes:{budget:5000}},'change Wolt budget');
 assert.equal(t.state.pending,null);assert.match(t.output,/More than one/);
 t=processTurn(t.state,{action:'update',selector:'CHAT-001',changes:{budget:5250}},'change CHAT-001 budget');
 t=processTurn(t.state,{action:'confirm'},'confirm');
 assert.equal(t.state.campaigns[0].revisions.at(-1).brief.budget,5250);
 assert.equal(t.state.campaigns[1].revisions.at(-1).brief.budget,7000);
});
test('scope changes invalidate demo Supply, invalid values do not save, and history retains figures',()=>{
 let t=processTurn(null,{action:'create',changes:{advertiser:'Demo',campaignName:'Germany',market:'Germany',budget:3500,supplyStatus:'demo_available'}},'create');
 t=processTurn(t.state,{action:'update',changes:{market:'France'}},'change GEO');
 assert.equal(t.state.pending.figures.status,'PENDING_SUPPLY');assert.equal(t.state.pending.figures.publisherCost,null);
 t=processTurn(t.state,{action:'cancel'},'cancel');
 for(const changes of [{budget:-10},{registrationRate:15},{currency:'USD'},{maxInstalls:1.5}]){
  const bad=processTurn(t.state,{action:'update',changes},'bad');assert.equal(bad.state.pending,null);assert.match(bad.output,/No change saved/);
 }
 const history=processTurn(t.state,{action:'history'},'history');assert.match(history.output,/v1/);assert.match(history.output,/1,050/);
});
test('follow-up adjustments accumulate in the unsaved proposal and viewing another campaign switches context',()=>{
 let t=processTurn(null,{action:'create',changes:{advertiser:'Demo Wolt',campaignName:'Germany',market:'Germany',budget:3500,supplyStatus:'demo_available'}},'create');
 t=processTurn(t.state,{action:'update',changes:{budget:5250}},'increase budget');
 t=processTurn(t.state,{action:'update',changes:{publisherCpi:0.8}},'also increase publisher CPI');
 assert.equal(t.state.pending.brief.budget,5250);assert.equal(t.state.pending.brief.publisherCpi,0.8);
 assert.equal(t.state.pending.figures.grossProfit,1275);
 t=processTurn(t.state,{action:'confirm'},'confirm');
 t=processTurn(t.state,{action:'create',changes:{advertiser:'Demo Bershka',campaignName:'Spain',market:'Spain',budget:7000}},'create');
 t=processTurn(t.state,{action:'show',selector:'CHAT-001'},'show CHAT-001');
 assert.equal(t.state.activeId,'CHAT-001');
});
test('reverting a proposal to current values clears it so a later confirm cannot save an old change',()=>{
 let t=processTurn(null,{action:'create',changes:{advertiser:'Demo',campaignName:'Germany',market:'Germany',budget:3500}},'create');
 t=processTurn(t.state,{action:'update',changes:{budget:5250}},'increase');
 t=processTurn(t.state,{action:'update',changes:{budget:3500}},'keep original budget');
 assert.equal(t.state.pending,null);
 t=processTurn(t.state,{action:'confirm'},'confirm');assert.equal(t.state.campaigns[0].revisions.length,1);
});
