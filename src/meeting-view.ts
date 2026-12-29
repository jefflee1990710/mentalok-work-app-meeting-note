/** @module meeting-notes/meeting-view — restore selection against the current project list. */
export type MeetingView={id:string;expanded:boolean};
export function meetingView(notes:readonly {id:string}[],saved:MeetingView|null):MeetingView {
  if(saved && notes.some(note=>note.id===saved.id))return {id:saved.id,expanded:saved.expanded!==false};
  return {id:notes[0]?.id??'',expanded:true};
}
