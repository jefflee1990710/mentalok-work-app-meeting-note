import {test,expect} from 'bun:test';
import {createInbox} from '../src/inbox.js';
test('replay after lost ack',async()=>{
 const rows=new Map();let fail=true,acks=0;
 const db:any={collection:()=>({index:async()=>{},get:async(k:string)=>rows.get(k),put:async(k:string,b:any)=>{if(fail)throw Error('disk');rows.set(k,b)},query:async(_:string,m:string,{after}:any)=>after?[]:[...rows].filter(([,v])=>v.meetingId===m).map(([id,value])=>({id,value}))})};
 const flow:any={state:async()=>({views:[{viewId:'v',until:Date.now()+5000}],pending:[{meetingId:'A',sequence:1},{meetingId:'A',sequence:2}]}),run:async()=>++acks!==1};
 const inbox=createInbox(db,flow);await expect(inbox.sync('v')).rejects.toThrow();expect(acks).toBe(0);
 fail=false;await expect(inbox.sync('v')).rejects.toThrow();expect(rows.size).toBe(1);
 await createInbox(db,flow).sync('v');expect(await inbox.list('A')).toHaveLength(2);
 await inbox.undo(1);await inbox.sync('v');expect(await inbox.list('A')).toHaveLength(1);expect(await inbox.list('B')).toEqual([]);
});
