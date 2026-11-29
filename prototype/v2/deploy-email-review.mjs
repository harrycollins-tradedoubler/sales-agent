import fs from 'node:fs';
import assert from 'node:assert/strict';
import {request,host} from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
import {extraDemoSupply} from './demo-supply-pool.mjs';
import {WorkflowValidator} from 'file:///C:/Users/harcol/AppData/Roaming/npm/node_modules/@n8n-as-code/cli/node_modules/@n8n-as-code/skills/dist/services/workflow-validator.js';
const read=file=>JSON.parse(fs.readFileSync(new URL(file,import.meta.url),'utf8'));
assert.equal(new URL(host).origin,'https://coe-n8n.coe-untrust-eu-de.prod.tddrift.net');
const backup=read('./before-email-review.json'),desired=read('./email-review.workflow.json'),tables=read('./tables.json');
const validation=new WorkflowValidator().validateWorkflow(desired);assert.equal(validation.valid,true,JSON.stringify(validation.errors));
const current=request('workflows/'+backup.id);const updating=process.argv.includes('--update');
const auditFile=new URL('./live-email-review-inspection.json',import.meta.url);
const expected=updating?(fs.existsSync(auditFile)?read('./live-email-review-inspection.json').versionId:read('./email-review-deployment.json').versionId):backup.versionId;
assert.equal(current.versionId,expected,'Workflow changed since the recorded version; inspect changes before saving.');
if(!updating)assert.equal(current.active,false);
if(updating)fs.writeFileSync(new URL('./before-email-review-update.json',import.meta.url),JSON.stringify(current,null,2));
const original=request('workflows/3NaluBNAucLwH7h2');
const supply=request('data-tables/'+tables.supply.id+'/rows?limit=100');assert.equal(supply.nextCursor??null,null);
const supplyBackup=new URL('./supply-before-email-review.json',import.meta.url);if(!fs.existsSync(supplyBackup))fs.writeFileSync(supplyBackup,JSON.stringify(supply.data,null,2));
const inserted=[];
for(const row of extraDemoSupply){
 const matches=supply.data.filter(r=>r.estimate_id===row.estimate_id);assert.ok(matches.length<=1);
 if(matches.length)continue;
 request('data-tables/'+tables.supply.id+'/rows/upsert',{method:'POST',body:{filter:{type:'and',filters:[{columnName:'estimate_id',condition:'eq',value:row.estimate_id}]},data:row,returnData:true}});inserted.push(row.estimate_id);
}
if(current.active)request('workflows/'+backup.id+'/deactivate',{method:'POST',body:{}});
let saved;try{saved=request('workflows/'+backup.id,{method:'PUT',body:desired});}catch(error){if(current.active)request('workflows/'+backup.id+'/activate',{method:'POST',body:{}});throw error;}
const verified=request('workflows/'+backup.id);assert.deepEqual(verified.nodes,desired.nodes);assert.deepEqual(verified.connections,desired.connections);
assert.equal(request('workflows/3NaluBNAucLwH7h2').versionId,original.versionId);
// Production form links carry the private review token; activate only this test-recipient workflow.
request('workflows/'+backup.id+'/activate',{method:'POST',body:{}});
const live=request('workflows/'+backup.id);assert.equal(live.active,true);
const result={id:live.id,name:live.name,active:live.active,versionId:live.versionId,nodeCount:live.nodes.length,recipient:'harry.collins@tradedoubler.com',insertedSupply:inserted,initialFormUrl:new URL('/form/'+live.nodes.find(n=>n.name==='Sales submits v2 brief').webhookId,host).href,reviewFormUrl:new URL('/form/'+live.nodes.find(n=>n.name==='Sales reviews proposal').webhookId,host).href,verifiedAt:new Date().toISOString()};
fs.writeFileSync(new URL('./email-review-deployment.json',import.meta.url),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
