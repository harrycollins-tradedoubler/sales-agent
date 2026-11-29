from pathlib import Path
p=Path('prototype/v2/handoff.mjs');s=p.read_text(encoding='utf-8')
s=s.replace('// All fixtures are invented for this demo. No third-party data was retrieved.', "import {userMarketCapResource,resolveMarketCap} from './market-caps.mjs';\n// R2 is user supplied. Other resource fixtures remain invented; no third-party data was retrieved.")
s=s.replace("data_json:JSON.stringify(data)}));", "data_json:JSON.stringify(data)})).map(row=>row.resource_id==='R2'?userMarketCapResource:row);")
s=s.replace("    const matches=rows.filter", """    if(id==='R2'){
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
    const matches=rows.filter""")
s=s.replace("  const required=['appUrl'", """  const forecastInstalls=out.installs??out.marketCappedBudgetInstalls;
  out.marketRangeStatus=canCap&&Number.isFinite(forecastInstalls)?(forecastInstalls<cap.minimum?'BELOW_REFERENCE_MINIMUM':'WITHIN_REFERENCE_RANGE'):'UNAVAILABLE';
  if(out.marketRangeStatus==='BELOW_REFERENCE_MINIMUM')gaps.push(`R2: forecast of ${forecastInstalls} installs is below the ${cap.minimum} monthly reference minimum for ${cap.market} / ${cap.adFormat}. Review budget and Supply; do not increase the forecast to the minimum.`);
  const required=['appUrl'""")
s=s.replace("appDetails:{name:brief.advertiser", "adFormat:brief.adFormat||null,marketRange:canCap?{minimum:cap.minimum,maximum:cap.limit,unit:cap.unit,period:cap.period,status:out.marketRangeStatus}:null,appDetails:{name:brief.advertiser")
p.write_text(s,encoding='utf-8')
