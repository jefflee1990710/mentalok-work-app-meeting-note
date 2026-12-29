/** @module meeting-notes/NoteBatch */
import {MeetingIcon} from './MeetingIcon.js';
import type {Batch} from './inbox.js';
import {t} from './i18n.js';
import {ActionList} from './ActionList.js';

type Props={batch:Batch;completed?:Record<string,string>;onToggle?:(key:string,text:string,checked:boolean)=>void;onUndo?:(id:number)=>void};
export function NoteBatch({batch,completed,onToggle,onUndo}:Props){
  // Match both position and text so an edited action does not inherit a check.
  const key=(i:number)=>`${batch.sequence}:${i}`;
  return <article data-summary={batch.sequence}>
    {onUndo&&<button onClick={()=>onUndo(batch.sequence)}>{t('undo')}</button>}
    {(['points','decisions'] as const).map(name=>batch[name].length>0&&<section key={name}>
      <h3><MeetingIcon name={name}/>{t(name)}</h3><ul>{batch[name].map((text,i)=><li key={i}>{text}</li>)}</ul>
    </section>)}
    {batch.actions.length>0&&<ActionList items={batch.actions.map((text,i)=>({text,done:completed?.[key(i)]===text}))}
      onChange={onToggle?(i,checked)=>onToggle(key(i),batch.actions[i]!,checked):undefined}/>}
  </article>;
}
