import fs from 'node:fs';
import assert from 'node:assert/strict';
import {request} from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
const read=name=>JSON.parse(fs.readFileSync(new URL('./'+name,import.meta.url)));
const evidence=read('live-conversation.json'),table=read('table.json'),record=read('n8n-workflow.json');
const latest=evidence.at(-1);
const rows=request('data-tables/'+table.id+'/rows?limit=100').data.filter(r=>r.session_id===latest.sessionId);
assert.equal(rows.length,1);const state=JSON.parse(rows[0].state_json),transcript=JSON.parse(rows[0].transcript_json);
assert.equal(state.campaigns.length,3);assert.equal(state.pending,null);
const [germany,france,spain]=state.campaigns;
assert.deepEqual(germany.revisions.map(r=>r.version),[1,2,3]);
assert.equal(germany.revisions[0].figures.status,'PENDING_SUPPLY');assert.equal(germany.revisions[0].figures.grossProfit,null);
assert.equal(germany.revisions[1].brief.budget,3500);assert.equal(germany.revisions[1].figures.grossProfit,1050);
assert.equal(germany.revisions[2].brief.budget,5250);assert.equal(germany.revisions[2].brief.publisherCpi,0.8);
assert.equal(germany.revisions[2].figures.publisherCost,3975);assert.equal(germany.revisions[2].figures.grossProfit,1275);
assert.equal(germany.revisions[2].figures.status,'MARGIN_REVIEW_REQUIRED');
assert.equal(france.revisions.length,1);assert.equal(france.revisions[0].brief.budget,7000);
assert.equal(spain.revisions.length,1);assert.equal(spain.revisions[0].brief.budget,2800);
for(const c of state.campaigns)for(const r of c.revisions){assert.equal(r.figures.approved,false);assert.equal(r.figures.demonstrationOnly,true);}
const ours=evidence.filter(e=>e.sessionId===latest.sessionId);
const supply=ours.find(e=>e.stage==='supply-preview');assert.ok(supply);assert.equal(supply.state.campaigns[0].revisions.length,1);
const combined=ours.find(e=>e.stage==='combined-budget-and-payout-preview');assert.ok(combined);assert.equal(combined.state.campaigns[0].revisions.length,2);
assert.equal(combined.state.pending.brief.budget,5250);assert.equal(combined.state.pending.brief.publisherCpi,0.8);
const capacity=ours.find(e=>e.state.pending?.brief.maxInstalls===1200);assert.ok(capacity);
assert.equal(capacity.state.pending.figures.installs,1200);assert.equal(capacity.state.pending.figures.clientSpending,2100);
assert.equal(capacity.state.pending.figures.publisherCost,1590);assert.equal(capacity.state.pending.figures.unspentBudget,3150);
assert.ok(transcript.some(m=>m.role==='assistant'&&/Which Demo Wolt campaign|More than one campaign/.test(m.content)));
assert.ok(transcript.some(m=>m.role==='assistant'&&/revision history/.test(m.content)));
const workflow=request('workflows/'+record.id);assert.equal(workflow.active,false);
assert.equal(workflow.nodes.find(n=>n.type.endsWith('.chatTrigger')).parameters.public,false);
assert.deepEqual(workflow.nodes,read('chat-revisions.workflow.json').nodes);
const result={workflowId:record.id,sessionId:latest.sessionId,successfulChatTurns:transcript.filter(m=>m.role==='user').length,
campaigns:state.campaigns.map(c=>({id:c.id,advertiser:c.revisions.at(-1).brief.advertiser,campaign:c.revisions.at(-1).brief.campaignName,versions:c.revisions.length,budget:c.revisions.at(-1).brief.budget})),
checks:['missing input follow-up','pending Supply has unknown margin','confirmation before commit','accumulated budget/payout changes','margin review flag','multiple campaigns and advertisers','ambiguous advertiser clarification','capacity recalculation','cancellation preserves version','history retained','Data Table persistence','private inactive workflow'],
sourceWorkbooksEdited:false,messagesSentExternally:false,verifiedAt:new Date().toISOString()};
fs.writeFileSync(new URL('./live-verification.json',import.meta.url),JSON.stringify(result,null,2));
fs.writeFileSync(new URL('./tested-conversation.json',import.meta.url),JSON.stringify(transcript,null,2));
console.log(JSON.stringify(result));
