import {test,expect} from 'bun:test';
import {renderToStaticMarkup} from 'react-dom/server';
import {NoteBatch} from '../src/NoteBatch.js';
import {MeetingList} from '../src/MeetingList.js';
import {agentLabels,labels,t} from '../src/i18n.js';
test('groups same day, displays only supplied categories and persistent undo',()=>{
 const a={id:'a',date:'2026-12-22',title:'A',createdAt:1,body:''};
 const list=renderToStaticMarkup(<MeetingList notes={[a,{...a,id:'b',title:'B'}]} selected="a" onSelect={()=>{}}/>);
 expect(list.match(/<time>/g)).toHaveLength(1);expect(list).toContain('aria-current');
 const html=renderToStaticMarkup(<NoteBatch batch={{meetingId:'a',sequence:1,requestId:'r',points:['<test>'],actions:[],decisions:[]}} onUndo={()=>{}}/>);
 expect(html).toContain('&lt;test&gt;');expect(html).not.toContain(t('actions'));expect(html).toContain(t('undo'));
 expect(Object.keys(agentLabels)).toEqual(Object.keys(labels));
 for(const row of Object.values(agentLabels))expect(row).toHaveLength(9);
 expect(Object.keys(labels)).toHaveLength(12);for(const row of Object.values(labels))expect(row.length).toBe(labels.en.length);
});
