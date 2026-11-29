import fs from 'node:fs';
import {request} from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
const live=request('workflows/7YIPGbdLHjYTJSBf');
fs.writeFileSync(new URL('./live-email-review-inspection.json',import.meta.url),JSON.stringify(live,null,2));
const desired=JSON.parse(fs.readFileSync(new URL('./email-review.workflow.json',import.meta.url),'utf8'));
const changed=live.nodes.flatMap(n=>{const other=desired.nodes.find(o=>o.name===n.name);if(!other)return [{name:n.name,missing:true}];const keys=[...new Set([...Object.keys(n),...Object.keys(other)])].filter(k=>JSON.stringify(n[k])!==JSON.stringify(other[k]));return keys.length?[{name:n.name,keys,parameters:keys.includes('parameters')?{live:n.parameters,desired:other.parameters}:undefined}]:[];});
console.log(JSON.stringify({versionId:live.versionId,active:live.active,settings:live.settings,changed,connectionsMatch:JSON.stringify(live.connections)===JSON.stringify(desired.connections),nodeCount:live.nodes.length}));
