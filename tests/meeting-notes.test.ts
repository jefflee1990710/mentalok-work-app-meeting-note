import {expect,test} from 'bun:test';
import {createNotes,localDate,type Meeting} from '../src/notes.js';
import {createDraft} from '../src/draft.js';
const note = {id:'old',date:'2026-12-22',title:'A',body:'',createdAt:1};
test('local date and isolation',async()=>{
  expect(localDate(new Date(2026,11,22,0,1))).toBe(note.date);
  const mock=()=>{
    const rows=new Map<string,Meeting>();
    return {collection:()=>({put:async(id:string,m:Meeting)=>rows.set(id,m),list:async({after=''}:any)=>[...rows].sort().filter(([id])=>id>after).slice(0,1).map(([id,value])=>({id,value}))})} as any;
  };
  const db=mock(), notes=createNotes(db);
  await notes.save(note);await notes.save({...note,id:'new',createdAt:2});
  expect((await createNotes(db).list()).map(m=>m.id)).toEqual(['new','old']);
  await notes.save({...note,date:'2026-12-23'});
  expect((await notes.list())[0]?.id).toBe('old');expect(await createNotes(mock()).list()).toEqual([]);
});
test('serialized flush retains failed draft',async()=>{
  let fail=true;const saved:string[]=[];
  const draft=createDraft(async m=>{if(fail)throw Error('busy');saved.push(m.body)});
  draft.edit(note);draft.edit({...note,body:'latest'});
  await expect(draft.flush()).rejects.toThrow('busy');fail=false;await draft.flush();
  expect(saved).toEqual(['latest']);
  draft.edit(note);await Bun.sleep(350);expect(saved).toHaveLength(1);await Bun.sleep(100);expect(saved).toHaveLength(2);
});
