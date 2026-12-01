import test from 'node:test';
import assert from 'node:assert/strict';
import { syncMeeting } from '../lib/meeting.ts';
const secrets = {GOOGLE_CLIENT_ID:'test',GOOGLE_CLIENT_SECRET:'test',GOOGLE_REFRESH_TOKEN:'test'};
const booking = {id:'12345678-1234-1234-1234-123456789abc',service:'premiere',status:'confirmed',start:Date.UTC(2026,11,7,8,30),end:Date.UTC(2026,11,7,10,30),eventId:null};
function network(responses) {
  const calls=[];
  return {calls, fetch: async (url,options={})=>{
    calls.push({url,options});
    const next=responses.shift();
    assert(next,'Unexpected network call');
    return new Response(JSON.stringify(next.body),{status:next.status||200});
  }};
}
test('energetic treatments never contact Google or create a video link',async()=>{
  const net=network([]);
  assert.equal(await syncMeeting({...booking,service:'energetique'}, {},net.fetch),null);
  assert.equal(net.calls.length,0);
});
test('both video services create a deterministic Meet event covering the reserved slot',async()=>{
  for(const service of ['premiere','naturopathie']) {
    const net=network([{body:{access_token:'test'}},{status:404,body:{}},{body:{hangoutLink:'https://meet.google.com/test-meet'}}]);
    const result=await syncMeeting({...booking,service},secrets,net.fetch);
    assert.equal(result.url,'https://meet.google.com/test-meet');
    const call=net.calls[2];
    assert.equal(call.options.method,'POST');
    assert(call.url.includes('conferenceDataVersion=1'));
    const event=JSON.parse(call.options.body);
    assert.equal(event.id,booking.id.replaceAll('-',''));
    assert.equal(event.summary,'Consultation avec Marie Gueuns');
    assert.equal(Date.parse(event.end.dateTime)-Date.parse(event.start.dateTime),120*60000);
    assert.equal(event.conferenceData.createRequest.conferenceSolutionKey.type,'hangoutsMeet');
  }
});
test('rescheduling updates existing event and reuses its video link',async()=>{
  const net=network([{body:{access_token:'test'}},{body:{id:'saved'}},{body:{hangoutLink:'https://meet.google.com/existing'}}]);
  const result=await syncMeeting({...booking,eventId:'saved',start:booking.start+86400000,end:booking.end+86400000},secrets,net.fetch);
  assert.equal(net.calls[2].options.method,'PATCH');
  assert(net.calls[2].url.includes('/saved?'));
  assert.equal(result.url,'https://meet.google.com/existing');
});
test('cancellation deletes the event without creating another',async()=>{
  const net=network([{body:{access_token:'test'}},{status:410,body:{}}]);
  assert.equal(await syncMeeting({...booking,status:'cancelled',eventId:'saved'},secrets,net.fetch),null);
  assert.equal(net.calls[1].options.method,'DELETE');
  assert.equal(net.calls.length,2);
});
test('pending conference creation remains retryable instead of emailing an empty link',async()=>{
  const net=network([{body:{access_token:'test'}},{status:404,body:{}},{body:{conferenceData:{createRequest:{status:{statusCode:'pending'}}}}}]);
  await assert.rejects(syncMeeting(booking,secrets,net.fetch),/Google prépare/);
});
