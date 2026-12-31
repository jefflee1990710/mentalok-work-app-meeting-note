/** @module meeting-notes/automation — synchronous QuickJS worker. */
function run({operation,input,state,runId}) {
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
  if(s.command?.until<=now)delete s.command;
  if(s.response?.until<=now)delete s.response;
  if(operation==='register') {
    const {viewId,meetingId,title,date,token}=input;
    if(![viewId,meetingId,date,token].every(valid)||typeof title!=='string'||title.length>120)return fail('invalid');
    s.views=s.views.filter(v=>v.viewId!==viewId);
    s.views.push({viewId,meetingId,targetId:meetingId,title,date,token,today:input.today,until:now+15000});
    return commit({active:s.views.length===1});
  }
  if(operation==='leave') {
    if(s.command?.token===input.token)delete s.command;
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
  if(operation==='finish'){
    if(!s.command||input.id!==s.command.id||input.token!==token||s.command.token!==token)return fail('changed');
    delete s.command;
    s.response={id:input.id,output:input.output,until:now+5000};
    if(bytes(s)>48000)s.response.output={error:'full'};
    return commit(true);
  }
  if(operation==='current_meeting')return {output:{id:meetingId==='empty'?null:meetingId,title,date,token,today:s.views[0].today}};
  if(s.command)return fail('busy');
  let data;
  try{data=JSON.parse(input)}catch{return fail('invalid')}
  if(data?.token!==token||bytes(data)>8192)return fail('invalid');
  function dispatch(){
    if(!runId)return fail('invalid');
    delete s.response;
    s.command={id:runId,operation,data,token,until:now+30000};
    // A confirmation pauses polling. Explicit leave still invalidates the selection.
    s.views[0].until=s.command.until;
    return bytes(s)<=32000?commit({awaitEditor:runId}):fail('busy');
  }
  if(operation!=='append_note'){
    if(!['create_meeting','list_meetings','open_meeting','get_meeting','update_meeting','update_note','delete_note','delete_meeting','search_meetings','export_meeting'].includes(operation))return fail('invalid');
    return dispatch();
  }
  if(meetingId==='empty')return fail('select_one_meeting');
  if(!valid(data.requestId)||(data.id!==undefined&&data.id!==meetingId))return fail('invalid');
  const {points,decisions,actions,requestId}=data;
  const groups=[points,decisions,actions];
  if(!groups.every(g=>Array.isArray(g)&&g.every(text))||!groups.some(g=>g.length))return fail('empty');
  // Revision-aware callers must wait for a commit in the owning editor.
  if(data.expectedRevision!==undefined){
    if(!valid(data.expectedRevision))return fail('invalid');
    data.id=meetingId;
    data.sequence=s.sequence=Math.max(now,s.sequence+1);
    return dispatch();
  }
  // Legacy callers receive a queue receipt, never a persistence guarantee.
  const queued=sequence=>({id:meetingId,requestId,queued:true,committed:false,sequence});
  let hash=0;
  for(const c of JSON.stringify([meetingId,...groups]))hash=(Math.imul(31,hash)+c.codePointAt(0))>>>0;
  const prior=s.recent.find(r=>r.requestId===requestId);
  if(prior)return prior.hash===hash?{output:queued(prior.sequence)}:fail('duplicate');
  const sequence=s.sequence=Math.max(now,s.sequence+1);
  s.pending.push({meetingId,sequence,points,decisions,actions,requestId});
  s.recent=[{requestId,hash,sequence},...s.recent.slice(0,31)];
  return commit(queued(sequence));
}
