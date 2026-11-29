export function planSync(meta,range,existing,config,runId){
 const sourceKey=JSON.stringify([meta.parentReference.driveId,meta.id,config.sheet]);
 const issues=[];
 const blocked=()=>({status:'VALIDATION_FAILED',sourceKey,sourceEtag:meta.eTag,sourceCount:0,inserted:0,updated:0,unchanged:0,rejected:issues.length,issues,changes:[],deleted:0,missingFromSource:0});
 if(!Array.isArray(range.values)||!Array.isArray(range.values[0])){issues.push({reason:'Missing header row'});return blocked();}
 const headers=range.values[0].map(value=>String(value??'').trim());
 const required=['AppsFlyer ID','Event Time','Event Name','Campaign','Country Code','Event Revenue','Event Revenue Currency','Event Revenue USD','Media Source'];
 for(const header of required)if(!headers.includes(header))issues.push({field:header,reason:'Required source column missing'});
 if(headers.some(header=>!header)||new Set(headers).size!==headers.length)issues.push({reason:'Blank or duplicate source headers'});
 const currentExisting=existing.filter(row=>row.source_key===sourceKey);
 if(new Set(currentExisting.map(row=>row.record_key)).size!==currentExisting.length)issues.push({reason:'Duplicate keys already exist in target table'});
 if(issues.length)return blocked();
 const changes=[];let inserted=0,updated=0,unchanged=0,sourceCount=0;
 const seen=new Set();
 for(let index=1;index<range.values.length;index++){
  const values=range.values[index];if(values.every(value=>value===null||value===''||value===undefined))continue;
  sourceCount++;
  const sourceRow=(range.rowIndex||0)+index+1;
  if(values.slice(headers.length).some(value=>value!==null&&value!=='')){issues.push({row:sourceRow,reason:'Populated values beyond known headers'});continue;}
  const raw=Object.fromEntries(headers.map((header,column)=>[header,values[column]??null]));
  for(const field of ['AppsFlyer ID','Event Time','Event Name','Campaign']){
   if(raw[field]===null||!String(raw[field]).trim())issues.push({row:sourceRow,field,reason:'Missing event identity'});
  }
  if(typeof raw['AppsFlyer ID']==='number'&&!Number.isSafeInteger(raw['AppsFlyer ID']))issues.push({row:sourceRow,field:'AppsFlyer ID',reason:'Unsafe numeric identifier; keep IDs as text'});
  for(const field of ['Event Revenue','Event Revenue USD']){
   const value=raw[field];if(value!==null&&value!==''&&(typeof value!=='number'||!Number.isFinite(value)))issues.push({row:sourceRow,field,reason:'Expected a numeric amount or blank'});
  }
  if(raw['Event Revenue Currency']!==null&&raw['Event Revenue Currency']!==''&&!/^[A-Z]{3}$/.test(raw['Event Revenue Currency']))issues.push({row:sourceRow,field:'Event Revenue Currency',reason:'Expected three-letter currency code'});
  const recordKey=JSON.stringify([sourceKey,raw['AppsFlyer ID'],raw['Event Time'],raw['Event Name'],raw.Campaign,raw['App ID']??null]);
  if(seen.has(recordKey))issues.push({row:sourceRow,reason:'Duplicate event identity in source'});
  seen.add(recordKey);
  const fingerprint=JSON.stringify(Object.fromEntries(Object.entries(raw).sort(([left],[right])=>left.localeCompare(right))));
  const previous=currentExisting.find(row=>row.record_key===recordKey);
  if(previous?.row_fingerprint===fingerprint&&previous.source_row===sourceRow){unchanged++;continue;}
  if(previous)updated++;else inserted++;
  changes.push({record_key:recordKey,source_key:sourceKey,source_file:meta.name,source_sheet:config.sheet,
   source_row:sourceRow,source_url:config.sourceUrl,source_etag:meta.eTag,
   source_modified_at:meta.lastModifiedDateTime,appsflyer_id:String(raw['AppsFlyer ID']),event_time:String(raw['Event Time']),
   event_name:String(raw['Event Name']),campaign:String(raw.Campaign),country_code:String(raw['Country Code']||''),
   media_source:String(raw['Media Source']||''),event_revenue:raw['Event Revenue']===''?null:raw['Event Revenue'],
   revenue_currency:String(raw['Event Revenue Currency']||''),event_revenue_usd:raw['Event Revenue USD']===''?null:raw['Event Revenue USD'],
   app_id:String(raw['App ID']||''),platform:String(raw.Platform||''),deduction_status:String(raw.Status||''),deduction_reason:String(raw.Reason||''),
   data_json:JSON.stringify(raw),row_fingerprint:fingerprint,sync_run_id:runId,last_synced_at:new Date().toISOString(),
  });
 }
 if(issues.length)return {...blocked(),sourceCount};
 return {status:'READY',sourceKey,sourceEtag:meta.eTag,sourceCount,inserted,updated,unchanged,rejected:0,issues:[],changes,deleted:0,
  missingFromSource:currentExisting.filter(row=>!seen.has(row.record_key)).length};
}
