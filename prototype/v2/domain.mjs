import { forecast, demoConfig } from '../forecast.mjs';

export const seedPricing = {
  rule_id: 'DEMO-V2-PRICE-001', market: 'Germany', platform: 'Android', currency: 'EUR',
  model: 'CPI + registration', vta: 'No', duration_days: 30, status: 'demo_only',
  client_cpi: 1, client_cpr: 5, registration_rate: 0.15, minimum_margin: 0.25,
  valid_from: '2026-10-29T00:00:00Z', valid_until: '2026-12-31T23:59:59Z',
  source: demoConfig.source,
};
export const seedSupply = {
  estimate_id: 'DEMO-V2-SUPPLY-001', market: 'Germany', platform: 'Android', currency: 'EUR',
  model: 'CPI + registration', vta: 'No', duration_days: 30, status: 'demo_available',
  scenario: 'Supply available', publisher: 'Demo Publisher A (fictional)',
  publisher_cpi: 0.7, publisher_cpr: 3.5, max_installs: 3500, max_registrations: 600,
  valid_from: '2026-10-29T00:00:00Z', valid_until: '2026-12-31T23:59:59Z',
  source: 'Fictional publisher payouts and capacity. Not real Supply confirmation.',
};

export function evaluateCampaign(context, pricingRows, supplyRows) {
  const { brief } = context;
  const base = { campaignId: context.campaignId, brief, review: context.review,
    approved: false, demonstrationOnly: true, assumptions: {} };
  if(brief.sourceKind==='client_form_import')return {...base,status:'NEEDS_INFORMATION',questions:[...(brief.intakeQuestions||[]),'Imported client intake requires confirmed scope and approved commercial sources before forecasting.']};
  const validation = forecast(brief, {});
  if (validation.status === 'NEEDS_INFORMATION') return { ...validation, ...base, status: 'NEEDS_INFORMATION', questions: validation.questions };
  const review = context.review;
  if (!review || typeof review.summary !== 'string' || !Array.isArray(review.questions) || !Array.isArray(review.conflicts) ||
      ![...review.questions, ...review.conflicts].every(item => typeof item === 'string')) {
    return { ...base, status: 'AI_REVIEW_REQUIRED', questions: ['AI brief review was unavailable or malformed. Retry or ask a person to review the brief.'] };
  }
  if (review.questions.length || review.conflicts.length) return { ...base, status: 'NEEDS_INFORMATION', questions: [...review.questions, ...review.conflicts] };
  if(brief.adFormat && brief.adFormat!=='Display')return {...base,status:'PRICING_REVIEW_REQUIRED',questions:['The existing fictional CPI/registration pricing and Supply assumptions support the Display demo only. Review CTV-specific rates and Supply before calculating.']};
  const scope = row => row.market === brief.market && row.platform === brief.platform && row.currency === brief.currency &&
    row.model === brief.model && row.vta === brief.vta && row.duration_days === Number(brief.durationDays);
  const current = row => Number.isFinite(Date.parse(context.now)) && Date.parse(row.valid_from) <= Date.parse(context.now) && Date.parse(row.valid_until) >= Date.parse(context.now);
  const prices = pricingRows.filter(row => scope(row) && current(row) && row.status === 'demo_only');
  if (prices.length !== 1) return { ...base, status: 'PRICING_REVIEW_REQUIRED', questions: ['No unique, valid demo pricing rule matches the campaign. Commercial review required.'] };
  const price = prices[0];
  const supplies = supplyRows.filter(row => scope(row) && current(row) && row.status === 'demo_available' && row.scenario === brief.scenario);
  const supply = supplies.length === 1 ? supplies[0] : null;
  const config = {
    id: price.rule_id, market: price.market, platform: price.platform, currency: price.currency,
    model: price.model, vta: price.vta, durationDays: price.duration_days,
    clientCpi: price.client_cpi, clientCpr: price.client_cpr,
    registrationRate: price.registration_rate, minimumMargin: price.minimum_margin, source: price.source,
    supply: supply ? {
      publisher: supply.publisher, status: supply.status, market: supply.market, platform: supply.platform,
      currency: supply.currency, model: supply.model, vta: supply.vta, durationDays: supply.duration_days,
      cpi: supply.publisher_cpi, cpr: supply.publisher_cpr, maxInstalls: supply.max_installs,
      maxRegistrations: supply.max_registrations, source: supply.source,
    } : null,
  };
  const result = forecast(brief, config);
  return { ...result, campaignId: context.campaignId, review: context.review,
    ruleId: price.rule_id, estimateId: supply?.estimate_id || null,
    status: result.status === 'DEMO_REVIEW_REQUIRED' ? 'READY_FOR_HUMAN_REVIEW' : result.status };
}
