import fs from 'node:fs';
import assert from 'node:assert/strict';
import {request} from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
const read=file=>JSON.parse(fs.readFileSync(new URL('./'+file,import.meta.url)));
const config=read('config.json'),connection=read('connection.json'),record=read('n8n-workflow.json'),table=read('table.json');
const rows=request('data-tables/'+table.id+'/rows?limit=100').data;
assert.equal(rows.length,1);const state=JSON.parse(rows[0].state_json);
const campaign=state.campaigns.find(c=>c.revisions[0].brief.campaignName==='Teams pilot test');assert.ok(campaign);
assert.equal(campaign.revisions[0].figures.grossProfit,1050);assert.equal(campaign.revisions[0].figures.approved,false);
const receipt=state._teams.receipts.find(r=>r.reply.includes('Teams pilot test'));assert.equal(receipt.status,'sent');
const execution=request('executions/'+rows[0].last_execution+'?includeData=true');assert.equal(execution.status,'success');
const data=execution.data.resultData.runData;
const reply=data['Reply to COE chat as Harry'][0].data.main[0][0].json;
assert.equal(reply.from.user.id,connection.me.id);assert.equal(reply.chatId,config.chatId);
assert.ok(reply.body.content.startsWith(config.replyPrefix));assert.match(reply.body.content,/1,050/);
const workflow=request('workflows/'+record.id);assert.equal(workflow.active,true);
assert.deepEqual(workflow.nodes,read('teams-polling.workflow.json').nodes);
const source=request('workflows/'+record.sourceWorkflowId);assert.equal(source.versionId,record.sourceVersionId);
const result={workflowId:record.id,active:true,mode:'polling',intervalSeconds:30,executionId:execution.id,
 credentialOwner:connection.me.displayName,chatRecipient:connection.members.find(m=>m.userId!==connection.me.id).displayName,
 chatId:config.chatId,replyMessageId:reply.id,replySender:reply.from.user.displayName,
 campaignId:campaign.id,version:campaign.revisions[0].version,figures:{installs:campaign.revisions[0].figures.installs,registrations:campaign.revisions[0].figures.registrations,grossProfit:campaign.revisions[0].figures.grossProfit},
 replyDelivered:true,originalWorkflowUnchanged:true,verifiedAt:new Date().toISOString()};
fs.writeFileSync(new URL('./live-verification.json',import.meta.url),JSON.stringify(result,null,2));
Object.assign(record,{active:true,phase:'live-verified',lastVerifiedExecution:execution.id,verifiedAt:result.verifiedAt});fs.writeFileSync(new URL('./n8n-workflow.json',import.meta.url),JSON.stringify(record,null,2));
console.log(JSON.stringify(result));
