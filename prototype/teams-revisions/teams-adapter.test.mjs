import test from 'node:test';
import assert from 'node:assert/strict';
import {normaliseTeamsMessage} from './teams-adapter.mjs';
const config={chatId:'test-chat',commandPrefix:'/appiness',replyPrefix:'[Appiness demo]',allowedSenderIds:['harry','coe']};
const message=(content,extra={})=>({id:'m1',chatId:'test-chat',messageType:'message',body:{contentType:'html',content},from:{user:{id:'harry'}},...extra});
test('Teams message becomes a stable session and plain-text command without processing ordinary chats',()=>{
 const event=normaliseTeamsMessage(message('<p>/appiness Increase budget to EUR5250 &amp; keep Germany.</p>'),config);
 assert.equal(event.process,true);assert.equal(event.chatInput,'Increase budget to EUR5250 & keep Germany.');
 assert.equal(event.sessionId,'teams:test-chat');assert.equal(event.messageKey,'test-chat:m1');
 assert.equal(normaliseTeamsMessage(message('hello'),config).process,false);
 assert.equal(normaliseTeamsMessage(message('[Appiness demo] reply'),config).process,false);
 assert.equal(normaliseTeamsMessage(message('/appiness create',{chatId:'other'}),config).process,false);
 assert.equal(normaliseTeamsMessage(message('/appiness create',{from:{application:{id:'bot'}}}),config).process,false);
});
