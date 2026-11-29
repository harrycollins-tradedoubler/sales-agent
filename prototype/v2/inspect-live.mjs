import fs from 'node:fs';
import {request} from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
const record=JSON.parse(fs.readFileSync(new URL('./n8n-workflow.json',import.meta.url)));
const current=request('workflows/'+record.id);
fs.writeFileSync(new URL('./before-team-handoff.json',import.meta.url),JSON.stringify(current,null,2));
console.log(JSON.stringify({id:current.id,name:current.name,active:current.active,nodeCount:current.nodes.length,localMatches:JSON.stringify(current.nodes)===JSON.stringify(JSON.parse(fs.readFileSync(new URL('./appiness-sales-v2.workflow.json',import.meta.url))).nodes)}));
