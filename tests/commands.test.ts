/** @module tests/commands */
import {test,expect} from 'bun:test';
import {commands} from '../src/commands.js';
import {localDate} from '../src/notes.js';
import type {database} from '@mentalok.io/app-sdk/database';
test('meeting tools share the editor database, protect deletes and export notes',async()=>{
 const docs=new Map<string,any>();
 const db={transaction:async(calls:any[])=>calls.map(c=>c.method==='data.put'?docs.set(c.collection+c.id,c.value):docs.delete(c.collection+c.id)),collection:(name:string)=>({get:async(id:string)=>docs.get(name+id),put:async(id:string,value:any)=>docs.set(name+id,value),delete:async(id:string)=>docs.delete(name+id),
 list:async({after}:any)=>after?[]:[...docs].filter(([key])=>key.startsWith(name)).map(([id,value])=>({id,value})),
 query:async(_:string,id:string,{after}:any)=>after?[]:[...docs.values()].filter(v=>v.meetingId===id).map(value=>({id:String(value.sequence),value}))})} as unknown as typeof database;
 let confirmed=false, duringConfirm=()=>{};
 const run=commands(db,async()=>{duringConfirm();return confirmed});
 const create=await run('create_meeting',{title:'Plan'},'');
 const id=create.select!;
 expect(create.output).toMatchObject({date:localDate(),id});
 expect((await run('list_meetings',{date:localDate()},id)).output).toMatchObject({meetings:[{id}]});
 expect((await run('open_meeting',{id},'')).select).toBe(id);
 const read=async()=> (await run('get_meeting',{},id)).output as any;
 const write=async(op:string,data:Record<string,unknown>)=>{
   const result=await run(op,{...data,expectedRevision:(await read()).revision},id);
   if(op!=='delete_meeting')expect(result.output).toMatchObject({id,revision:(await read()).revision,...(op==='update_meeting'?{title:'Review',participants:['Jo']}:{ok:true})});
   return result;
 };
 const live=()=>({...docs.get('meetings'+id),body:'- [ ] unsaved'});
 expect((await run('get_meeting',{},id,live)).output).toMatchObject({body:'- [ ] unsaved'});
 expect((await run('search_meetings',{query:'unsaved'},id,live)).output).toMatchObject({meetings:[{id}]});
 expect(docs.get('meetings'+id).body).toBe('');
 expect((await run('get_meeting',{},id,()=>({ ...live(),id:'other'}))).output).toEqual({error:'conflict'});
 expect((await run('open_meeting',{id},'',undefined,async()=>false)).output).toEqual({error:'conflict'});
 const stale=(await read()).revision;
 expect(stale).toBeTruthy();
 await write('update_meeting',{participants:['Jo'],title:'Review'});
 for(const op of ['update_meeting','update_note','delete_note','delete_meeting']){
   for(const expectedRevision of [undefined,stale])expect((await run(op,{id,expectedRevision,title:'bad',body:'bad'},id)).output).toEqual({error:'conflict'});
 }
 docs.set('batches1',{meetingId:id,sequence:1,points:['old'],actions:[],decisions:[]});
 await write('update_note',{sequence:1,points:['budget'],decisions:['Ship'],actions:['Call','Review']});
 await write('update_note',{body:'- [x] sent\nkeep'});
 const focus=async(group:string)=>(await run('get_meeting',{group},id)).output as any;
 expect((await focus('decisions')).items).toEqual([{sequence:1,index:0,text:'Ship'}]);
 const actions=await focus('actions');
 expect(actions.items).toEqual([{index:0,text:'sent',done:true},{sequence:1,index:0,text:'Call',done:false},{sequence:1,index:1,text:'Review',done:false}]);
 await write('update_note',{group:'actions',index:0,done:false});
 expect((await read()).body).toBe('- [ ] sent\nkeep');
 const patch={group:'actions',sequence:1,index:1,text:'Reviewed'};
 expect((await run('update_note',{...patch,expectedRevision:actions.revision},id)).output).toEqual({error:'conflict'});
 await write('update_note',patch);
 expect((await read()).notes[0].actions).toEqual(['Call','Reviewed']);
 await write('update_note',{group:'actions',sequence:1,index:1,done:true});
 expect((await focus('actions')).items[2].done).toBe(true);
 await write('update_note',{group:'decisions',sequence:1,index:0,text:'Delay'});
 expect((await focus('decisions')).items[0].text).toBe('Delay');
 expect((await run('update_note',{body:'lost',expectedRevision:(await read()).revision},id,undefined,async()=>false)).output).toEqual({error:'conflict'});
 expect((await read()).body).toBe('- [ ] sent\nkeep');
 expect((await run('search_meetings',{query:'budget'},id)).output).toMatchObject({meetings:[{id}]});
 expect((await run('get_meeting',{},id)).output).toMatchObject({title:'Review',participants:['Jo'],notes:[{points:['budget']}]});
 expect(JSON.stringify((await run('export_meeting',{},id)).output)).toContain('budget');
 await write('delete_note',{sequence:1});
 expect((await read()).notes).toEqual([]);
 expect((await write('delete_meeting',{id})).output).toMatchObject({cancelled:true});
 confirmed=true;duringConfirm=()=>{docs.get('meetings'+id).body='new'};
 expect((await write('delete_meeting',{id})).output).toEqual({error:'conflict'});
 expect(docs.has('meetings'+id)).toBe(true);
 await write('delete_meeting',{id});expect(docs.has('meetings'+id)).toBe(false);
});

test('receipt identifies intended content even if another edit lands before put resolves',async()=>{
 const original={id:'m',title:'Plan',body:'old',date:'2026-12-30',createdAt:1};
 let saved=original;
 const db:any={collection:()=>({get:async()=>saved,query:async()=>[],put:async(_:string,value:typeof original)=>{saved={...value,body:'later'}}})};
 const run=commands(db,async()=>true);
 const read=async(body?:string)=>(await run('get_meeting',{},'m',body?()=>({...original,body}):undefined)).output as any;
 const intended=await read('intended');
 const result=await run('update_note',{body:'intended',expectedRevision:(await read()).revision},'m');
 expect(result.output).toEqual({ok:true,id:'m',revision:intended.revision});
 expect((await read()).revision).not.toBe(intended.revision);
});

test('every live JSON page identifies the meeting',async()=>{
 const db:any={collection:()=>({query:async()=>[]})};
 const run=commands(db,async()=>true);
 const live=()=>({id:'m',title:'Plan',body:'x'.repeat(5000),date:'2026-12-30',createdAt:1});
 const page=(await run('get_meeting',{},'m',live)).output as any;
 expect(page).toMatchObject({id:'m',nextOffset:3000});
 expect((await run('get_meeting',{offset:page.nextOffset,expectedRevision:page.revision},'m',live)).output).toMatchObject({id:'m',revision:page.revision,nextOffset:null});
});

test('guarded append checks live revision, persists once and verifies by request even after undo',async()=>{
 const rows=new Map<string,any>([['meetingsm',{id:'m',date:'2026-12-30',title:'A',body:'x'.repeat(5000),createdAt:1}]]);
 const db:any={transaction:async(calls:any[])=>calls.map(c=>rows.set(c.collection+c.id,c.value)),collection:(name:string)=>({
   get:async(id:string)=>rows.get(name+id),put:async(id:string,value:any)=>rows.set(name+id,value),
   query:async(_:string,id:string,{after}:any)=>after?[]:[...rows.values()].filter(v=>v.meetingId===id&&v.points).map(value=>({id:String(value.sequence),value}))
 })};
 const run=commands(db,async()=>true);
 const read=async()=> (await run('get_meeting',{requestId:'r'},'m')).output as any;
 const {revision}=await read();
 const data={requestId:'r',sequence:42,points:['Plan'],actions:[],decisions:[],expectedRevision:revision};
 const append=async(extra={})=>(await run('append_note',{...data,...extra},'m')).output;
 expect(await append({expectedRevision:'stale'})).toEqual({error:'conflict'});
 expect((await run('append_note',data,'m',undefined,async()=>false)).output).toEqual({error:'conflict'});
 expect(await read()).toMatchObject({id:'m',committed:false,notes:[]});
 const result={id:'m',requestId:'r',sequence:42,queued:false,committed:true};
 expect(await append()).toMatchObject(result);
 expect(await append({sequence:43})).toMatchObject(result);
 expect(await append({points:['Changed']})).toEqual({error:'duplicate'});
 const verified=await read();
 expect(verified).toMatchObject({id:'m',committed:true,notes:[{sequence:42,requestId:'r',points:['Plan']}]});
 expect(verified.revision).not.toBe(revision);
 await run('delete_note',{sequence:42,expectedRevision:verified.revision},'m');
 expect(await append({sequence:44,expectedRevision:(await read()).revision})).toMatchObject({error:'duplicate'});
 expect(await read()).toMatchObject({committed:false,notes:[]});
});
