import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {planSheetSync} from './sheet-sync.mjs';
const base=JSON.parse(fs.readFileSync(new URL('./sharepoint-sync.workflow.json',import.meta.url)));
const tables=JSON.parse(fs.readFileSync(new URL('./tables.json',import.meta.url)));
const configs=JSON.parse(fs.readFileSync(new URL('./additional-sheets.json',import.meta.url)));
const workflow=structuredClone(base);
let previous='Show sync outcome';const outcomeNames=[previous];
for(const [i,config] of configs.entries()){
 const prefix=config.sheet+' — ';
 const originals=base.nodes.filter(n=>!['n8n-nodes-base.manualTrigger','n8n-nodes-base.scheduleTrigger','n8n-nodes-base.stickyNote'].includes(n.type));
 const names=new Map(originals.map(n=>[n.name,prefix+n.name.replace('Client deductions',config.sheet)]));
 const rename=text=>{for(const [a,b] of [...names].sort((a,b)=>b[0].length-a[0].length))text=text.replaceAll("$('"+a+"')","$('"+b+"')");return text;};
 const cloned=originals.map(original=>{
  const n=structuredClone(original);n.id=randomUUID();n.name=names.get(original.name);n.position[1]+=1000*(i+1);
  if(n.type==='n8n-nodes-base.code')n.parameters.jsCode=rename(n.parameters.jsCode);
  if(n.type==='n8n-nodes-base.httpRequest')n.parameters.url=rename(n.parameters.url).replace('Client%20deductions',encodeURIComponent(config.sheet));
  if(n.type==='n8n-nodes-base.dataTable'){
   for(const condition of n.parameters.filters.conditions)condition.keyValue=rename(condition.keyValue);
   if(n.parameters.dataTableId.value===tables.rows.id){n.parameters.dataTableId.value=config.table.id;if(n.parameters.columns)n.parameters.columns.schema=config.table.columns.map(c=>({id:c.name,displayName:c.name,type:c.type,required:false,defaultMatch:false,display:true,readOnly:false,removed:false}));}
  }
  if(original.name==='Identify and pin source')n.parameters.jsCode=n.parameters.jsCode.replaceAll("'Client deductions'",JSON.stringify(config.sheet)).replace('runId:String($execution.id)','runId:String($execution.id)+":"+'+JSON.stringify(config.sheet));
  if(original.name==='Build validated sync plan')n.parameters.jsCode=planSheetSync.toString()+'\n'+rename(`const context=$('Identify and pin source').first().json;const after=$('Recheck workbook version').first().json;
if(after.eTag!==context.meta.eTag)return [{json:{status:'SOURCE_CHANGED_DURING_READ',sourceCount:0,inserted:0,updated:0,unchanged:0,rejected:1,missingFromSource:0,issues:[{reason:'Workbook changed while reading; retry'}],changes:[]}}];
return [{json:planSheetSync(context.meta,$('Read Client deductions rows').first().json,$input.all().map(i=>i.json).filter(r=>r.record_key),${JSON.stringify(config)},context.runId)}];`);
  if(original.name==='Prepare sync result log')n.parameters.jsCode=n.parameters.jsCode.replace('plan.missingFromSource>0?',"(plan.missingFromSource>0||plan.issues.length>0)?");
  return n;
 });
 workflow.nodes.push(...cloned);
 for(const [from,ports] of Object.entries(base.connections)){
  if(!names.has(from))continue;
  workflow.connections[names.get(from)]={main:ports.main.map(port=>port.map(c=>({...c,node:names.get(c.node)})))};
 }
 workflow.connections[previous]={main:[[{node:names.get('Resolve SharePoint workbook'),type:'main',index:0}]]};
 previous=names.get('Show sync outcome');outcomeNames.push(previous);
}
const summary={id:randomUUID(),name:'All four sheets — sync summary',type:'n8n-nodes-base.code',typeVersion:2,position:[5000,1800],parameters:{mode:'runOnceForAllItems',language:'javaScript',jsCode:`return ${JSON.stringify(outcomeNames)}.map(name=>{const r=$(name).first().json;return {json:{sheet:JSON.parse(r.source_key)[2],status:r.status,sourceCount:r.source_count,inserted:r.inserted_count,updated:r.updated_count,unchanged:r.unchanged_count,rejected:r.rejected_count,missingRetained:r.missing_count,issues:JSON.parse(r.issues_json||'[]'),sourceEdited:false,scheduleEnabled:false}};});`}};
workflow.nodes.push(summary);workflow.connections[previous]={main:[[{node:summary.name,type:'main',index:0}]]};
const note=workflow.nodes.find(n=>n.type==='n8n-nodes-base.stickyNote');
note.parameters.content='## All four workbook sheets → separate staging tables\nClient deductions: individual events, keyed by composite event identity.\nAll delivery: daily delivery rows. UA Fraud and CTV Fraud: summary report rows.\nEach sheet has its own checkpoint; all use the shared sync-state/run tables. The four lanes run sequentially. Invalid source batches are logged; check the final per-sheet summary.\n\nAdditional three tables use source worksheet row numbers as staging identity. Sorting/inserting rows updates those slots; these are not immutable event IDs. Missing tail rows are retained and flagged. Raw multi-row headers and all cells are preserved in data_json. Duplicate source labels have numeric suffixes. Hash-only dates are retained and flagged, not guessed. Do not sum these different reports as if they were the same dataset.\n\nWorkbook read-only; no deletions. Run one sync at a time. Manual pilot: 15-minute schedule DISABLED and workflow unpublished.';
workflow.settings.executionTimeout=900;
fs.writeFileSync(new URL('./all-sheets.workflow.json',import.meta.url),JSON.stringify(workflow,null,2)+'\n');
console.log('Built '+workflow.nodes.length+' nodes across four sequential sheet lanes');
