import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { request, host } from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';

const sourceUrl='https://tradedoublergroup.sharepoint.com/:x:/s/TD_App/IQAHiV3sZq2jS6sHj-NlCzqIATNSEJqsntXrk579HNiRcag?e=pSAAY6';
const shareId='u!'+Buffer.from(sourceUrl).toString('base64url');
const recordFile=new URL('./n8n-workflow.json',import.meta.url);
const graphCredential={microsoftExcelOAuth2Api:{id:'E3yG3eQSTfJEDfeA',name:'Microsoft Excel account'}};
const name='Appiness — SharePoint to Data Table Sync Pilot';
const nodes=[
 {id:randomUUID(),name:'Test source access',type:'n8n-nodes-base.manualTrigger',typeVersion:1,position:[0,240],parameters:{}},
 {id:randomUUID(),name:'Resolve SharePoint workbook',type:'n8n-nodes-base.httpRequest',typeVersion:4.2,position:[280,240],parameters:{
   method:'GET',url:'https://graph.microsoft.com/v1.0/shares/'+shareId+'/driveItem?$select=id,name,parentReference,eTag,lastModifiedDateTime,webUrl,size',
   authentication:'predefinedCredentialType',nodeCredentialType:'microsoftExcelOAuth2Api',options:{timeout:30000}},credentials:graphCredential},
 {id:randomUUID(),name:'List source worksheets',type:'n8n-nodes-base.httpRequest',typeVersion:4.2,position:[560,240],parameters:{
   method:'GET',url:'={{ "https://graph.microsoft.com/v1.0/drives/" + $json.parentReference.driveId + "/items/" + $json.id + "/workbook/worksheets" }}',
   authentication:'predefinedCredentialType',nodeCredentialType:'microsoftExcelOAuth2Api',options:{timeout:30000}},credentials:graphCredential},
];
const workflow={name,nodes,connections:{'Test source access':{main:[[{node:'Resolve SharePoint workbook',type:'main',index:0}]]},'Resolve SharePoint workbook':{main:[[{node:'List source worksheets',type:'main',index:0}]]}},settings:{executionOrder:'v1',timezone:'Europe/London',saveManualExecutions:true,executionTimeout:120}};
if(fs.existsSync(recordFile))throw Error('Pilot already exists; inspect before updating');
const listed=request('workflows?name='+encodeURIComponent(name)+'&limit=100');
if(listed.data.some(w=>w.name===name))throw Error('Pilot with this name already exists');
const saved=request('workflows',{method:'POST',body:workflow});
fs.writeFileSync(recordFile,JSON.stringify({id:saved.id,url:new URL('/workflow/'+saved.id,host).href},null,2));
fs.writeFileSync(new URL('./source.json',import.meta.url),JSON.stringify({sourceUrl,shareId,projectId:'IqHIsdVXEkPdOvJ4'},null,2));
fs.writeFileSync(new URL('./source-probe.workflow.json',import.meta.url),JSON.stringify(workflow,null,2));
console.log(JSON.stringify({id:saved.id,url:new URL('/workflow/'+saved.id,host).href,active:saved.active}));
