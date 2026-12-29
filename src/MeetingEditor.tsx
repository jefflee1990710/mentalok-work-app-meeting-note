'use client';
/** @module meeting-notes/MeetingEditor */
import {useRef} from 'react';
import {MeetingIcon} from './MeetingIcon.js';
import {ActionList} from './ActionList.js';
import {t} from './i18n.js';
import type {Meeting} from './notes.js';
export function MeetingEditor({note,onEdit,locked,onDelete,onCompose}:{onCompose?:(active:boolean)=>void;note:Meeting;onEdit:(note:Meeting)=>void;locked:boolean;onDelete:()=>void}){
  const composing=useRef(false);
  const body=useRef<HTMLTextAreaElement>(null);
  const tasks=Array.from(note.body.matchAll(/^- \[([ xX])\] (.+)$/gm));
  function start(key:'points'|'decisions'|'actions'){
    const field=body.current;
    // Never replace uncommitted IME input with a starter.
    if(!field||field.value||composing.current||locked)return;
    field.value=key==='actions'?'- [ ] ':`${t(key)}\n• `;
    onEdit({...note,body:field.value});
    field.focus();
    field.setSelectionRange(field.value.length,field.value.length);
  }
  return <>
    <input className="title" aria-label={t('title')} placeholder={t('title')} value={note.title} maxLength={120} readOnly={locked} onChange={e=>onEdit({...note,title:e.target.value})}/>
    <div className="meta">
      <input type="date" aria-label={t('date')} value={note.date} readOnly={locked} onChange={e=>e.target.value&&onEdit({...note,date:e.target.value})}/>
      {!!note.participants?.length&&<span><MeetingIcon name="people"/>{note.participants.join(' · ')}</span>}
      <button className="delete-meeting" title={t('delete')} aria-label={t('delete')} aria-haspopup="dialog" disabled={locked} onClick={onDelete}><MeetingIcon name="trash"/></button>
    </div>
    {!note.body&&!locked&&<div className="starters">{(['points','decisions','actions'] as const).map(key=>
      <button key={key} onClick={()=>start(key)}><MeetingIcon name={key}/>{t(key)}</button>
    )}</div>}
    <textarea data-source="body" ref={body} aria-label={t('body')} placeholder={t('body')} defaultValue={note.body} readOnly={locked}
      onCompositionStart={()=>{composing.current=true;onCompose?.(true)}}
      onCompositionEnd={e=>{composing.current=false;onCompose?.(false);onEdit({...note,body:e.currentTarget.value})}}
      onChange={e=>{if(!composing.current)onEdit({...note,body:e.target.value})}}/>
    {tasks.length>0&&<ActionList items={tasks.map(match=>({text:match[2]!,done:match[1]!==' '}))} onChange={locked?undefined:(i,checked)=>{
      const field=body.current;
      if(!field||composing.current||field.value!==note.body)return;
      const offset=tasks[i]!.index!+3;
      field.setRangeText(checked?'x':' ',offset,offset+1,'preserve');
      onEdit({...note,body:field.value});
    }}/>}
  </>;
}
