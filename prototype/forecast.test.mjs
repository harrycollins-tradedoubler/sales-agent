import test from 'node:test';
import assert from 'node:assert/strict';
import { forecast, demoBrief, demoConfig } from './forecast.mjs';

test('CPI plus registration calculates client spending, publisher cost and gross margin', () => {
  const result = forecast(demoBrief, demoConfig);
  assert.equal(result.installs, 3000);
  assert.equal(result.registrations, 450);
  assert.equal(result.clientSpending, 5250);
  assert.equal(result.publisherCost, 3675);
  assert.equal(result.grossProfit, 1575);
  assert.equal(result.grossMargin, 0.3);
  assert.equal(result.approved, false);
  assert.equal(result.status, 'DEMO_REVIEW_REQUIRED');
});

test('missing or invalid inputs produce questions without a forecast', () => {
  for (const budget of ['', null, 0, -10, 'abc', Infinity]) {
    const result = forecast({ ...demoBrief, advertiser: '', budget }, demoConfig);
    assert.equal(result.status, 'NEEDS_INFORMATION');
    assert.ok(result.questions.length >= 2);
    assert.equal(result.installs, undefined);
  }
  assert.equal(forecast({ ...demoBrief, currency: 'USD' }, demoConfig).status, 'PRICING_REVIEW_REQUIRED');
  assert.equal(forecast({ ...demoBrief, tracking: 'Not ready' }, demoConfig).status, 'NEEDS_INFORMATION');
});

test('pending or mismatched Supply leaves costs unknown and requests confirmation', () => {
  for (const supply of [null, { ...demoConfig.supply, status: 'pending' }, { ...demoConfig.supply, vta: 'Yes' }]) {
    const result = forecast(demoBrief, { ...demoConfig, supply });
    assert.equal(result.status, 'PENDING_SUPPLY');
    assert.equal(result.affordableInstalls, 3000);
    assert.equal(result.publisherCost, null);
    assert.equal(result.grossMargin, null);
    assert.ok(result.supplyRequest);
  }
});

test('capacity limits reduce delivery and expose unspent budget', () => {
  const result = forecast(demoBrief, { ...demoConfig, supply: { ...demoConfig.supply, maxInstalls: 1200 } });
  assert.equal(result.installs, 1200);
  assert.equal(result.registrations, 180);
  assert.equal(result.clientSpending, 2100);
  assert.equal(result.publisherCost, 1470);
  assert.equal(result.unspentBudget, 3150);
  assert.equal(result.capacityLimited, true);
  const eventLimit = forecast(demoBrief, { ...demoConfig, supply: { ...demoConfig.supply, maxRegistrations: 150 } });
  assert.equal(eventLimit.registrations, 150);
});

test('unprofitable terms require commercial review and zero capacity stays zero', () => {
  const result = forecast(demoBrief, { ...demoConfig, supply: { ...demoConfig.supply, cpi: 2 } });
  assert.equal(result.status, 'MARGIN_REVIEW_REQUIRED');
  assert.ok(result.grossProfit < 0);
  const zero = forecast(demoBrief, { ...demoConfig, supply: { ...demoConfig.supply, maxInstalls: 0 } });
  assert.equal(zero.installs, 0);
  assert.equal(zero.grossMargin, null);
  assert.equal(zero.status, 'NO_CAPACITY');
});
