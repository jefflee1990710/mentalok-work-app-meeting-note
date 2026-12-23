/** @module meeting-notes/MeetingIcon — local line icons work offline. */
const paths={
  list:'M4 4h16v16H4z M10 4v16 M7 8v.1 M7 12v.1',
  plus:'M5 12h14 M12 5v14',
  note:'M5 3h14v18H5z M3 7h4 M3 12h4 M3 17h4 M11 8h5 M11 12h4',
  points:'M4 6h.1 M4 12h.1 M4 18h.1 M9 6h11 M9 12h11 M9 18h11',
  decisions:'M12 2 22 12 12 22 2 12z M8.5 12l2.5 2.5 4.5-5',
  actions:'M19 12v8H4V5h10 M9 11l3 3 9-10',
  saved:'M5 12l5 5L20 7',
};
export function MeetingIcon({name}:{name:keyof typeof paths}){
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}
