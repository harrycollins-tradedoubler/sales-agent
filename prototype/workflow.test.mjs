import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const workflow = JSON.parse(await readFile(new URL('./appiness-sales-demo.workflow.json', import.meta.url), 'utf8'));
const trigger = workflow.nodes.find(node => node.type === 'n8n-nodes-base.formTrigger');
const submitted = Object.fromEntries(trigger.parameters.formFields.values.map(field => [field.fieldLabel, field.defaultValue]));

test('form trigger is compatible with deployed n8n 2.20.6 and retains intake fields', () => {
  assert.equal(trigger.typeVersion, 2.5);
  assert.equal(trigger.parameters.responseMode, 'lastNode');
  assert.equal(trigger.parameters.formFields.values.length, 10);
  assert.equal(trigger.parameters.path, 'appiness-sales-demo-v1');
  assert.equal(workflow.connections[trigger.name].main[0][0].node, 'Load demo pricing and Supply');
});

function runForm(form) {
  let items = [{ json: form }];
  let current = trigger.name;
  while (workflow.connections[current]) {
    const next = workflow.connections[current].main[0];
    assert.equal(next.length, 1);
    const node = workflow.nodes.find(node => node.name === next[0].node);
    if (node.type === 'n8n-nodes-base.form') {
      assert.equal(node.parameters.operation, 'completion');
      assert.equal(node.parameters.respondWith, 'showText');
      assert.equal(node.parameters.responseText, '={{ $json.html }}');
      return items[0].json;
    }
    assert.equal(node.type, 'n8n-nodes-base.code');
    items = new Function('$input', node.parameters.jsCode)({ all: () => items });
    current = node.name;
  }
  throw Error('Form has no ending');
}

test('serialized workflow processes actual form keys and renders expected base result', () => {
  const result = runForm(submitted);
  assert.equal(result.clientSpending, 5250);
  assert.equal(result.publisherCost, 3675);
  assert.equal(result.grossMargin, 0.3);
  assert.match(result.html, /€5,250\.00/);
  assert.match(result.html, /No proposal is approved or sent/);
});

test('form scenarios render pending, limited and commercial review results', () => {
  for (const [scenario, status] of [
    ['Supply pending', 'PENDING_SUPPLY'], ['Mismatched Supply', 'PENDING_SUPPLY'],
    ['Limited capacity', 'DEMO_REVIEW_REQUIRED'], ['Low margin', 'MARGIN_REVIEW_REQUIRED'],
  ]) {
    const result = runForm({ ...submitted, 'Demo scenario': scenario });
    assert.equal(result.status, status);
    assert.equal(result.approved, false);
    if (scenario === 'Limited capacity') assert.equal(result.installs, 1200);
    if (status === 'PENDING_SUPPLY') {
      assert.equal(result.publisherCost, null);
      assert.match(result.html, /Unknown until Supply confirms/);
    }
  }
});

test('submitted text is escaped and invalid briefs never produce financial results', () => {
  const result = runForm({ ...submitted, 'Advertiser / app': '<script>alert(1)</script>', 'Test budget': -1 });
  assert.equal(result.status, 'NEEDS_INFORMATION');
  assert.equal(result.clientSpending, undefined);
  assert.ok(!result.html.includes('<script>'));
  assert.match(result.html, /&lt;script&gt;/);
});

test('prototype contains no credentials, posting nodes or activation settings', () => {
  assert.equal(workflow.active, undefined);
  for (const node of workflow.nodes) {
    assert.equal(node.credentials, undefined);
    assert.ok(['n8n-nodes-base.formTrigger', 'n8n-nodes-base.code', 'n8n-nodes-base.form', 'n8n-nodes-base.stickyNote'].includes(node.type));
  }
});
