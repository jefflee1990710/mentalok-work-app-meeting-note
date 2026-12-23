/** @module meeting-notes/draft */
import type {Meeting} from './notes.js';
export function createDraft(save:(m:Meeting)=>Promise<void>,status?:(state:'saving'|'saved'|'error')=>void) {
  let pending:Meeting|undefined, timer:ReturnType<typeof setTimeout>|undefined;
  let writes=Promise.resolve();
  function flush() {
    clearTimeout(timer);
    writes=writes.catch(()=>{}).then(async()=>{
      while (pending) {
        const current=pending;
        try {await save(current)} catch(error) {status?.('error');throw error}
        // Keep edits made during the write.
        if (pending===current) {pending=undefined;status?.('saved')}
      }
    });
    return writes;
  }
  return {flush,edit(note:Meeting){
    pending=note;status?.('saving');clearTimeout(timer);
    timer=setTimeout(()=>void flush().catch(()=>{}),400);
  }};
}
