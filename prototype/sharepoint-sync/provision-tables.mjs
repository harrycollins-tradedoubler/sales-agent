import fs from 'node:fs';
import assert from 'node:assert/strict';
import {request} from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
const projectId='IqHIsdVXEkPdOvJ4';
const fields=(strings,numbers=[])=>[...strings.map(name=>({name,type:'string'})),...numbers.map(name=>({name,type:'number'}))];
const specs={
 rows:{name:'appiness_sync_client_deductions',columns:fields([
  'record_key','source_key','source_file','source_sheet','source_url','source_etag','source_modified_at','appsflyer_id','event_time','event_name',
  'campaign','country_code','media_source','revenue_currency','app_id','platform','deduction_status','deduction_reason','data_json','row_fingerprint','sync_run_id','last_synced_at',
 ],['source_row','event_revenue','event_revenue_usd'])},
 state:{name:'appiness_sync_state',columns:fields(['source_key','success_etag','source_modified_at','last_success_at','last_run_id'],['source_count','missing_from_source'])},
 runs:{name:'appiness_sync_runs',columns:fields(['run_id','source_key','status','source_etag','issues_json','finished_at','source_url'],
  ['inserted_count','updated_count','unchanged_count','source_count','rejected_count','missing_count'])},
};
const listed=request('data-tables?limit=100');assert.equal(listed.nextCursor??null,null);
const tables={};
for(const [key,spec] of Object.entries(specs)){
 let table=listed.data.find(item=>item.projectId===projectId&&item.name===spec.name);
 if(!table)table=request('data-tables',{method:'POST',body:{name:spec.name,projectId,columns:spec.columns}});
 if(!table.columns)table=request('data-tables/'+table.id);
 for(const column of spec.columns)assert.equal(table.columns.find(item=>item.name===column.name)?.type,column.type);
 tables[key]={id:table.id,name:table.name,projectId,columns:spec.columns};
 fs.writeFileSync(new URL('./tables.json',import.meta.url),JSON.stringify(tables,null,2));
}
console.log(JSON.stringify(Object.fromEntries(Object.entries(tables).map(([key,table])=>[key,{id:table.id,name:table.name}]))));
