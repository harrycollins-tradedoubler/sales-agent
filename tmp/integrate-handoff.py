from pathlib import Path
p=Path('prototype/v2/build-workflow.mjs')
s=p.read_text(encoding='utf-8')
s=s.replace("import { evaluateCampaign } from './domain.mjs';", "import { evaluateCampaign } from './domain.mjs';\nimport { buildHandoff } from './handoff.mjs';")
s=s.replace("nodes.push(trigger);", """for(const [fieldLabel,defaultValue] of [['App store URL','https://example.invalid/demoshop'],['App category','Shopping'],['Assigned BD','Demo BD (fictional)'],['Assigned PDM','Demo PDM (fictional)'],['KPIs and billed event','Completed registration; installs and registrations are both billable'],['MMP / tracking details','Demo MMP (fictional)'],['Supply reply due (ISO date)','2026-12-01T12:00:00Z']])trigger.parameters.formFields.values.push({fieldLabel,fieldType:'text',defaultValue,requiredField:fieldLabel!=='Supply reply due (ISO date)'});
trigger.parameters.formDescription += ' Team handoff edition: dummy R1-R6 reference data, separate BD and Supply drafts, market caps and evidence checks. No real app intelligence has been retrieved.';
nodes.push(trigger);""")
s=s.replace("notes:form['Campaign notes and restrictions'] || ''", "notes:form['Campaign notes and restrictions'] || '',appUrl:form['App store URL'],category:form['App category'],bdOwner:form['Assigned BD'],pdmOwner:form['Assigned PDM'],kpis:form['KPIs and billed event'],mmp:form['MMP / tracking details'],replyDueAt:form['Supply reply due (ISO date)'] || null")
s=s.replace("add('Supply confirmation needed?'", """lookup('Read demo R1-R6 resources',tables.resources,2020);
code('Build BD and Supply handoff drafts', `${buildHandoff.toString()}\\nconst result=$('Calculate forecast from matching records').first().json;const now=$('Normalise campaign brief').first().json.now;return [{json:buildHandoff(result,$input.all().map(item=>item.json).filter(row=>row.resource_id),now)}];`,[2200,240]);
add('Supply confirmation needed?'""")
s=s.replace("'Calculate forecast from matching records', 'Supply confirmation needed?'", "'Calculate forecast from matching records', 'Read demo R1-R6 resources', 'Build BD and Supply handoff drafts', 'Supply confirmation needed?'")
s=s.replace("sources:{ruleId:item.json.ruleId,estimateId:item.json.estimateId}", "workflowStage:item.json.workflowStage,resourceGaps:item.json.resourceGaps,evidence:item.json.evidence,sources:{ruleId:item.json.ruleId,estimateId:item.json.estimateId}")
s=s.replace("The supplied status and conditions are authoritative.", "The supplied status, workflowStage, resourceGaps and conditions are authoritative. Mention missing or stale resource gaps and route to BD review. All reference data is invented. Never claim app-store, AppTweak, Business of Apps or AppsFlyer retrieval.")
s=s.replace("Human approval and resubmission automation are future steps.", "R1-R6 are editable DUMMY resources in the resources Data Table. The two version-1 briefs are saved together with evidence. Default market cap is 2,500 installs per 30 days. Market gaps route to BD review. Human decision capture, duplicate submission handling, linked revisions, notifications and sharing are future steps.")
p.write_text(s,encoding='utf-8')
