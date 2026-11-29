import {processTurn} from '../chat-revisions/conversation.mjs';

export function formReviewFigures(){
 return {status:'INTAKE_REVIEW_ONLY',approved:false,demonstrationOnly:false,testRevisionOnly:true,forecastApproved:false,installs:null,registrations:null,clientSpending:null,publisherCost:null,grossProfit:null,grossMargin:null,unspentBudget:null};
}

export function makeFormCampaigns(rows,tableId,now){
 const ids=new Set();return [...rows].sort((a,b)=>Number(a.submission_id)-Number(b.submission_id)).map(row=>{
  const submissionId=String(row.submission_id);if(!/^\d+$/.test(submissionId)||ids.has(submissionId))throw Error('Invalid or duplicate source submission');ids.add(submissionId);
  const p=JSON.parse(row.payload_json),n=p.normalised;
  if(!n||!Array.isArray(n.targetMarkets)||!n.testBudget||!Array.isArray(n.billableEvents))throw Error('Unsupported intake payload');
  const id='FORM-'+submissionId.padStart(3,'0');
  const brief={advertiser:n.appName||'(app name missing)',campaignName:'Form submission '+submissionId,market:n.targetMarkets.length===1?n.targetMarkets[0]:'',targetMarkets:n.targetMarkets,
   budget:n.testBudget.amount??null,currency:n.testBudget.currency||'',durationDays:null,platform:'',model:n.billableEvents.join(' + '),tracking:'Unconfirmed',vta:n.vta||'Unknown',
   clientCpi:null,clientCpr:null,registrationRate:null,publisherCpi:null,publisherCpr:null,maxInstalls:null,maxRegistrations:null,supplyStatus:'pending',
   sourceKind:'client_form_import',sourceSubmissionId:submissionId,sourceLeadId:row.lead_id,budgetRaw:n.testBudget.raw,projectionRaw:n.projectionRaw||'',billableEvents:n.billableEvents,mmp:n.mmp||'',intakeIssues:p.issues||[]};
  return {id,source:{kind:'client_form_import',tableId,leadId:row.lead_id,submissionId,fingerprint:row.source_fingerprint},revisions:[{version:1,brief,figures:formReviewFigures(),at:now,note:'Imported source form snapshot; no approved commercial assumptions',changes:{}}]};
 });
}

export function mergeFormCampaigns(input,campaigns){
 const state=input?JSON.parse(JSON.stringify(input)):{campaigns:[],activeId:null,draft:null,pending:null,sequence:1};
 if(new Set(state.campaigns.map(c=>c.id)).size!==state.campaigns.length)throw Error('Duplicate existing campaign IDs');
 for(const campaign of campaigns){
  const existing=state.campaigns.find(c=>c.id===campaign.id);
  if(existing){if(existing.source?.leadId!==campaign.source.leadId||existing.source?.fingerprint!==campaign.source.fingerprint)throw Error('Source identity changed; review '+campaign.id+' before replacing any versions');}
  else state.campaigns.push(JSON.parse(JSON.stringify(campaign)));
 }
 return state;
}

export function processCampaignTurn(input,intent,message,now=new Date().toISOString()){
 const state=input?JSON.parse(JSON.stringify(input)):{campaigns:[],activeId:null,draft:null,pending:null,sequence:1};
 const finish=output=>({state,output:output+'\n\nImported client brief · test revisions only · no approved financial forecast. Original form unchanged.'});
 const resolve=selector=>{
  if(!selector)return state.campaigns.filter(c=>c.id===state.activeId);
  const q=String(selector).toLowerCase().trim();return state.campaigns.filter(c=>[c.id,c.revisions.at(-1).brief.advertiser,c.revisions.at(-1).brief.campaignName,c.revisions.at(-1).brief.market].some(v=>String(v).toLowerCase()===q));
 };
 const summary=c=>{const r=c.revisions.at(-1),b=r.brief;return `${c.id} · ${b.advertiser} · v${r.version}\nGEO: ${b.market||'unconfirmed / multiple markets'}${!b.market&&b.projectionRaw?' (source: '+b.projectionRaw.slice(0,300)+')':''}.\nTest budget: ${b.budget==null?'unconfirmed':b.budget} ${b.currency||'(currency unconfirmed)'}; period: ${b.durationDays??'unconfirmed'} days.\nBilled events: ${b.model||'unconfirmed'}; platform: ${b.platform||'unconfirmed'}; tracking: ${b.tracking}; VTA: ${b.vta}.\nForecast, publisher cost and margin: unknown. Approved pricing and matching Supply are required.\nSource form submission: ${c.source.submissionId}.`;};
 const delegate=(s=state,i=intent)=>{
  const out=processTurn(s,i,message,now);
  if(out.state._demoDraftSourceId&&!out.state.draft){
   for(const c of out.state.campaigns.filter(c=>!state.campaigns.some(old=>old.id===c.id)))c.source={kind:'fictional_demo_copy',parentFormCampaignId:out.state._demoDraftSourceId};
   delete out.state._demoDraftSourceId;
  }
  return out;
 };
 if(intent.action==='list')return {state,output:state.campaigns.map(c=>{const b=c.revisions.at(-1).brief;return `${c.id} · ${b.advertiser} · ${c.source?.kind==='client_form_import'?'imported form':'demo'} · v${c.revisions.at(-1).version}`;}).join('\n')+'\n\nUse “show FORM-027” to review, or “create a demo copy of FORM-027” for fictional figure testing.'};
 if(intent.action==='demoCopy'){
  const matches=resolve(intent.selector).filter(c=>c.source?.kind==='client_form_import');
  if(matches.length!==1)return finish('Choose one source ID, for example “create a demo copy of FORM-027”. No campaign created.');
  const source=matches[0],b=source.revisions.at(-1).brief;
  const changes={advertiser:(b.advertiser+' [DEMO COPY]').slice(0,290),campaignName:'DEMO copy of '+source.id,market:b.market,budget:b.budget>0?b.budget:null};
  for(const [k,v] of Object.entries(intent.changes||{}))if(v!==null&&v!==undefined)changes[k]=v;
  const out=processTurn(state,{action:'create',changes,note:'Fictional scenario copied from '+source.id+'; original form unchanged'},message,now);
  if(out.state.draft)out.state._demoDraftSourceId=source.id;
  else{const c=out.state.campaigns.find(c=>!state.campaigns.some(old=>old.id===c.id));if(c)c.source={kind:'fictional_demo_copy',parentFormCampaignId:source.id};}
  out.output+='\n\nThe new scenario uses fictional EUR CPI + registration assumptions. These are not the source advertiser’s agreed prices, model or Supply.';return out;
 }
 if(intent.action==='confirm'&&state.pending?.kind==='form_revision'){
  const p=state.pending,c=state.campaigns.find(c=>c.id===p.id);
  if(!c||c.revisions.at(-1).version!==p.baseVersion){state.pending=null;return finish('Version changed. Please submit the revision again.');}
  c.revisions.push({version:p.baseVersion+1,brief:p.brief,figures:formReviewFigures(),changes:p.changes,note:p.note,at:now,message:p.message});state.pending=null;state.activeId=c.id;
  return finish('Test revision saved. '+summary(c));
 }
 if(intent.action==='cancel'&&state.pending?.kind==='form_revision'){state.pending=null;return finish('Imported brief revision cancelled. Saved versions are unchanged.');}
 if(!['show','select','history','update'].includes(intent.action))return delegate();
 const matches=resolve(intent.selector);
 if(matches.length>1){if(intent.action==='update')state.pending=null;return finish('More than one campaign matches. Use an exact ID:\n'+matches.map(c=>c.id+' · '+c.revisions.at(-1).brief.advertiser).join('\n'));}
 if(matches.length===0&&/^FORM-/i.test(String(intent.selector||'')))return finish('That form campaign ID was not found. Use “list campaigns” to see the available IDs.');
 if(matches.length!==1||matches[0].source?.kind!=='client_form_import')return delegate();
 const c=matches[0],current=c.revisions.at(-1);
 if(intent.action==='show'||intent.action==='select'){
  if(state.activeId!==c.id){state.pending=null;state.draft=null;}state.activeId=c.id;
  return finish(summary(c)+'\nYou can revise this brief, or request a separate demo copy to test figures.');
 }
 if(intent.action==='history')return finish(c.id+' revision history:\n'+c.revisions.map(r=>`v${r.version}: ${r.note}; budget ${r.brief.budget??'unknown'} ${r.brief.currency||'(currency unconfirmed)'}; GEO ${r.brief.market||'unconfirmed / multiple'}.`).join('\n'));
 if(state.draft)return finish('Finish or cancel the unfinished demo draft before revising an imported brief.');
 const changes=Object.fromEntries(Object.entries(intent.changes||{}).filter(([,v])=>v!==null&&v!==undefined));
 const allowed=['advertiser','campaignName','market','budget','currency','durationDays','platform','model','tracking','vta'];
 if(Object.keys(changes).some(k=>!allowed.includes(k)))return finish('Rates, payouts, conversion and Supply estimates cannot be assumed for a real imported brief. Create a demo copy of '+c.id+' to test fictional figures. No change saved.');
 if(!Object.keys(changes).length)return finish('Which brief field should change, and what is the new value?');
 const errors=[];
 for(const [k,v] of Object.entries(changes)){
  if(k==='budget'){if(typeof v!=='number'||!Number.isFinite(v)||v<=0)errors.push('Budget must be a positive number.');}
  else if(k==='durationDays'){if(!Number.isInteger(v)||v<=0)errors.push('Duration must be a positive whole number.');}
  else if(typeof v!=='string'||!v.trim()||v.length>300)errors.push('Provide a valid '+k+'.');
 }
 if(changes.currency&&!/^[A-Z]{3}$/.test(changes.currency))errors.push('Use a three-letter currency code. No currency conversion is applied.');
 if(errors.length)return finish(errors.join(' ')+' No change saved.');
 const pending=state.pending?.id===c.id&&state.pending.kind==='form_revision'?state.pending:null;
 const next={...(pending?.brief||current.brief),...changes};
 const actual=Object.fromEntries(Object.entries(next).filter(([k,v])=>JSON.stringify(v)!==JSON.stringify(current.brief[k])));
 if(!Object.keys(actual).length){state.pending=null;return finish('Values match the saved brief. Proposal cleared; no new version created.');}
 state.pending={kind:'form_revision',id:c.id,baseVersion:current.version,brief:next,figures:formReviewFigures(),changes:actual,note:intent.note||'Test revision to imported brief',message};
 return finish(`Proposed test revision for ${c.id}: v${current.version} → v${current.version+1}\n`+Object.entries(actual).map(([k,v])=>`${k}: ${current.brief[k]??'unknown'} → ${v}`).join('\n')+'\nNo forecast is calculated. Reply “confirm” to save this test revision, or “cancel”.');
}
