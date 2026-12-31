/** @module meeting-notes/meeting-items — addresses mirror the editor checkboxes. */
import type {Meeting} from './notes.js';
import type {Batch} from './inbox.js';

export function meetingRevision(meeting:Meeting,notes:Batch[]){return fingerprint([meeting,notes])}

export async function fingerprint(input:unknown){
  // Storage may reorder object keys; array order, including duplicates, is significant.
  const bytes=new TextEncoder().encode(JSON.stringify(input,(_,value)=>
    value&&typeof value==='object'&&!Array.isArray(value)?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0)):value));
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}

function tasks(body:string){return Array.from(body.matchAll(/^- \[([ xX])\] (.+)$/gm))}
export function items(m:Meeting,notes:Batch[],group:'decisions'|'actions'){
  const manual=group==='actions'?tasks(m.body).map((match,index)=>({index,text:match[2],done:match[1]!==' '})):[];
  const structured=notes.flatMap(batch=>batch[group].map((text,index)=>({
    sequence:batch.sequence,index,text,
    ...(group==='actions'?{done:m.completed?.[`${batch.sequence}:${index}`]===text}:{})
  })));
  return [...manual,...structured];
}

// No sequence means a Markdown task, never a structured decision or arbitrary line.
export function editTask(body:string,index:number,text?:string,done?:boolean){
  const match=tasks(body)[index];
  if(!match||text?.match(/[\r\n]/))throw Error('invalid');
  const start=match.index!;
  const mark=done===undefined?match[1]:done?'x':' ';
  return body.slice(0,start)+`- [${mark}] ${text??match[2]}`+body.slice(start+match[0].length);
}
