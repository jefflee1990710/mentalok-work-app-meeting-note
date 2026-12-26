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
 const write=async(op:string,data:Record<string,unknown>)=>run(op,{...data,expectedRevision:(await read()).revision},id);
 const live=()=>({...docs.get('meetings'+id),body:'- [ ] unsaved'});
 expect((await run('get_meeting',{},id,live)).output).toMatchObject({body:'- [ ] unsaved'});
 expect((await run('search_meetings',{query:'unsaved'},id,live)).output).toMatchObject({meetings:[{id}]});
 expect(docs.get('meetings'+id).body).toBe('');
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
