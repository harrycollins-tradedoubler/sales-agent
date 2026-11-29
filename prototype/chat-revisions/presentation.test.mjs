import test from 'node:test';
import assert from 'node:assert/strict';
import {presentCampaignReply} from './presentation.mjs';
test('imported brief presentation is professional and retains unknown commercial information',()=>{
 const raw='FORM-027 · May · v1\nTest budget: 10000 (currency unconfirmed); period: unconfirmed days.\nForecast, publisher cost and margin: unknown. Approved pricing and matching Supply are required.\nImported client brief · test revisions only · no approved financial forecast. Original form unchanged.';
 const reply=presentCampaignReply(raw,{sourceKind:'client_form_import'});
 assert.ok(!/demo|prototype|test revisions|test budget/i.test(reply));
 assert.match(reply,/currency unconfirmed/);assert.match(reply,/margin: unknown/);assert.match(reply,/FORM-027/);
});
test('assumption-based figures lose repeated demo boilerplate but keep a concise scenario status',()=>{
 const raw='Created CHAT-002 · v1\nBurger King Deutschland [DEMO COPY] · DEMO copy of FORM-031 · Germany\nStatus: DEMO_REVIEW_REQUIRED.\nGross profit €1,050.00.\nDEMO ONLY — fictional commercial assumptions; no real Supply confirmation or approval.\nThe new scenario uses fictional EUR CPI + registration assumptions. These are not the source advertiser’s agreed prices, model or Supply.';
 const reply=presentCampaignReply(raw,{sourceKind:'fictional_demo_copy'});
 assert.ok(!/demo|prototype/i.test(reply));assert.match(reply,/Scenario.*unapproved assumptions/i);assert.match(reply,/1,050/);assert.match(reply,/FORM-031/);
});
