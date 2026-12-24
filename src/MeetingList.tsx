/** @module meeting-notes/MeetingList */
import {localDate,type Meeting} from './notes.js';
import {MeetingIcon} from './MeetingIcon.js';
import {t} from './i18n.js';

const relative=new Intl.RelativeTimeFormat(undefined,{numeric:'auto'});
const clock=new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit'});
const earlier:Record<string,string>={en:'Earlier this week',zh:'本週稍早',ja:'今週',ko:'이번 주',fr:'Cette semaine',de:'Diese Woche',es:'Esta semana',pt:'Esta semana',id:'Minggu ini',th:'สัปดาห์นี้',vi:'Tuần này'};
export function MeetingList({notes,selected,onSelect}:{notes:Meeting[];selected:string;onSelect:(id:string)=>void}){
  const day=new Date(),today=localDate(day);
  const monday=localDate(new Date(day.getFullYear(),day.getMonth(),day.getDate()-(day.getDay()+6)%7));
  day.setDate(day.getDate()-1);
  const yesterday=localDate(day);
  const lang=globalThis.navigator?.language??'en';
  const week=/^zh-(Hans|CN|SG)/i.test(lang)?'本周早些时候':earlier[lang.split('-')[0]!]??earlier.en;
  function group(date:string){
    if(date===today)return relative.format(0,'day');
    if(date===yesterday)return relative.format(-1,'day');
    return date>=monday&&date<today?week:date;
  }
  return <nav aria-label={t('list')}>{notes.map((note,i)=>{
    const label=group(note.date);
    return <div key={note.id}>
      {(!i||group(notes[i-1]!.date)!==label)&&<time>{label}</time>}
      <button aria-current={note.id===selected} onClick={()=>onSelect(note.id)}>
        <MeetingIcon name="note"/><span><strong>{note.title||t('title')}</strong>
        <small>{label===week||localDate(new Date(note.createdAt))!==note.date?note.date:clock.format(note.createdAt)}{note.body.trim()&&<> · <span>{note.body.trim().slice(0,100)}</span></>}</small></span>
      </button>
    </div>;
  })}</nav>;
}
