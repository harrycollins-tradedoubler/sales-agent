import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const workflow=JSON.parse(fs.readFileSync(new URL('./sharepoint-sync.workflow.json',import.meta.url),'utf8'));
const source=JSON.parse(fs.readFileSync(new URL('./source-probe-result.json',import.meta.url),'utf8'))['Resolve SharePoint workbook'][0].data.main[0][0].json;
const range={rowIndex:0,columnIndex:0,values:[['AppsFlyer ID','Event Time','Event Name','Campaign','Country Code','Event Revenue','Event Revenue Currency','Event Revenue USD','Media Source'],['TEST-ID','2026-09-01','purchase','Test campaign','DE',10,'EUR',11,'Test publisher']]};

function run({rows=[],state=[],input=range,afterEtag=source.eTag}={}){
 let name='Sync now',items=[{json:{}}];const outputs=new Map([[name,items]]);const visited=[];const writes={rows:[],state:[],logs:[]};
 const lookup=nodeName=>({first:()=>outputs.get(nodeName)[0]});
 while(workflow.connections[name]?.main){
  const node=workflow.nodes.find(node=>node.name===name);let port=0;
  if(node.type==='n8n-nodes-base.if'){
   const expression=node.parameters.conditions.conditions[0].leftValue.slice(3,-2);
   port=new Function('$json','$','return ('+expression+');')(items[0].json,lookup)?0:1;
  }
  const next=workflow.connections[name].main[port]?.[0];assert.ok(next);name=next.node;visited.push(name);
  const current=workflow.nodes.find(node=>node.name===name);
  if(current.type==='n8n-nodes-base.code')items=new Function('$input','$','$execution',current.parameters.jsCode)({all:()=>items,first:()=>items[0]},lookup,{id:'LOCAL-RUN'});
  else if(current.type==='n8n-nodes-base.httpRequest')items=[{json:name==='Read Client deductions rows'?input:name==='Recheck workbook version'?{...source,eTag:afterEtag}:source}];
  else if(current.type==='n8n-nodes-base.dataTable'){
   if(current.parameters.operation==='get')items=(name==='Read last successful sync'?state:rows).map(json=>({json}));
   else{
    const target=name==='Upsert staged events'?'rows':name==='Commit successful source version'?'state':'logs';
    writes[target].push(...items.map(item=>item.json));
   }
   if(!items.length&&current.alwaysOutputData)items=[{json:{}}];
  }else assert.equal(current.type,'n8n-nodes-base.if');
  outputs.set(name,items);
 }
 return {result:items[0].json,writes,visited};
}

test('new event writes occur before successful state is committed and logged',()=>{
 const out=run();assert.equal(out.result.status,'SYNCED');assert.equal(out.result.inserted_count,1);
 assert.equal(out.writes.rows.length,1);assert.equal(out.writes.state.length,1);assert.equal(out.writes.logs.length,1);
 assert.ok(out.visited.indexOf('Upsert staged events')<out.visited.indexOf('Commit successful source version'));
});
test('matching eTag skips Excel range reads and all event/state writes',()=>{
 const first=run();const out=run({rows:first.writes.rows,state:first.writes.state});
 assert.equal(out.result.status,'UNCHANGED');assert.equal(out.writes.rows.length,0);assert.equal(out.writes.state.length,0);
 assert.ok(!out.visited.includes('Read Client deductions rows'));
});
test('forced read of unchanged content does not duplicate records',()=>{
 const first=run();const out=run({rows:first.writes.rows});
 assert.equal(out.result.inserted_count,0);assert.equal(out.result.updated_count,0);assert.equal(out.result.unchanged_count,1);
 assert.equal(out.writes.rows.length,0);assert.equal(out.writes.state.length,1);
});
test('invalid source batches and concurrent source changes never advance the checkpoint',()=>{
 const bad=structuredClone(range);bad.values[1][5]='invalid';
 for(const options of [{input:bad},{afterEtag:'concurrent-edit'}]){
  const out=run(options);assert.equal(out.writes.rows.length,0);assert.equal(out.writes.state.length,0);
  assert.equal(out.writes.logs.length,1);assert.notEqual(out.result.status,'SYNCED');
 }
});
test('pilot schedule is disabled and Microsoft calls are read-only',()=>{
 assert.equal(workflow.nodes.find(node=>node.type==='n8n-nodes-base.scheduleTrigger').disabled,true);
 for(const node of workflow.nodes.filter(node=>node.type==='n8n-nodes-base.httpRequest'))assert.equal(node.parameters.method,'GET');
 assert.ok(!workflow.nodes.some(node=>node.parameters.operation==='deleteRows'));
});
