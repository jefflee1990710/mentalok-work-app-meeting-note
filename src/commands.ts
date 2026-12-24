/** @module meeting-notes/commands — only the owning editor accesses the workspace database. */
import type {database} from '@mentalok.io/app-sdk/database';
import {createNotes,localDate,pages,type Meeting} from './notes.js';
import type {Batch} from './inbox.js';
import {deletePrompt} from './i18n.js';

type Result={output:unknown;select?:string;refresh?:boolean};
const groups=['points','decisions','actions'] as const;
function valid(ok:unknown):asserts ok {if(!ok)throw Error('invalid')}
function strings(value:unknown):asserts value is string[]{
  valid(Array.isArray(value)&&value.every(v=>typeof v==='string'&&v.trim()&&!v.includes('\0')));
}
function summary({id,title,date,participants}:Meeting){return {id,title,date,participants}}
function markdown(m:Meeting,notes:Batch[]){
  const lines=[`# ${m.title||m.date}`,m.date,m.participants?.join(', ')||'',m.body];
  for(const key of groups){
    const entries=notes.flatMap(b=>b[key]);
    if(entries.length)lines.push(`## ${key}`,entries.map(v=>`- ${v}`).join('\n'));
  }
  return lines.filter(Boolean).join('\n\n');
}
export function commands(db:typeof database,confirm:(message:string)=>Promise<boolean>){
  const store=createNotes(db),meetings=db.collection<Meeting>('meetings'),batches=db.collection<Batch>('batches');
  const list=async(id:string)=>(await pages(after=>batches.query('meetingId',id,after?{after}:{}))).sort((a,b)=>a.sequence-b.sequence);
  return async (op:string,data:Record<string,unknown>,selected:string):Promise<Result>=>{
    const {title,date,participants,sequence,offset=0}=data;
    valid(typeof offset==='number'&&Number.isSafeInteger(offset)&&offset>=0);
    if(date!==undefined)valid(typeof date==='string'&&/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().startsWith(date));
    if(title!==undefined)valid(typeof title==='string'&&title.length<=120&&!title.includes('\0'));
    if(participants!==undefined)strings(participants);
    if(op==='list_meetings'||op==='search_meetings'){
      const q=op==='search_meetings'?data.query:'';
      valid(typeof q==='string'&&(op==='list_meetings'||q.trim()));
      const matches=[];
      for(const m of await store.list()){
        if(date&&m.date!==date)continue;
        if(q&&!markdown(m,await list(m.id)).toLowerCase().includes(q.toLowerCase()))continue;
        matches.push({id:m.id,title:m.title,date:m.date});
        if(matches.length>offset+10)break;
      }
      return {output:{meetings:matches.slice(offset,offset+10),nextOffset:matches.length>offset+10?offset+10:null}};
    }
    const create=op==='create_meeting';
    const id=create?crypto.randomUUID():data.id??selected;
    valid(typeof id==='string'&&id);
    if(op==='open_meeting'||op==='delete_meeting')valid(data.id===id);
    if(!create&&!['open_meeting','get_meeting','export_meeting'].includes(op))valid(id===selected);
    const m:Meeting|null=create?{id,date:localDate(),title:'',body:'',createdAt:Date.now()}:await meetings.get(id);
    if(!m)return {output:{error:'not_found'}};
    if(op==='open_meeting')return {select:id,output:summary(m)};
    if(create||op==='update_meeting'){
      valid(create||title!==undefined||date!==undefined||participants!==undefined);
      if(title!==undefined)m.title=title;
      if(date!==undefined)m.date=date;
      if(participants!==undefined)m.participants=participants;
      await store.save(m);return {select:id,refresh:true,output:summary(m)};
    }
    if(op==='get_meeting'||op==='export_meeting'){
      const notes=await list(id),full={...m,notes};
      const exportText=op==='export_meeting';
      const text=exportText?markdown(m,notes):JSON.stringify(full);
      if(!exportText&&!offset&&text.length<=3000)return {output:full};
      let end=Math.min(offset+3000,text.length);
      if(/[\uD800-\uDBFF]/.test(text.charAt(end-1)))end--;
      return {output:{[exportText?'markdown':'json']:text.slice(offset,end),nextOffset:end<text.length?end:null}};
    }
    if(op==='delete_meeting'){
      if(!await confirm(deletePrompt(m.title,m.date)))return {output:{cancelled:true}};
      // Keep the meeting and all its notes intact if the SDK rejects a transaction.
      const notes=await list(id);
      if(notes.length>=64)return {output:{error:'transaction_limit'}};
      await db.transaction([...notes.map(b=>({method:'data.delete' as const,collection:'batches',id:String(b.sequence)})),
        {method:'data.delete',collection:'meetings',id}]);
      return {select:'',refresh:true,output:{deleted:id}};
    }
    valid(op==='update_note'||op==='delete_note');
    if(op==='update_note'&&sequence===undefined){
      valid(typeof data.body==='string'&&!data.body.includes('\0'));
      await store.save({...m,body:data.body});
    }else{
      valid(typeof sequence==='number'&&Number.isSafeInteger(sequence));
      const key=String(sequence),batch=await batches.get(key);
      valid(batch?.meetingId===id);
      if(op==='delete_note')await db.collection<{removed:true}>('batches').put(key,{removed:true});
      else{
        valid(groups.some(k=>data[k]!==undefined));
        for(const k of groups){const a=data[k];if(a!==undefined){strings(a);batch[k]=a}}
        valid(groups.some(k=>batch[k].length));await batches.put(key,batch);
      }
    }
    return {refresh:true,output:{ok:true}};
  };
}
