/** @module meeting-notes/notes */
import type {database} from '@mentalok.io/app-sdk/database';
export type Meeting = {id:string;title:string;date:string;createdAt:number;body:string;transcript?:string;transcriptionComplete?:boolean;notifyAgent?:boolean;participants?:string[];completed?:Record<string,string>};
type Selection=({source:'transcript'|'body'}|{source:'summary';sequence:string}) & {text:string;start:number};
export function meetingContext(note:Meeting,selection?:Selection){
  const resource={resourceId:note.id,title:note.title.trim()||note.date};
  if(!selection?.text.trim())return {...resource,type:'resource' as const};
  const {source,text,start}=selection;
  // Keep a timestamp/speaker prefix, never the rest of the line.
  const line=source==='transcript'?note.transcript?.slice(0,start).split('\n').at(-1):'';
  const timestamp=line?.match(/^\[\d{1,2}:\d\d(?::\d\d)?\]/)?.[0]??'';
  const speaker=line?.slice(timestamp.length).match(/^\s*([\p{L}\p{M}\d.'’ -]{1,48})[:：]/u);
  // Without a time cue, only include known participants, not arbitrary prose before a colon.
  const label=speaker&&(timestamp||note.participants?.includes(speaker[1]!.trim()))?speaker[0]:'';
  const cue=timestamp+label;
  const location=source==='summary'?`summary:${selection.sequence}`:source;
  return {...resource,type:'selection' as const,text,range:`${location}:${start}-${start+text.length}${cue?' '+cue:''}`};
}

export async function notifyMeeting(db:typeof database,note:Meeting,enabled:boolean,manual:boolean,
  send:(message:{message:string;context:ReturnType<typeof meetingContext>[]})=>Promise<unknown>,
  live:()=>Meeting|undefined=()=>note){
  if((!manual&&!enabled)||!note.transcriptionComplete||!note.transcript?.trim())return false;
  // Host databases are workspace-scoped. An atomic read + reservation survives lost replies.
  const key={collection:'transcriptionFinished',id:note.id};
  const [prior,saved]=await db.transaction([
    {method:'data.get',...key},
    {method:'data.get',collection:'meetings',id:note.id},
    {method:'data.put',...key,value:{reserved:true}}
  ]);
  if(prior!==null&&!manual)return false;
  // A switch or a newer edit during the reservation invalidates this confirmation.
  const current=live();
  const matches=(row?:Meeting|null)=>row?.id===note.id&&row.transcriptionComplete&&row.transcript===note.transcript&&
    (manual||row.notifyAgent===note.notifyAgent);
  if(!current||!matches(current)||!matches(saved as Meeting|null))throw Error('changed');
  await send({message:'Recording and transcription are complete. The referenced meeting is available for review.',context:[meetingContext(current)]});
  return true;
}

export function localDate(d=new Date()) {
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
export async function pages<T>(read:(after?:string)=>Promise<Array<{id:string;value:T}>>) {
  const values:T[]=[];
  let cursor:string|undefined;
  for (;;) {
    const rows=await read(cursor);
    if (!rows.length) return values;
    values.push(...rows.map(row=>row.value));
    cursor=rows.at(-1)!.id;
  }
}
export function createNotes(db:typeof database) {
  const meetings=db.collection<Meeting>('meetings');
  const originals=new Map<string,Meeting>();
  return {
    async list() {
      const rows=await pages(after=>meetings.list(after?{after}:{}));
      for(const row of rows)originals.set(row.id,row);
      return rows.sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt-a.createdAt);
    },
    async save(note:Meeting) {await meetings.put(note.id,note);originals.set(note.id,note)},
    async saveDraft(note:Meeting){
      const expected=originals.get(note.id);
      if(!expected)throw Error('SDK_CONFLICT');
      const write={method:'data.put' as const,collection:'meetings',id:note.id,value:note,expected};
      await db.transaction([write]);
      originals.set(note.id,note);
    }
  };
}
