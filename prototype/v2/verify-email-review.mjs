import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {request} from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
import {identifyInitialSubmission} from './email-review.mjs';
const read=file=>JSON.parse(fs.readFileSync(new URL(file,import.meta.url),'utf8'));
const config=read('./email-review-deployment.json'),workflow=read('./email-review.workflow.json'),tables=read('./tables.json');
const mode=process.argv[2]||'status';
const failedForm=mode.startsWith('retry-')?request('executions/179952?includeData=true').data.resultData.runData['Sales submits v2 brief'][0].data.main[0][0].json:null;
const lead=failedForm?failedForm['Sales lead reference']:'EMAIL-DEMO-20261111-01';
const campaignId=failedForm?identifyInitialSubmission(failedForm).campaignId:'APP-'+lead;
function http(url,form){
 const lines=['url = '+JSON.stringify(url),'request = '+JSON.stringify(form?'POST':'GET')];
 if(form)for(const [key,value] of Object.entries(form))lines.push('form-string = '+JSON.stringify(key+'='+String(value??'')));
 const raw=execFileSync('curl.exe',['--silent','--show-error','--connect-timeout','10','--max-time','45','--config','-','--write-out','\n%{http_code}'],{input:lines.join('\n'),encoding:'utf8',maxBuffer:5*1024*1024});
 const split=raw.lastIndexOf('\n'),status=Number(raw.slice(split+1)),body=raw.slice(0,split);assert.equal(status,200,'Unexpected form HTTP '+status);return body;
}
const stored=request('data-tables/'+tables.campaigns.id+'/rows?limit=100');assert.equal(stored.nextCursor??null,null);
const row=stored.data.find(r=>r.campaign_id===campaignId),payload=row?JSON.parse(row.payload_json):null;
if(mode==='retry-submit'){
 assert.equal(row,undefined,'This proposal already exists; do not submit it twice.');
 const trigger=workflow.nodes.find(n=>n.name==='Sales submits v2 brief');
 const form=Object.fromEntries(trigger.parameters.formFields.values.map((f,i)=>['field-'+i,failedForm[f.fieldName||f.fieldLabel]??'']));
 const response=http(config.initialFormUrl,form);fs.writeFileSync(new URL('../../tmp/email-review-reference-fix-response.txt',import.meta.url),response);
 console.log(JSON.stringify({resubmittedFailedTest:campaignId,responseBytes:response.length}));
}else if(mode==='retry-status'){
 const response=read('../../tmp/email-review-reference-fix-response.txt');const id=new URL(response.formWaitingUrl).pathname.split('/').pop();
 let execution=request('executions/'+id+'?includeData=true');
 if(execution.status==='waiting'&&execution.data.resultData.lastNodeExecuted==='Display v2 review result'){
  http(response.formWaitingUrl);http(response.formWaitingUrl,{});execution=request('executions/'+id+'?includeData=true');
 }
 const result={campaignId,execution:id,status:execution.status,lastNode:execution.data?.resultData?.lastNodeExecuted,error:execution.data?.resultData?.error?.message,proposalVersion:payload?.proposalVersion,proposalStatus:payload?.status,emailDelivery:payload?.emailDelivery};
 fs.writeFileSync(new URL('./form-reference-fix-verification.json',import.meta.url),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}else if(mode==='initial'){
 assert.equal(row,undefined,'Test lead already exists; inspect status rather than resubmitting.');
 const trigger=workflow.nodes.find(n=>n.name==='Sales submits v2 brief');const html=http(config.initialFormUrl);
 const form=Object.fromEntries(trigger.parameters.formFields.values.map((f,i)=>['field-'+i,f.fieldLabel==='Sales lead reference'?lead:f.defaultValue||'']));
 for(const key of Object.keys(form))assert.ok(html.includes("name='"+key+"'"),'Field does not exist: '+key);
 const response=http(config.initialFormUrl,form);fs.writeFileSync(new URL('../../tmp/email-review-initial-response.txt',import.meta.url),response);console.log(JSON.stringify({submitted:campaignId,responseBytes:response.length}));
}else if(['revision','duplicate','stale'].includes(mode)){
 assert.ok(payload,'Initial proposal not saved yet.');
 if(mode==='duplicate'){
  const trigger=workflow.nodes.find(n=>n.name==='Sales submits v2 brief');const form=Object.fromEntries(trigger.parameters.formFields.values.map((f,i)=>['field-'+i,f.fieldLabel==='Sales lead reference'?lead:f.defaultValue||'']));
  const response=http(config.initialFormUrl,form);fs.writeFileSync(new URL('../../tmp/email-review-duplicate-response.txt',import.meta.url),response);console.log(JSON.stringify({duplicateSubmitted:true,responseBytes:response.length}));
 }else{
  if(mode==='revision')assert.equal(payload.proposalVersion,1,'Revision already applied; inspect status.');
  const query=new URLSearchParams({campaign:campaignId,version:'1',token:payload.reviewToken});
  const url=config.reviewFormUrl+'?'+query;
  const html=http(url);fs.writeFileSync(new URL('../../tmp/email-review-feedback-form.html',import.meta.url),html);
  // Native forms render indexed multipart names even when the output uses custom field names.
  const trigger=workflow.nodes.find(n=>n.name==='Sales reviews proposal');
  const values={campaign:campaignId,version:'1',token:payload.reviewToken,budget:'3500',feedback:'Reduce the fictional test budget to EUR3500; retain all other requirements.'};
  const form=Object.fromEntries(trigger.parameters.formFields.values.map((f,i)=>['field-'+i,values[f.fieldName]||'']));
  for(const key of Object.keys(form))assert.ok(html.includes("name='"+key+"'")||html.includes('name="'+key+'"'),'Field does not exist: '+key);
  const response=http(url,form);fs.writeFileSync(new URL('../../tmp/email-review-'+mode+'-response.txt',import.meta.url),response);console.log(JSON.stringify({submittedReview:mode,campaignId,responseBytes:response.length}));
 }
}else if(mode==='status'){
 const recent=request('executions?workflowId='+config.id+'&limit=10');
 const executions=recent.data.map(e=>({id:e.id,status:e.status,startedAt:e.startedAt,stoppedAt:e.stoppedAt}));
 const latest=executions[0]?request('executions/'+executions[0].id+'?includeData=true'):null;
 const error=latest?.data?.resultData?.error;
 const result={campaignId,stored:Boolean(row),version:payload?.proposalVersion,status:payload?.status,installs:payload?.installs,clientSpending:payload?.clientSpending,publisherCost:payload?.publisherCost,historyVersions:payload?.history?.map(p=>p.proposalVersion),approved:payload?.approved,emailDelivery:payload?.emailDelivery,executions,error:error?{message:error.message,node:error.node?.name}:undefined};
 fs.writeFileSync(new URL('./email-review-live-status.json',import.meta.url),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 if(error)console.log(JSON.stringify({lastNode:latest.data.resultData.lastNodeExecuted,errorDescription:error.description}));
}else if(mode==='completion'){
 const checks=[];
 for(const label of ['initial','revision','duplicate','stale']){
  const file=new URL('../../tmp/email-review-'+label+'-response.txt',import.meta.url);if(!fs.existsSync(file))continue;
  const response=JSON.parse(fs.readFileSync(file,'utf8'));if(!response.formWaitingUrl)continue;
  const html=http(response.formWaitingUrl);fs.writeFileSync(new URL('../../tmp/email-review-'+label+'-completion.html',import.meta.url),html);
  // The native completion page acknowledges its display with a POST on load.
  // Reproduce that final request so the execution finishes just as it does in a browser.
  http(response.formWaitingUrl,{});
  const id=new URL(response.formWaitingUrl).pathname.split('/').pop();
  const execution=request('executions/'+id+'?includeData=true');
  const result=execution.data?.resultData;
  const check={label,id,status:execution.status,lastNode:result?.lastNodeExecuted,error:result?.error?.message,notice:html.includes('already has a proposal')?'DUPLICATE_BLOCKED':html.includes('out of date')?'STALE_REVIEW_BLOCKED':undefined};checks.push(check);console.log(JSON.stringify(check));
 }
 fs.writeFileSync(new URL('./email-review-live-verification.json',import.meta.url),JSON.stringify({verifiedAt:new Date().toISOString(),checks},null,2));
}else throw Error('Unknown verification mode');
