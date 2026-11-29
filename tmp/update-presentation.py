from pathlib import Path
p=Path('prototype/v2/presentation.mjs');s=p.read_text(encoding='utf-8')
s=s.replace("  return `<!doctype html>","""  const jsonBlock = value => `<pre style="white-space:pre-wrap;overflow-wrap:anywhere;padding:16px;background:#f3f5f7;font:13px/1.6 monospace">${escape(JSON.stringify(value,null,2))}</pre>`;
  const handoff = result.bdBrief ? `<h2>Team handoff: ${escape(result.workflowStage)}</h2><p>Dummy reference data only. BD must review both drafts. ${escape(result.supplyReplyStatus)}</p>${list(result.resourceGaps)}<h2>BD brief - version ${escape(result.bdBrief.version)}</h2>${jsonBlock(result.bdBrief)}<h2>Supply forecast brief - publisher-safe draft</h2>${jsonBlock(result.supplyBrief)}<h2>BD decision required</h2><p>Owner: ${escape(result.reviewControl.owner)}. Decision: PENDING. Review, revise or decline with a reason. Decision capture and external sharing are not connected.</p>` : '';
  return `<!doctype html>""")
s=s.replace('<h2>AI proposal cover draft</h2>', '${handoff}<h2>AI proposal cover draft</h2>')
s=s.replace('Publisher capacity limits delivery.', 'Publisher capacity or a market cap limits delivery.')
p.write_text(s,encoding='utf-8')
p=Path('prototype/v2/workflow.test.mjs');s=p.read_text(encoding='utf-8')
s=s.replace("import { seedPricing, seedSupply } from './domain.mjs';", "import { seedPricing, seedSupply } from './domain.mjs';\nimport {demoResources} from './handoff.mjs';")
s=s.replace("name.includes('pricing')?[seedPricing]:[seedSupply,", "name.includes('resources')?demoResources:name.includes('pricing')?[seedPricing]:[seedSupply,")
s=s.replace("assert.equal(out.result.clientSpending,5250);assert.equal(out.result.publisherCost,3675);", "assert.equal(out.result.clientSpending,4375);assert.equal(out.result.publisherCost,3062.5);assert.equal(out.result.bdBrief.version,1);assert.equal(out.result.supplyBrief.leadId,out.result.campaignId);assert.equal(out.result.evidence.length,6);")
s=s.replace('/€5,250\\.00/', '/€4,375\\.00/')
s += """
 test('resource markup is escaped in both rendered draft briefs',()=>{
  const old=demoResources[3].data_json;
  try{demoResources[3].data_json=JSON.stringify({note:'<script>bad()</script>'});const out=run();assert.ok(!out.html.includes('<script>'));assert.match(out.html,/&lt;script&gt;/);}finally{demoResources[3].data_json=old;}
 });
"""
p.write_text(s,encoding='utf-8')
