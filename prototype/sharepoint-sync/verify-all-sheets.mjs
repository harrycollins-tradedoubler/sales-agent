import fs from 'node:fs';
import assert from 'node:assert/strict';
import {request} from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
const read=file=>JSON.parse(fs.readFileSync(new URL('./'+file,import.meta.url)));
const record=read('n8n-workflow.json'),tables=read('tables.json'),additional=read('additional-sheets.json');
const ranges=read('source-ranges-all.json');ranges['Client deductions']=read('source-range.json');
const latest=request('executions?workflowId='+record.id+'&limit=1').data[0];
if(latest.status!=='success'){console.log(JSON.stringify({executionId:latest.id,status:latest.status}));process.exit(2);}
if(process.argv[2]==='unchanged'){
 const first=read('live-all-sheets-import.json');assert.notEqual(latest.id,first.executionId);
 const execution=request('executions/'+latest.id+'?includeData=true');
 const data=execution.data.resultData.runData;
 const summary=data['All four sheets — sync summary'][0].data.main[0].map(i=>i.json);
 assert.equal(summary.length,4);
 for(const row of summary){
  assert.equal(row.status,'UNCHANGED');assert.equal(row.inserted,0);assert.equal(row.updated,0);assert.equal(row.rejected,0);
  assert.equal(row.sourceCount,first.sheets.find(s=>s.sheet===row.sheet).count);
 }
 for(const name of Object.keys(data))assert.ok(!/Read .* rows$|Upsert staged events$|Commit successful source version$/.test(name),'Unexpected source read or data write: '+name);
 const result={executionId:latest.id,status:latest.status,sheets:summary,noSourceRangeReads:true,noStagingWrites:true,noCheckpointWrites:true,verifiedAt:new Date().toISOString()};
 fs.writeFileSync(new URL('./live-all-sheets-unchanged.json',import.meta.url),JSON.stringify(result,null,2));
 console.log(JSON.stringify(result));process.exit(0);
}
const allRows=id=>{
 let cursor=null;const rows=[];
 do{const page=request('data-tables/'+id+'/rows?limit=250'+(cursor?'&cursor='+encodeURIComponent(cursor):''));rows.push(...page.data);cursor=page.nextCursor||null;}while(cursor);
 return rows;
};
const states=allRows(tables.state.id),logs=allRows(tables.runs.id);
const sheets=[{sheet:'Client deductions',headerRow:0,table:tables.rows},...additional];
const evidence=[];
for(const config of sheets){
 const rows=allRows(config.table.id),range=ranges[config.sheet];
 const expected=range.values.slice(config.headerRow+1).filter(r=>r.some(v=>v!==null&&v!==undefined&&v!==''));
 assert.equal(rows.length,expected.length);assert.equal(new Set(rows.map(r=>r.record_key)).size,rows.length);
 const sourceKey=rows[0].source_key;
 const checkpoints=states.filter(r=>r.source_key===sourceKey);assert.equal(checkpoints.length,1);
 const run=logs.find(r=>r.source_key===sourceKey&&(r.run_id===latest.id||r.run_id===latest.id+':'+config.sheet));
 assert.ok(run,'Missing summary for latest execution: '+config.sheet);
 assert.equal(run.rejected_count,0);assert.equal(run.source_count,expected.length);
 assert.equal(checkpoints[0].success_etag,run.source_etag);
 const bySourceRow=new Map(rows.map(r=>[r.source_row,r]));
 if(config.sheet!=='Client deductions')for(let i=config.headerRow+1;i<range.values.length;i++){
  const values=range.values[i];if(values.every(v=>v===''||v===null||v===undefined))continue;
  const row=bySourceRow.get((range.rowIndex||0)+i+1);assert.ok(row);
  assert.deepEqual(JSON.parse(row.data_json).values,values);
 }
 evidence.push({sheet:config.sheet,tableId:config.table.id,tableName:config.table.name,count:rows.length,status:run.status,
  inserted:run.inserted_count,updated:run.updated_count,unchanged:run.unchanged_count,missingRetained:run.missing_count,
  rejected:run.rejected_count,issues:JSON.parse(run.issues_json),duplicates:0});
 console.log(JSON.stringify(evidence.at(-1)));
}
const workflow=request('workflows/'+record.id);assert.equal(workflow.active,false);
assert.equal(workflow.nodes.find(n=>n.type==='n8n-nodes-base.scheduleTrigger').disabled,true);
const result={executionId:latest.id,status:latest.status,sheets:evidence,sourceEdited:false,deleted:0,scheduleEnabled:false,verifiedAt:new Date().toISOString()};
fs.writeFileSync(new URL('./live-all-sheets-'+(process.argv[2]||'import')+'.json',import.meta.url),JSON.stringify(result,null,2));
console.log('All sheet counts, stored cells, unique keys, checkpoints and run summaries verified.');
