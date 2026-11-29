export function makeSheetConfig(sheet,range,sourceUrl){
 const headerRow=sheet==='All delivery'?0:1;
 const labels=range.values[headerRow].map(v=>String(v??'').trim());
 const seen=new Map();
 const columns=labels.map((label,index)=>{
  const base=label.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'')||'column_'+(index+1);
  const count=(seen.get(base)||0)+1;seen.set(base,count);
  const name=base+(count>1?'_'+count:'');
  const values=range.values.slice(headerRow+1).map(row=>row[index]).filter(v=>v!==null&&v!==undefined&&v!=='');
  const type=values.length&&values.every(v=>typeof v==='number')?'number':values.length&&values.every(v=>typeof v==='boolean')?'boolean':'string';
  return {name,type,label,index};
 });
 return {sheet,headerRow,columns,sourceUrl,headerRows:structuredClone(range.values.slice(0,headerRow+1))};
}

export function planSheetSync(meta,range,existing,config,runId){
 const sourceKey=JSON.stringify([meta.parentReference.driveId,meta.id,config.sheet]);
 const issues=[],changes=[];let inserted=0,updated=0,unchanged=0,sourceCount=0,displayErrors=0;
 const blocked=()=>({status:'VALIDATION_FAILED',sourceKey,sourceEtag:meta.eTag,sourceCount,inserted:0,updated:0,unchanged:0,rejected:issues.length,missingFromSource:0,changes:[],issues,deleted:0});
 if(!Array.isArray(range.values)||JSON.stringify(range.values.slice(0,config.headerRow+1))!==JSON.stringify(config.headerRows)){
  issues.push({reason:'Worksheet headers changed; review column mapping before importing'});return blocked();
 }
 const previous=new Map();
 for(const row of existing.filter(r=>r.source_key===sourceKey)){
  if(previous.has(row.record_key))issues.push({reason:'Duplicate target row keys'});
  previous.set(row.record_key,row);
 }
 if(issues.length)return blocked();
 const seen=new Set();
 for(let i=config.headerRow+1;i<range.values.length;i++){
  const values=range.values[i];if(values.every(v=>v===null||v===undefined||v===''))continue;
  sourceCount++;const sourceRow=(range.rowIndex||0)+i+1;
  if(values.slice(config.columns.length).some(v=>v!==null&&v!==undefined&&v!==''))issues.push({row:sourceRow,reason:'Unexpected extra populated columns'});
  const recordKey=JSON.stringify([sourceKey,sourceRow]);seen.add(recordKey);
  const raw={headers:config.headerRows,values};
  const fingerprint=JSON.stringify(raw);const old=previous.get(recordKey);
  if(values.some(v=>typeof v==='string'&&/^#+$/.test(v)))displayErrors++;
  const fields={};
  for(const column of config.columns){
   const v=values[column.index]??null;
   if(v!==null&&v!==''&&column.type!=='string'&&typeof v!==column.type)issues.push({row:sourceRow,field:column.label,reason:'Column value type changed; review source'});
   fields[column.name]=v===null||v===''?null:column.type==='string'?String(v):v;
  }
  if(old?.row_fingerprint===fingerprint){unchanged++;continue;}
  if(old)updated++;else inserted++;
  changes.push({...fields,record_key:recordKey,source_key:sourceKey,source_file:meta.name,source_sheet:config.sheet,source_row:sourceRow,
   source_url:config.sourceUrl,source_etag:meta.eTag,source_modified_at:meta.lastModifiedDateTime,
   data_json:JSON.stringify(raw),row_fingerprint:fingerprint,sync_run_id:runId,last_synced_at:new Date().toISOString()});
 }
 if(issues.length)return blocked();
 if(displayErrors)issues.push({reason:'Source contains hash-only displayed values; retained without guessing',affectedRows:displayErrors});
 return {status:'READY',sourceKey,sourceEtag:meta.eTag,sourceCount,inserted,updated,unchanged,rejected:0,missingFromSource:[...previous.keys()].filter(k=>!seen.has(k)).length,changes,issues,deleted:0};
}
