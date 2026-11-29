import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {request} from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
const file=new URL('./n8n-workflow.json',import.meta.url);
const {id}=JSON.parse(fs.readFileSync(file));
const before=request('workflows/'+id);
if(before.active)throw Error('Pilot must be inactive');
fs.writeFileSync(new URL('./before-multisheet.json',import.meta.url),JSON.stringify(before,null,2));
const start=before.nodes.find(n=>n.name==='Sync now');
const resolve=before.nodes.find(n=>n.name==='Resolve SharePoint workbook');
const nodes=[start,resolve],connections={};
const link=(a,b)=>connections[a]={main:[[{node:b,type:'main',index:0}]]};
link(start.name,resolve.name);
let previous=resolve.name;
for(const [i,sheet] of ['All delivery','UA Fraud','CTV Fraud'].entries()){
 const node={...structuredClone(resolve),id:randomUUID(),name:'Inspect '+sheet,position:[520+i*260,240]};
 node.parameters.url='={{ "https://graph.microsoft.com/v1.0/drives/" + $("Resolve SharePoint workbook").first().json.parentReference.driveId + "/items/" + $("Resolve SharePoint workbook").first().json.id + "/workbook/worksheets/'+encodeURIComponent(sheet)+'/usedRange(valuesOnly=true)" }}';
 nodes.push(node);link(previous,node.name);previous=node.name;
}
request('workflows/'+id,{method:'PUT',body:{name:before.name,nodes,connections,settings:{executionOrder:'v1',timezone:'Europe/London',saveManualExecutions:true,executionTimeout:240}}});
console.log('Installed read-only three-sheet inspection in existing inactive pilot');
