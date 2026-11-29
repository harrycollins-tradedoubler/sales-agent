import { writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { forecast, demoBrief, demoConfig } from './forecast.mjs';

export function renderResult(result) {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
  const money = value => value === null || value === undefined ? 'Awaiting Supply' : new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR' }).format(value);
  const labels = {
    NEEDS_INFORMATION: 'More information needed', PRICING_REVIEW_REQUIRED: 'Pricing review required',
    PENDING_SUPPLY: 'Provisional estimate — pending Supply', NO_CAPACITY: 'No publisher capacity in this scenario',
    MARGIN_REVIEW_REQUIRED: 'Commercial review required', DEMO_REVIEW_REQUIRED: 'Demo forecast — human review required',
  };
  const row = (label, value) => `<tr><td style="padding:10px;border-bottom:1px solid #ddd">${escape(label)}</td><td style="padding:10px;border-bottom:1px solid #ddd;text-align:right">${escape(value)}</td></tr>`;
  const questions = result.questions || result.supplyRequest?.questions || [];
  const hasForecast = result.installs !== undefined;
  const summary = hasForecast ? [
    row('Estimated installs', result.installs), row('Estimated completed registrations', result.registrations),
    row('Estimated client spending', money(result.clientSpending)), row('Estimated publisher payments', money(result.publisherCost)),
    row('Gross profit before other costs', money(result.grossProfit)),
    row('Gross margin before other costs', result.grossMargin === null ? 'Not available' : `${(result.grossMargin * 100).toFixed(1)}%`),
    row('Unspent budget', money(result.unspentBudget)),
  ].join('') : result.affordableInstalls !== undefined ? [
    row('Budget-based installs, delivery unconfirmed', result.affordableInstalls),
    row('Registrations at assumed conversion rate', result.affordableRegistrations),
    row('Publisher cost and margin', 'Unknown until Supply confirms'),
  ].join('') : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Appiness demo forecast</title></head><body style="margin:0;background:#f3f5f7;color:#17212b;font:16px/1.6 system-ui,sans-serif"><main style="max-width:760px;margin:40px auto;padding:32px;background:white;border-radius:12px"><p style="color:#8a4300;font-weight:bold">APPINESS · FICTIONAL DEMONSTRATION</p><h1>${escape(labels[result.status] || result.status)}</h1><p>${escape(result.brief.advertiser)} · ${escape(result.brief.market)} · ${escape(result.brief.platform)} · ${escape(result.brief.durationDays)} days</p><p>Requested budget: ${escape(result.brief.budget)} ${escape(result.brief.currency)}. Model: CPI + completed registration. Both events are billable.</p><table style="width:100%;border-collapse:collapse">${summary}</table>${result.capacityLimited ? '<p><strong>Publisher capacity limits delivery. The remaining budget is not forecast to be spent.</strong></p>' : ''}${questions.length ? `<h2>Next action</h2><ul>${questions.map(question => `<li>${escape(question)}</li>`).join('')}</ul>` : ''}<h2>Demonstration assumptions</h2><p>Client CPI €${escape(result.assumptions.clientCpi)}; client registration price €${escape(result.assumptions.clientCpr)}; install-to-registration rate ${escape(result.assumptions.registrationRate * 100)}%.</p><p>Supply fixture: ${escape(result.assumptions.supply?.source || 'No Supply record')}. Payouts and capacity are fictional, with identical client/publisher event definitions assumed for this example.</p><p>Pricing and conversion: ${escape(result.assumptions.source)}.</p><p>Arithmetic: installs × CPI + registrations × registration price. Registrations are rounded down. Forecast capacity applies only to the same market, platform, attribution and 30-day period.</p><hr><p><strong>No proposal is approved or sent by this prototype.</strong> Human approval, real pricing, current Supply confirmation, tracking verification and other costs must be established before commercial use. Demo gross-margin review threshold: ${escape(result.assumptions.minimumMargin * 100)}%, not an approved Appiness policy.</p></main></body></html>`;
}

const field = (label, type, value, options) => ({ fieldLabel: label, fieldType: type, requiredField: true,
  ...(value !== undefined ? { defaultValue: String(value) } : {}),
  ...(options ? { fieldOptions: { values: options.map(option => ({ option })) } } : {}) });
const intakeFields = [
  field('Advertiser / app', 'text', demoBrief.advertiser), field('Market', 'text', 'Germany'),
  field('Platform', 'dropdown', 'Android', ['Android', 'iOS']), field('Currency', 'dropdown', 'EUR', ['EUR', 'USD', 'GBP']),
  field('Test budget', 'number', 5250), field('Campaign duration (days)', 'number', 30),
  field('Commercial model', 'dropdown', 'CPI + registration', ['CPI + registration']),
  field('Tracking readiness', 'dropdown', 'Ready', ['Ready', 'Not ready', 'Unknown']),
  field('VTA permitted', 'dropdown', 'No', ['No', 'Yes', 'Unknown']),
  field('Demo scenario', 'dropdown', 'Supply available', ['Supply available', 'Supply pending', 'Limited capacity', 'Low margin', 'Mismatched Supply']),
];

const configCode = `// Demo fixtures only. Replace this node with approved data-table lookups after the meeting.
const assumptions = ${JSON.stringify(demoConfig, null, 2)};
return $input.all().map(item => {
  const form = item.json;
  const brief = { advertiser: form['Advertiser / app'], market: form.Market, platform: form.Platform,
    currency: form.Currency, budget: form['Test budget'], durationDays: form['Campaign duration (days)'],
    model: form['Commercial model'], tracking: form['Tracking readiness'], vta: form['VTA permitted'], scenario: form['Demo scenario'] };
  const config = JSON.parse(JSON.stringify(assumptions));
  if (brief.scenario === 'Supply pending') config.supply = null;
  else if (brief.scenario === 'Limited capacity') config.supply.maxInstalls = 1200;
  else if (brief.scenario === 'Low margin') config.supply.cpi = 2;
  else if (brief.scenario === 'Mismatched Supply') config.supply.vta = 'Yes';
  return { json: { brief, config } };
});`;
const codeNode = (name, jsCode, x) => ({ id: randomUUID(), name, type: 'n8n-nodes-base.code', typeVersion: 2,
  position: [x, 300], parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode } });
const nodes = [
  // n8n 2.20.6 supports Form Trigger through 2.5. The installed schema catalogue also lists 2.6, which this server cannot load.
  { id: randomUUID(), name: 'Sales submits demo brief', type: 'n8n-nodes-base.formTrigger', typeVersion: 2.5,
    position: [0, 300], webhookId: randomUUID(), parameters: { path: 'appiness-sales-demo-v1',
      formTitle: 'Appiness Sales Copilot — demo brief',
      formDescription: 'Fictional DemoShop campaign. CPI + registration only. Pricing, conversion and Supply figures are illustrative. The Demo scenario field is a presentation control, not a real Sales input.',
      formFields: { values: intakeFields }, responseMode: 'lastNode', options: {} } },
  codeNode('Load demo pricing and Supply', configCode, 300),
  codeNode('Validate and calculate forecast', `${forecast.toString()}\nreturn $input.all().map(item => ({ json: forecast(item.json.brief, item.json.config) }));`, 600),
  codeNode('Prepare review summary', `${renderResult.toString()}\nreturn $input.all().map(item => ({ json: { ...item.json, html: renderResult(item.json) } }));`, 900),
  { id: randomUUID(), name: 'Display demo result', type: 'n8n-nodes-base.form', typeVersion: 2.5,
    position: [1200, 300], webhookId: randomUUID(), parameters: { operation: 'completion', respondWith: 'showText',
      responseText: '={{ $json.html }}' } },
  { id: randomUUID(), name: 'Prototype scope and next steps', type: 'n8n-nodes-base.stickyNote', typeVersion: 1, position: [0, -80],
    parameters: { width: 1400, height: 280, color: 5, content: '## Appiness Sales Copilot — Amsterdam prototype\nFictional DemoShop · Germany · Android · EUR · 30 days · no VTA · CPI + registration.\n\n**Test:** Execute the form trigger, submit its Test URL, then inspect the result. Try Supply available, Supply pending, Limited capacity, Low margin and Mismatched Supply.\n\n**Expected base:** 3,000 installs + 450 registrations; €5,250 client spend; €3,675 publisher cost; €1,575 gross profit; 30% gross margin before other costs.\n\n**Meeting decisions:** approved pricing, commercial model selection, conversion evidence, Supply validity, event validation, margin policy and approval owner. Replace demo fixtures with approved Data Tables after these decisions. This workflow does not contact publishers, send offers, use AI, or persist campaign records.' } },
];
const connections = {};
for (let index = 0; index < 4; index++) connections[nodes[index].name] = { main: [[{ node: nodes[index + 1].name, type: 'main', index: 0 }]] };
export const workflow = { name: 'Appiness Sales Copilot — CPI + Registration Demo v1', nodes, connections,
  settings: { executionOrder: 'v1', timezone: 'Europe/London', saveManualExecutions: true } };

await writeFile(new URL('./appiness-sales-demo.workflow.json', import.meta.url), JSON.stringify(workflow, null, 2) + '\n');
await writeFile(new URL('./demo-result.html', import.meta.url), renderResult(forecast(demoBrief, demoConfig)));
console.log('Built n8n workflow and local result preview.');
