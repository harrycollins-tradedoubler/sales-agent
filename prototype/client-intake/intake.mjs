import {createHash} from 'node:crypto';
export const sourceId='APN-FORM-EXPORT-2026-11-03';
export function parseFormExport(text){
 const records=[];let row=[],cell='',quoted=false,atStart=true;
 const pushCell=()=>{row.push(cell);cell='';atStart=true;};
 const pushRow=()=>{pushCell();if(row.some(v=>v!==''))records.push(row);row=[];};
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else quoted=false;}else cell+=c;continue;}
  if(c==='"'&&atStart){quoted=true;atStart=false;continue;}
  if(c==='\t'){pushCell();continue;}
  if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;pushRow();continue;}
  cell+=c;atStart=false;
 }
 if(quoted)throw Error('Unterminated quoted field in form export');
 if(cell||row.length)pushRow();
 const headers=records.shift();
 if(!headers||headers.length!==26||headers[0]!=='Id'||!headers[7].includes('App Name')||!headers[25].includes('Country/ies for projection'))throw Error('Unexpected form schema; review header mapping before importing');
 const ids=new Set();
 for(const [i,record] of records.entries()){
  if(record.length!==headers.length)throw Error(`Submission row ${i+1} has ${record.length} columns; expected ${headers.length}`);
  if(!/^\d+$/.test(record[0])||ids.has(record[0]))throw Error('Missing, invalid or duplicated submission ID');ids.add(record[0]);
 }
 return {headers,rows:records};
}

export function parseBudget(raw){
 const text=String(raw||'').trim();
 const result={raw:text,amount:null,currency:/€|\bEUR\b/i.test(text)?'EUR':null,status:'REVIEW_REQUIRED',basis:/per market/i.test(text)?'per_market':'unspecified',period:null};
 if(!text||/^(?:n\/?a|no|tbd|to determine)$/i.test(text)){result.status='UNKNOWN';return result;}
 const cleaned=text.replace(/€|\bEUR\b/gi,'').trim();
 const match=cleaned.match(/^(\d+(?:[.,]\d+)*)(\s*[kK])?$/);
 if(match){
  let number=match[1];
  if(/^\d{1,3}(?:[.,]\d{3})+$/.test(number))number=number.replace(/[.,]/g,'');else number=number.replace(',','.');
  const amount=Number(number)*(match[2]?1000:1);
  if(Number.isFinite(amount)&&amount>=0){result.amount=amount;result.status='SINGLE_AMOUNT';}
 }
 return result;
}

export function normaliseLead(values,headers,now){
 const clean=v=>String(v??'').replace(/\u00a0/g,' ').trim();
 const raw=Object.fromEntries(headers.map((h,i)=>[clean(h).replace(/\s+/g,' '),values[i]]));
 const v=values.map(clean),issues=[];
 const aliases={'ES':'Spain','SPAIN':'Spain','FR':'France','FRANCE':'France','DE':'Germany','GERMANY':'Germany','UK':'United Kingdom','GB':'United Kingdom','UNITED KINGDOM':'United Kingdom','IT':'Italy','ITALY':'Italy','PL':'Poland','POLAND':'Poland','SE':'Sweden','SWEDEN':'Sweden','NORDICS':'Nordics','US':'United States','USA':'United States','UNITED STATES':'United States','NL':'Netherlands','NETHERLANDS':'Netherlands','BRAZIL':'Brazil','MEXICO':'Mexico','MÉXICO':'Mexico','PORTUGAL':'Portugal','FINLAND':'Finland','LATVIA':'Latvia','LITHUANIA':'Lithuania','ESTONIA':'Estonia','COLOMBIA':'Colombia','HUNGARY':'Hungary','ROMANIA':'Romania'};
 const tokens=v[25].replace(/ only\.?$/i,'').split(/\s*[,;]\s*/).filter(Boolean);
 const targetMarkets=tokens.length&&tokens.every(t=>aliases[t.toUpperCase()])?[...new Set(tokens.map(t=>aliases[t.toUpperCase()]))]:[];
 const testBudget=parseBudget(v[14]),monthlyBudget=parseBudget(v[15]);
 const events=v[12].split(';').map(clean).filter(Boolean);
 const url=value=>{try{const u=new URL(value);return /^https?:$/.test(u.protocol)?u.href:null;}catch{return null;}};
 const ios=url(v[22]),android=url(v[23]);
 if(!v[7])issues.push('APP_NAME_MISSING');
 if(!targetMarkets.length)issues.push(v[25]?'TARGET_GEOGRAPHY_REQUIRES_REVIEW':'TARGET_GEOGRAPHY_MISSING');
 if(targetMarkets.length>1)issues.push('MULTI_MARKET_ALLOCATION_REQUIRED');
 if(testBudget.amount===null)issues.push('TEST_BUDGET_REQUIRES_REVIEW');
 if(testBudget.currency===null)issues.push('BUDGET_CURRENCY_UNCONFIRMED');
 if(!events.length)issues.push('BILLED_EVENT_MISSING');
 if(!ios&&!android)issues.push('APP_STORE_URL_MISSING');
 if(v[22]&&!ios||v[23]&&!android)issues.push('STORE_URL_INVALID_OR_PLACEHOLDER');
 if(ios&&/play\.google\.com/.test(ios))issues.push('IOS_LINK_IS_ANDROID_STORE');
 if(!/^(Yes|No)$/i.test(v[21]))issues.push('VTA_UNCONFIRMED');
 if(/\bVTA\b.{0,30}(?:confirm|tbc|unknown)/i.test(v[24]))issues.push('VTA_CONFLICT_REVIEW');
 if(/not yet integrated|will implement|not.*integrated with an MMP/i.test(v[20]+' '+v[24]))issues.push('MMP_NOT_READY_OR_CONFLICT');
 if(/(?:budget|minimum).{0,60}(?:validat|confirm)|(?:discussed).{0,30}(?:budget)/i.test(v[24]))issues.push('BUDGET_CONFLICT_REVIEW');
 if(/out.of.store|\bAPK\b/i.test(v[24]))issues.push('OUT_OF_STORE_JOURNEY_REVIEW');
 if(!v[6])issues.push('SUBMITTER_NAME_MISSING');
 issues.push('AD_FORMAT_MISSING','CAMPAIGN_PERIOD_UNCONFIRMED','BD_PDM_ASSIGNMENT_REQUIRED','APPROVED_PRICING_AND_SUPPLY_REQUIRED');
 const normalised={appName:v[7]||null,salesMarket:v[5]||null,submitter:{name:v[6]||null,email:v[4].replace(/^<|>$/g,'')||null},targetMarkets,projectionRaw:v[25],testBudget,monthlyBudget,mmp:v[10]||null,directMmpIntegration:/^yes$/i.test(v[11])?true:/^no$/i.test(v[11])?false:null,billableEvents:events,kpis:v[13]||null,vta:/^yes$/i.test(v[21])?'Yes':/^no$/i.test(v[21])?'No':null,storeUrls:{ios,android},clientRates:{cpiRaw:v[17],cpaRaw:v[18],payoutDiscussionRaw:v[20],approved:false},userFlow:v[19],notes:v[24],proposalSentRaw:v[1],proposalSentReported:/^(done|yes)$/i.test(v[1]),proposalApproved:false,appDownloadsReported:v[9],adFormat:null,platform:null,trackingReady:null,category:null};
 const payload={source:{id:sourceId,submissionId:v[0],receivedAt:now,sourceType:'user_supplied_form_export',timezone:'unknown'},raw:{headers,values,answers:raw},normalised,issues};
 return {lead_id:sourceId+':'+v[0],submission_id:v[0],app_name:v[7],sales_market:v[5],projection_raw:v[25],mmp:v[10],proposal_sent_raw:v[1],intake_status:'NEEDS_REVIEW',issue_count:issues.length,issues_json:JSON.stringify(issues),source_fingerprint:createHash('sha256').update(JSON.stringify({headers,values})).digest('hex'),payload_json:JSON.stringify(payload),imported_at:now};
}
