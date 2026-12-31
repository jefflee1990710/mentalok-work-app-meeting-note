/** @module meeting-notes/commands — only the owning editor accesses the workspace database. */
import type {database} from '@mentalok.io/app-sdk/database';
import {createNotes,localDate,pages,type Meeting} from './notes.js';
import {prepareAppend,type Batch} from './inbox.js';
import {deletePrompt} from './i18n.js';
import {editTask,items,meetingRevision} from './meeting-items.js';

export const reads=new Set(['get_meeting','export_meeting','search_meetings','list_meetings']);

type Result={output:unknown;select?:string;refresh?:boolean};
const groups=['points','decisions','actions'] as const;
function valid(ok:unknown):asserts ok {if(!ok)throw Error('invalid')}
function strings(value:unknown):asserts value is string[]{
  valid(Array.isArray(value)&&value.every(v=>typeof v==='string'&&v.trim()&&!v.includes('\0')));
}
function summary({id,title,date,participants}:Meeting){return {id,title,date,participants}}
function markdown(m:Meeting,notes:Batch[]){
  const lines=[`# ${m.title||m.date}`,m.date,m.participants?.join(', ')||'',m.body,...(m.transcript?[m.transcript]:[])];
  for(const key of groups){
    const entries=notes.flatMap(b=>b[key]);
    if(entries.length)lines.push(`## ${key}`,entries.map(v=>`- ${v}`).join('\n'));
  }
  return lines.filter(Boolean).join('\n\n');
}
export function commands(db:typeof database,confirm:(message:string)=>Promise<boolean>){
  const store=createNotes(db),meetings=db.collection<Meeting>('meetings'),batches=db.collection<Batch>('batches');
  const list=async(id:string)=>(await pages(after=>batches.query('meetingId',id,after?{after}:{}))).sort((a,b)=>a.sequence-b.sequence);
  return async (op:string,data:Record<string,unknown>,selected:string,live?:()=>Meeting|undefined,active=async()=>true):Promise<Result>=>{
    const {title,date,participants,sequence,offset=0,group,index,text,done}=data;
    const conflict={output:{error:'conflict'}};
    const current=()=>{const row=live?.();return row?.id===selected?row:undefined};
    valid(typeof offset==='number'&&Number.isSafeInteger(offset)&&offset>=0);
    if(date!==undefined)valid(typeof date==='string'&&/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().startsWith(date));
    if(title!==undefined)valid(typeof title==='string'&&title.length<=120&&!title.includes('\0'));
    if(participants!==undefined)strings(participants);
    if(op==='list_meetings'||op==='search_meetings'){
      const q=op==='search_meetings'?data.query:'';
      valid(typeof q==='string'&&(op==='list_meetings'||q.trim()));
      const matches=[];
      const rows=await store.list(),draft=current();
      const visible=draft?[draft,...rows.filter(r=>r.id!==draft.id)].sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt-a.createdAt):rows;
      for(const m of visible){
        if(date&&m.date!==date)continue;
        if(q&&!markdown(m,await list(m.id)).toLowerCase().includes(q.toLowerCase()))continue;
        matches.push({id:m.id,title:m.title,date:m.date});
        if(matches.length>offset+10)break;
      }
      if(!await active()||(live&&selected&&(!draft||JSON.stringify(current())!==JSON.stringify(draft))))return conflict;
      return {output:{meetings:matches.slice(offset,offset+10),nextOffset:matches.length>offset+10?offset+10:null}};
    }
    const create=op==='create_meeting';
    const id=create?crypto.randomUUID():data.id??selected;
    valid(typeof id==='string'&&id);
    if(op==='open_meeting'||op==='delete_meeting')valid(data.id===id);
    if(!create&&!['open_meeting','get_meeting','export_meeting'].includes(op))valid(id===selected);
    const notes=create||op==='open_meeting'?[]:await list(id);
    const draft=id===selected?current():undefined;
    const m:Meeting|null=create?{id,date:localDate(),title:'',body:'',createdAt:Date.now()}:draft??await meetings.get(id);
    if(!m)return {output:{error:'not_found'}};
    const stillSelected=async()=>await active()&&(!live||!selected||current()!==undefined);
    if(op==='open_meeting')return await stillSelected()?{select:id,output:summary(m)}:conflict;
    const revision=await meetingRevision(m,notes);
    const {requestId}=data;
    let append:Awaited<ReturnType<typeof prepareAppend>>|undefined;
    if(op==='append_note'){
      const {points,decisions,actions}=data;
      valid(typeof requestId==='string'&&requestId.trim()&&requestId.length<=128&&typeof sequence==='number'&&Number.isSafeInteger(sequence)&&sequence>0);
      strings(points);strings(decisions);strings(actions);valid(points.length||decisions.length||actions.length);
      append=await prepareAppend(db,{meetingId:id,sequence,requestId,points,decisions,actions});
      const {receipt,digest}=append;
      const prior=notes.find(b=>b.requestId===requestId);
      // Replays must not recreate a removed batch, or claim edited content still matches.
      if(receipt||prior){
        if(!await stillSelected())return conflict;
        if(!prior||(receipt&&(receipt.digest!==digest||receipt.sequence!==prior.sequence))||
          JSON.stringify([points,decisions,actions])!==JSON.stringify([prior.points,prior.decisions,prior.actions]))return {output:{error:'duplicate'}};
        return {output:{id,sequence:prior.sequence,requestId,queued:false,committed:true}};
      }
      if(await batches.get(String(sequence)))return conflict;
    }
    if(op==='get_meeting'||op==='export_meeting'){
      if(data.expectedRevision!==undefined&&data.expectedRevision!==revision)return conflict;
      valid(group===undefined||group==='decisions'||group==='actions');
      if(!await stillSelected()||(live&&id===selected&&(!draft||JSON.stringify(current())!==JSON.stringify(draft))))return conflict;
      const focused=op==='get_meeting'&&requestId!==undefined;
      if(focused)valid(!group&&typeof requestId==='string'&&requestId.trim()&&requestId.length<=128);
      const matches=focused?notes.filter(b=>b.requestId===requestId):[];
      const full=focused?{id,requestId,committed:matches.length===1,notes:matches}:
        group?{id,group,items:items(m,notes,group)}:{...m,notes};
      const exportText=op==='export_meeting';
      const content=exportText?markdown(m,notes):JSON.stringify(full);
      if(!exportText&&!offset&&content.length<=3000)return {output:{...full,revision}};
      let end=Math.min(offset+3000,content.length);
      if(/[\uD800-\uDBFF]/.test(content.charAt(end-1)))end--;
      return {output:{...(!exportText&&{id}),revision,[exportText?'markdown':'json']:content.slice(offset,end),nextOffset:end<content.length?end:null}};
    }
    if(!create&&data.expectedRevision!==revision)return conflict;
    // Recheck persisted content after approval and the editor lease before committing.
    if(op==='delete_meeting'&&!await confirm(deletePrompt(m.title,m.date)))return {output:{cancelled:true}};
    if(!create){
      const saved=await meetings.get(id);
      if(!saved||await meetingRevision(saved,await list(id))!==revision)return conflict;
    }
    if(!await stillSelected()||(!create&&live&&(!draft||JSON.stringify(current())!==JSON.stringify(draft))))return conflict;
    if(append){
      await append.commit();
      return {refresh:true,output:{id,requestId,sequence,queued:false,committed:true}};
    }
    if(create||op==='update_meeting'){
      valid(create||title!==undefined||date!==undefined||participants!==undefined);
      const next={...m};
      if(title!==undefined)next.title=title;
      if(date!==undefined)next.date=date;
      if(participants!==undefined)next.participants=participants;
      await store.save(next);
      return {select:id,refresh:true,output:create?summary(next):{...summary(next),revision:await meetingRevision(next,notes)}};
    }
    if(op==='delete_meeting'){
      if(notes.length>=64)return {output:{error:'transaction_limit'}};
      await db.transaction([...notes.map(b=>({method:'data.delete' as const,collection:'batches',id:String(b.sequence)})),
        {method:'data.delete',collection:'meetings',id}]);
      return {select:'',refresh:true,output:{deleted:id}};
    }
    valid(op==='update_note'||op==='delete_note');
    // Hash the exact write set, never a later database snapshot from another editor.
    let nextMeeting=m,nextNotes=notes;
    const batch=notes.find(b=>b.sequence===sequence);
    if(group!==undefined||index!==undefined||done!==undefined||text!==undefined){
      valid(op==='update_note'&&(group==='actions'||group==='decisions')&&typeof index==='number'&&Number.isSafeInteger(index)&&index>=0);
      valid(data.body===undefined&&groups.every(k=>data[k]===undefined));
      valid(text===undefined||typeof text==='string'&&text.trim()&&!text.includes('\0'));
      valid(done===undefined||group==='actions'&&typeof done==='boolean');
      valid(text!==undefined||done!==undefined);
      if(sequence===undefined){
        valid(group==='actions');
        nextMeeting={...m,body:editTask(m.body,index,text,done)};
        await store.save(nextMeeting);
      }else{
        valid(batch&&index<batch[group].length);
        const entries=batch[group].slice();
        if(text!==undefined)entries[index]=text;
        const calls=[];
        if(text!==undefined){
          const next={...batch,[group]:entries};
          nextNotes=notes.map(b=>b===batch?next:b);
          calls.push({method:'data.put' as const,collection:'batches',id:String(sequence),value:next});
        }
        if(group==='actions'){
          const completed={...m.completed},key=`${sequence}:${index}`;
          if(done)completed[key]=entries[index];else delete completed[key];
          nextMeeting={...m,completed};
          calls.push({method:'data.put' as const,collection:'meetings',id,value:nextMeeting});
        }
        await db.transaction(calls);
      }
    }else if(op==='update_note'&&sequence===undefined){
      valid(typeof data.body==='string'&&!data.body.includes('\0')&&groups.every(k=>data[k]===undefined));
      nextMeeting={...m,body:data.body};
      await store.save(nextMeeting);
    }else{
      valid(batch&&data.body===undefined);
      const key=String(sequence);
      if(op==='delete_note'){
        nextNotes=notes.filter(b=>b!==batch);
        await db.collection<{removed:true}>('batches').put(key,{removed:true});
      }else{
        valid(groups.some(k=>data[k]!==undefined));
        const next={...batch};
        for(const k of groups){const a=data[k];if(a!==undefined){strings(a);next[k]=a}}
        valid(groups.some(k=>next[k].length));
        nextNotes=notes.map(b=>b===batch?next:b);
        await batches.put(key,next);
      }
    }
    return {refresh:true,output:{ok:true,id,revision:await meetingRevision(nextMeeting,nextNotes)}};
  };
}
