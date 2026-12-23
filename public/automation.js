/** @module meeting-notes/automation — synchronous QuickJS worker. */
function run({operation,input,state}) {
  const now=Date.now();
  const bytes=value=>encodeURIComponent(JSON.stringify(value)).replace(/%../g,'x').length;
  const fail=error=>({output:{error}});
  const s=state??{views:[],pending:[],recent:[],sequence:0};
  // Reserve room to reopen a full inbox with a longer meeting title.
  const limit=operation==='append_note'?49152-1024:49152;
  const commit=output=>bytes(s)<=limit?{state:s,output}:fail('full');
  const text=v=>typeof v==='string' && !!v.trim() && !/[\0\uD800-\uDFFF]/u.test(v);
  const valid=v=>text(v) && v.length<=128;
  s.views=s.views.filter(v=>v.until>now);
  if(operation==='register') {
    const {viewId,meetingId,title,date,token}=input;
    if(![viewId,meetingId,date,token].every(valid)||typeof title!=='string'||title.length>120)return fail('invalid');
    s.views=s.views.filter(v=>v.viewId!==viewId);
    s.views.push({viewId,meetingId,title,date,token,until:now+15000});
    return commit({active:s.views.length===1});
  }
  if(operation==='leave') {
    s.views=s.views.filter(v=>v.viewId!==input.viewId||v.token!==input.token);
    return commit(true);
  }
  if(s.views.length!==1)return fail('select_one_meeting');
  const {viewId,meetingId,title,date,token}=s.views[0];
  if(operation==='ack') {
    if(input.viewId!==viewId)return fail('changed');
    s.pending=s.pending.filter(b=>b.sequence!==input.sequence);
    return commit(true);
  }
  if(operation==='current_meeting')return {output:{title,date,token}};
  if(operation!=='append_note')return fail('invalid');
  let data;
  try {data=JSON.parse(input)} catch {return fail('invalid')}
  if(!data||data.token!==token||!valid(data.requestId)||bytes(data)>8192)return fail('invalid');
  const {points,decisions,actions,requestId}=data;
  const groups=[points,decisions,actions];
  if(!groups.every(g=>Array.isArray(g)&&g.every(text))||!groups.some(g=>g.length))return fail('empty');
  // Keep a small retry fingerprint, not an archive of acknowledged notes.
  let hash=0;
  for(const c of JSON.stringify([meetingId,...groups]))hash=(Math.imul(31,hash)+c.codePointAt(0))>>>0;
  const prior=s.recent.find(r=>r.requestId===requestId);
  if(prior)return prior.hash===hash?{output:{queued:true,sequence:prior.sequence}}:fail('duplicate');
  const sequence=s.sequence=Math.max(now,s.sequence+1);
  s.pending.push({meetingId,sequence,points,decisions,actions,requestId});
  s.recent=[{requestId,hash,sequence},...s.recent.slice(0,31)];
  return commit({queued:true,sequence});
}
