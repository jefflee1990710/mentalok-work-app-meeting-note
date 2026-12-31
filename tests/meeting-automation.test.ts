/** @module tests/meeting-automation — run our own worker with the public JSON contract. */
import {expect,test} from 'bun:test';
import {parseWebManifest} from '@mentalok.io/app-sdk/web-manifest';
import {runInNewContext} from 'node:vm';
test('revision-bound append reserves a worker sequence and waits for the editor',async()=>{
 const code=await Bun.file('public/automation.js').text();
 const state={views:[{viewId:'v',token:'t',meetingId:'m',until:Date.now()+5000}],pending:[],recent:[],sequence:0};
 const input=JSON.stringify({token:'t',expectedRevision:'rev',sequence:1,requestId:'r',points:['x'],actions:[],decisions:[]});
 const result=runInNewContext(`${code}\nrun(request)`,{request:{operation:'append_note',input,state,runId:'run'}});
 expect(result.output).toEqual({awaitEditor:'run'});
 expect(result.state.pending).toEqual([]);
 expect(result.state.command.data).toMatchObject({id:'m',expectedRevision:'rev',requestId:'r',sequence:result.state.sequence});
 expect(result.state.sequence).toBeGreaterThan(1);
});

test('append once, validate UTF-8 size and expire targets',async()=>{
 const code=await Bun.file('public/automation.js').text();
 const {skills, ...base}=await Bun.file('mentalok.json').json();
 expect(parseWebManifest({...base,tools:base.tools.map(({semantics,...tool}:any)=>tool)}).tools).toHaveLength(12);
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
 const first=append(data);
 expect(first).toMatchObject({id:'m',requestId:'1',queued:true,committed:false});
 expect(first).toEqual(append(data));expect(state.pending).toHaveLength(1);
 expect(append({...data,id:'other',requestId:'wrong'}).error).toBeTruthy();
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
