import fs from 'node:fs';
import assert from 'node:assert/strict';
import { host, request } from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';

const expectedHost = 'https://coe-n8n.coe-untrust-eu-de.prod.tddrift.net';
const projectId = 'IqHIsdVXEkPdOvJ4';
assert.equal(new URL(host).origin, expectedHost, 'Saved connection must match the user-selected instance');
const workflowFile = new URL('./appiness-sales-demo.workflow.json', import.meta.url);
const recordFile = new URL('./n8n-workflow.json', import.meta.url);
const desired = JSON.parse(fs.readFileSync(workflowFile, 'utf8'));
let saved;
if (fs.existsSync(recordFile)) {
  const record = JSON.parse(fs.readFileSync(recordFile, 'utf8'));
  saved = request('workflows/' + encodeURIComponent(record.id));
  assert.equal(saved.name, desired.name);
  assert.equal(saved.active, false, 'Do not change an active workflow');
} else {
  const listed = request('workflows?name=' + encodeURIComponent(desired.name) + '&limit=100');
  assert.equal(listed.nextCursor ?? null, null, 'Resolve pagination before creating a workflow');
  const matches = listed.data.filter(workflow => workflow.name === desired.name);
  assert.equal(matches.length, 0, 'A workflow with this name already exists; inspect before modifying');
  saved = request('workflows', { method: 'POST', body: desired });
  // Record identity immediately, before any further API operation.
  fs.writeFileSync(recordFile, JSON.stringify({ id: saved.id, url: expectedHost + '/workflow/' + saved.id, active: saved.active }, null, 2));
}
let current = request('workflows/' + encodeURIComponent(saved.id));
assert.equal(current.active, false);
if (!current.shared?.some(entry => entry.role === 'workflow:owner' && entry.projectId === projectId)) {
  request('workflows/' + encodeURIComponent(saved.id) + '/transfer', { method: 'PUT', body: { destinationProjectId: projectId } });
  current = request('workflows/' + encodeURIComponent(saved.id));
}
assert.ok(current.shared?.some(entry => entry.role === 'workflow:owner' && entry.projectId === projectId), 'Verify owning project');
assert.deepEqual(current.nodes, desired.nodes);
assert.deepEqual(current.connections, desired.connections);
assert.equal(current.active, false);
const record = { id: current.id, url: expectedHost + '/workflow/' + current.id, projectId, active: false,
  name: current.name, verifiedAt: new Date().toISOString(), nodeCount: current.nodes.length,
  validation: 'Local calculation and serialized workflow tests passed. Live form submission still to be tested in n8n.' };
fs.writeFileSync(recordFile, JSON.stringify(record, null, 2) + '\n');
console.log(JSON.stringify(record));
