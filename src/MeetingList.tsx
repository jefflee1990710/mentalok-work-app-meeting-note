/** @module meeting-notes/MeetingList */
import type {Meeting} from './notes.js';
import {t} from './i18n.js';
export function MeetingList({notes,selected,onSelect}:{notes:Meeting[];selected:string;onSelect:(id:string)=>void}){
  return <nav aria-label={t('list')}>{notes.map((note,i)=><div key={note.id}>
    {notes[i-1]?.date!==note.date&&<time>{note.date}</time>}
    <button aria-current={note.id===selected} onClick={()=>onSelect(note.id)}>
      <strong>{note.title||t('title')}</strong>
      {note.body.trim()&&<small>{note.body.trim().slice(0,100)}</small>}
    </button>
  </div>)}</nav>;
}
