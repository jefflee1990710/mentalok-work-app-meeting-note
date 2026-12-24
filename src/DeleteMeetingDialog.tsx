'use client';
/** @module meeting-notes/DeleteMeetingDialog — shared by editor and agent requests. */
import {useLayoutEffect,useRef} from 'react';
import {t} from './i18n.js';

export function DeleteMeetingDialog({message,answer}:{message:string;answer:(yes:boolean)=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal(); // Focus the first (non-destructive) action.
    return ()=>dialog.close();
  },[]);
  return <dialog ref={ref} role="alertdialog" aria-label={message} onCancel={event=>{event.preventDefault();answer(false)}}>
    <p>{message}</p>
    <footer>
      <button onClick={()=>answer(false)}>{t('cancel')}</button>
      <button onClick={()=>answer(true)}>{t('delete')}</button>
    </footer>
  </dialog>;
}
