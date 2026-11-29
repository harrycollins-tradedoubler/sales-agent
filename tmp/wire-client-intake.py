from pathlib import Path
p=Path('prototype/v2/build-workflow.mjs');s=p.read_text(encoding='utf-8')
s=s.replace("import {resolveMarketCap} from './market-caps.mjs';", "import {resolveMarketCap} from './market-caps.mjs';\nimport {resolveClientContext} from '../client-intake/workflow-context.mjs';")
s=s.replace('nodes.push(trigger);', "trigger.parameters.formFields.values.unshift({fieldLabel:'Imported form submission ID',fieldType:'text',requiredField:false});\ntrigger.parameters.formDescription += ' To review an imported client, enter its form submission ID (1-40). Other demo form fields are ignored for imported records. Imported records are reviewed without AI calls or fictional commercial sources.';\nnodes.push(trigger);\nadd('Read imported client intake','n8n-nodes-base.dataTable',1.1,{resource:'row',operation:'get',dataTableId:{__rl:true,value:tables.clientIntake.id,mode:'id'},returnAll:true,matchType:'allConditions',filters:{conditions:[{keyName:'submission_id',condition:'eq',keyValue:\"={{ String($json['Imported form submission ID'] || '__DEMO__').trim() }}\"}]}},[260,240],{alwaysOutputData:true});")
s=s.replace("code('Normalise campaign brief', `const form = $input.first().json;\nreturn [{json:{campaignId:", "code('Normalise campaign brief', `${resolveClientContext.toString()}\\nconst form = $('Sales submits v2 brief').first().json;\nconst context={campaignId:")
s=s.replace("replyDueAt:form['Supply reply due (ISO date)'] || null}}}];`, [260, 240]);", "replyDueAt:form['Supply reply due (ISO date)'] || null}};return [{json:resolveClientContext(form,$input.all().map(item=>item.json),context)}];`, [260, 240]);")
s=s.replace("const credential =", """function importedGate(name,x){
 add(name,'n8n-nodes-base.if',2.3,{conditions:{options:{caseSensitive:true,leftValue:'',typeValidation:'strict',version:2},conditions:[{id:randomUUID(),leftValue:'={{ $json.brief.sourceKind || "demo" }}',rightValue:'client_form_import',operator:{type:'string',operation:'equals'}}],combinator:'and'},options:{}},[x,240]);
}
importedGate('Imported client review?',780);
code('Prepare imported intake review',`const brief=$input.first().json.brief;return [{json:{text:{summary:'Imported client form requires review before commercial forecasting.',questions:brief.intakeQuestions||[],conflicts:[]}}}];`,[1040,80]);
const credential =""")
s=s.replace("ai('AI drafts internal proposal cover',", """importedGate('Imported client summary?',3900);
code('Prepare imported intake summary',`return [{json:{text:{coverNote:'Client form imported for internal review. Resolve the recorded questions and obtain approved commercial sources before forecasting.',nextSteps:['Confirm missing or contradictory form answers.','Assign BD/PDM and obtain approved pricing and Supply.']}}}];`,[4160,80]);
ai('AI drafts internal proposal cover',""")
s=s.replace("const route = ['Sales submits v2 brief', 'Normalise campaign brief', 'AI reviews advertiser brief', 'Attach validated AI review',", "const route = ['Attach validated AI review',")
s=s.replace("for (let i=0;i<route.length-1;i++) connect(route[i],route[i+1]);", """for (let i=0;i<route.length-1;i++) connect(route[i],route[i+1]);
connect('Sales submits v2 brief','Read imported client intake');
connect('Read imported client intake','Normalise campaign brief');
connect('Normalise campaign brief','Imported client review?');
connect('Imported client review?','Prepare imported intake review',0);
connect('Imported client review?','AI reviews advertiser brief',1);
connect('Prepare imported intake review','Attach validated AI review');
connect('AI reviews advertiser brief','Attach validated AI review');""")
s=s.replace("const ending = ['Build proposal drafting context','AI drafts internal proposal cover','Prepare campaign status record'", "const ending = ['Prepare campaign status record'")
s=s.replace("for(let i=0;i<ending.length-1;i++) connect(ending[i],ending[i+1]);", """for(let i=0;i<ending.length-1;i++) connect(ending[i],ending[i+1]);
connect('Build proposal drafting context','Imported client summary?');
connect('Imported client summary?','Prepare imported intake summary',0);
connect('Imported client summary?','AI drafts internal proposal cover',1);
connect('Prepare imported intake summary','Prepare campaign status record');
connect('AI drafts internal proposal cover','Prepare campaign status record');""")
s=s.replace('Human decision capture, duplicate submission handling, linked revisions, notifications and sharing are future steps.', 'Imported client IDs 1-40 load the intake table. Their original answers and issues are retained; imported mode bypasses both AI calls and blocks fictional pricing/resources. Source-ID imports are idempotent; campaign-review submissions still create separate snapshots. Human decisions, linked revisions, notifications and sharing are future steps.')
a=s.index('for(const node of nodes){if(!');b=s.index('export const workflow =',a)
s=s[:a]+'''const stages=[['Sales submits v2 brief',0],['Read imported client intake',260],['Normalise campaign brief',520],['Imported client review?',780],['Prepare imported intake review',1040,80],['AI reviews advertiser brief',1040,420],['Attach validated AI review',1300],['Read demo pricing table',1560],['Keep candidate pricing records',1820],['Read demo Supply table',2080],['Calculate forecast from matching records',2340],['Read demo R1-R6 resources',2600],['Build BD and Supply handoff drafts',2860],['Supply confirmation needed?',3120],['Prepare Supply request for review',3380,80],['Prepare human review',3380,420],['Build proposal drafting context',3640],['Imported client summary?',3900],['Prepare imported intake summary',4160,80],['AI drafts internal proposal cover',4160,420],['Prepare campaign status record',4420],['Save campaign status and draft',4680],['Render saved internal review',4940],['Display v2 review result',5200]];
for(const [name,x,y=240] of stages){const node=nodes.find(n=>n.name===name);node.position=[x,y];for(const [suffix,offset] of [[' model',-60],[' schema',100]]){const child=nodes.find(n=>n.name===name+suffix);if(child)child.position=[x+offset,y+240];}}
''' + s[b:]
p.write_text(s,encoding='utf-8')
