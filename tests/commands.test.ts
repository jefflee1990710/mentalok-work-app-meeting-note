/** @module tests/commands */
import {test,expect} from 'bun:test';
import {commands} from '../src/commands.js';
import {localDate} from '../src/notes.js';
import type {database} from '@mentalok.io/app-sdk/database';
test('meeting tools share the editor database, protect deletes and export notes',async()=>{
 const docs=new Map<string,any>();
 const db={transaction:async(calls:any[])=>calls.map(c=>docs.delete(c.collection+c.id)),collection:(name:string)=>({get:async(id:string)=>docs.get(name+id),put:async(id:string,value:any)=>docs.set(name+id,value),delete:async(id:string)=>docs.delete(name+id),
 list:async({after}:any)=>after?[]:[...docs].filter(([key])=>key.startsWith(name)).map(([id,value])=>({id,value})),
 query:async(_:string,id:string,{after}:any)=>after?[]:[...docs.values()].filter(v=>v.meetingId===id).map(value=>({id:String(value.sequence),value}))})} as unknown as typeof database;
 let confirmed=false;
 const run=commands(db,async()=>confirmed);
 const create=await run('create_meeting',{title:'Plan'},'');
 const id=create.select!;
 expect(create.output).toMatchObject({date:localDate(),id});
 expect((await run('list_meetings',{date:localDate()},id)).output).toMatchObject({meetings:[{id}]});
 expect((await run('open_meeting',{id},'')).select).toBe(id);
 await run('update_meeting',{participants:['Jo'],title:'Review'},id);
 docs.set('batches1',{meetingId:id,sequence:1,points:['old'],actions:[],decisions:[]});
 await run('update_note',{sequence:1,points:['budget']},id);
 expect((await run('search_meetings',{query:'budget'},id)).output).toMatchObject({meetings:[{id}]});
 expect((await run('get_meeting',{},id)).output).toMatchObject({title:'Review',participants:['Jo'],notes:[{points:['budget']}]});
 expect(JSON.stringify((await run('export_meeting',{},id)).output)).toContain('budget');
 await run('delete_note',{sequence:1},id);
 expect((await run('get_meeting',{},id)).output).toMatchObject({notes:[]});
 expect((await run('delete_meeting',{id},id)).output).toMatchObject({cancelled:true});
 expect(docs.has('meetings'+id)).toBe(true);
 confirmed=true;await run('delete_meeting',{id},id);expect(docs.has('meetings'+id)).toBe(false);
});
