import test from 'node:test';
import assert from 'node:assert/strict';
import {userMarketCapResource,resolveMarketCap} from './market-caps.mjs';
const source=JSON.parse(userMarketCapResource.data_json);
const brief={market:'Netherlands',adFormat:'Display',durationDays:30};
test('all 20 supplied monthly ranges are retained and NL format selection stays separate',()=>{
 assert.equal(source.ranges.length,20);
 const display=resolveMarketCap(source,brief);
 assert.equal(display.cap.minimum,7500);assert.equal(display.cap.limit,25000);
 const ctv=resolveMarketCap(source,{...brief,adFormat:'CTV'});
 assert.equal(ctv.cap.minimum,5000);assert.equal(ctv.cap.limit,20000);
 assert.equal(userMarketCapResource.demo_only,false);
 assert.equal(userMarketCapResource.status,'user_provided');
});
import {buildHandoff,demoResources} from './handoff.mjs';
import {evaluateCampaign,seedPricing,seedSupply} from './domain.mjs';
import {demoBrief} from '../forecast.mjs';
const now='2026-11-03T12:00:00Z';
const resources=()=>demoResources.map(r=>r.resource_id==='R2'?userMarketCapResource:r);
const evaluated=(overrides={},supply=seedSupply)=>evaluateCampaign({campaignId:'CAP-TEST',brief:{...demoBrief,adFormat:'Display',appUrl:'https://example.invalid/demo',bdOwner:'Demo BD',pdmOwner:'Demo PDM',kpis:'Registration',mmp:'Demo MMP',...overrides},review:{summary:'OK',questions:[],conflicts:[]},now},[seedPricing],supply?[supply]:[]);
test('user supplied DE cap replaces dummy cap, keeps budget forecast and flags below reference minimum',()=>{
 const out=buildHandoff(evaluated(),resources(),now);
 assert.equal(out.bdBrief.volumeForecast.marketCap.limit,80000);
 assert.equal(out.bdBrief.volumeForecast.marketCap.minimum,10000);
 assert.equal(out.installs,3000);assert.equal(out.clientSpending,5250);
 assert.equal(out.marketRangeStatus,'BELOW_REFERENCE_MINIMUM');assert.equal(out.workflowStage,'NEEDS_REVIEW');
 assert.equal(out.evidence.find(e=>e.id==='R2').demoOnly,false);
 assert.equal(out.supplyBrief.adFormat,'Display');
});

test('country aliases match exactly and Sweden never adds the separate Nordics allowance',()=>{
 for(const market of ['DE','Germany',' germany '])assert.equal(resolveMarketCap(source,{...brief,market}).cap.limit,80000);
 assert.equal(resolveMarketCap(source,{...brief,market:'SE'}).cap.limit,20000);
 assert.equal(resolveMarketCap(source,{...brief,market:'Nordics'}).cap.limit,50000);
 assert.equal(resolveMarketCap(source,{...brief,market:'Denmark'}).cap,null);
});
test('unknown formats, wrong periods, duplicates and invalid ranges never fall back',()=>{
 for(const adFormat of [undefined,'','Video','Image','display'])assert.equal(resolveMarketCap(source,{...brief,adFormat}).cap,null);
 for(const durationDays of [15,31,60])assert.equal(resolveMarketCap(source,{...brief,durationDays}).cap,null);
 assert.equal(resolveMarketCap({...source,ranges:[...source.ranges,source.ranges[3]]},brief).cap,null);
 for(const [min,max] of [[30000,25000],[-1,100],['7500',25000],[7500,NaN]]){
  const changed={...source,ranges:source.ranges.map(r=>r.market==='NL'&&r.adFormat==='Display'?{...r,min,max}:r)};
  assert.equal(resolveMarketCap(changed,brief).cap,null);
 }
});
test('maximum constrains affordable delivery and recalculates all financial figures',()=>{
 const out=buildHandoff(evaluated({budget:200000},{...seedSupply,max_installs:200000,max_registrations:30000}),resources(),now);
 assert.equal(out.installs,80000);assert.equal(out.registrations,12000);
 assert.equal(out.clientSpending,140000);assert.equal(out.publisherCost,98000);
 assert.equal(out.grossProfit,42000);assert.equal(out.grossMargin,0.3);assert.equal(out.unspentBudget,60000);
 assert.equal(out.marketRangeStatus,'WITHIN_REFERENCE_RANGE');
});
test('pending Supply retains unknown cost and never promises the minimum',()=>{
 const out=buildHandoff(evaluated({scenario:'Supply pending'},null),resources(),now);
 assert.equal(out.publisherCost,null);assert.equal(out.grossMargin,null);
 assert.equal(out.supplyBrief.requestedInstalls,3000);assert.equal(out.marketRangeStatus,'BELOW_REFERENCE_MINIMUM');
});
test('missing R2 never reuses the retired dummy cap',()=>{
 const out=buildHandoff(evaluated(),resources().filter(r=>r.resource_id!=='R2'),now);
 assert.equal(out.bdBrief.volumeForecast.marketCap,null);assert.equal(out.installs,3000);
 assert.equal(out.marketRangeStatus,'UNAVAILABLE');assert.equal(out.workflowStage,'NEEDS_REVIEW');
});

test('CTV cap information does not authorise reuse of the Display demo financial assumptions',()=>{
 const out=evaluated({adFormat:'CTV'});
 assert.equal(out.status,'PRICING_REVIEW_REQUIRED');assert.equal(out.clientSpending,undefined);
 const handoff=buildHandoff(out,resources(),now);
 assert.equal(handoff.bdBrief.volumeForecast.marketCap.limit,80000);
});
