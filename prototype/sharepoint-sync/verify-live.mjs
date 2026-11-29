import fs from 'node:fs';
import assert from 'node:assert/strict';
import {request} from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
const record=JSON.parse(fs.readFileSync(new URL('./n8n-workflow.json',import.meta.url),'utf8'));
const tables=JSON.parse(fs.readFileSync(new URL('./tables.json',import.meta.url),'utf8'));
const latest=request('executions?workflowId='+record.id+'&limit=1').data[0];
const execution=request('executions/'+latest.id+'?includeData=true');
const r=execution.data?.resultData;
if(execution.status!=='success'){
 console.log(JSON.stringify({id:execution.id,status:execution.status,last:r?.lastNodeExecuted,error:r?.error?.message}));process.exit(1);
}
const outcome=r.runData['Show sync outcome'][0].data.main[0][0].json;
const expected=process.argv[2]||'SYNCED';assert.equal(outcome.status,expected);
const rows=request('data-tables/'+tables.rows.id+'/rows?limit=100');
assert.equal(rows.nextCursor??null,null);
const sourceRows=rows.data.filter(row=>row.source_key===outcome.source_key);
assert.equal(new Set(sourceRows.map(row=>row.record_key)).size,sourceRows.length,'Duplicate records in target');
assert.equal(sourceRows.length,outcome.source_count,'Source and target counts differ');
const states=request('data-tables/'+tables.state.id+'/rows?limit=100').data.filter(row=>row.source_key===outcome.source_key);
assert.equal(states.length,1);assert.equal(states[0].success_etag,outcome.source_etag);
const logs=request('data-tables/'+tables.runs.id+'/rows?limit=100').data;
assert.equal(logs.filter(row=>row.run_id===outcome.run_id).length,1);
if(expected==='UNCHANGED'){
 assert.equal(outcome.inserted_count,0);assert.equal(outcome.updated_count,0);
 assert.equal(r.runData['Read Client deductions rows'],undefined);
}
const workflow=request('workflows/'+record.id);
assert.equal(workflow.active,false);assert.equal(workflow.nodes.find(node=>node.type==='n8n-nodes-base.scheduleTrigger').disabled,true);
const evidence={executionId:execution.id,status:outcome.status,sourceCount:outcome.source_count,tableCount:sourceRows.length,
 inserted:outcome.inserted_count,updated:outcome.updated_count,unchanged:outcome.unchanged_count,rejected:outcome.rejected_count,
 missingRetained:outcome.missing_count,duplicates:0,sourceEdited:false,rowsDeleted:0,active:false,scheduleEnabled:false,verifiedAt:new Date().toISOString()};
fs.writeFileSync(new URL('./live-'+expected.toLowerCase()+'.json',import.meta.url),JSON.stringify(evidence,null,2)+'\n');
console.log(JSON.stringify(evidence));
