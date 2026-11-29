import fs from 'node:fs';
import assert from 'node:assert/strict';
import {request,host} from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
const recordFile=new URL('./n8n-workflow.json',import.meta.url),body=JSON.parse(fs.readFileSync(new URL('./chat-revisions.workflow.json',import.meta.url)));
const v2=request('workflows/7YIPGbdLHjYTJSBf');
let saved;
if(fs.existsSync(recordFile)){
 const {id}=JSON.parse(fs.readFileSync(recordFile));const before=request('workflows/'+id);assert.equal(before.active,false);
 fs.writeFileSync(new URL('./before-update.json',import.meta.url),JSON.stringify(before,null,2));saved=request('workflows/'+id,{method:'PUT',body});
}else{
 const list=request('workflows?name='+encodeURIComponent(body.name)+'&limit=100');assert.ok(!list.data.some(w=>w.name===body.name));
 saved=request('workflows',{method:'POST',body});
}
const verified=request('workflows/'+saved.id);assert.equal(verified.active,false);assert.deepEqual(verified.nodes,body.nodes);assert.equal(verified.nodes.find(n=>n.type.endsWith('.chatTrigger')).parameters.public,false);
assert.equal(request('workflows/7YIPGbdLHjYTJSBf').versionId,v2.versionId,'Existing sales workflow changed');
const record={id:saved.id,name:body.name,url:new URL('/workflow/'+saved.id,host).href,active:false,publicChat:false,projectId:'IqHIsdVXEkPdOvJ4',verifiedAt:new Date().toISOString()};
fs.writeFileSync(recordFile,JSON.stringify(record,null,2));console.log(JSON.stringify(record));
