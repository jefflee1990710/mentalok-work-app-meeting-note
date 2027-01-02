'use client';
/** @module meeting-notes/App */
import {useEffect,useMemo,useRef,useState} from 'react';
import type {onLifecycle} from '@mentalok.io/app-sdk/web';
import {agent} from '@mentalok.io/app-sdk/agent';
import {createNotes,localDate,notifyMeeting,type Meeting} from './notes.js';
import type {Inbox} from './inbox.js';
import {commands,reads} from './commands.js';
import {createDraft} from './draft.js';
import {createInbox,type Batch} from './inbox.js';
import {MeetingIcon} from './MeetingIcon.js';
import {MeetingList} from './MeetingList.js';
import {DeleteMeetingDialog} from './DeleteMeetingDialog.js';
import {MeetingEditor} from './MeetingEditor.js';
import {MeetingAgent} from './MeetingAgent.js';
import {NoteBatch} from './NoteBatch.js';
import {t} from './i18n.js';
import {meetingView,type MeetingView} from './meeting-view.js';

type Props={db:Parameters<typeof createNotes>[0];flow:Parameters<typeof createInbox>[1];lifecycle:typeof onLifecycle};
export function App({db,flow,lifecycle,setUnsaved}:Props & {setUnsaved:(dirty:boolean)=>Promise<void>}){
  const [notes,setNotes]=useState<Meeting[]>([]);
  const [selected,select]=useState('');
  const [batches,setBatches]=useState<Batch[]>([]);
  const [status,setStatus]=useState<'saved'|'saving'|'error'>('saved');
  const [failed,fail]=useState(false),[busy,lock]=useState(true),[readonly,readOnly]=useState(false);
  const [visible,show]=useState(true),[expanded,expand]=useState(true),[added,notify]=useState(false);
  const [retry,reload]=useState(0);
  const [processing,setProcessing]=useState(false);
  const [revision,bump]=useState(0);
  const [confirmation,ask]=useState<{message:string;answer:(yes:boolean)=>void}>();
  const execute=useMemo(()=>commands(db,message=>new Promise<boolean>(resolve=>{
    // Expire unanswered requests before the agent's command lease ends.
    const timer=setTimeout(()=>answer(false),24000);
    function answer(yes:boolean){clearTimeout(timer);ask(undefined);resolve(yes)}
    ask({message,answer});
  })),[db]);
  const [viewId]=useState(()=>crypto.randomUUID());
  const route=useMemo(()=>async(routeMeeting:string,focus=false)=>{
    const reply=await flow.run({operation:'leave',input:{viewId,token:'',routeMeeting,focus}}) as {taken?:boolean;readonly?:boolean;additional?:boolean};
    return reply;
  },[viewId,flow]);
  const [additional,setAdditional]=useState(false);
  const store=useMemo(()=>createNotes(db),[db]);
  const inbox=useMemo(()=>createInbox(db,flow),[db,flow]);
  const draft=useMemo(()=>{
    let dirty=false;
    return createDraft(store.saveDraft,state=>{
      setStatus(state);
      if(dirty!==(state!=='saved')){
        dirty=state!=='saved';
        void setUnsaved(dirty).catch(()=>fail(true));
      }
    });
  },[store,setUnsaved]);
  const note=notes.find(n=>n.id===selected);
  const leave=useRef(async()=>{});
  const composing=useRef(false);
  const latest=useRef(note);latest.current=note;
  useEffect(()=>{if(!visible)confirmation?.answer(false)},[visible,confirmation]);
  useEffect(()=>lifecycle(state=>{
    show(state==='visible');
    if(state!=='visible')void draft.flush().catch(()=>{});
  }),[draft,lifecycle]);
  useEffect(()=>{
    let disposed=false;
    async function load(){
      const rows=await store.list();
      const result=await flow.run({operation:'leave',input:{viewId,token:''}}) as {readonly?:boolean};
      if(!result.readonly)await db.collection<Batch>('batches').index('meetingId');
      if(disposed)return;
      const saved=await db.collection<MeetingView>('viewState').get('last').catch(()=>null);
      if(disposed)return;
      const view=meetingView(rows,saved);
      const target=await route(view.id);
      if(disposed)return;
      setAdditional(!!target.additional);
      readOnly(!!result.readonly);setNotes(rows);select(target.taken?'':view.id);expand(target.taken||view.expanded);lock(false);fail(false);
    }
    void load().catch(()=>fail(true));
    return ()=>{disposed=true};
  },[db,flow,store,viewId,retry,route]);
  // Keep navigation independent of the note body, drafts and recording state.
  useEffect(()=>{
    if(!additional && !busy && visible && !readonly && selected)void db.collection<MeetingView>('viewState').put('last',{id:selected,expanded}).catch(()=>{});
  },[db,busy,visible,readonly,selected,expanded,additional]);
  useEffect(()=>{
    // Only the visible editor renews its view.
    if(busy||!visible)return;
    const token=crypto.randomUUID();
    let stopped=false,running=false,renew=0,loaded=false,handled='';
    async function tick(){
      if(stopped||running)return;
      running=true;
      try {
        const current=latest.current;
        if(selected&&current?.id!==selected)return;
        if(readonly){
          const access=await flow.run({operation:'leave',input:{viewId,token}}) as {readonly?:boolean};
          if(!stopped&&!access.readonly){readOnly(false);return;}
        }
        if(!readonly&&Date.now()>=renew){
          const result=await flow.run({operation:'register',input:{viewId,token,today:localDate(),meetingId:selected||'empty',title:current?.title??'',date:current?.date??localDate()}}) as {error?:string;readonly?:boolean};
          if(result.readonly){if(!stopped)readOnly(true);return;}
          if(result.error)throw Error(result.error);
          renew=Date.now()+5000;
        }
        if(stopped)return;
        const snapshot=readonly?null:await flow.state() as Inbox|null;
        if(stopped)return;
        const changes=await inbox.sync(viewId,snapshot);
        const cmd=snapshot?.command;
        if(!stopped&&!composing.current&&cmd?.token===token&&cmd.until>Date.now()&&cmd.id!==handled){
          const writing=!reads.has(cmd.operation);
          handled=cmd.id;setProcessing(writing);
          try{
            let result:Awaited<ReturnType<typeof execute>>;
            try{
              // Reads must work even if autosave fails. Never commit under an expired selection.
              if(writing)await draft.flush();
              if(stopped)return;
              const active=async()=>{
                const state=await flow.state() as Inbox|null;
                const views=state?.views.filter(v=>v.until>Date.now());
                return !stopped&&!composing.current&&cmd.until>Date.now()&&state?.command?.id===cmd.id&&
                  views?.length===1&&views[0].viewId===viewId&&views[0].token===token;
              };
              result=await execute(cmd.operation,cmd.data,selected,()=>latest.current,active);
            }catch{result={output:{error:'invalid_or_unsaved'}}}
            if(stopped)return;
            if(result.select!==undefined && result.select!==selected){
              const target=await route(result.select);
              if(target.taken||target.readonly)result={output:{error:'select_one_meeting'}};
            }
            const done=await flow.run({operation:'finish',input:{id:cmd.id,token,output:result.output}});
            if(done!==true)throw Error('changed');
            if(result.refresh||result.select!==undefined){
              const rows=await store.list();
              if(stopped)return;
              const next=result.select??selected;
              setNotes(rows);select(next);setBatches([]);loaded=false;renew=0;
              if(cmd.operation==='update_note'&&cmd.data.sequence===undefined)bump(n=>n+1);
              if(next!==selected){if(window.innerWidth<540)expand(false);return}
            }
          }finally{setProcessing(false)}
        }
        if(selected&&(!loaded||changes.length||readonly)){
          const rows=await inbox.list(selected);
          if(!stopped){setBatches(rows);loaded=true;if(changes.some(b=>b.meetingId===selected))notify(true)}
        }
        if(!stopped)fail(false);
      }catch{loaded=false;if(!stopped)fail(true)}finally{running=false}
    }
    void tick();const timer=setInterval(tick,1000);
    leave.current=async()=>{
      stopped=true;clearInterval(timer);
      if(!readonly)await flow.run({operation:'leave',input:{viewId,token}});
    };
    return ()=>{void leave.current().catch(()=>{})};
  },[flow,inbox,selected,busy,visible,readonly,viewId,draft,execute,store,route]);
  useEffect(()=>{if(added){const timer=setTimeout(()=>notify(false),3500);return ()=>clearTimeout(timer)}},[added]);
  async function open(id?:string){
    if(busy)return;
    lock(true);
    try{
      await leave.current();await draft.flush();
      if(!id){
        const fresh={id:crypto.randomUUID(),createdAt:Date.now(),date:localDate(),title:'',body:''};
        await store.save(fresh);id=fresh.id;
      }
      const target=await route(id,true);
      if(target.taken||target.readonly)return;
      setNotes(await store.list());select(id);setBatches([]);notify(false);fail(false);
      if(window.innerWidth<540)expand(false);
    }catch{fail(true)}finally{lock(false)}
  }
  async function deleteSelected(){
    if(!note||busy||readonly||processing||confirmation)return;
    lock(true);
    try{
      // Stop incoming commands and finish autosave before deleting the selected record.
      await leave.current();
      await draft.flush();
      const snapshot=await execute('get_meeting',{},note.id,()=>latest.current);
      const expectedRevision=(snapshot.output as {revision?:string}).revision;
      const result=await execute('delete_meeting',{id:note.id,expectedRevision},note.id,()=>latest.current);
      if(!result.refresh){
        if(!(result.output as {cancelled?:boolean}).cancelled)fail(true);
        return;
      }
      const index=notes.findIndex(row=>row.id===note.id);
      const remaining=notes.filter(row=>row.id!==note.id);
      const next=remaining[Math.min(index,remaining.length-1)]?.id??'';
      const target=await route(next);
      if(target.taken)await route('');
      setNotes(remaining);select(target.taken?'':next);
      setBatches([]);notify(false);fail(false);
    }catch{fail(true)}finally{lock(false)}
  }
  function edit(next:Meeting){
    setNotes(rows=>rows.map(n=>n.id===next.id?next:n).sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt-a.createdAt));
    draft.edit(next);
  }
  async function undo(sequence:number){
    try{await inbox.undo(sequence);setBatches(rows=>rows.filter(b=>b.sequence!==sequence));notify(false)}catch{fail(true)}
  }
  const state=readonly?'readonly':failed?'error':added?'added':status;
  return <main>
    {confirmation&&visible&&<DeleteMeetingDialog {...confirmation}/>}
    <header inert={processing}><button aria-expanded={expanded} onClick={()=>expand(!expanded)}><MeetingIcon name="list"/>{t('list')}</button>
      <span role="status" data-state={state}>{state==='saved'&&<MeetingIcon name="saved"/>}{t(state)}</span>
      {(failed||status==='error')&&<button onClick={()=>busy?reload(n=>n+1):void draft.flush().then(()=>fail(false)).catch(()=>{})}>{t('retry')}</button>}
      <button className="new" disabled={busy||readonly} onClick={()=>open()}><MeetingIcon name="plus"/>{t('new')}</button>
    </header>
    <div className="layout" inert={processing}>
      {expanded&&notes.length>0&&<MeetingList notes={notes} selected={selected} onSelect={open}/>}
      <div className="page">{note?<>
        <MeetingEditor key={`${selected}:${revision}`} note={note} onCompose={value=>{composing.current=value}} onEdit={edit} onDelete={deleteSelected} locked={busy||readonly||processing}/>
        <MeetingAgent key={selected} note={note} locked={busy||readonly||processing} onEdit={edit} finish={async manual=>{
          // This editor has no recorder feed: completion requires explicit user confirmation.
          const ready={...note,transcriptionComplete:true};
          if(!manual)edit(ready);
          await draft.flush();
          if(latest.current?.id!==ready.id||latest.current.transcript!==ready.transcript)throw Error('changed');
          return notifyMeeting(db,ready,!!ready.notifyAgent,manual,agent.sendMessage,()=>latest.current);
        }}/>
        {batches.map(batch=><NoteBatch key={batch.sequence} batch={batch} completed={note.completed}
          onToggle={readonly||busy?undefined:(key,text,checked)=>{
            const completed={...note.completed};
            if(checked)completed[key]=text;else delete completed[key];
            edit({...note,completed});
          }} onUndo={readonly||busy?undefined:undo}/>)}
      </>:!busy&&<div className="empty"><MeetingIcon name="note"/><p>{t('empty')}</p></div>}</div>
    </div>
  </main>;
}
