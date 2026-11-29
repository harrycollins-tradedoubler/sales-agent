import fs from 'node:fs';
import assert from 'node:assert/strict';
import {makeSheetConfig} from './sheet-sync.mjs';
import {request} from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
const ranges=JSON.parse(fs.readFileSync(new URL('./source-ranges-all.json',import.meta.url)));
const {sourceUrl,projectId}=JSON.parse(fs.readFileSync(new URL('./source.json',import.meta.url)));
const base=JSON.parse(fs.readFileSync(new URL('./tables.json',import.meta.url)));
const listed=request('data-tables?limit=100');assert.equal(listed.nextCursor??null,null);
const sheets=[];
for(const [sheet,range] of Object.entries(ranges)){
 const config=makeSheetConfig(sheet,range,sourceUrl);
 const name='appiness_sync_'+sheet.toLowerCase().replaceAll(' ','_');
 const columns=[...config.columns.map(({name,type})=>({name,type})),...base.rows.columns.filter(c=>['record_key','source_key','source_file','source_sheet','source_row','source_url','source_etag','source_modified_at','data_json','row_fingerprint','sync_run_id','last_synced_at'].includes(c.name))];
 let table=listed.data.find(t=>t.projectId===projectId&&t.name===name);
 if(!table)table=request('data-tables',{method:'POST',body:{name,projectId,columns}});
 if(!table.columns)table=request('data-tables/'+table.id);
 for(const c of columns)assert.equal(table.columns.find(t=>t.name===c.name)?.type,c.type);
 sheets.push({...config,table:{id:table.id,name,projectId,columns}});
 fs.writeFileSync(new URL('./additional-sheets.json',import.meta.url),JSON.stringify(sheets,null,2));
 console.log(JSON.stringify({sheet,table:table.id,name,rows:range.rowCount-config.headerRow-1,columns:config.columns.length}));
}
