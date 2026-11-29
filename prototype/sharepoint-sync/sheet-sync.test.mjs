import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {planSheetSync,makeSheetConfig} from './sheet-sync.mjs';
const ranges=JSON.parse(fs.readFileSync(new URL('./source-ranges-all.json',import.meta.url)));
const meta={id:'file',parentReference:{driveId:'drive'},name:'source.xlsx',eTag:'v1',lastModifiedDateTime:'2026-11-03'};
test('all three additional sheets preserve every populated row and every column without duplication on rerun',()=>{
 for(const [sheet,range] of Object.entries(ranges)){
  const config=makeSheetConfig(sheet,range,'source-url');
  const first=planSheetSync(meta,range,[],config,'1');
  assert.equal(first.status,'READY');
  assert.equal(first.sourceCount,range.values.slice(config.headerRow+1).filter(r=>r.some(v=>v!==''&&v!==null)).length);
  assert.equal(first.changes.length,first.sourceCount);
  const preserved=JSON.parse(first.changes[0].data_json);
  assert.deepEqual(preserved.values,range.values[config.headerRow+1]);
  assert.equal(new Set(config.columns.map(c=>c.name)).size,range.columnCount);
  const repeat=planSheetSync(meta,range,first.changes,config,'2');
  assert.equal(repeat.inserted,0);assert.equal(repeat.updated,0);assert.equal(repeat.unchanged,first.sourceCount);
 }
});
test('row edits update their staging slot, header changes block writes, and missing rows are retained',()=>{
 const range=structuredClone(ranges['CTV Fraud']);const config=makeSheetConfig('CTV Fraud',range,'url');
 const first=planSheetSync(meta,range,[],config,'1');
 range.values[2][3]+=1;
 const edit=planSheetSync(meta,range,first.changes,config,'2');
 assert.equal(edit.updated,1);assert.equal(edit.inserted,0);
 range.values.pop();
 assert.equal(planSheetSync(meta,range,first.changes,config,'3').missingFromSource,1);
 range.values[1][0]='Unexpected';
 const invalid=planSheetSync(meta,range,first.changes,config,'4');
 assert.equal(invalid.status,'VALIDATION_FAILED');assert.equal(invalid.changes.length,0);
});
