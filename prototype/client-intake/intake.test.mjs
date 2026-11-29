import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseFormExport,normaliseLead} from './intake.mjs';
const input=fs.readFileSync(new URL('./form-export.txt',import.meta.url),'utf8');
test('all 40 records and 26 columns survive quoted multiline headers and Unicode',()=>{
 const parsed=parseFormExport(input);
 assert.equal(parsed.headers.length,26);assert.equal(parsed.rows.length,40);
 const leads=parsed.rows.map(row=>normaliseLead(row,parsed.headers,'2026-11-03T12:00:00Z'));
 assert.equal(new Set(leads.map(r=>r.lead_id)).size,40);
 assert.equal(leads[26].app_name,'May');assert.equal(leads[39].app_name,'BBVA');
 assert.match(JSON.parse(leads[26].payload_json).raw.answers['Add comments, if any:'],/VTA to be confirmed/);
 assert.equal(JSON.parse(leads[26].payload_json).normalised.testBudget.amount,10000);
});
const parsed=parseFormExport(input);
const leads=parsed.rows.map(row=>normaliseLead(row,parsed.headers,'2026-11-03T12:00:00Z'));
const payload=id=>JSON.parse(leads.find(r=>r.submission_id===String(id)).payload_json);
test('Sales Market never becomes the target country and store locale does not fill missing geography',()=>{
 assert.equal(payload(7).normalised.salesMarket,'ES');assert.deepEqual(payload(7).normalised.targetMarkets,['Brazil']);
 assert.deepEqual(payload(32).normalised.targetMarkets,[]);
 assert.ok(payload(32).issues.includes('TARGET_GEOGRAPHY_MISSING'));
 assert.deepEqual(payload(14).normalised.targetMarkets,['France','Germany','Italy','United Kingdom']);
});
test('ranges, scenarios and per-market budgets stay unresolved; explicit currency is separate',()=>{
 assert.equal(payload(17).normalised.testBudget.amount,null);
 assert.equal(payload(19).normalised.testBudget.amount,null);
 assert.equal(payload(23).normalised.testBudget.amount,null);
 assert.equal(payload(23).normalised.testBudget.basis,'per_market');
 assert.equal(payload(27).normalised.testBudget.currency,null);
 assert.equal(payload(18).normalised.testBudget.amount,5000);
 assert.equal(payload(18).normalised.testBudget.currency,'EUR');
});
test('client rates and historical proposal-sent values never imply approved prices or offers',()=>{
 assert.equal(payload(26).normalised.proposalSentReported,true);
 assert.equal(payload(26).normalised.proposalApproved,false);
 assert.equal(payload(35).normalised.clientRates.cpaRaw,'15% CPA');
 assert.equal(payload(34).normalised.clientRates.cpiRaw,'0');
 assert.equal(payload(34).normalised.clientRates.approved,false);
 assert.equal(payload(37).normalised.appName,null);
});
test('contradictions, APK journeys, tracking readiness and wrong store links remain visible',()=>{
 assert.ok(payload(27).issues.includes('VTA_CONFLICT_REVIEW'));
 assert.ok(payload(27).issues.includes('BUDGET_CONFLICT_REVIEW'));
 assert.ok(payload(38).issues.includes('MMP_NOT_READY_OR_CONFLICT'));
 assert.equal(payload(38).normalised.trackingReady,null);
 assert.ok(payload(28).issues.includes('OUT_OF_STORE_JOURNEY_REVIEW'));
 assert.ok(payload(30).issues.includes('IOS_LINK_IS_ANDROID_STORE'));
});
test('malformed rows and duplicate source IDs block the import before writing',()=>{
 assert.throws(()=>parseFormExport(input+'\n'+input.split('\n')[2]));
 assert.throws(()=>parseFormExport(input+'\n999\tshort row'));
 const again=normaliseLead(parsed.rows[26],parsed.headers,'2026-11-04T00:00:00Z');
 assert.equal(again.lead_id,leads[26].lead_id);assert.equal(again.source_fingerprint,leads[26].source_fingerprint);
});
