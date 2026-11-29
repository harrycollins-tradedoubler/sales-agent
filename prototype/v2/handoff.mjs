import {userMarketCapResource,resolveMarketCap} from './market-caps.mjs';
// R2 is user supplied. Other resource fixtures remain invented; no third-party data was retrieved.
export const demoResources = [
  ['R1','Market rate card',{cpm:8,unit:'EUR per 1000 impressions',clientCpi:1,clientCpa:5,publisherCpi:0.7,publisherCpa:3.5,event:'completed registration',registrationRate:0.15,note:'CPI/CPA are separate invented PO assumptions; never converted from CPM.'}],
  ['R2','Market caps',{kind:'volume',unit:'installs',limit:2500,periodDays:30}],
  ['R3','APN supply pool',{publisher:'Demo Publisher A (fictional)',geos:['Germany'],supplyArea:'Direct',capacity:3500,capacityUnit:'installs per 30 days',qualityRating:7,fraudCheck:'Dummy screening only; real verification pending',category:'Shopping'}],
  ['R4','App intelligence',{app:'DemoShop (fictional)',downloads:100000,rating:4.2,reviews:1200,category:'Shopping',period:'2026-10',note:'Invented snapshot; not from AppTweak or an app store.'}],
  ['R5','Category benchmarks',{cpi:1.2,cpa:6,size:5000000,sizeUnit:'monthly category installs',competition:'High (invented)',currency:'EUR',period:'2026-10',note:'Invented; not from Business of Apps or AppsFlyer.'}],
  ['R6','Appiness library',{summary:'Dummy case study: shopping app registration acquisition.',approvedForReuse:false,note:'No actual client library or historical performance was retrieved.'}],
].map(([resource_id,name,data])=>({resource_id,name,market:'Germany',platform:'Android',category:'Shopping',currency:'EUR',owner:'Demo owner - real owner TBD',source_location:`demo://appiness/${resource_id}`,resource_version:'dummy-2026-11-03-v1',retrieved_at:'2026-11-03T00:00:00Z',valid_until:'2026-12-31T23:59:59Z',refresh_days:resource_id==='R1'?90:30,demo_only:true,status:'demo_only',data_json:JSON.stringify(data)})).map(row=>row.resource_id==='R2'?userMarketCapResource:row);

export function buildHandoff(result, rows, now) {
  const brief=result.brief;
  if(brief.sourceKind==='client_form_import')rows=rows.filter(row=>row.resource_id==='R2');
  const gaps=[];
  const evidence=[];
  const selected={};
  for(const id of ['R1','R2','R3','R4','R5','R6']) {
    if(id==='R2'){
      const matches=rows.filter(r=>r.resource_id==='R2');
      if(matches.length!==1){gaps.push('R2: missing or ambiguous market cap resource.');continue;}
      const row=matches[0];
      if(row.demo_only!==false||row.status!=='user_provided'||!row.source_location||!row.resource_version||!Number.isFinite(Date.parse(row.retrieved_at))||Date.parse(row.retrieved_at)>Date.parse(now)){
        gaps.push('R2: user-provided market caps are unavailable or provenance is invalid; no dummy fallback.');continue;
      }
      if(row.valid_until&&(!Number.isFinite(Date.parse(row.valid_until))||Date.parse(row.valid_until)<Date.parse(now))){gaps.push('R2: expired or invalid cap validity date; no cap applied.');continue;}
      if(row.refresh_days>0&&Date.parse(now)-Date.parse(row.retrieved_at)>row.refresh_days*86400000){gaps.push('R2: stale market cap resource; no cap applied.');continue;}
      let data;try{data=JSON.parse(row.data_json);}catch{gaps.push('R2: invalid monthly range data.');continue;}
      const resolved=resolveMarketCap(data,brief);gaps.push(...resolved.issues);
      if(resolved.cap)selected.R2={...resolved.cap,sourceVersion:row.resource_version};
      evidence.push({id,name:row.name,owner:row.owner,sourceLocation:row.source_location,version:row.resource_version,retrievedAt:row.retrieved_at,validUntil:row.valid_until||null,demoOnly:false,status:'user_provided'});
      if(!row.valid_until||!row.refresh_days||!row.owner||row.owner==='Not supplied')gaps.push('R2: source owner, effective validity and refresh schedule are not fully supplied; confirm for business use.');
      continue;
    }
    const matches=rows.filter(r=>r.resource_id===id&&r.market===brief.market&&r.platform===brief.platform&&r.currency===brief.currency&&r.category===(brief.category||'Shopping'));
    if(matches.length!==1){gaps.push(`${id}: missing or ambiguous matching resource.`);continue;}
    const row=matches[0];
    const retrieved=Date.parse(row.retrieved_at),valid=Date.parse(row.valid_until),time=Date.parse(now);
    if(!row.owner||!row.source_location||!row.resource_version||row.demo_only!==true||row.status!=='demo_only'||!Number.isFinite(time)||!Number.isFinite(retrieved)||!Number.isFinite(valid)||!Number.isFinite(row.refresh_days)||row.refresh_days<=0||retrieved>time||valid<time||time-retrieved>row.refresh_days*86400000){gaps.push(`${id}: stale, incomplete or non-demo resource; BD review required.`);continue;}
    let data;try {data=JSON.parse(row.data_json);if(!data||typeof data!=='object'||Array.isArray(data))throw Error();}catch{gaps.push(`${id}: invalid resource payload.`);continue;}
    selected[id]=data;
    evidence.push({id,name:row.name,owner:row.owner,sourceLocation:row.source_location,version:row.resource_version,retrievedAt:row.retrieved_at,validUntil:row.valid_until,demoOnly:true});
  }
  const out={...result,evidence,resourceGaps:gaps,approved:false,demonstrationOnly:true};
  const cap=selected.R2;
  if(cap&&!(cap.kind==='volume'&&cap.unit==='installs'&&cap.periodDays===Number(brief.durationDays)&&Number.isFinite(cap.limit)&&cap.limit>=0&&Number.isInteger(cap.limit)))gaps.push('R2: cap type, units, period or amount requires review; no cap applied.');
  const canCap=cap&&cap.kind==='volume'&&cap.unit==='installs'&&cap.periodDays===Number(brief.durationDays)&&Number.isInteger(cap.limit)&&cap.limit>=0;
  if(canCap&&Number.isFinite(result.installs)&&result.installs>cap.limit){
    const p=result.assumptions,s=p.supply;
    const money=v=>Math.round((v+Number.EPSILON)*100)/100;
    out.uncappedForecast={installs:result.installs,registrations:result.registrations,clientSpending:result.clientSpending};
    out.installs=cap.limit;out.registrations=Math.floor(cap.limit*p.registrationRate);
    out.clientSpending=money(out.installs*p.clientCpi+out.registrations*p.clientCpr);
    out.publisherCost=money(out.installs*s.cpi+out.registrations*s.cpr);
    out.grossProfit=money(out.clientSpending-out.publisherCost);
    out.grossMargin=out.clientSpending>0?out.grossProfit/out.clientSpending:null;
    out.unspentBudget=money(Number(brief.budget)-out.clientSpending);
    out.capacityLimited=true;out.marketCapApplied=true;
    if(!out.installs)out.status='NO_CAPACITY';
    else if(out.grossMargin<p.minimumMargin)out.status='MARGIN_REVIEW_REQUIRED';
  }
  // A capped budget-only estimate is still unconfirmed delivery.
  if(canCap&&Number.isFinite(out.affordableInstalls)){
    out.marketCappedBudgetInstalls=Math.min(out.affordableInstalls,cap.limit);
    if(out.supplyRequest)out.supplyRequest={...out.supplyRequest,requestedInstalls:out.marketCappedBudgetInstalls,requestedRegistrations:Math.floor(out.marketCappedBudgetInstalls*out.assumptions.registrationRate)};
  }
  const forecastInstalls=out.installs??out.marketCappedBudgetInstalls;
  out.marketRangeStatus=canCap&&Number.isFinite(forecastInstalls)?(forecastInstalls<cap.minimum?'BELOW_REFERENCE_MINIMUM':'WITHIN_REFERENCE_RANGE'):'UNAVAILABLE';
  if(out.marketRangeStatus==='BELOW_REFERENCE_MINIMUM')gaps.push(`R2: forecast of ${forecastInstalls} installs is below the ${cap.minimum} monthly reference minimum for ${cap.market} / ${cap.adFormat}. Review budget and Supply; do not increase the forecast to the minimum.`);
  const required=['appUrl','bdOwner','pdmOwner','kpis','mmp'];
  const inputGaps=required.filter(key=>!String(brief[key]||'').trim()).map(key=>`Provide ${key} before handoff.`);
  gaps.push(...inputGaps);
  out.workflowStage=result.status==='NEEDS_INFORMATION'||inputGaps.length?'NEEDS_INPUT':gaps.length||!['READY_FOR_HUMAN_REVIEW','PENDING_SUPPLY'].includes(out.status)?'NEEDS_REVIEW':'BRIEF_READY_FOR_BD_REVIEW';
  const version=1;
  const common={leadId:result.campaignId,version,createdAt:now,status:'DRAFT_UNAPPROVED',demoOnly:true};
  const price=result.assumptions||{};
  out.bdBrief={...common,owner:brief.bdOwner||null,appIntelligence:selected.R4||null,categoryBenchmarks:selected.R5||null,library:selected.R6||null,
    rateRecommendation:{event:brief.sourceKind==='client_form_import'?(brief.billableEvents||[]).join('; '):'completed registration',billingModel:brief.model,currency:brief.currency,apnPo:{cpi:price.clientCpi??null,cpa:price.clientCpr??null},pubPo:{cpi:price.supply?.cpi??null,cpa:price.supply?.cpr??null},basis:'Selected fictional pricing and Supply rows; CPM reference is not a CPI/CPA conversion.',rateCardReference:selected.R1||null},
    volumeForecast:{installs:out.installs??null,registrations:out.registrations??null,budgetBasedInstalls:out.marketCappedBudgetInstalls??null,deliveryConfirmed:false,periodDays:Number(brief.durationDays),currency:brief.currency,clientSpending:out.clientSpending??null,publisherCost:out.publisherCost??null,marketCap:canCap?cap:null,assumptions:out.assumptions},
    evidence,gaps:[...gaps,...(result.questions||[])],confidence:gaps.length?'LOW - gaps require review':'DEMO ONLY - no real-world confidence claim'};
  // Publisher-facing draft deliberately excludes internal cost, margin and pool quality.
  out.supplyBrief={...common,bdOwner:brief.bdOwner||null,pdmOwner:brief.pdmOwner||null,adFormat:brief.adFormat||null,marketRange:canCap?{minimum:cap.minimum,maximum:cap.limit,unit:cap.unit,period:cap.period,status:out.marketRangeStatus}:null,appDetails:{name:brief.advertiser,url:brief.appUrl||null,category:brief.category||'Shopping',platform:brief.platform},geo:brief.market,kpis:brief.kpis||null,billedEvents:brief.sourceKind==='client_form_import'?(brief.billableEvents||[]):['install','completed registration'],billingModel:brief.model,techDetails:{tracking:brief.tracking,mmp:brief.mmp||null,vta:brief.vta},currency:brief.currency,periodDays:Number(brief.durationDays),requestedInstalls:out.installs??out.marketCappedBudgetInstalls??null,requestedRegistrations:out.registrations??out.supplyRequest?.requestedRegistrations??null,requestId:`${result.campaignId}-SUPPLY-V1`,replyDueAt:brief.replyDueAt||null,questions:['Confirm payable-event definitions, monthly CPI/CPA, capacity, attribution restrictions and validity.'],sent:false};
  out.reviewControl={owner:brief.bdOwner||null,decision:'PENDING',allowedDecisions:['Approve','Revise brief','Request Supply revision','Decline'],reason:null,version,shared:false,note:'BD decision capture, authenticated approval, notifications and sharing are not connected in this demo.'};
  out.preparedActions=[{type:'BD_NOTIFICATION',recipient:brief.bdOwner||null,sent:false},{type:'SUPPLY_REVIEW',recipient:brief.pdmOwner||null,sent:false}];
  out.supplyReplyStatus=brief.replyDueAt?(Number.isFinite(Date.parse(brief.replyDueAt))?(Date.parse(brief.replyDueAt)<Date.parse(now)&&out.status==='PENDING_SUPPLY'?'OVERDUE_REVIEW_REQUIRED':'DATE_RECORDED'):'INVALID_DATE_REVIEW_REQUIRED'):'DUE_DATE_REQUIRED';
  if(out.supplyReplyStatus==='OVERDUE_REVIEW_REQUIRED'||out.supplyReplyStatus==='INVALID_DATE_REVIEW_REQUIRED'){out.workflowStage='NEEDS_REVIEW';gaps.push('Review Supply reply deadline with BD / PDM.');}
  return out;
}
