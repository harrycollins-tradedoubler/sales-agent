import fs from 'node:fs';
import {request} from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
const workflow=request('workflows/7YIPGbdLHjYTJSBf');
fs.writeFileSync(new URL('./before-form-reference-fix.json',import.meta.url),JSON.stringify(workflow,null,2));
fs.writeFileSync(new URL('./live-email-review-inspection.json',import.meta.url),JSON.stringify(workflow,null,2));
const execution=request('executions/179952?includeData=true');
const form=execution.data?.resultData?.runData?.['Sales submits v2 brief']?.[0]?.data?.main?.[0]?.[0]?.json;
console.log(JSON.stringify({workflowVersion:workflow.versionId,active:workflow.active,leadReference:form?.['Sales lead reference'],lastNode:execution.data?.resultData?.lastNodeExecuted,error:execution.data?.resultData?.error?.message}));
