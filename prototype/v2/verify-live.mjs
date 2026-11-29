import fs from 'node:fs';
import assert from 'node:assert/strict';
import { request } from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
const deployment=JSON.parse(fs.readFileSync(new URL('./n8n-workflow.json',import.meta.url),'utf8'));
const tables=JSON.parse(fs.readFileSync(new URL('./tables.json',import.meta.url),'utf8'));
const expected=process.argv[2]||'READY_FOR_HUMAN_REVIEW';
const listed=request('executions?workflowId='+deployment.id+'&limit=5');
const latest=listed.data[0];
assert.ok(latest,'No execution recorded');
console.log(JSON.stringify({executionId:latest.id,executionStatus:latest.status}));
assert.equal(latest.status,'success','Execution is not complete or failed');
const execution=request('executions/'+latest.id+'?includeData=true');
const data=execution.data.resultData;
assert.equal(data.lastNodeExecuted,'Display v2 review result');
const runs=data.runData;
for(const name of ['AI reviews advertiser brief','AI drafts internal proposal cover']){
  assert.ok(runs[name]);
  assert.equal(runs[name][0].error,undefined);
  assert.equal(runs[name][0].data.main[0][0].json.error,undefined,name+' returned a handled error');
}
const stored=runs['Save campaign status and draft'][0].data.main[0][0].json;
assert.equal(stored.status,expected);assert.equal(stored.draft_status,'AI_DRAFT_FOR_REVIEW');
const payload=JSON.parse(stored.payload_json);
assert.equal(payload.approved,false);assert.equal(payload.demonstrationOnly,true);
if(expected==='READY_FOR_HUMAN_REVIEW'){
 assert.equal(payload.installs,3000);assert.equal(payload.registrations,450);
 assert.equal(payload.clientSpending,5250);assert.equal(payload.publisherCost,3675);assert.equal(payload.grossMargin,0.3);
}else if(expected==='PENDING_SUPPLY'){
 assert.equal(payload.publisherCost,null);assert.equal(payload.grossMargin,null);assert.equal(payload.supplyRequestSent,false);
 assert.ok(runs['Prepare Supply request for review']);
}else if(expected==='NEEDS_INFORMATION')assert.equal(payload.clientSpending,undefined);
const persisted=request('data-tables/'+tables.campaigns.id+'/rows?limit=100').data.find(row=>row.campaign_id===stored.campaign_id);
assert.ok(persisted,'Campaign not persisted');assert.equal(persisted.payload_json,stored.payload_json);
const workflow=request('workflows/'+deployment.id);assert.equal(workflow.active,false);
const evidence={executionId:latest.id,campaignId:stored.campaign_id,status:stored.status,draftStatus:stored.draft_status,
  aiReview:payload.review,aiDraft:payload.draft,installs:payload.installs,registrations:payload.registrations,
  clientSpending:payload.clientSpending,publisherCost:payload.publisherCost,grossMargin:payload.grossMargin,
  persisted:true,workflowUnpublished:true,verifiedAt:new Date().toISOString()};
fs.writeFileSync(new URL('./live-'+expected.toLowerCase()+'.json',import.meta.url),JSON.stringify(evidence,null,2)+'\n');
console.log(JSON.stringify(evidence));
