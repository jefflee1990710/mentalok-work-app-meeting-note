'use client';
/** @module meeting-notes/MeetingEditor */
import {useRef} from 'react';
import {MeetingIcon} from './MeetingIcon.js';
import {t} from './i18n.js';
import type {Meeting} from './notes.js';
export function MeetingEditor({note,onEdit,locked}:{note:Meeting;onEdit:(note:Meeting)=>void;locked:boolean}){
  const composing=useRef(false);
  const body=useRef<HTMLTextAreaElement>(null);
  function start(label:string){
    const field=body.current;
    // Never replace uncommitted IME input with a starter.
    if(!field||field.value||composing.current||locked)return;
    field.value=`${label}\n• `;
    onEdit({...note,body:field.value});
    field.focus();
    field.setSelectionRange(field.value.length,field.value.length);
  }
  return <>
    <input type="date" aria-label={t('date')} value={note.date} readOnly={locked} onChange={e=>e.target.value&&onEdit({...note,date:e.target.value})}/>
    <input className="title" aria-label={t('title')} placeholder={t('title')} value={note.title} maxLength={120} readOnly={locked} onChange={e=>onEdit({...note,title:e.target.value})}/>
    <div className="starters">{!note.body&&!locked&&(['points','decisions','actions'] as const).map(key=>
      <button key={key} className={key} onClick={()=>start(t(key))}><MeetingIcon name={key}/>{t(key)}</button>
    )}</div>
    <textarea ref={body} aria-label={t('body')} placeholder={t('body')} defaultValue={note.body} readOnly={locked}
      onCompositionStart={()=>{composing.current=true}}
      onCompositionEnd={e=>{composing.current=false;onEdit({...note,body:e.currentTarget.value})}}
      onChange={e=>{if(!composing.current)onEdit({...note,body:e.target.value})}}/>
  </>;
}
