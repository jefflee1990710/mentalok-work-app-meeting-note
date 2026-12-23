'use client';
/** @module meeting-notes/MeetingEditor */
import {useRef} from 'react';
import {t} from './i18n.js';
import type {Meeting} from './notes.js';
export function MeetingEditor({note,onEdit,locked}:{note:Meeting;onEdit:(note:Meeting)=>void;locked:boolean}){
  const composing=useRef(false);
  return <>
    <input type="date" aria-label={t('date')} value={note.date} readOnly={locked} onChange={e=>e.target.value&&onEdit({...note,date:e.target.value})}/>
    <input className="title" aria-label={t('title')} placeholder={t('title')} value={note.title} maxLength={120} readOnly={locked} onChange={e=>onEdit({...note,title:e.target.value})}/>
    <textarea aria-label={t('body')} placeholder={t('body')} defaultValue={note.body} readOnly={locked}
      onCompositionStart={()=>{composing.current=true}}
      onCompositionEnd={e=>{composing.current=false;onEdit({...note,body:e.currentTarget.value})}}
      onChange={e=>{if(!composing.current)onEdit({...note,body:e.target.value})}}/>
  </>;
}
