/** @module meeting-notes/notes */
import type {database} from '@mentalok.io/app-sdk/database';
export type Meeting = {id:string;title:string;date:string;createdAt:number;body:string;participants?:string[];completed?:Record<string,string>};
export function localDate(d=new Date()) {
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
export async function pages<T>(read:(after?:string)=>Promise<Array<{id:string;value:T}>>) {
  const values:T[]=[];
  let cursor:string|undefined;
  for (;;) {
    const rows=await read(cursor);
    if (!rows.length) return values;
    values.push(...rows.map(row=>row.value));
    cursor=rows.at(-1)!.id;
  }
}
export function createNotes(db:typeof database) {
  const meetings=db.collection<Meeting>('meetings');
  return {
    async list() {
      const rows=await pages(after=>meetings.list(after?{after}:{}));
      return rows.sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt-a.createdAt);
    },
    async save(note:Meeting) {await meetings.put(note.id,note)}
  };
}
