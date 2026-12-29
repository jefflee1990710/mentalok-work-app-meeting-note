'use client';
/** @module meeting-notes/MeetingAgent */
import {useEffect,useRef,useState} from 'react';
import {agent,agentActions} from '@mentalok.io/app-sdk/agent';
import {meetingContext,type Meeting} from './notes.js';
import {t} from './i18n.js';

type Props={note:Meeting;locked:boolean;onEdit:(next:Meeting)=>void;finish:(manual:boolean)=>Promise<boolean>};
export function MeetingAgent({note,locked,onEdit,finish}:Props){
  const root=useRef<HTMLDivElement>(null);
  const field=useRef<HTMLTextAreaElement|null>(null);
  const [pending,setPending]=useState(false);
  const [status,setStatus]=useState<'drafted'|'queued'|'agentError'>();
  useEffect(()=>{
    // Only remember which field had focus. Read its live range at activation, including via Tab.
    const track=(event:Event)=>{
      const target=event.target;
      if(!(target instanceof Element)||target.closest('.draft-actions'))return;
      field.current=target instanceof HTMLTextAreaElement&&target.dataset.source?target:null;
    };
    document.addEventListener('focusin',track);
    document.addEventListener('pointerdown',track);
    return ()=>{document.removeEventListener('focusin',track);document.removeEventListener('pointerdown',track)};
  },[]);
  function context(){
    const page=root.current!.closest('.page')!;
    const selected=document.getSelection();
    if(selected?.rangeCount&&!selected.isCollapsed){
      const range=selected.getRangeAt(0);
      const start=range.startContainer;
      const article=(start instanceof Element?start:start.parentElement)?.closest<HTMLElement>('article[data-summary]');
      if(article&&page.contains(article)&&article.contains(range.endContainer)){
        const before=range.cloneRange();before.selectNodeContents(article);before.setEnd(range.startContainer,range.startOffset);
        return meetingContext(note,{source:'summary',sequence:article.dataset.summary!,text:range.toString(),start:before.toString().length});
      }
    }
    const input=field.current;
    if(input&&page.contains(input)&&input.getClientRects().length){
      const start=input.selectionStart;
      const source=input.dataset.source==='transcript'?'transcript':'body';
      return meetingContext({...note,[source]:input.value},{source,start,text:input.value.slice(start,input.selectionEnd)});
    }
    return meetingContext(note);
  }
  async function run(action:'addChat'|'askAgent'|'finish'|'resend'){
    if(pending)return;
    setPending(true);setStatus(undefined);
    try{
      if(action==='finish'||action==='resend'){
        if(await finish(action==='resend'))setStatus('queued');
      }else{
        await agent.draftMessage({focus:action==='askAgent',context:[context()]});setStatus('drafted');
      }
    }catch{setStatus('agentError')}finally{setPending(false)}
  }
  return <div className="meeting-agent" ref={root}>
    <div className="draft-actions">
      {(['addChat','askAgent'] as const).map(key=><button key={key} aria-disabled={pending} onMouseDown={e=>e.preventDefault()} onClick={()=>run(key)}>{t(key)}</button>)}
      <button disabled={locked||pending} onMouseDown={e=>e.preventDefault()} onClick={()=>{
        const row=context();
        agentActions({context:[row.type==='resource'&&note.body?{...row,type:'selection',text:note.body,range:'body'}:row],actions:['Summarize decisions','List owners and due dates','Draft a follow-up email','Compare with previous meeting notes']});
      }}>AI</button>
      <span role="status">{status&&t(status)}</span>
    </div>
    <details>
      <summary>{t('transcript')}</summary>
      <textarea data-source="transcript" aria-label={t('transcript')} readOnly={locked||pending} value={note.transcript??''}
        onChange={e=>onEdit({...note,transcript:e.target.value,transcriptionComplete:false})}/>
      {!note.transcriptionComplete&&<label><input type="checkbox" checked={!!note.notifyAgent} disabled={locked||pending}
        onChange={e=>onEdit({...note,notifyAgent:e.target.checked})}/>{t('notifyAgent')}</label>}
      <button disabled={locked||pending||!note.transcript?.trim()} onClick={()=>run(note.transcriptionComplete?'resend':'finish')}>{t(note.transcriptionComplete?'resend':'finish')}</button>
    </details>
  </div>;
}
