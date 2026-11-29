import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateCampaign, seedPricing, seedSupply } from './domain.mjs';
import { demoBrief } from '../forecast.mjs';

const context = { campaignId: 'DEMO-TEST', brief: { ...demoBrief, notes: 'Android registrations in Germany. No VTA.' },
  review: { summary: 'Clear demo brief.', questions: [], conflicts: [] }, now: '2026-10-29T12:00:00Z' };

test('matching demo table records reproduce forecast and retain source identifiers', () => {
  const result = evaluateCampaign(context, [seedPricing], [seedSupply]);
  assert.equal(result.clientSpending, 5250);
  assert.equal(result.publisherCost, 3675);
  assert.equal(result.status, 'READY_FOR_HUMAN_REVIEW');
  assert.equal(result.approved, false);
  assert.equal(result.ruleId, seedPricing.rule_id);
  assert.equal(result.estimateId, seedSupply.estimate_id);
});

test('unreviewed AI output and clarification questions stop the forecast', () => {
  assert.equal(evaluateCampaign({ ...context, review: null }, [seedPricing], [seedSupply]).status, 'AI_REVIEW_REQUIRED');
  const result = evaluateCampaign({ ...context, review: { summary: 'Conflicting attribution', questions: ['Is VTA allowed?'], conflicts: ['Notes allow VTA; form says No.'] } }, [seedPricing], [seedSupply]);
  assert.equal(result.status, 'NEEDS_INFORMATION');
  assert.equal(result.clientSpending, undefined);
});

test('rules are selected by exact scope and validity, never by first row', () => {
  const wrong = { ...seedPricing, rule_id: 'WRONG', currency: 'USD' };
  assert.equal(evaluateCampaign(context, [wrong, seedPricing], [seedSupply]).ruleId, seedPricing.rule_id);
  for (const prices of [[], [wrong], [{ ...seedPricing, valid_until: '2020-01-01' }], [seedPricing, { ...seedPricing, rule_id: 'AMBIGUOUS' }]]) {
    assert.equal(evaluateCampaign(context, prices, [seedSupply]).status, 'PRICING_REVIEW_REQUIRED');
  }
});

test('expired, absent, mismatched or ambiguous Supply stays pending with unknown margin', () => {
  for (const supplies of [[], [{ ...seedSupply, vta: 'Yes' }], [{ ...seedSupply, valid_until: '2020-01-01' }], [seedSupply, { ...seedSupply, estimate_id: 'SECOND' }]]) {
    const result = evaluateCampaign(context, [seedPricing], supplies);
    assert.equal(result.status, 'PENDING_SUPPLY');
    assert.equal(result.publisherCost, null);
    assert.equal(result.grossMargin, null);
    assert.ok(result.supplyRequest);
  }
});
