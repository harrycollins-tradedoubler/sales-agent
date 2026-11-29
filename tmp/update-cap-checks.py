from pathlib import Path
p=Path('prototype/v2/handoff.test.mjs');s=p.read_text(encoding='utf-8')
s=s.replace("...demoBrief,appUrl:","...demoBrief,adFormat:'Display',appUrl:")
s=s.replace('and a correctly capped forecast','and the user-provided market range')
s=s.replace('out.installs,2500','out.installs,3000').replace('out.registrations,375','out.registrations,450').replace('out.clientSpending,4375','out.clientSpending,5250').replace('out.publisherCost,3062.5','out.publisherCost,3675')
s=s.replace("out.workflowStage,'BRIEF_READY_FOR_BD_REVIEW'", "out.workflowStage,'NEEDS_REVIEW'")
s=s.replace('r=>r.demoOnly&&r.version&&r.retrievedAt&&r.sourceLocation','r=>r.version&&r.retrievedAt&&r.sourceLocation')
s=s.replace("JSON.stringify({kind:'volume',unit:'installs',limit:0,periodDays:30})", "JSON.stringify({...JSON.parse(r.data_json),ranges:JSON.parse(r.data_json).ranges.map(row=>row.market==='DE'&&row.adFormat==='Display'?{...row,min:0,max:0}:row)})")
s=s.replace('out.supplyBrief.requestedInstalls,2500','out.supplyBrief.requestedInstalls,3000').replace('out.supplyBrief.requestedRegistrations,375','out.supplyBrief.requestedRegistrations,450')
p.write_text(s,encoding='utf-8')
p=Path('prototype/v2/workflow.test.mjs');s=p.read_text(encoding='utf-8').replace('out.result.clientSpending,4375','out.result.clientSpending,5250').replace('out.result.publisherCost,3062.5','out.result.publisherCost,3675').replace('/€4,375\\.00/','/€5,250\\.00/')
s+='''
 test('serialized intake normalizes country codes and keeps the submitted format',()=>{
  const out=run({'Market':'DE','Ad format':'Display'});
  assert.equal(out.result.brief.market,'Germany');assert.equal(out.result.bdBrief.volumeForecast.marketCap.limit,80000);
  assert.equal(out.result.marketRangeStatus,'BELOW_REFERENCE_MINIMUM');
  assert.equal(out.result.evidence.find(e=>e.id==='R2').demoOnly,false);
  const ctv=run({'Ad format':'CTV'});assert.equal(ctv.result.status,'PRICING_REVIEW_REQUIRED');assert.equal(ctv.result.supplyBrief.adFormat,'CTV');
 });
'''
p.write_text(s,encoding='utf-8')
p=Path('prototype/v2/presentation.mjs');s=p.read_text(encoding='utf-8')
s=s.replace('Dummy reference data only. BD must review both drafts.', 'R2 market caps were supplied by the user; other reference data and financial assumptions remain fictional. BD must review both drafts.')
s=s.replace('Delivery is unconfirmed; all data is fictional.', 'Delivery is unconfirmed; pricing and Supply data remain fictional.')
s=s.replace("<h3>Evidence and gaps</h3>", "${bd.volumeForecast.marketCap?`<p><strong>Monthly install reference:</strong> ${escape(bd.volumeForecast.marketCap.market)} / ${escape(bd.volumeForecast.marketCap.adFormat)}: ${escape(bd.volumeForecast.marketCap.minimum)} to ${escape(bd.volumeForecast.marketCap.limit)}. ${escape(result.marketRangeStatus)}. Minimum is a reference range, not guaranteed delivery.</p><p>${escape(bd.volumeForecast.marketCap.periodNote)}</p>`:''}<h3>Evidence and gaps</h3>")
s=s.replace('platform:supply.appDetails.platform,geo:', 'platform:supply.appDetails.platform,adFormat:supply.adFormat,monthlyMarketRange:supply.marketRange,geo:')
p.write_text(s,encoding='utf-8')
p=Path('prototype/v2/save-to-n8n.mjs');s=p.read_text(encoding='utf-8').replace("new URL('./before-team-handoff.json',import.meta.url)","new URL(process.argv[2]||'./before-team-handoff.json',import.meta.url)").replace('Workflow changed since team-handoff backup; inspect before saving','Workflow changed since the selected backup; inspect before saving');p.write_text(s,encoding='utf-8')
