'use client';
/** @module meeting-notes/MeetingAgent */
import {useEffect,useRef,useState} from 'react';
import {agent} from '@mentalok.io/app-sdk/agent';
import {meetingContext,type Meeting} from './notes.js';
import {MeetingMenu} from './MeetingMenu.js';
import {t} from './i18n.js';

type Props={note:Meeting;locked:boolean;onEdit:(next:Meeting)=>void;finish:(manual:boolean)=>Promise<boolean>};
export function MeetingAgent({note,locked,onEdit,finish}:Props){
  const root=useRef<HTMLDivElement>(null);
  const field=useRef<HTMLTextAreaElement|null>(null);
  const latest=useRef(note);latest.current=note;
  const [pending,setPending]=useState(false);
  const busy=useRef(false);
  const [status,setStatus]=useState<'drafted'|'queued'|'agentError'>();
  const [menu,setMenu]=useState<{x:number;y:number;row:ReturnType<typeof meetingContext>}>();
  useEffect(()=>{
    // Only remember which field had focus. Read its live range at activation, including via Tab.
    const track=(event:Event)=>{
      const target=event.target;
      if(!(target instanceof Element)||target.closest('.meeting-menu,.draft-actions'))return;
      field.current=target instanceof HTMLTextAreaElement&&target.dataset.source?target:null;
    };
    const open=(event:MouseEvent)=>{
      const page=root.current?.closest('.page');
      const target=event.target;
      if(!page||!(target instanceof Element)||!page.contains(target)||target.closest('.meeting-menu,[role=alertdialog]'))return;
      if(target instanceof HTMLTextAreaElement&&target.dataset.source)field.current=target;
      event.preventDefault();
      setMenu({x:event.clientX,y:event.clientY,row:context()});
    };
    document.addEventListener('focusin',track);
    document.addEventListener('pointerdown',track);
    document.addEventListener('contextmenu',open);
    return ()=>{
      document.removeEventListener('focusin',track);
      document.removeEventListener('pointerdown',track);
      document.removeEventListener('contextmenu',open);
    };
  },[]);
  function context(){
    const current=latest.current;
    const page=root.current!.closest('.page')!;
    const selected=document.getSelection();
    if(selected?.rangeCount&&!selected.isCollapsed){
      const range=selected.getRangeAt(0);
      const start=range.startContainer;
      const article=(start instanceof Element?start:start.parentElement)?.closest<HTMLElement>('article[data-summary]');
      if(article&&page.contains(article)&&article.contains(range.endContainer)){
        const before=range.cloneRange();before.selectNodeContents(article);before.setEnd(range.startContainer,range.startOffset);
        return meetingContext(current,{source:'summary',sequence:article.dataset.summary!,text:range.toString(),start:before.toString().length});
      }
    }
    const input=field.current;
    if(input&&page.contains(input)&&input.getClientRects().length){
      const start=input.selectionStart;
      const source=input.dataset.source==='transcript'?'transcript':'body';
      return meetingContext({...current,[source]:input.value},{source,start,text:input.value.slice(start,input.selectionEnd)});
    }
    return meetingContext(current);
  }
  async function run(action:'addChat'|'askAgent'|'finish'|'resend',row=context()){
    if(busy.current||pending)return;
    busy.current=true;setPending(true);setStatus(undefined);setMenu(undefined);
    try{
      if(action==='finish'||action==='resend'){
        if(await finish(action==='resend'))setStatus('queued');
      }else{
        await agent.draftMessage({focus:action==='askAgent',context:[row]});setStatus('drafted');
      }
    }catch{setStatus('agentError')}finally{busy.current=false;setPending(false)}
  }
  return <div className="meeting-agent" ref={root}>
    {menu&&<MeetingMenu x={menu.x} y={menu.y} onClose={()=>setMenu(undefined)} items={[
      {id:'addChat',label:t('addChat'),run:()=>void run('addChat',menu.row)},
      {id:'askAgent',label:t('askAgent'),run:()=>void run('askAgent',menu.row)},
    ]}/>}
    <div className="draft-actions">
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
