import fs from 'node:fs';
import assert from 'node:assert/strict';
import { request, host } from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
const projectId='IqHIsdVXEkPdOvJ4';
assert.equal(new URL(host).origin,'https://coe-n8n.coe-untrust-eu-de.prod.tddrift.net');
const desired=JSON.parse(fs.readFileSync(new URL('./appiness-sales-v2.workflow.json',import.meta.url),'utf8'));
const recordFile=new URL('./n8n-workflow.json',import.meta.url);
const baseline=request('workflows/3NaluBNAucLwH7h2');
let saved;
if(fs.existsSync(recordFile)){
 const record=JSON.parse(fs.readFileSync(recordFile,'utf8'));saved=request('workflows/'+record.id);
 assert.equal(saved.active,false);assert.equal(saved.name,desired.name);
 const backup=JSON.parse(fs.readFileSync(new URL(process.argv[2]||'./before-team-handoff.json',import.meta.url)));
 assert.equal(saved.versionId,backup.versionId,'Workflow changed since the selected backup; inspect before saving');
 request('workflows/'+saved.id,{method:'PUT',body:desired});
}else{
 const matches=request('workflows?name='+encodeURIComponent(desired.name)+'&limit=100');
 assert.equal(matches.nextCursor??null,null);assert.equal(matches.data.filter(w=>w.name===desired.name).length,0);
 saved=request('workflows',{method:'POST',body:desired});
 fs.writeFileSync(recordFile,JSON.stringify({id:saved.id,url:new URL('/workflow/'+saved.id,host).href},null,2));
}
let current=request('workflows/'+saved.id);
if(!current.shared?.some(s=>s.projectId===projectId&&s.role==='workflow:owner')){
 request('workflows/'+saved.id+'/transfer',{method:'PUT',body:{destinationProjectId:projectId}});
 current=request('workflows/'+saved.id);
}
assert.equal(current.active,false);assert.deepEqual(current.nodes,desired.nodes);
assert.deepEqual(current.connections,desired.connections);
assert.equal(request('workflows/3NaluBNAucLwH7h2').versionId,baseline.versionId,'v1 changed during v2 save');
const record={id:current.id,url:new URL('/workflow/'+current.id,host).href,projectId,name:current.name,active:false,nodeCount:current.nodes.length,verifiedAt:new Date().toISOString()};
fs.writeFileSync(recordFile,JSON.stringify(record,null,2)+'\n');console.log(JSON.stringify(record));
