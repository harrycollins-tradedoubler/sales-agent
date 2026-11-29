import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const read=file=>JSON.parse(fs.readFileSync(new URL(file,import.meta.url)));
const workflow=read('./campaign-assistant.workflow.json'),catalog=read('../teams-revisions/form-source-snapshot.json');
function turn(row,message,intent,sessionId='ASSISTANT-TEST'){
 const outputs=new Map([['Campaign chat',[{json:{sessionId,chatInput:message}}]],['Read this chat session',row?[{json:row}]:[{json:{}}]],['Read form submissions',catalog.rows.map(json=>({json}))]]);
 const lookup=n=>({first:()=>outputs.get(n)[0],all:()=>outputs.get(n)});
 let items=outputs.get('Read form submissions');
 const run=name=>{const n=workflow.nodes.find(n=>n.name===name);items=new Function('$input','$','$execution',n.parameters.jsCode)({first:()=>items[0],all:()=>items},lookup,{id:'TEST-RUN'});outputs.set(name,items);};
 run('Load campaign and revision context');const context=items[0].json;
 items=[{json:{output:intent}}];run('Validate revision and recalculate');
 const result=items[0].json;run('Prepare session save');const saved=items[0].json;
 outputs.set('Save session and immutable versions',items);run('Reply in chat');
 assert.equal(items[0].json.output,result.reply);return {state:JSON.parse(saved.state_json),row:saved,reply:result.reply,context};
}
test('a fresh chat loads all 40 real form IDs and renders an imported brief without demo wording',()=>{
 const t=turn(null,'Show FORM-031',{action:'show',selector:'FORM-031'});
 assert.equal(t.state.campaigns.length,40);assert.match(t.reply,/Burger King Deutschland/);assert.match(t.reply,/FORM-031/);
 assert.ok(!/demo|prototype|test revisions/i.test(t.reply));assert.match(t.reply,/currency unconfirmed/);
 assert.equal(t.context.context.activeCampaign.brief.sourceSubmissionId,'31');
 assert.equal(t.context.context.campaigns[0].current,undefined);
 assert.equal(t.state.campaigns.find(c=>c.id==='FORM-031').revisions[0].figures.grossProfit,null);
});
test('imported changes preview and confirm without financial assumptions and survive catalogue reloads',()=>{
 let t=turn(null,'Show FORM-031',{action:'show',selector:'FORM-031'});
 t=turn(t.row,'Change budget to EUR12000',{action:'update',changes:{budget:12000,currency:'EUR'}});
 assert.match(t.reply,/Proposed revision/);assert.ok(!/demo|test revision/i.test(t.reply));
 assert.equal(t.state.campaigns.find(c=>c.id==='FORM-031').revisions.length,1);
 t=turn(t.row,'confirm',{action:'confirm'});
 assert.equal(t.state.campaigns.find(c=>c.id==='FORM-031').revisions.length,2);
 assert.equal(t.state.campaigns.find(c=>c.id==='FORM-031').revisions[1].figures.grossProfit,null);
 t=turn(t.row,'Show FORM-031',{action:'show',selector:'FORM-031'});assert.match(t.reply,/12000/);assert.equal(t.state.campaigns.length,40);
});
test('planning scenarios show clean wording with an unapproved status, while original briefs stay intact',()=>{
 let t=turn(null,'Create a scenario from FORM-031 with budget EUR3500 and Supply assumptions',{action:'demoCopy',selector:'FORM-031',changes:{budget:3500,supplyStatus:'demo_available'}});
 assert.equal(t.state.campaigns.length,41);assert.match(t.reply,/Scenario.*unapproved assumptions/);assert.ok(!/demo|prototype/i.test(t.reply));
 assert.match(t.reply,/1,050/);assert.equal(t.state.campaigns.find(c=>c.id==='FORM-031').revisions[0].brief.budget,10000);
 t=turn(t.row,'Increase budget to EUR5250',{action:'update',changes:{budget:5250}});
 assert.match(t.reply,/1,575/);assert.ok(!/demo|prototype/i.test(t.reply));
 t=turn(t.row,'confirm',{action:'confirm'});assert.equal(t.state.campaigns.find(c=>c.id==='CHAT-001').revisions.length,2);
});
test('workflow is the private chat interface and has no Teams message side effects',()=>{
 assert.equal(workflow.name,'Appiness — Campaign Assistant');
 assert.equal(workflow.nodes.find(n=>n.type.endsWith('.chatTrigger')).parameters.public,false);
 assert.ok(workflow.nodes.some(n=>n.name==='Read form submissions'));
 assert.ok(!workflow.nodes.some(n=>/microsoftTeams|httpRequest/.test(n.type)));
 assert.ok(!workflow.nodes.some(n=>/demo|prototype|how to test/i.test(n.name)));
});
