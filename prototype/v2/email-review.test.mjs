import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveSubmission,versionProposal,buildReviewEmail,identifyInitialSubmission} from './email-review.mjs';
import {prepareStoredCampaign} from './presentation.mjs';
const now='2026-11-11T14:00:00Z';
test('short and readable lead references work; missing references get a helpful notice',()=>{
 assert.equal(identifyInitialSubmission({'Sales lead reference':'1'}).campaignId,'APP-1');
 assert.equal(identifyInitialSubmission({'Sales lead reference':' My first   test '}).campaignId,'APP-MY FIRST TEST');
 assert.equal(identifyInitialSubmission({'Sales lead reference':'demo-2026-002'}).campaignId,'APP-DEMO-2026-002');
 const missing=identifyInitialSubmission({'Sales lead reference':'  '});
 const result=resolveSubmission(missing,[],now);assert.equal(result.process,false);assert.match(result.message,/Enter a Sales lead reference/);
});
test('feedback changes keep one campaign and retain the original proposal',()=>{
 const original={campaignId:'LEAD-ONE',brief:{advertiser:'DemoShop',budget:5250,market:'Germany'},status:'READY_FOR_HUMAN_REVIEW',approved:false};
 const row=versionProposal(prepareStoredCampaign(original,{coverNote:'Draft',nextSteps:[]},now),{campaignId:'LEAD-ONE',version:1,reviewToken:'secret',previous:null,feedback:''},now);
 const next=resolveSubmission({kind:'revision',campaignId:'LEAD-ONE',version:'1',token:'secret',changes:{budget:'7000'},feedback:'Higher test budget'},[row],now);
 assert.equal(next.context.campaignId,'LEAD-ONE');assert.equal(next.context.brief.budget,'7000');
 const updated=versionProposal(prepareStoredCampaign({...original,brief:next.context.brief},{coverNote:'Revised draft',nextSteps:[]},now),next.context,now);
 const payload=JSON.parse(updated.payload_json);assert.equal(payload.proposalVersion,2);assert.equal(payload.history.length,1);
 assert.equal(payload.history[0].brief.budget,5250);assert.equal(payload.brief.budget,'7000');assert.equal(payload.approved,false);
});
test('duplicate initial submissions stop, while explicit unavailable inputs stay unknown',()=>{
 const p={brief:{budget:5250,market:'Germany'},proposalVersion:1,reviewToken:'secret'};
 const rows=[{campaign_id:'ONE',payload_json:JSON.stringify(p)}];
 assert.equal(resolveSubmission({kind:'initial',campaignId:'ONE'},rows,now).process,false);
 const next=resolveSubmission({kind:'revision',campaignId:'ONE',version:'1',token:'secret',changes:{budget:'UNAVAILABLE',market:'UNAVAILABLE'}},rows,now);
 assert.equal(next.context.brief.budget,null);assert.equal(next.context.brief.market,'');
});
test('email goes only to Harry and safely includes a versioned review link',()=>{
 const row={campaign_id:'ONE',payload_json:JSON.stringify({brief:{advertiser:'<script>bad</script>',market:'Germany',currency:'EUR'},proposalVersion:2,reviewToken:'secret',status:'PENDING_SUPPLY',publisherCost:null,questions:['Confirm supply'],resourceGaps:[]})};
 const mail=buildReviewEmail(row,'https://example.com/form/review');
 assert.equal(mail.to,'harry.collins@tradedoubler.com');assert.match(mail.subject,/v2/);
 assert.match(mail.html,/campaign=ONE/);assert.match(mail.html,/version=2/);assert.match(mail.html,/token=secret/);
 assert.ok(!mail.html.includes('<script>'));assert.match(mail.html,/Unconfirmed/);
});
test('review links reject stale versions, bad tokens and unsupported changes',()=>{
 const p={brief:{budget:5250},proposalVersion:2,reviewToken:'secret'};
 const rows=[{campaign_id:'ONE',payload_json:JSON.stringify(p)}];
 const input={kind:'revision',campaignId:'ONE',version:'2',token:'secret',changes:{budget:'7000'}};
 assert.throws(()=>resolveSubmission({...input,version:'1'},rows,now),/out of date/);
 assert.throws(()=>resolveSubmission({...input,token:'bad'},rows,now),/Invalid review/);
 assert.throws(()=>resolveSubmission({...input,changes:{clientCpi:0.01}},rows,now),/Unsupported/);
 assert.throws(()=>resolveSubmission({...input,changes:{budget:'-1'}},rows,now),/positive budget/);
 assert.throws(()=>resolveSubmission({...input,changes:{budget:''}},rows,now),/positive budget/);
 assert.throws(()=>resolveSubmission(input,[...rows,...rows],now),/Duplicate/);
});
