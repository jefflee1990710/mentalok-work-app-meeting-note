/** @module meeting-notes/inbox */
import type {database} from '@mentalok.io/app-sdk/database';
import type {workflow} from '@mentalok.io/app-sdk/workflow';
import {pages} from './notes.js';
import {fingerprint} from './meeting-items.js';

// Both the legacy queue and revision-bound writes share the same durable receipt.
export async function prepareAppend(db:typeof database,batch:Batch){
  const {meetingId,requestId,points,decisions,actions,sequence}=batch;
  const id=await fingerprint(requestId);
  const digest=await fingerprint([meetingId,points,decisions,actions]);
  const receipt=await db.collection<{digest:string;sequence:number}>('appendReceipts').get(id);
  return {receipt,digest,commit:()=>db.transaction([
    {method:'data.put',collection:'batches',id:String(sequence),value:batch},
    {method:'data.put',collection:'appendReceipts',id,value:{digest,sequence}}
  ])};
}
export type Batch={meetingId:string;sequence:number;requestId:string;points:string[];decisions:string[];actions:string[]};
export type Inbox={command?:{operation:string;id:string;token:string;until:number;data:Record<string,unknown>};views:{viewId:string;until:number;token?:string}[];pending:Batch[]};
export function createInbox(db:typeof database,flow:typeof workflow){
  const batches=db.collection<Batch|{removed:true}>('batches');
  return {
    async sync(viewId:string,state?:Inbox|null){
      if(state===undefined)state=await flow.state() as Inbox|null;
      const live=state?.views.filter(v=>v.until>Date.now());
      if(!state||live?.length!==1||live[0]?.viewId!==viewId)return [];
      for(const batch of state.pending){
        const key=String(batch.sequence);
        // A lost acknowledgement must not resurrect an undone batch.
        if(!await batches.get(key)){
          if(batch.requestId){
            const append=await prepareAppend(db,batch);
            if(!append.receipt)await append.commit();
          }else await batches.put(key,batch);
        }
        if(await flow.run({operation:'ack',input:{viewId,sequence:batch.sequence}})!==true)throw Error('ack');
      }
      return state.pending;
    },
    async undo(sequence:number){await batches.put(String(sequence),{removed:true})},
    async list(meetingId:string){
      const rows=db.collection<Batch>('batches');
      const items=await pages(after=>rows.query('meetingId',meetingId,after?{after}:{}));
      return items.sort((a,b)=>a.sequence-b.sequence);
    }
  };
}
