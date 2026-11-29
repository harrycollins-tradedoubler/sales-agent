export function resolveClientContext(form,records,demoContext){
 const id=String(form['Imported form submission ID']||'').trim();
 if(!id)return demoContext;
 const leadId='APN-FORM-EXPORT-2026-11-03:'+id;
 const base={...demoContext,brief:{advertiser:'Imported submission '+id,market:'',platform:'',currency:'',budget:null,durationDays:null,model:'',tracking:'Unconfirmed',vta:'Unknown',adFormat:'',scenario:'Not applicable',appUrl:'',category:'',bdOwner:'',pdmOwner:'',kpis:'',mmp:'',notes:'',replyDueAt:null,billableEvents:[],sourceKind:'client_form_import',sourceLeadId:leadId,sourceSubmissionId:id,intakeQuestions:[]}};
 const matches=records.filter(r=>r.lead_id===leadId&&String(r.submission_id)===id);
 if(matches.length!==1){base.brief.intakeQuestions=['Imported submission was not found uniquely. Confirm the source ID; no demo defaults were used.'];return base;}
 const record=matches[0];let payload;
 try{payload=JSON.parse(record.payload_json);}catch{base.brief.intakeQuestions=['Imported submission payload is malformed; ask the intake owner to review.'];return base;}
 const n=payload.normalised;
 if(!n||!Array.isArray(n.targetMarkets)||!Array.isArray(n.billableEvents)||!n.testBudget||!n.storeUrls||!Array.isArray(payload.issues)){
  base.brief.intakeQuestions=['Imported submission has an unsupported schema; ask the intake owner to review.'];return base;
 }
 const descriptions={APP_NAME_MISSING:'Confirm the app name.',TARGET_GEOGRAPHY_MISSING:'Provide target geography; Sales Market is not used as a substitute.',TARGET_GEOGRAPHY_REQUIRES_REVIEW:'Confirm launch markets and distinguish later expansion plans.',MULTI_MARKET_ALLOCATION_REQUIRED:'Confirm a separate budget and forecast scope for each launch market.',TEST_BUDGET_REQUIRES_REVIEW:'Confirm one test budget, its market allocation and period.',BUDGET_CURRENCY_UNCONFIRMED:'Confirm the budget currency.',VTA_CONFLICT_REVIEW:'Resolve the VTA answer against the notes.',BUDGET_CONFLICT_REVIEW:'Resolve the budget answer against the notes.',MMP_NOT_READY_OR_CONFLICT:'Confirm MMP implementation and tracking readiness.',OUT_OF_STORE_JOURNEY_REVIEW:'Confirm the APK/out-of-store user journey and conversion assumptions.',AD_FORMAT_MISSING:'Choose Display or CTV.',CAMPAIGN_PERIOD_UNCONFIRMED:'Confirm the campaign period.',BD_PDM_ASSIGNMENT_REQUIRED:'Assign BD and PDM owners.',APPROVED_PRICING_AND_SUPPLY_REQUIRED:'Obtain approved event pricing and matching Supply; imported client suggestions are unapproved.'};
 base.brief={...base.brief,advertiser:n.appName||'(app name missing)',market:n.targetMarkets.length===1?n.targetMarkets[0]:'',currency:n.testBudget.currency||'',budget:n.testBudget.amount??null,model:n.billableEvents.join(' + '),vta:n.vta||'Unknown',appUrl:n.storeUrls.android||n.storeUrls.ios||'',kpis:n.kpis||'',mmp:n.mmp||'',notes:n.notes||'',billableEvents:n.billableEvents,sourceFingerprint:record.source_fingerprint,sourceProposalSent:n.proposalSentReported===true,sourceProposalApproved:false,clientRateNotes:n.clientRates,projectionRaw:n.projectionRaw,intakeQuestions:payload.issues.map(issue=>descriptions[issue]||('Review '+String(issue).toLowerCase().replaceAll('_',' ')+'.'))};
 return base;
}
