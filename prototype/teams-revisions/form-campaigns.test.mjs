import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makeFormCampaigns,mergeFormCampaigns,processCampaignTurn} from './form-campaigns.mjs';
const source=JSON.parse(fs.readFileSync(new URL('./form-source-snapshot.json',import.meta.url)));
test('every form submission gets a stable ID with no invented rates or financial forecast',()=>{
 const campaigns=makeFormCampaigns(source.rows,source.tableId,'TEST-TIME');assert.equal(campaigns.length,40);
 assert.equal(new Set(campaigns.map(c=>c.id)).size,40);
 const may=campaigns.find(c=>c.id==='FORM-027');assert.equal(may.revisions[0].brief.advertiser,'May');
 for(const c of campaigns){
  assert.equal(c.source.leadId,source.rows.find(r=>String(r.submission_id)===c.source.submissionId).lead_id);
  assert.equal(c.revisions[0].figures.status,'INTAKE_REVIEW_ONLY');assert.equal(c.revisions[0].figures.grossProfit,null);
  assert.equal(c.revisions[0].brief.clientCpi,null);assert.equal(c.revisions[0].brief.publisherCpi,null);
 }
 const s=mergeFormCampaigns(null,campaigns);assert.equal(s.campaigns.length,40);
 assert.equal(mergeFormCampaigns(s,campaigns).campaigns.length,40);
});
test('imported brief revisions preview and confirm without filling unknowns or inventing commercial figures',()=>{
 let state=mergeFormCampaigns(null,makeFormCampaigns(source.rows,source.tableId,'TEST'));
 const original=JSON.stringify(state.campaigns.find(c=>c.id==='FORM-027').revisions[0]);
 let t=processCampaignTurn(state,{action:'show',selector:'FORM-027'},'show');assert.match(t.output,/currency unconfirmed/);
 t=processCampaignTurn(t.state,{action:'update',changes:{budget:12000}},'budget 12000');
 assert.equal(t.state.campaigns.find(c=>c.id==='FORM-027').revisions.length,1);
 assert.equal(t.state.pending.brief.currency,'');assert.equal(t.state.pending.brief.durationDays,null);
 t=processCampaignTurn(t.state,{action:'confirm'},'confirm');
 const c=t.state.campaigns.find(c=>c.id==='FORM-027');assert.equal(c.revisions.length,2);assert.equal(c.revisions[1].brief.budget,12000);
 assert.equal(c.revisions[1].figures.grossProfit,null);assert.equal(JSON.stringify(c.revisions[0]),original);
 const bad=processCampaignTurn(t.state,{action:'update',changes:{publisherCpi:0.7}},'publisher payout');assert.equal(bad.state.pending,null);assert.match(bad.output,/demo copy/);
});
test('demo copy uses a new ID and fictional assumptions while preserving imported source and handling ambiguity',()=>{
 const state=mergeFormCampaigns(null,makeFormCampaigns(source.rows,source.tableId,'TEST'));
 const original=JSON.stringify(state.campaigns.find(c=>c.id==='FORM-031'));
 let t=processCampaignTurn(state,{action:'demoCopy',selector:'FORM-031'},'create demo copy');
 const demo=t.state.campaigns.find(c=>c.id==='CHAT-001');assert.ok(demo);assert.equal(demo.source.parentFormCampaignId,'FORM-031');
 assert.equal(demo.revisions[0].brief.clientCpi,1);assert.equal(demo.revisions[0].figures.demonstrationOnly,true);
 assert.equal(JSON.stringify(t.state.campaigns.find(c=>c.id==='FORM-031')),original);
 t=processCampaignTurn(t.state,{action:'update',selector:'May',changes:{budget:5000}},'change May');assert.match(t.output,/More than one/);assert.equal(t.state.pending,null);
 assert.equal(mergeFormCampaigns(t.state,makeFormCampaigns(source.rows,source.tableId,'TEST')).campaigns.length,41);
});
test('demo copy with missing GEO continues asking for details and retains source lineage',()=>{
 const state=mergeFormCampaigns(null,makeFormCampaigns(source.rows,source.tableId,'TEST'));
 let t=processCampaignTurn(state,{action:'demoCopy',selector:'FORM-027'},'copy');assert.ok(t.state.draft);assert.match(t.output,/market/);
 t=processCampaignTurn(t.state,{action:'update',changes:{market:'Germany'}},'Germany');
 assert.equal(t.state.campaigns.at(-1).source.parentFormCampaignId,'FORM-027');
 assert.equal(t.state.campaigns.at(-1).revisions[0].figures.grossProfit,null);
});
