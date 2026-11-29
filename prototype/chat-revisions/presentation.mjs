export function presentCampaignReply(raw,options={}){
 if(options.action==='help')return '**Appiness Campaign Assistant**\n\nFind a campaign brief, update its requirements, or compare a planning scenario.\n\n- List campaigns\n- Show FORM-031\n- Change FORM-031 budget to EUR12000\n- Create a scenario from FORM-031\n\nChanges are previewed before you confirm them.';
 let text=String(raw||'');
 text=text.replace(/DEMO ONLY — fictional commercial assumptions; no real Supply confirmation or approval\./g,'')
  .replace(/Imported client brief · test revisions only · no approved financial forecast\. Original form unchanged\./g,'')
  .replace(/The new scenario uses fictional EUR CPI \+ registration assumptions\. These are not the source advertiser’s agreed prices, model or Supply\./g,'')
  .replace(/\bDEMO_REVIEW_REQUIRED\b/g,'Draft — awaiting review')
  .replace(/\bMARGIN_REVIEW_REQUIRED\b/g,'Margin review required')
  .replace(/\bPENDING_SUPPLY\b/g,'Awaiting Supply estimates')
  .replace(/\bINTAKE_REVIEW_ONLY\b/g,'Awaiting commercial review')
  .replace(/\bPRICING_REVIEW_REQUIRED\b/g,'Pricing review required')
  .replace(/\bNEEDS_INFORMATION\b/g,'More information required')
  .replace(/\bNO_CAPACITY\b/g,'No available capacity')
  .replace(/\s*\[DEMO COPY\]/g,'')
  .replace(/DEMO copy of/g,'Scenario for')
  .replace(/Proposed test revision/g,'Proposed revision')
  .replace(/Test revision saved/g,'Revision saved')
  .replace(/test revision/gi,'revision')
  .replace(/Test budget/g,'Budget')
  .replace(/demo copy/gi,'scenario')
  .replace(/demo Supply/gi,'Supply assumptions')
  .replace(/demo supply/gi,'Supply assumptions')
  .replace(/demo capacity/gi,'planning capacity')
  .replace(/fictional demo/gi,'planning scenario')
  .replace(/fictional figures/gi,'scenario figures')
  .replace(/fictional capacity and payouts/gi,'planning capacity and payout assumptions')
  .replace(/\bprototype\b/gi,'assistant')
  .replace(/ · demo · /g,' · scenario · ')
  .replace(/\n{3,}/g,'\n\n').trim();
 if(options.sourceKind!=='client_form_import')text=text.replace(/\bDemo (Wolt|Bershka)\b/g,'$1');
 const scenario=options.sourceKind&&options.sourceKind!=='client_form_import'&&!['list','help','clarify'].includes(options.action);
 return (scenario?'**Scenario · unapproved assumptions**\n\n':'')+text;
}
