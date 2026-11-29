import fs from 'node:fs';
import assert from 'node:assert/strict';
import {request} from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
const record=JSON.parse(fs.readFileSync(new URL('./n8n-workflow.json',import.meta.url)));
const file=new URL('./before-client-intake.json',import.meta.url);assert.ok(!fs.existsSync(file),'Backup exists; review rather than overwrite');
const current=request('workflows/'+record.id);assert.equal(current.active,false);assert.equal(current.name,record.name);
fs.writeFileSync(file,JSON.stringify(current,null,2)+'\n');console.log(JSON.stringify({id:current.id,versionId:current.versionId,active:current.active,nodeCount:current.nodes.length}));
