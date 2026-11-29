import fs from 'node:fs';
import {request,host} from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
const workflow=request('workflows/7YIPGbdLHjYTJSBf');
fs.writeFileSync(new URL('./before-email-review.json',import.meta.url),JSON.stringify(workflow,null,2));
console.log(JSON.stringify({host,id:workflow.id,active:workflow.active,name:workflow.name,versionId:workflow.versionId,nodes:workflow.nodes.map(n=>({name:n.name,type:n.type,credentials:n.credentials}))}));
if(process.argv.includes('--connections')){
 let cursor;const matches=[];
 do{const page=request('workflows?limit=100'+(cursor?'&cursor='+encodeURIComponent(cursor):''));for(const w of page.data)for(const n of w.nodes||[])if(/outlook|sendEmail/i.test(n.type))matches.push({workflowId:w.id,name:n.name,type:n.type,typeVersion:n.typeVersion,credentials:n.credentials});cursor=page.nextCursor;}while(cursor);
 console.log(JSON.stringify({emailNodes:matches}));
}
