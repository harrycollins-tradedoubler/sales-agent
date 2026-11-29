export const demoBrief = {
  advertiser: 'DemoShop (fictional)', market: 'Germany', platform: 'Android',
  currency: 'EUR', budget: 5250, durationDays: 30,
  model: 'CPI + registration', tracking: 'Ready', vta: 'No', scenario: 'Supply available',
};

export const demoConfig = {
  id: 'DEMO-RATE-001', market: 'Germany', platform: 'Android', currency: 'EUR',
  model: 'CPI + registration', vta: 'No', durationDays: 30,
  clientCpi: 1, clientCpr: 5, registrationRate: 0.15, minimumMargin: 0.25,
  source: 'Illustrative TCB arithmetic; not approved DemoShop pricing or performance evidence',
  supply: {
    publisher: 'Demo Publisher A (fictional)', status: 'demo_available',
    market: 'Germany', platform: 'Android', currency: 'EUR',
    model: 'CPI + registration', vta: 'No', durationDays: 30,
    cpi: 0.7, cpr: 3.5, maxInstalls: 3500, maxRegistrations: 600,
    source: 'Fictional payout and capacity for prototype only',
  },
};

export function forecast(brief, config) {
  const base = { approved: false, demonstrationOnly: true, brief, assumptions: config };
  const questions = [];
  for (const field of ['advertiser', 'market', 'platform', 'currency', 'model', 'tracking', 'vta']) {
    if (!String(brief[field] ?? '').trim()) questions.push(`Provide ${field}.`);
  }
  if (brief.budget === null || brief.budget === '' || !Number.isFinite(Number(brief.budget)) || Number(brief.budget) <= 0) questions.push('Provide a positive budget.');
  if (!Number.isInteger(Number(brief.durationDays)) || Number(brief.durationDays) <= 0) questions.push('Provide a positive whole campaign duration in days.');
  if (brief.tracking !== 'Ready') questions.push('Confirm tracking readiness before forecasting.');
  if (questions.length) return { ...base, status: 'NEEDS_INFORMATION', questions };
  const scope = ['market', 'platform', 'currency', 'model', 'vta', 'durationDays'];
  if (scope.some(key => String(brief[key]) !== String(config[key]))) {
    return { ...base, status: 'PRICING_REVIEW_REQUIRED', questions: ['No matching demo pricing rule. Review market, platform, currency, model, attribution and period.'] };
  }
  if (![config.clientCpi, config.clientCpr].every(value => Number.isFinite(value) && value >= 0) ||
      !Number.isFinite(config.registrationRate) || config.registrationRate < 0 || config.registrationRate > 1 ||
      config.clientCpi + config.registrationRate * config.clientCpr <= 0 ||
      !Number.isFinite(config.minimumMargin) || config.minimumMargin < 0 || config.minimumMargin > 1) {
    return { ...base, status: 'PRICING_REVIEW_REQUIRED', questions: ['Correct invalid pricing or conversion assumptions.'] };
  }
  const affordableInstalls = Math.floor(brief.budget / (config.clientCpi + config.registrationRate * config.clientCpr));
  const supply = config.supply;
  const supplyMatches = supply && supply.status === 'demo_available' &&
    scope.every(key => String(brief[key]) === String(supply[key])) &&
    [supply.cpi, supply.cpr, supply.maxInstalls, supply.maxRegistrations].every(value => Number.isFinite(value) && value >= 0);
  if (!supplyMatches) return {
    ...base, status: 'PENDING_SUPPLY', affordableInstalls,
    affordableRegistrations: Math.floor(affordableInstalls * config.registrationRate),
    publisherCost: null, grossProfit: null, grossMargin: null,
    supplyRequest: { ...brief, requestedInstalls: affordableInstalls, requestedRegistrations: Math.floor(affordableInstalls * config.registrationRate),
      questions: ['Confirm publisher availability, payable-event conditions, payouts, capacity, reporting period and validity.'] },
  };
  const eventCapacity = config.registrationRate > 0 ? Math.floor(supply.maxRegistrations / config.registrationRate) : Infinity;
  const installs = Math.max(0, Math.min(affordableInstalls, Math.floor(supply.maxInstalls), eventCapacity));
  const registrations = Math.floor(installs * config.registrationRate);
  const money = value => Math.round((value + Number.EPSILON) * 100) / 100;
  const clientSpending = money(installs * config.clientCpi + registrations * config.clientCpr);
  const publisherCost = money(installs * supply.cpi + registrations * supply.cpr);
  const grossProfit = money(clientSpending - publisherCost);
  const grossMargin = clientSpending > 0 ? grossProfit / clientSpending : null;
  const status = installs === 0 ? 'NO_CAPACITY' : grossMargin < config.minimumMargin ? 'MARGIN_REVIEW_REQUIRED' : 'DEMO_REVIEW_REQUIRED';
  return { ...base, status, affordableInstalls, installs, registrations,
    clientSpending, publisherCost, grossProfit, grossMargin,
    unspentBudget: money(Number(brief.budget) - clientSpending), capacityLimited: installs < affordableInstalls };
}
