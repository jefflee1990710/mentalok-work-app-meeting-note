/** @module tests/meeting-automation — run our own worker with the public JSON contract. */
import {expect,test} from 'bun:test';
import {parseWebManifest} from '@mentalok.io/app-sdk/web-manifest';
import {runInNewContext} from 'node:vm';
test('append once, validate UTF-8 size and expire targets',async()=>{
 const code=await Bun.file('public/automation.js').text();
 const {skills, ...base}=await Bun.file('mentalok.json').json();
 expect(parseWebManifest(base).tools).toHaveLength(12);
 let state:any=null;
 function call(operation:string,input:any={}){
   // A failed operation must not mutate the last committed snapshot.
   const result=runInNewContext(`${code}\nrun(request)`,{request:structuredClone({operation,input,state})});
   if(result.state)state=structuredClone(result.state);return structuredClone(result.output);
 }
 const target={viewId:'v',meetingId:'m',date:'2026-12-22',title:'a',token:'a'};
 call('register',target);expect(call('current_meeting')).toMatchObject({token:'a'});
 const data={requestId:'1',token:'a',points:['中文\u{1f600}'],actions:[],decisions:[]};
 const append=(d:any)=>call('append_note',JSON.stringify(d));
 expect(append(data)).toEqual(append(data));expect(state.pending).toHaveLength(1);
 for(const points of [[],[1],['other']])expect(append({...data,points}).error).toBeTruthy();
 expect(append({...data,requestId:'bad',points:['a\0']}).error).toBeTruthy();
 const full={...data,requestId:'2',points:['中文\u{1f600}']};full.points[0]+='x'.repeat(8192-Buffer.byteLength(JSON.stringify(full)));
 expect(append(full).queued).toBe(true);expect(append({...full,requestId:'3',points:[full.points[0]+'x']}).error).toBeTruthy();
 for(let i=4;i<10;i++)append({...full,requestId:String(i)});
 expect(Buffer.byteLength(JSON.stringify(state))).toBeLessThanOrEqual(49152);expect(state.pending.length).toBeLessThan(8);
 expect(Buffer.byteLength(JSON.stringify(state))).toBeLessThanOrEqual(49152-1024);
 state.views[0].until=0;expect(call('current_meeting').error).toBeTruthy();
 call('register',target);call('register',{...target,viewId:'other'});expect(call('current_meeting').error).toBeTruthy();
});
