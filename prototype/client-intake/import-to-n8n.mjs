import fs from 'node:fs';
import assert from 'node:assert/strict';
import {request,host} from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
import {parseFormExport,normaliseLead} from './intake.mjs';
assert.equal(new URL(host).origin,'https://coe-n8n.coe-untrust-eu-de.prod.tddrift.net');
const tablesFile=new URL('../v2/tables.json',import.meta.url);
const tables=JSON.parse(fs.readFileSync(tablesFile));
const parsed=parseFormExport(fs.readFileSync(new URL('./form-export.txt',import.meta.url),'utf8'));
const now=new Date().toISOString(),rows=parsed.rows.map(r=>normaliseLead(r,parsed.headers,now));
assert.equal(rows.length,40,'Review the new export count before importing');
const columns=Object.entries(rows[0]).map(([name,value])=>({name,type:typeof value==='number'?'number':'string'}));
const name='appiness_client_intake',projectId=tables.campaigns.projectId;
const list=request('data-tables?limit=100');assert.equal(list.nextCursor??null,null);
let table=list.data.find(t=>t.name===name&&t.projectId===projectId);
if(!table)table=request('data-tables',{method:'POST',body:{name,projectId,columns}});
if(!table.columns)table=request('data-tables/'+table.id);
for(const column of columns)assert.equal(table.columns.find(c=>c.name===column.name)?.type,column.type);
const route='data-tables/'+table.id+'/rows';
const before=request(route+'?limit=100');assert.equal(before.nextCursor??null,null);
const duplicateKeys=before.data.map(r=>r.lead_id);assert.equal(new Set(duplicateKeys).size,duplicateKeys.length,'Duplicate existing lead IDs require review');
let inserted=0,updated=0,unchanged=0;
for(const row of rows){
 const existing=before.data.find(r=>r.lead_id===row.lead_id);
 if(existing?.source_fingerprint===row.source_fingerprint){unchanged++;continue;}
 request(route+'/upsert',{method:'POST',body:{filter:{type:'and',filters:[{columnName:'lead_id',condition:'eq',value:row.lead_id}]},data:row,returnData:true}});
 if(existing)updated++;else inserted++;
}
const after=request(route+'?limit=100');assert.equal(after.nextCursor??null,null);
for(const row of rows){const matches=after.data.filter(r=>r.lead_id===row.lead_id);assert.equal(matches.length,1);assert.equal(matches[0].source_fingerprint,row.source_fingerprint);assert.deepEqual(JSON.parse(matches[0].payload_json).raw,JSON.parse(row.payload_json).raw);}
tables.clientIntake={id:table.id,name,projectId,columns};fs.writeFileSync(tablesFile,JSON.stringify(tables,null,2)+'\n');
const issues={};for(const row of rows)for(const issue of JSON.parse(row.issues_json))issues[issue]=(issues[issue]||0)+1;
const evidence={tableId:table.id,name,inserted,updated,unchanged,sourceCount:rows.length,totalRows:after.data.length,allSourceAnswersVerified:true,issues,verifiedAt:new Date().toISOString()};
fs.writeFileSync(new URL('./import-result.json',import.meta.url),JSON.stringify(evidence,null,2)+'\n');
console.log(JSON.stringify(evidence));
