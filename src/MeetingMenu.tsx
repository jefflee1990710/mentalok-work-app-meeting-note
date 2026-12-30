'use client';
/** @module meeting-notes/MeetingMenu — right-click actions for the current note selection. */
import {useEffect,useRef} from 'react';

type Item={id:string;label:string;run:()=>void};
export function MeetingMenu({x,y,items,onClose}:{x:number;y:number;items:Item[];onClose:()=>void}){
  const root=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const close=(event:Event)=>{
      if(event instanceof KeyboardEvent&&event.key!=='Escape')return;
      if(event instanceof MouseEvent&&root.current?.contains(event.target as Node))return;
      onClose();
    };
    document.addEventListener('mousedown',close);
    document.addEventListener('keydown',close);
    window.addEventListener('resize',onClose);
    return ()=>{
      document.removeEventListener('mousedown',close);
      document.removeEventListener('keydown',close);
      window.removeEventListener('resize',onClose);
    };
  },[onClose]);
  return <div ref={root} className="meeting-menu" role="menu" style={{left:Math.min(x,innerWidth-176),top:Math.min(y,innerHeight-items.length*36-8)}}
    onMouseDown={e=>e.preventDefault()}>
    {items.map(item=><button key={item.id} type="button" role="menuitem" onClick={()=>{item.run();onClose()}}>{item.label}</button>)}
  </div>;
}
