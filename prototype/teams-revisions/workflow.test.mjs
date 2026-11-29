import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {makeFormCampaigns,mergeFormCampaigns} from './form-campaigns.mjs';
const read=file=>JSON.parse(fs.readFileSync(new URL('./'+file,import.meta.url)));
const workflow=read('teams-polling.workflow.json'),config=read('config.json'),identity=read('connection.json');
const copy=x=>JSON.parse(JSON.stringify(x));
function run(store,message,intent,{failSend=false}={}){
 let name='Check selected chat every 30 seconds',items=[{json:{}}];const outputs=new Map();const visited=[],sent=[];
 const lookup=n=>({first:()=>outputs.get(n)[0],all:()=>outputs.get(n)});
 for(let steps=0;steps<80;steps++){
  const node=workflow.nodes.find(n=>n.name===name);visited.push(name);
  if(node.type==='n8n-nodes-base.code')items=new Function('$input','$','$execution',node.parameters.jsCode)({all:()=>items,first:()=>items[0]},lookup,{id:'TEST-EXECUTION'});
  else if(node.type==='n8n-nodes-base.microsoftTeams'&&node.parameters.operation==='getAll')items=(Array.isArray(message)?message:[message]).map(m=>({json:copy(m)}));
  else if(node.type==='n8n-nodes-base.microsoftTeams'&&node.parameters.operation==='create'){
   if(failSend)throw Error('DELIVERY_FAILURE');sent.push(items[0].json.reply);items=[{json:{id:'reply-id'}}];
  }else if(node.type==='n8n-nodes-base.dataTable'){
   if(node.parameters.operation==='get')items=store.row?[{json:copy(store.row)}]:[{json:{}}];
   else{store.row=copy(items[0].json);}
  }else if(node.type==='@n8n/n8n-nodes-langchain.chainLlm')items=[{json:{output:intent}}];
  outputs.set(name,items);if(!items.length)return {store,sent,visited};
  const main=workflow.connections[name]?.main;if(!main)return {store,sent,visited};
  const port=node.type==='n8n-nodes-base.if'?(items[0].json.replay?0:1):0;
  name=main[port][0].node;
 }
 throw Error('Graph did not terminate');
}
const msg=(id,text,sender=identity.me.id)=>({id,createdDateTime:new Date(Date.parse(config.pollStartAt)+1000).toISOString(),chatId:config.chatId,messageType:'message',body:{contentType:'text',content:'/appiness '+text},from:{user:{id:sender}}});
test('Teams duplicate preserves sales arithmetic, confirmation and history while ignoring repeated deliveries',()=>{
 const store={};let r=run(store,msg('1','create'),{action:'create',changes:{advertiser:'Demo Wolt',campaignName:'Germany',market:'Germany',budget:3500,supplyStatus:'demo_available'}});
 assert.match(r.sent[0],/1,050/);
 r=run(store,msg('2','budget EUR5250'),{action:'update',changes:{budget:5250}});
 assert.equal(JSON.parse(store.row.state_json).campaigns[0].revisions.length,1);assert.match(r.sent[0],/Proposed revision/);
 r=run(store,msg('3','confirm'),{action:'confirm'});
 let state=JSON.parse(store.row.state_json);assert.equal(state.campaigns[0].revisions.length,2);assert.equal(state.campaigns[0].revisions[1].figures.grossProfit,1575);
 r=run(store,msg('3','confirm'),{action:'confirm'});assert.equal(r.sent.length,0);assert.ok(!r.visited.includes('Interpret requested change'));
 r=run(store,msg('4','hello',identity.members.find(m=>m.userId!==identity.me.id).userId),{action:'help'});assert.equal(r.sent.length,0);
});
test('failed reply delivery can retry its cached response without creating another campaign',()=>{
 const store={};const message=msg('5','create');const intent={action:'create',changes:{advertiser:'Demo',campaignName:'Germany',market:'Germany',budget:3500}};
 assert.throws(()=>run(store,message,intent,{failSend:true}),/DELIVERY_FAILURE/);
 assert.equal(JSON.parse(store.row.state_json).campaigns.length,1);
 const retry=run(store,message,intent);assert.equal(retry.sent.length,1);assert.ok(!retry.visited.includes('Interpret requested change'));
 const state=JSON.parse(store.row.state_json);assert.equal(state.campaigns.length,1);assert.equal(state._teams.receipts[0].status,'sent');
});
test('integration is limited to the selected chat and its own data table',()=>{
 const trigger=workflow.nodes.find(n=>n.type==='n8n-nodes-base.scheduleTrigger');assert.equal(trigger.parameters.rule.interval[0].secondsInterval,30);
 for(const n of workflow.nodes.filter(n=>n.type==='n8n-nodes-base.microsoftTeams')){assert.equal(n.parameters.chatId.value,config.chatId);assert.equal(n.credentials.microsoftTeamsOAuth2Api.id,config.credential.id);}
 assert.ok(!workflow.nodes.some(n=>n.type.endsWith('.chatTrigger')||n.type.endsWith('.chat')));
 assert.equal(new Set(workflow.nodes.filter(n=>n.type==='n8n-nodes-base.dataTable').map(n=>n.parameters.dataTableId.value)).size,1);
 const original=JSON.parse(fs.readFileSync(new URL('../chat-revisions/table.json',import.meta.url)));assert.ok(!workflow.nodes.some(n=>n.parameters.dataTableId?.value===original.id));
});
test('polling processes one oldest eligible command and ignores messages from before pilot start',()=>{
 const store={};const old=msg('old','create');old.createdDateTime=new Date(Date.parse(config.pollStartAt)-1000).toISOString();
 const newer=msg('new','create');newer.createdDateTime=new Date(Date.parse(config.pollStartAt)+5000).toISOString();
 const earlier=msg('earlier','create');
 const r=run(store,[newer,old,earlier],{action:'create',changes:{advertiser:'Demo',campaignName:'Germany',market:'Germany',budget:3500}});
 assert.equal(r.sent.length,1);const state=JSON.parse(store.row.state_json);assert.equal(state._teams.receipts[0].key,config.chatId+':earlier');assert.equal(state.campaigns.length,1);
});
test('serialized Teams workflow can select and revise a real form brief without demo forecasts',()=>{
 const source=read('form-source-snapshot.json');const state=mergeFormCampaigns(null,makeFormCampaigns(source.rows,source.tableId,'TEST'));
 const store={row:{session_id:'teams:'+config.chatId,state_json:JSON.stringify(state),transcript_json:'[]',updated_at:'TEST',last_execution:'TEST'}};
 let r=run(store,msg('form-show','show FORM-028'),{action:'show',selector:'FORM-028'});
 assert.match(r.sent[0],/Betclic Poland/);assert.match(r.sent[0],/margin: unknown/);
 r=run(store,msg('form-revise','update FORM-028 budget EUR12000'),{action:'update',selector:'FORM-028',changes:{budget:12000,currency:'EUR'}});
 assert.match(r.sent[0],/Proposed test revision/);assert.equal(JSON.parse(store.row.state_json).campaigns.find(c=>c.id==='FORM-028').revisions.length,1);
 r=run(store,msg('form-confirm','confirm'),{action:'confirm'});
 const saved=JSON.parse(store.row.state_json).campaigns.find(c=>c.id==='FORM-028');assert.equal(saved.revisions.length,2);assert.equal(saved.revisions[1].figures.publisherCost,null);assert.equal(saved.revisions[1].brief.budget,12000);
 r=run(store,msg('form-copy','create a demo copy of FORM-028'),{action:'demoCopy',selector:'FORM-028'});
 assert.match(r.sent[0],/DEMO COPY/);const demo=JSON.parse(store.row.state_json).campaigns.find(c=>c.id==='CHAT-001');assert.equal(demo.source.parentFormCampaignId,'FORM-028');
});
