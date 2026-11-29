// Transcribed from the user's market-cap table on 3 November 2026.
// Minimum is a reference range, confirmed by the user; never guaranteed delivery.
const display=[['UK',10000,80000],['DE',10000,80000],['FR',10000,50000],['NL',7500,25000],['ES',7500,30000],['IT',7500,20000],['PL',7500,30000],['SE',7500,20000],['Nordics',20000,50000],['US',20000,100000]];
const ctv=[['UK',10000,80000],['DE',10000,80000],['FR',10000,50000],['NL',5000,20000],['ES',5000,25000],['IT',5000,15000],['PL',5000,25000],['SE',5000,15000],['Nordics',15000,40000],['US',20000,100000]];
export const userMarketCapResource={resource_id:'R2',name:'Market caps - user supplied Display / CTV',market:'ALL',platform:'ALL',category:'ALL',currency:'N/A',owner:'Not supplied',source_location:'user-provided://sales-agent/market-caps/2026-11-03',resource_version:'user-supplied-2026-11-03-v1',retrieved_at:'2026-11-03T00:00:00Z',valid_until:'',refresh_days:0,demo_only:false,status:'user_provided',data_json:JSON.stringify({kind:'monthly_install_range',unit:'installs',period:'monthly',minimumMeaning:'reference_range',providedOn:'2026-11-03',effectiveFrom:null,effectiveUntil:null,refreshFrequency:null,owner:null,minimumConfirmedByUser:true,ranges:[...display.map(([market,min,max])=>({market,adFormat:'Display',min,max})),...ctv.map(([market,min,max])=>({market,adFormat:'CTV',min,max}))]})};

export function resolveMarketCap(data,brief) {
 const key=String(brief.market||'').trim().toUpperCase();
 const aliases={'UNITED KINGDOM':'UK','GREAT BRITAIN':'UK','GB':'UK','GERMANY':'DE','FRANCE':'FR','NETHERLANDS':'NL','SPAIN':'ES','ITALY':'IT','POLAND':'PL','SWEDEN':'SE','UNITED STATES':'US','UNITED STATES OF AMERICA':'US','USA':'US','NORDICS':'Nordics'};
 const market=aliases[key]||key;
 if(!data||data.kind!=='monthly_install_range'||data.unit!=='installs'||data.period!=='monthly'||data.minimumMeaning!=='reference_range'||!Array.isArray(data.ranges))return {cap:null,issues:['R2: invalid monthly install range schema; no cap applied.']};
 if(!['Display','CTV'].includes(brief.adFormat))return {cap:null,issues:['R2: choose Display or CTV explicitly; ad format is missing or unsupported. Image/Video is not a Display/CTV mapping.']};
 // The existing demo is 30 days. Preserve the monthly source; do not prorate other periods.
 if(Number(brief.durationDays)!==30)return {cap:null,issues:['R2: monthly ranges are only applied to the existing 30-day demo; other durations require period review.']};
 const matches=data.ranges.filter(r=>r.market===market&&r.adFormat===brief.adFormat);
 if(matches.length!==1)return {cap:null,issues:['R2: no unique monthly range matches the exact market and ad format. Nordics is a separate regional row, not an additional country allowance.']};
 const row=matches[0];
 if(![row.min,row.max].every(n=>Number.isSafeInteger(n)&&n>=0)||row.min>row.max)return {cap:null,issues:['R2: invalid minimum/maximum install range; no cap applied.']};
 return {cap:{kind:'volume',unit:'installs',period:'monthly',periodDays:30,periodNote:'Monthly reference used for the 30-day demo; no calendar-month or duration proration.',market:row.market,adFormat:row.adFormat,minimum:row.min,limit:row.max,minimumMeaning:'reference_range',sourceVersion:'user-supplied-2026-11-03-v1'},issues:[]};
}
