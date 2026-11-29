import fs from 'node:fs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {request,host} from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
const config=JSON.parse(fs.readFileSync(new URL('./config.json',import.meta.url)));
const source=request('workflows/'+config.sourceWorkflowId);
fs.writeFileSync(new URL('./source-workflow.json',import.meta.url),JSON.stringify(source,null,2));
const recordFile=new URL('./n8n-workflow.json',import.meta.url);assert.equal(fs.existsSync(recordFile),false);
const nodes=[{id:randomUUID(),name:'Check Teams connection',type:'n8n-nodes-base.manualTrigger',typeVersion:1,parameters:{},position:[0,240]}],connections={};
let previous=nodes[0].name;
for(const [i,[name,url]] of [['Verify signed-in user','https://graph.microsoft.com/v1.0/me?$select=id,displayName,userPrincipalName'],['Verify selected chat','https://graph.microsoft.com/v1.0/chats/'+encodeURIComponent(config.chatId)+'?$select=id,chatType,topic'],['Verify chat members','https://graph.microsoft.com/v1.0/chats/'+encodeURIComponent(config.chatId)+'/members']].entries()){
 const node={id:randomUUID(),name,type:'n8n-nodes-base.httpRequest',typeVersion:4.2,position:[260*(i+1),240],parameters:{method:'GET',url,authentication:'predefinedCredentialType',nodeCredentialType:config.credential.type,options:{timeout:30000}},credentials:{[config.credential.type]:{id:config.credential.id,name:config.credential.name}}};
 nodes.push(node);connections[previous]={main:[[{node:name,type:'main',index:0}]]};previous=name;
}
const body={name:'Appiness Sales — Teams Chat Revision Prototype',nodes,connections,settings:{executionOrder:'v1',timezone:'Europe/London',saveManualExecutions:true,executionTimeout:180}};
const saved=request('workflows',{method:'POST',body});assert.equal(saved.active,false);
fs.writeFileSync(recordFile,JSON.stringify({id:saved.id,url:new URL('/workflow/'+saved.id,host).href,name:saved.name,active:false,sourceWorkflowId:source.id,sourceVersionId:source.versionId,phase:'read-only-connection-check'},null,2));
console.log(JSON.stringify({id:saved.id,url:new URL('/workflow/'+saved.id,host).href,active:false}));
