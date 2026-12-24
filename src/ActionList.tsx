/** @module meeting-notes/ActionList */
import {MeetingIcon} from './MeetingIcon.js';
import {t} from './i18n.js';
export function ActionList({items,onChange}:{items:{text:string;done:boolean}[];onChange?:(index:number,checked:boolean)=>void}){
  return <section>
    <h3><MeetingIcon name="actions"/>{t('actions')}<small aria-live="polite">{items.filter(item=>item.done).length} / {items.length}</small></h3>
    {items.map(({text,done},i)=><label key={i}><input type="checkbox" checked={done} disabled={!onChange}
      onChange={e=>onChange?.(i,e.target.checked)}/><span>{text}</span></label>)}
  </section>;
}
