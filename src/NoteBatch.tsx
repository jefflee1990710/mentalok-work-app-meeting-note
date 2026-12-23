/** @module meeting-notes/NoteBatch */
import {MeetingIcon} from './MeetingIcon.js';
import type {Batch} from './inbox.js';
import {t} from './i18n.js';
export function NoteBatch({batch,onUndo}:{batch:Batch;onUndo?:(id:number)=>void}){
  return <article>
    {onUndo&&<button onClick={()=>onUndo(batch.sequence)}>{t('undo')}</button>}
    {(['points','decisions','actions'] as const).map(key=>batch[key].length>0&&<section key={key}>
      <h3 className={key}><MeetingIcon name={key}/>{t(key)}</h3><ul>{batch[key].map((text,i)=><li key={i}>{text}</li>)}</ul>
    </section>)}
  </article>;
}
