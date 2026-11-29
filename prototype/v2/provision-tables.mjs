import fs from 'node:fs';
import assert from 'node:assert/strict';
import { request, host } from 'file:///C:/Users/harcol/Workflows/Jira%20Automation/scripts/lib/v34j-n8n-api.mjs';
import { seedPricing, seedSupply } from './domain.mjs';

assert.equal(new URL(host).origin, 'https://coe-n8n.coe-untrust-eu-de.prod.tddrift.net');
const projectId = 'IqHIsdVXEkPdOvJ4';
const columnsFor = row => Object.entries(row).map(([name, value]) => ({ name, type: typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : 'string' }));
const specs = {
  pricing: { name: 'appiness_demo_v2_pricing', key: 'rule_id', rows: [seedPricing], columns: columnsFor(seedPricing) },
  supply: { name: 'appiness_demo_v2_supply', key: 'estimate_id', rows: [
    seedSupply,
    { ...seedSupply, estimate_id: 'DEMO-V2-SUPPLY-LIMIT', scenario: 'Limited capacity', max_installs: 1200 },
    { ...seedSupply, estimate_id: 'DEMO-V2-SUPPLY-LOW', scenario: 'Low margin', publisher_cpi: 2 },
  ], columns: columnsFor(seedSupply) },
  campaigns: { name: 'appiness_demo_v2_campaigns', key: 'campaign_id', rows: [], columns: columnsFor({
    campaign_id: '', advertiser: '', status: '', draft_status: '', demo_only: true, payload_json: '', last_updated: '',
  }) },
};
const listed = request('data-tables?limit=100');
assert.equal(listed.nextCursor ?? null, null);
const tables = {};
for (const [name, spec] of Object.entries(specs)) {
  let table = listed.data.find(item => item.name === spec.name && item.projectId === projectId);
  if (!table) table = request('data-tables', { method: 'POST', body: { name: spec.name, projectId, columns: spec.columns } });
  if (!table.columns) table = request('data-tables/' + table.id);
  for (const column of spec.columns) assert.equal(table.columns.find(item => item.name === column.name)?.type, column.type);
  const stored = request('data-tables/' + table.id + '/rows?limit=100');
  for (const row of spec.rows) {
    const existing = stored.data.find(item => item[spec.key] === row[spec.key]);
    if (existing) {
      // Never overwrite table edits made by the user when rerunning setup.
      console.log('Preserved existing seed ' + row[spec.key]);
      continue;
    }
    request('data-tables/' + table.id + '/rows/upsert', { method: 'POST', body: {
      filter: { type: 'and', filters: [{ columnName: spec.key, condition: 'eq', value: row[spec.key] }] },
      data: row, returnData: true,
    } });
  }
  tables[name] = { id: table.id, name: spec.name, projectId, columns: spec.columns };
  fs.writeFileSync(new URL('./tables.json', import.meta.url), JSON.stringify(tables, null, 2));
}
console.log(JSON.stringify(Object.fromEntries(Object.entries(tables).map(([name, table]) => [name, { id: table.id, name: table.name }]))));
