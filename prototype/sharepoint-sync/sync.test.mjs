import test from 'node:test';
import assert from 'node:assert/strict';
import { planSync } from './sync.mjs';

const meta={id:'FILE-1',parentReference:{driveId:'DRIVE-1'},eTag:'v1',lastModifiedDateTime:'2026-11-03T10:00:00Z',name:'Test.xlsx'};
const config={sheet:'Client deductions',sourceUrl:'https://example.test/source'};
const range={rowIndex:0,columnIndex:0,values:[['AppsFlyer ID','Event Time','Event Name','Campaign','Country Code','Event Revenue','Event Revenue Currency','Event Revenue USD','Media Source'],['ID1','2026-09-01 12:00:00','purchase','Campaign A','DE',10,'EUR',11,'Publisher A']]};

test('new records are keyed by event identity and repeat imports are idempotent',()=>{
 const first=planSync(meta,range,[],config,'RUN1');
 assert.equal(first.status,'READY');assert.equal(first.inserted,1);assert.equal(first.changes.length,1);
 const second=planSync(meta,range,first.changes,config,'RUN2');
 assert.equal(second.changes.length,0);assert.equal(second.unchanged,1);
});

test('non-key edits update the same event and moving rows does not change identity',()=>{
 const first=planSync(meta,range,[],config,'RUN1');
 const changed=structuredClone(range);changed.values[1][5]=20;
 const next=planSync({...meta,eTag:'v2'},changed,first.changes,config,'RUN2');
 assert.equal(next.updated,1);assert.equal(next.inserted,0);
 assert.equal(next.changes[0].record_key,first.changes[0].record_key);
 assert.equal(next.changes[0].event_revenue,20);
 const reordered={...range,values:[range.values[0],[],range.values[1]]};
 const moved=planSync(meta,reordered,first.changes,config,'RUN3');
 assert.equal(moved.updated,1);assert.equal(moved.changes[0].source_row,3);
 assert.equal(moved.changes[0].record_key,first.changes[0].record_key);
});

test('invalid amounts, missing identity, duplicate events and header drift block all writes',()=>{
 const cases=[];
 const invalid=structuredClone(range);invalid.values[1][5]='not a number';cases.push(invalid);
 const missing=structuredClone(range);missing.values[1][0]='';cases.push(missing);
 cases.push({...range,values:[...range.values,range.values[1]]});
 cases.push({...range,values:[['Unexpected column'],['value']]});
 for(const input of cases){const plan=planSync(meta,input,[],config,'RUN');assert.equal(plan.status,'VALIDATION_FAILED');assert.equal(plan.changes.length,0);assert.ok(plan.issues.length);}
});

test('missing source rows are retained and zero amounts remain zero',()=>{
 const zero=structuredClone(range);zero.values[1][5]=0;
 const first=planSync(meta,zero,[],config,'RUN1');assert.equal(first.changes[0].event_revenue,0);
 const empty=planSync(meta,{...range,values:[range.values[0]]},first.changes,config,'RUN2');
 assert.equal(empty.changes.length,0);assert.equal(empty.missingFromSource,1);assert.equal(empty.deleted,0);
});
