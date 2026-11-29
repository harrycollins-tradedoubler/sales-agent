import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=name=>JSON.parse(fs.readFileSync(new URL('./'+name,import.meta.url)));
const workflow=read('all-sheets.workflow.json');
const configs=read('additional-sheets.json');
const meta=read('source-probe-result.json')['Resolve SharePoint workbook'][0].data.main[0][0].json;
const sourceRanges=read('source-ranges-all.json');sourceRanges['Client deductions']=read('source-range.json');
const baseTables=read('tables.json');
function execute(store=new Map(),badSheet=null){
 let name='Sync now',items=[{json:{}}];const outputs=new Map([[name,items]]);
 const lookup=n=>({first:()=>outputs.get(n)[0]});
 const visited=[];
 for(let steps=0;steps<200;steps++){
  const current=workflow.nodes.find(n=>n.name===name);const params=current.parameters;
  if(current.type==='n8n-nodes-base.code')items=new Function('$input','$','$execution',params.jsCode)({first:()=>items[0],all:()=>items},lookup,{id:'RUN'});
  else if(current.type==='n8n-nodes-base.httpRequest'){
   const sheet=Object.keys(sourceRanges).find(s=>name.endsWith('Read '+s+' rows'));
   let json=sheet?structuredClone(sourceRanges[sheet]):meta;
   if(sheet){const header=sheet==='Client deductions'||sheet==='All delivery'?0:1;json.values=json.values.slice(0,header+3);if(sheet===badSheet)json.values[header][0]='Header drift';}
   items=[{json}];
  }else if(current.type==='n8n-nodes-base.dataTable'){
   const id=params.dataTableId.value;const rows=store.get(id)||[];store.set(id,rows);
   if(params.operation==='get'){
    const expr=params.filters.conditions[0].keyValue.slice(3,-2);
    const key=new Function('$','return ('+expr+');')(lookup);
    items=rows.filter(r=>r.source_key===key).map(json=>({json}));
    if(!items.length)items=[{json:{}}];
   }else{
    const key=params.filters.conditions[0].keyName;
    for(const {json} of items){const i=rows.findIndex(r=>r[key]===json[key]);if(i<0)rows.push(json);else rows[i]=json;}
   }
  }
  outputs.set(name,items);visited.push(name);
  const ports=workflow.connections[name]?.main;if(!ports)return {items,visited,store};
  let port=0;
  if(current.type==='n8n-nodes-base.if')port=new Function('$json','$','return ('+params.conditions.conditions[0].leftValue.slice(3,-2)+');')(items[0].json,lookup)?0:1;
  assert.equal(ports[port]?.length,1);name=ports[port][0].node;
 }
 throw Error('Workflow failed to terminate');
}
test('four sheet lanes import independently, keep separate state/logs, then skip unchanged reads',()=>{
 const first=execute();assert.equal(first.items.length,4);
 assert.ok(first.items.every(i=>i.json.inserted===2&&i.json.rejected===0));
 for(const id of [baseTables.rows.id,...configs.map(c=>c.table.id)])assert.equal(first.store.get(id).length,2);
 assert.equal(first.store.get(baseTables.state.id).length,4);
 assert.equal(first.store.get(baseTables.runs.id).length,4);
 const repeat=execute(first.store);assert.ok(repeat.items.every(i=>i.json.status==='UNCHANGED'&&i.json.inserted===0));
 assert.ok(!repeat.visited.some(n=>n.endsWith(' rows')));
});
test('invalid sheet blocks its own checkpoint while remaining sheets complete',()=>{
 const out=execute(new Map(),'UA Fraud');
 assert.equal(out.items.find(i=>i.json.sheet==='UA Fraud').json.status,'VALIDATION_FAILED');
 assert.equal(out.store.get(baseTables.state.id).length,3);
 assert.equal(out.store.get(configs.find(c=>c.sheet==='UA Fraud').table.id).length,0);
 assert.equal(out.items.find(i=>i.json.sheet==='CTV Fraud').json.inserted,2);
});
