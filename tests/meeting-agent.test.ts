/** @module tests/meeting-agent */
import {expect,test} from 'bun:test';
import * as meeting from '../src/notes.js';

const note={id:'m1',title:'Standup',date:'2026-12-29',createdAt:2,body:'private notes',transcript:'[09:00] Sam: private transcript'};

test('transcript selection retains speaker and time without copying the full transcript',()=>{
  expect(meeting.meetingContext(note,{source:'transcript',text:'private',start:13})).toMatchObject({type:'selection',resourceId:'m1',text:'private',range:expect.stringContaining('[09:00] Sam')});
});

test('workspace transaction reserves completion before dispatch, even on rejection and restart',async()=>{
  const rows=new Map();
  const db={transaction:async(calls:any[])=>calls.map(c=>{
    const key=c.collection+c.id;
    if(c.method==='data.get')return rows.get(key)??null;
    rows.set(key,c.value);return true;
  })};
  const sent:unknown[]=[];
  const send=async(value:unknown)=>{sent.push(value);throw Error('denied')};
  const attempt=(m:any,enabled=false,manual=false)=>meeting.notifyMeeting(db as any,m,enabled,manual,send);
  const ready={...note,transcriptionComplete:true};
  rows.set('meetingsm1',ready);
  await attempt(ready);await attempt(note,true);await attempt({...ready,transcript:' '},true);
  expect(sent).toEqual([]);
  await Promise.allSettled([attempt(ready,true),attempt(ready,true)]);
  await attempt(ready,true);
  expect(sent).toHaveLength(1);
  expect(JSON.stringify(sent)).not.toContain('private');
  expect(sent[0]).toMatchObject({context:[{type:'resource',resourceId:'m1'}]});
  await expect(attempt(ready,true,true)).rejects.toThrow('denied');
  expect(sent).toHaveLength(2);
});

test('a deleted or replaced transcript cannot trigger a stale notification, even on resend',async()=>{
  const ready={...note,transcriptionComplete:true,notifyAgent:true};
  for(const stored of [null,{...ready,transcript:'replacement'},{...ready,transcriptionComplete:false}]){
    const db={transaction:async(calls:any[])=>calls.map(c=>c.method==='data.get'?(c.collection==='meetings'?stored:null):true)};
    for(const manual of [false,true]){
      let sent=false;
      await expect(meeting.notifyMeeting(db as any,ready,true,manual,async()=>{sent=true})).rejects.toThrow('changed');
      expect(sent).toBe(false);
    }
  }
});

test('transcript selection retains a standalone timestamp or speaker label',()=>{
  for(const prefix of ['[09:15:20] ','Sam: ','[09:15] 林：']){
    const context=meeting.meetingContext({...note,participants:['Sam'],transcript:prefix+'private words'},{source:'transcript',start:prefix.length+8,text:'words'});
    expect(context).toMatchObject({range:expect.stringContaining(prefix.trim())});
    expect(JSON.stringify(context)).not.toContain('private');
  }
});
