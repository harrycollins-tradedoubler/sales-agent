import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const workflow=JSON.parse(fs.readFileSync(new URL('./chat-revisions.workflow.json',import.meta.url)));
function turn(row,message,intent,sessionId='TEST-SESSION',field='output'){
 const incoming={sessionId,chatInput:message};const outputs=new Map([['Chat — campaign revision prototype',[{json:incoming}]]]);
 const lookup=name=>({first:()=>outputs.get(name)[0]});let items=row?[{json:row}]:[{json:{}}];
 outputs.set('Read this chat session',items);
 const run=name=>{const node=workflow.nodes.find(n=>n.name===name);items=new Function('$input','$','$execution',node.parameters.jsCode)({first:()=>items[0],all:()=>items},lookup,{id:'TEST-EXECUTION'});outputs.set(name,items);};
 run('Load campaign and revision context');
 items=[{json:{[field]:intent}}];outputs.set('Interpret requested change',items);
 run('Validate revision and recalculate');const parsed=items[0].json;
 run('Prepare session save');const saved=items[0].json;outputs.set('Save session and immutable versions',[{json:saved}]);
 run('Reply in chat');assert.deepEqual(Object.keys(items[0].json),['output']);
 assert.ok(!('reply' in saved));assert.ok(!('intent' in saved));
 return {row:saved,state:JSON.parse(saved.state_json),reply:items[0].json.output,intent:parsed.intent};
}
test('serialized chat flow persists brief across turns and commits only explicit confirmation',()=>{
 let t=turn(null,'create',{action:'create',changes:{advertiser:'Demo Wolt',campaignName:'Germany',market:'Germany',budget:3500,supplyStatus:'demo_available'}});
 t=turn(t.row,'increase budget to EUR5250',{action:'update',changes:{budget:5250}});
 assert.equal(t.state.pending.figures.grossProfit,1575);assert.equal(t.state.campaigns[0].revisions.length,1);
 t=turn(t.row,'do not confirm',{action:'confirm'});assert.equal(t.state.campaigns[0].revisions.length,1);
 t=turn(t.row,'confirm',{action:'confirm'});assert.equal(t.state.campaigns[0].revisions.length,2);
 assert.equal(t.state.campaigns[0].revisions[1].brief.budget,5250);
 assert.equal(JSON.parse(t.row.transcript_json).length,8);
});
test('model failure preserves stored state and produces a useful retry reply',()=>{
 const start=turn(null,'create',{action:'create',changes:{advertiser:'Demo Wolt'}});
 const bad=turn(start.row,'something',null);
 assert.deepEqual(bad.state,start.state);assert.match(bad.reply,/No campaign changes were saved/);
});
test('workflow stays private and uses only its isolated session table',()=>{
 const chat=workflow.nodes.find(n=>n.type.endsWith('.chatTrigger'));assert.equal(chat.parameters.public,false);
 assert.equal(chat.parameters.options.responseMode,'responseNodes');
 const tables=workflow.nodes.filter(n=>n.type==='n8n-nodes-base.dataTable');assert.equal(new Set(tables.map(n=>n.parameters.dataTableId.value)).size,1);
 assert.ok(!workflow.nodes.some(n=>/teams|sharepoint|httpRequest/i.test(n.type)));
});
