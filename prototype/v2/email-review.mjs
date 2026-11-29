// Self-contained functions are embedded in the n8n Code nodes by the integration builder.
export function identifyInitialSubmission(form) {
 const reference=String(form['Sales lead reference']??'').trim().replace(/\s+/g,' ').toUpperCase();
 const inputError=!reference?'Enter a Sales lead reference, for example DEMO- Harry Test.':reference.length>120?'Keep the Sales lead reference to 120 characters or fewer.':/[\u0000-\u001f\u007f]/.test(reference)?'Remove control characters from the Sales lead reference.':null;
 return {kind:'initial',campaignId:inputError?'__INVALID_REFERENCE__':'APP-'+reference,form,...(inputError?{inputError}:{})};
}

export function resolveSubmission(input, rows, now) {
 if(input.inputError)return {process:false,message:input.inputError};
 const matches=rows.filter(r=>r.campaign_id===input.campaignId);
 if(matches.length>1)throw Error('Duplicate proposal records require manual review.');
 const previous=matches.length?JSON.parse(matches[0].payload_json):null;
 if(input.kind==='revision'){
  if(!previous||!input.token||previous.reviewToken!==input.token)throw Error('Invalid review link.');
  if(Number(input.version)!==previous.proposalVersion)throw Error('This review link is out of date. Use the latest proposal email.');
  const allowed=['advertiser','market','platform','currency','budget','durationDays','model','tracking','vta','adFormat','appUrl','category','bdOwner','pdmOwner','kpis','mmp','notes','replyDueAt','scenario'];
  for(const [key,value] of Object.entries(input.changes||{})){
   if(!allowed.includes(key))throw Error('Unsupported requirement change: '+key);
   if(typeof value!=='string'&&typeof value!=='number')throw Error('Invalid requirement value.');
   if(String(value).toUpperCase()!=='UNAVAILABLE'){
    if(key==='budget'&&(!Number.isFinite(Number(value))||Number(value)<=0))throw Error('Provide a positive budget.');
    if(key==='durationDays'&&(!Number.isInteger(Number(value))||Number(value)<=0))throw Error('Provide a positive whole duration.');
   }
   if(String(value).length>10000)throw Error('Requirement value is too long.');
  }
  const changes={...input.changes};
  for(const [key,value] of Object.entries(changes))if(String(value).toUpperCase()==='UNAVAILABLE')changes[key]=['budget','durationDays'].includes(key)?null:'';
  const brief={...previous.brief,...changes};
  return {process:true,context:{campaignId:input.campaignId,brief,now,version:previous.proposalVersion+1,previous,reviewToken:previous.reviewToken,feedback:input.feedback||''}};
 }
 if(previous)return {process:false,existing:matches[0]};
 return {process:true,context:{campaignId:input.campaignId,now,version:1,previous:null,reviewToken:input.newToken,feedback:''}};
}

export function buildReviewEmail(row, reviewBaseUrl) {
 const p=JSON.parse(row.payload_json),b=p.brief;
 const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const format=value=>Number.isFinite(value)?String(value):'Unconfirmed';
 const money=value=>Number.isFinite(value)?`${b.currency||''} ${value.toFixed(2)}`:'Unconfirmed';
 const query={campaign:row.campaign_id,version:p.proposalVersion,token:p.reviewToken};
 const link=reviewBaseUrl+'?'+Object.entries(query).map(([k,v])=>encodeURIComponent(k)+'='+encodeURIComponent(v)).join('&');
 const recommendation=p.status==='MARGIN_REVIEW_REQUIRED'||p.status==='NO_CAPACITY'?'Unlikely to be worthwhile under the current assumptions':p.status==='READY_FOR_HUMAN_REVIEW'&&!p.resourceGaps?.length?'Potential test candidate; manual validation required':'Clarification or manual review required';
 const questions=[...(p.questions||[]),...(p.resourceGaps||[])];
 const lines=[['Recommendation',recommendation],['Status',p.status],['Market / platform',`${b.market||'Unavailable'} / ${b.platform||'Unavailable'}`],['Budget',`${b.currency||''} ${b.budget??'Unavailable'}`],['Expected installs',format(p.installs??p.marketCappedBudgetInstalls??p.affordableInstalls)],['Expected conversions',format(p.registrations??p.affordableRegistrations)],['Tentative publisher payout',money(p.publisherCost)],['Tentative publisher rates',p.assumptions?.supply?`${money(p.assumptions.supply.cpi)} / install; ${money(p.assumptions.supply.cpr)} / registration`:'Unconfirmed'],['Client spend',money(p.clientSpending)],['Gross profit',money(p.grossProfit)],['Supply',p.estimateId?`${p.assumptions?.supply?.publisher||p.estimateId} — fictional availability; confirm before launch`:'Unconfirmed — supply review required']];
 const html=`<html><body style="font:15px/1.5 Arial,sans-serif;color:#17212b;max-width:760px"><p><strong>APPINESS SALES AI — INTERNAL TEST DRAFT</strong></p><h2>${escape(b.advertiser)} — proposal v${p.proposalVersion}</h2><p>Reference: ${escape(row.campaign_id)}. ${b.sourceKind==='client_form_import'?'Real intake; commercial forecasting is blocked until approved sources are connected.':'Demo prices and supply are fictional. These are estimates for review.'}</p><table>${lines.map(([k,v])=>`<tr><td style="padding:6px 18px 6px 0"><strong>${escape(k)}</strong></td><td>${escape(v)}</td></tr>`).join('')}</table><p>${escape(p.draft?.coverNote||'Review the assumptions and open questions before deciding whether to test.')}</p>${p.feedback?`<p><strong>Latest feedback:</strong> ${escape(p.feedback)}</p>`:''}<h3>Questions and assumptions</h3><ul>${questions.map(q=>`<li>${escape(q)}</li>`).join('')}</ul><p><a href="${escape(link)}">Review or change campaign requirements</a></p><p>Leave unchanged fields blank. Enter UNAVAILABLE to withdraw an unconfirmed answer. Structured changes regenerate the proposal under the same reference, retain the earlier version, and rerun rates, caps and supply checks. Comments are retained for review; they do not silently change commercial inputs. Use the latest email link. This private link permits revisions; do not forward it.</p><p><strong>Unapproved draft. No client or publisher offer has been sent.</strong></p></body></html>`;
 return {to:'harry.collins@tradedoubler.com',subject:`[Appiness test] ${row.campaign_id} | ${String(b.advertiser||'Lead').replace(/[\r\n]/g,' ')} | proposal v${p.proposalVersion}`,html,reviewUrl:link};
}

export function versionProposal(row, context, now) {
 const payload=JSON.parse(row.payload_json);
 const prior=context.previous;
 const history=prior?[...(prior.history||[]),Object.fromEntries(Object.entries(prior).filter(([key])=>!['history','reviewToken'].includes(key)))]:[];
 payload.proposalVersion=context.version;payload.reviewToken=context.reviewToken;payload.history=history;
 payload.feedback=context.feedback||'';payload.reviewState='DRAFT_REVIEW_REQUIRED';payload.approved=false;
 payload.createdAt=prior?.createdAt||now;payload.revisedAt=now;
 payload.emailDelivery={recipient:'harry.collins@tradedoubler.com',version:context.version,status:'PENDING',at:now};
 for(const key of ['bdBrief','supplyBrief','reviewControl'])if(payload[key])payload[key].version=context.version;
 if(payload.supplyBrief)payload.supplyBrief.requestId=context.campaignId+'-SUPPLY-V'+context.version;
 return {...row,campaign_id:context.campaignId,payload_json:JSON.stringify(payload)};
}
