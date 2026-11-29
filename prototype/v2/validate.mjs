import fs from 'node:fs';
import assert from 'node:assert/strict';
import {WorkflowValidator} from 'file:///C:/Users/harcol/AppData/Roaming/npm/node_modules/@n8n-as-code/cli/node_modules/@n8n-as-code/skills/dist/services/workflow-validator.js';
const workflow=JSON.parse(fs.readFileSync(new URL('./appiness-sales-v2.workflow.json',import.meta.url)));
const result=new WorkflowValidator().validateWorkflow(workflow);
console.log(JSON.stringify(result));assert.equal(result.valid,true);
