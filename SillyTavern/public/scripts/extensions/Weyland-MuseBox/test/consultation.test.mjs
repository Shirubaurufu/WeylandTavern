import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, consult, cleanSuggestion, parseAdvice, partialAdvice } from '../app/core.js';
import { readReply } from '../app/museStream.js';

test('weights are suffixes with separate budgets across the entire profile', () => {
    const example='sensitive ++ outgoing + romantically shy + charismatic ++ natural leader ++ disconcertingly empathetic';
    assert.equal(cleanSuggestion('base',example),'sensitive++, outgoing+, romantically shy+, charismatic++, natural leader++, disconcertingly empathetic');
    const more='A+++, B+++, C+++\nD++, E++, F++, G++, H+, I+, J+, K+, L+, M+';
    assert.equal(cleanSuggestion('base',more),'A+++, B+++, C\nD++, E++, F++, G, H+, I+, J+, K+, L+, M');
});
test('appearance and outfit suggestions never carry weights',()=>{
    const changes={appearance:'blue eyes++ + red hair',outfit:'black, ripped jeans + cotton black and red button-up plaid shirt + beanie when cold outside'};
    const result=parseAdvice(JSON.stringify({comment:'Nice!',changes}),false);
    assert.equal(result.changes.appearance,'blue eyes, red hair');
    assert.equal(result.changes.outfit,'black, ripped jeans, cotton black and red button-up plaid shirt, beanie when cold outside');
});
test('deleted answers and attached notes stay out of subsequent questions',()=>{
    const p=blank('Me');
    p.notes='secret';
    const msg=consult(p,[{q:'gone',deleted:true},{q:'nope',privateTurn:true},{q:'ok',comment:'yay'}],'hi','Discuss',false);
    assert.deepEqual(JSON.parse(msg[1].content).discussion,[{q:'ok',comment:'yay'}]);
    assert.ok(!msg[1].content.includes('secret'));
});
test('streaming displays only comment through arbitrary JSON splits, escapes and fences',()=>{
    const comment='Hey "babe"!\nWho’s this?~ ✨';
    const message='```json\n'+JSON.stringify({comment,changes:{base:'DO NOT SHOW'}}).replace('✨','\\u2728')+'\n```';
    for(let n=1;n<=message.length;n++)assert.ok(comment.startsWith(partialAdvice(message.slice(0,n))));
    assert.equal(partialAdvice(message),comment);
    assert.equal(partialAdvice('Book Club!',true),'Book Club!');
});
test('host streams cumulative text, skips reasoning and supports non-stream responses',async()=>{
    const seen=[];
    const result=await readReply(async function*(){
        yield {state:{reasoning:'private'}};
        yield {text:'hi'};
        yield {text:'hi',state:{reasoning:'private'}};
        yield {text:'hi!'};
    },t=>seen.push(t));
    assert.deepEqual(seen,['hi','hi!']);
    assert.equal(result.content,'hi!');
    assert.equal(await readReply('whole reply'),'whole reply');
    await assert.rejects(readReply(async function*(){}),/Empty/);
    const c=new AbortController();
    await assert.rejects(readReply(async function*(){yield {text:'a'};yield {text:'b'}},()=>c.abort(),c.signal),{name:'AbortError'});
});

test('WeyPhone sends one streaming chat request with no extra reasoning or reruns',async()=>{
    const {requestReply}=await import('../app/museStream.js');
    const wp=await import('../../Weyland-WeyPhone/lib/generation.js');
    const controller=new AbortController(), seen=[], frames=[];
    const context={chatCompletionSettings:{chat_completion_source:'openai'},ChatCompletionService:{
        async processRequest(payload,options,extract,signal){
            seen.push(payload);
            assert.equal(signal,controller.signal);
            return async function*(){yield {text:'Hey'};yield {text:'Hey!'}};
        },
    }};
    const result=await wp.sendMessageWithFallback({
        profileId:wp.LIVE_CONNECTION,
        messages:consult(blank('Piper'),[],'Ideas?','Discuss',false),
        model:'claude-sonnet-4-5',fallbackModel:'unused',
        sendRequest:(id,messages,model)=>requestReply(
            stream=>wp.phoneSendRequest(context,id,messages,2400,{stream,signal:controller.signal},{model}),
            txt=>frames.push(txt),controller.signal),
    });
    assert.deepEqual(frames,['Hey','Hey!']);
    assert.equal(wp.extractResponseText(result),'Hey!');
    assert.equal(seen.length,1);
    assert.equal(seen[0].stream,true);
    assert.equal(seen[0].reasoning_effort,undefined);
    assert.equal(seen[0].thinking,undefined);
});
test('only explicit lack of streaming support retries without streaming',async()=>{
    const {requestReply}=await import('../app/museStream.js');
    const calls=[],signal=new AbortController().signal;
    const result=await requestReply(async stream=>{
        calls.push(stream);
        if(stream)throw new Error('API request failed',{cause:{error:{message:'Streaming not supported'}}});
        return {content:'OK'};
    },()=>{},signal);
    assert.equal(result.content,'OK');
    assert.deepEqual(calls,[true,false]);
    let tried=0;
    await assert.rejects(requestReply(async()=>{tried++;throw Error('Offline')},()=>{},signal),/Offline/);
    assert.equal(tried,1);
});
test('Ask Muse sends only the picked length word, no size or paragraph rules, and keeps periods (2026-12-17)',()=>{
    for(const mode of ['Discuss','Book Club']){
        const sys=consult(blank('Piper'),[],'hi',mode,false,'Long')[0].content;
        assert.ok(sys.endsWith('Requested response length: Long'),mode);
        assert.ok(!/\d+ words|short paragraphs|short response|No periods/.test(sys),mode);
    }
    assert.ok(consult(blank('Piper'),[],'hi','Discuss',false,'bogus')[0].content.endsWith('Requested response length: Medium'));
    assert.equal(parseAdvice(JSON.stringify({comment:'Mmm. Okay. Love it!'}),false).comment,'Mmm. Okay. Love it!');
});
test('consult tolerates empty wardrobe and readReply handles non-iterable responses',async()=>{
    const p=blank('NoWardrobe');
    p.wardrobe={};
    p.current='missing';
    assert.ok(Array.isArray(consult(p,[],'hello','Discuss',false,'Medium')));
    const {readReply}=await import('../app/museStream.js');
    const direct=await readReply({content:'Direct reply'},()=>{});
    assert.deepEqual(direct,{content:'Direct reply'});
});
