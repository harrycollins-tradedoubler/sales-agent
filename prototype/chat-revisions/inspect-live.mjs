import fs from 'node:fs';
import assert from 'node:assert/strict';
import {request} from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
const read=file=>JSON.parse(fs.readFileSync(new URL('./'+file,import.meta.url)));
const record=read('n8n-workflow.json'),table=read('table.json');
const latest=request('executions?workflowId='+record.id+'&limit=1').data[0];
const e=request('executions/'+latest.id+'?includeData=true');
if(e.status!=='success'){console.log(JSON.stringify({executionId:latest.id,status:e.status,last:e.data?.resultData?.lastNodeExecuted,error:e.data?.resultData?.error?.message}));process.exit(2);}
const data=e.data.resultData.runData;
const validation=data['Validate revision and recalculate'][0].data.main[0][0].json;
const row=request('data-tables/'+table.id+'/rows?limit=100').data.filter(r=>r.session_id===validation.session_id);
assert.equal(row.length,1);assert.equal(row[0].state_json,validation.state_json);
assert.equal(row[0].last_execution,String(latest.id));
assert.ok(data['Send validated chat reply'],'Chat response node did not execute');
const state=JSON.parse(row[0].state_json);
const evidence={executionId:latest.id,stage:process.argv[2]||'inspect',status:e.status,sessionId:validation.session_id,
 intent:validation.intent,reply:validation.reply,state,persisted:true,chatResponseSent:true,verifiedAt:new Date().toISOString()};
const file=new URL('./live-conversation.json',import.meta.url);
const history=fs.existsSync(file)?read('live-conversation.json'):[];
if(!history.some(h=>h.executionId===latest.id)){history.push(evidence);fs.writeFileSync(file,JSON.stringify(history,null,2));}
console.log(JSON.stringify({executionId:latest.id,stage:evidence.stage,intent:validation.intent,reply:validation.reply,campaigns:state?.campaigns?.map(c=>({id:c.id,versions:c.revisions.length,currentBudget:c.revisions.at(-1).brief.budget})),pending:state?.pending?{id:state.pending.id,budget:state.pending.brief.budget,figures:state.pending.figures}:null,persisted:true}));
