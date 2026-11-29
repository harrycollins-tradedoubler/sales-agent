export function normaliseTeamsMessage(message,config){
 const ignore=reason=>({process:false,reason});
 if(message.chatId!==config.chatId)return ignore('Outside selected chat');
 if(!message.id||message.messageType&&message.messageType!=='message'||message.deletedDateTime)return ignore('Not a live message');
 const sender=message.from?.user?.id;
 if(!sender||message.from?.application)return ignore('Not a user message');
 if(config.allowedSenderIds?.length&&!config.allowedSenderIds.includes(sender))return ignore('Sender outside pilot');
 let text=String(message.body?.content||'');
 if(message.body?.contentType==='html')text=text.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/<br\s*\/?\s*>|<\/p>|<\/div>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/&quot;/gi,'"').replace(/&#39;/g,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)));
 text=text.trim();
 if(text.startsWith(config.replyPrefix))return ignore('Automation reply');
 if(!text.toLowerCase().startsWith(config.commandPrefix.toLowerCase()+' ')&&text.toLowerCase()!==config.commandPrefix.toLowerCase())return ignore('Not addressed to Appiness');
 const chatInput=text.slice(config.commandPrefix.length).trim()||'help';
 if(chatInput.length>4000)return ignore('Message too long for pilot');
 return {process:true,sessionId:'teams:'+config.chatId,chatInput,messageKey:config.chatId+':'+message.id,messageId:String(message.id),senderId:sender,chatId:config.chatId};
}
