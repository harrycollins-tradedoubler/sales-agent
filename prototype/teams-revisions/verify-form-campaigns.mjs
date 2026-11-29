import fs from 'node:fs';
import assert from 'node:assert/strict';
import {request} from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
const read=file=>JSON.parse(fs.readFileSync(new URL('./'+file,import.meta.url)));
const config=read('config.json'),table=read('table.json'),record=read('n8n-workflow.json'),source=read('form-source-snapshot.json');
const rows=request('data-tables/'+table.id+'/rows?limit=100').data.filter(r=>r.session_id==='teams:'+config.chatId);assert.equal(rows.length,1);
const state=JSON.parse(rows[0].state_json),forms=state.campaigns.filter(c=>c.source?.kind==='client_form_import');
assert.equal(forms.length,40);assert.equal(new Set(state.campaigns.map(c=>c.id)).size,state.campaigns.length);
for(const original of source.rows){
 const c=forms.find(c=>c.id==='FORM-'+String(original.submission_id).padStart(3,'0'));assert.ok(c);
 assert.equal(c.source.leadId,original.lead_id);assert.equal(c.source.fingerprint,original.source_fingerprint);
 assert.equal(c.revisions[0].figures.grossProfit,null);assert.equal(c.revisions[0].brief.clientCpi,null);
}
const liveSource=request('data-tables/'+source.tableId+'/rows?limit=100').data;
for(const original of source.rows){const same=liveSource.find(r=>r.lead_id===original.lead_id);assert.equal(same.source_fingerprint,original.source_fingerprint);assert.equal(same.payload_json,original.payload_json);}
const lookup=state._teams.receipts.find(r=>r.reply.includes('FORM-027')&&r.reply.includes('currency unconfirmed')&&r.reply.includes('Imported client brief'));assert.ok(lookup);assert.equal(lookup.status,'sent');
const demo=state.campaigns.find(c=>c.source?.kind==='fictional_demo_copy'&&c.source.parentFormCampaignId==='FORM-031');assert.ok(demo,'Demo-copy test not complete yet');
assert.equal(demo.revisions[0].brief.budget,3500);assert.equal(demo.revisions[0].figures.grossProfit,1050);assert.equal(demo.revisions[0].figures.demonstrationOnly,true);
const originalForm=forms.find(c=>c.id==='FORM-031');assert.equal(originalForm.revisions.length,1);assert.equal(originalForm.revisions[0].brief.budget,10000);
const executed=request('executions/'+rows[0].last_execution+'?includeData=true');assert.equal(executed.status,'success');
const run=executed.data.resultData.runData;
assert.equal(run['Interpret requested change'][0].data.main[0][0].json.output.action,'demoCopy');
const reply=run['Reply to COE chat as Harry'][0].data.main[0][0].json;assert.equal(reply.chatId,config.chatId);assert.match(reply.body.content,/DEMO COPY/);
const w=request('workflows/'+record.id);assert.equal(w.active,true);assert.deepEqual(w.nodes,read('teams-polling.workflow.json').nodes);
const result={workflowId:record.id,active:true,formCampaignCount:40,uniqueFormIds:true,sourceUnchanged:true,existingDemoPreserved:state.campaigns.some(c=>c.id==='CHAT-001'),
liveFormLookup:{id:'FORM-027',name:'May',delivered:true,financialForecastInvented:false},liveDemoCopy:{id:demo.id,sourceId:'FORM-031',budget:3500,grossProfit:1050,originalBriefUnchanged:true},
executionId:executed.id,replyMessageId:reply.id,verifiedAt:new Date().toISOString()};
fs.writeFileSync(new URL('./form-campaigns-live-verification.json',import.meta.url),JSON.stringify(result,null,2));
console.log(JSON.stringify(result));
