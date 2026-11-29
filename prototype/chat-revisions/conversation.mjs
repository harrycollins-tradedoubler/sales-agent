import {forecast} from '../forecast.mjs';

export function processTurn(input,intent,message,now=new Date().toISOString()){
 const state=input?JSON.parse(JSON.stringify(input)):{campaigns:[],activeId:null,draft:null,pending:null,sequence:1};
 const demo='DEMO ONLY — fictional commercial assumptions; no real Supply confirmation or approval.';
 const finish=output=>({state,output:output+'\n\n'+demo});
 const defaults={advertiser:'',campaignName:'',market:'',budget:null,currency:'EUR',durationDays:30,platform:'Android',model:'CPI + registration',tracking:'Ready',vta:'No',clientCpi:1,clientCpr:5,registrationRate:0.15,publisherCpi:0.7,publisherCpr:3.5,maxInstalls:3500,maxRegistrations:600,supplyStatus:'pending'};
 const money=n=>n===null||n===undefined?'unknown':'€'+Number(n).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});
 const figures=brief=>forecast(brief,{market:brief.market,platform:brief.platform,currency:brief.currency,model:brief.model,vta:brief.vta,durationDays:brief.durationDays,clientCpi:brief.clientCpi,clientCpr:brief.clientCpr,registrationRate:brief.registrationRate,minimumMargin:0.25,
  source:'CHAT-DEMO rates, entered for conversation testing; not an approved rate card',supply:brief.supplyStatus==='demo_available'?{publisher:'Fictional publisher',status:'demo_available',market:brief.market,platform:brief.platform,currency:brief.currency,model:brief.model,vta:brief.vta,durationDays:brief.durationDays,cpi:brief.publisherCpi,cpr:brief.publisherCpr,maxInstalls:brief.maxInstalls,maxRegistrations:brief.maxRegistrations,source:'Demo supply assumption, not a real publisher commitment'}:null});
 const summary=(brief,result)=>{
  const projected=result.installs??result.affordableInstalls;
  return `${brief.advertiser} · ${brief.campaignName} · ${brief.market}\nBudget: ${money(brief.budget)}; period: ${brief.durationDays} days.\nStatus: ${result.status}.\n${result.installs===undefined?'Budget-only potential':'Forecast'}: ${projected??'unknown'} installs; ${result.registrations??result.affordableRegistrations??'unknown'} registrations.\nClient spend: ${money(result.clientSpending)}; publisher cost: ${money(result.publisherCost)}; gross profit: ${money(result.grossProfit)}; margin: ${result.grossMargin==null?'unknown':(result.grossMargin*100).toFixed(2)+'%'}.`+
   (result.unspentBudget>0?`\nUnspent budget: ${money(result.unspentBudget)}; demo Supply capacity limits delivery.`:'')+
   (result.status==='PENDING_SUPPLY'?'\nSupply is pending. Say “use demo supply” to test fictional capacity and payouts.':'');
 };
 const changes={};
 for(const [key,value] of Object.entries(intent?.changes||{}))if(value!==null&&value!==undefined){
  if(!(key in defaults))return finish('That field is outside this prototype. Supported updates include budget, GEO, duration, rates, conversion rate and demo Supply capacity. No change saved.');
  changes[key]=value;
 }
 const validate=brief=>{
  const errors=[];
  for(const field of ['budget','durationDays','clientCpi','clientCpr','registrationRate','publisherCpi','publisherCpr','maxInstalls','maxRegistrations']){
   const value=brief[field];if(value===null&&field==='budget')continue;
   if(typeof value!=='number'||!Number.isFinite(value)||value<0||(field==='budget'&&value<=0))errors.push('Provide a valid '+field+'.');
  }
  if(brief.registrationRate>1)errors.push('Registration conversion must be between 0% and 100%.');
  if(!Number.isInteger(brief.durationDays)||brief.durationDays<1)errors.push('Duration must be a positive whole number of days.');
  for(const field of ['maxInstalls','maxRegistrations'])if(!Number.isInteger(brief[field]))errors.push('Capacity must use whole numbers.');
  if(brief.clientCpi+brief.registrationRate*brief.clientCpr<=0)errors.push('Client pricing must produce a positive event price.');
  if(brief.currency!=='EUR')errors.push('This prototype calculates EUR only; no currency conversion is applied.');
  if(!['pending','demo_available'].includes(brief.supplyStatus))errors.push('Supply must be pending or explicitly demo_available.');
  for(const field of ['advertiser','campaignName','market','currency','platform','model','tracking','vta'])if(typeof brief[field]!=='string'||brief[field].length>300)errors.push('Invalid '+field+'.');
  return errors;
 };
 const missing=brief=>['advertiser','campaignName','market','budget'].filter(k=>brief[k]===null||brief[k]==='');
 const describe=c=>{const r=c.revisions.at(-1);return `${c.id} · v${r.version}\n${summary(r.brief,r.figures)}\nSaved as an unapproved draft.`;};
 const resolve=selector=>{
  if(selector){const query=String(selector).toLowerCase().trim();return state.campaigns.filter(c=>[c.id,c.revisions.at(-1).brief.advertiser,c.revisions.at(-1).brief.campaignName,c.revisions.at(-1).brief.market].some(v=>String(v).toLowerCase()===query)||`${c.revisions.at(-1).brief.advertiser} ${c.revisions.at(-1).brief.campaignName}`.toLowerCase()===query);}
  return state.activeId?state.campaigns.filter(c=>c.id===state.activeId):state.campaigns.length===1?state.campaigns:[];
 };
 const action=intent?.action;
 if(action==='clarify')return finish(intent.question||'Which campaign and field should be changed? No change saved.');
 if(action==='create'||(state.draft&&action==='update'&&!/^CHAT-\d+$/i.test(String(intent.selector||'')))){
  const draft={...(action==='create'?defaults:state.draft),...changes};const errors=validate(draft);
  if(errors.length)return finish(errors.join(' ')+' No revision saved.');
  state.pending=null;state.draft=draft;
  const gaps=missing(draft);if(gaps.length)return finish('New campaign draft started. Please provide '+gaps.join(', ')+'.');
  const campaign={id:'CHAT-'+String(state.sequence++).padStart(3,'0'),revisions:[{version:1,brief:draft,figures:figures(draft),at:now,note:intent.note||'Initial brief',message,changes}]};
  state.campaigns.push(campaign);state.activeId=campaign.id;state.draft=null;
  return finish('Created '+describe(campaign));
 }
 if(action==='list')return finish(state.campaigns.length?state.campaigns.map(c=>{const r=c.revisions.at(-1);return `${c.id} · ${r.brief.advertiser} · ${r.brief.campaignName} · ${r.brief.market} · v${r.version}`;}).join('\n'):'No campaigns yet. Tell me the advertiser, campaign name, GEO and EUR budget.');
 if(action==='cancel'){state.pending=null;state.draft=null;return finish('Proposed revision or unfinished draft cancelled. Saved campaign versions are unchanged.');}
 if(action==='confirm'){
  if(!state.pending)return finish('There is no proposed revision to confirm. Tell me which campaign and what should change.');
  const p=state.pending,c=state.campaigns.find(c=>c.id===p.id);
  if(!c||c.revisions.at(-1).version!==p.baseVersion){state.pending=null;return finish('The current version changed. Please submit the revision again.');}
  c.revisions.push({version:p.baseVersion+1,brief:p.brief,figures:p.figures,changes:p.changes,note:p.note,message:p.message,at:now});
  state.activeId=c.id;state.pending=null;return finish('Revision saved. '+describe(c)+'\nThe revised brief requires a fresh human review. Nothing has been sent.');
 }
 if(['show','history','select','update'].includes(action)){
  const matches=resolve(intent.selector);
  if(matches.length!==1){if(action==='update')state.pending=null;return finish((matches.length>1?'More than one campaign matches. ':'Please identify the campaign. ')+state.campaigns.map(c=>c.id+' · '+c.revisions.at(-1).brief.advertiser+' · '+c.revisions.at(-1).brief.campaignName).join('\n')+'\nUse the request ID, for example “show CHAT-001”. No change saved.');}
  const c=matches[0],current=c.revisions.at(-1);
  if(action==='select'){state.activeId=c.id;state.pending=null;state.draft=null;return finish('Active campaign changed. '+describe(c));}
  if(action==='show'){if(state.activeId!==c.id){state.pending=null;state.draft=null;}state.activeId=c.id;return finish(describe(c));}
  if(action==='history')return finish(c.id+' revision history:\n'+c.revisions.map(r=>`v${r.version}: ${r.note}\n${summary(r.brief,r.figures)}`).join('\n\n'));
  if(state.draft)return finish('There is an unfinished new brief. Finish it or say “cancel” before revising a saved campaign.');
  if(!Object.keys(changes).length)return finish('Which field should change, and what is the new value? No change saved.');
  const pending=state.pending?.id===c.id&&state.pending.baseVersion===current.version?state.pending:null;
  const next={...(pending?.brief||current.brief),...changes};const errors=[...validate(next),...missing(next).map(k=>'Provide '+k+'.')];
  if(errors.length)return finish(errors.join(' ')+' No change saved.');
  const actual=Object.fromEntries(Object.entries(next).filter(([k,v])=>v!==current.brief[k]));
  if(!Object.keys(actual).length){state.pending=null;return finish('Those values already match '+c.id+' v'+current.version+'. The proposal is cleared; no new version created.');}
  if(['market','platform','model','vta','durationDays'].some(k=>k in changes&&changes[k]!==current.brief[k]))next.supplyStatus='pending';
  const result=figures(next);state.pending={id:c.id,baseVersion:current.version,brief:next,figures:result,changes:actual,note:intent.note||'Requested revision',message};
  return finish(`Proposed revision for ${c.id}: v${current.version} → v${current.version+1}\n`+Object.entries(actual).map(([k,v])=>`${k}: ${current.brief[k]} → ${v}`).join('\n')+`\n\nCURRENT\n${summary(current.brief,current.figures)}\n\nPROPOSED\n${summary(next,result)}\n\nReply “confirm” to save this revision, or “cancel”. Current version is unchanged until confirmation.`);
 }
 return finish((intent?.question||'I can create a brief, propose revisions, recalculate figures, switch campaigns and show version history.')+'\nStart with: “Create a campaign for Demo Wolt called Germany acquisition, GEO Germany, budget EUR3500.”\nDemo assumptions: client CPI €1, registration €5, conversion 15%; fictional publisher CPI €0.70 and registration €3.50; 30 days, Android, no VTA. Supply starts pending.');
}
