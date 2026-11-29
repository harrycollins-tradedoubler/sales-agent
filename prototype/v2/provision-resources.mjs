import fs from 'node:fs';
import assert from 'node:assert/strict';
import {request,host} from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
import {demoResources} from './handoff.mjs';
assert.equal(new URL(host).origin,'https://coe-n8n.coe-untrust-eu-de.prod.tddrift.net');
const file=new URL('./tables.json',import.meta.url);
const tables=JSON.parse(fs.readFileSync(file));
const name='appiness_demo_v2_resources',projectId=tables.campaigns.projectId;
const columns=Object.entries(demoResources[0]).map(([name,value])=>({name,type:typeof value==='number'?'number':typeof value==='boolean'?'boolean':'string'}));
const listed=request('data-tables?limit=100');assert.equal(listed.nextCursor??null,null);
let table=listed.data.find(t=>t.name===name&&t.projectId===projectId);
if(!table)table=request('data-tables',{method:'POST',body:{name,projectId,columns}});
if(!table.columns)table=request('data-tables/'+table.id);
for(const c of columns)assert.equal(table.columns.find(x=>x.name===c.name)?.type,c.type);
const stored=request('data-tables/'+table.id+'/rows?limit=100');assert.equal(stored.nextCursor??null,null);
for(const row of demoResources){if(stored.data.some(r=>r.resource_id===row.resource_id))continue;request('data-tables/'+table.id+'/rows/upsert',{method:'POST',body:{filter:{type:'and',filters:[{columnName:'resource_id',condition:'eq',value:row.resource_id}]},data:row,returnData:true}});}
tables.resources={id:table.id,name,projectId,columns};fs.writeFileSync(file,JSON.stringify(tables,null,2)+'\n');
console.log(JSON.stringify({id:table.id,name,dummyResources:6}));
