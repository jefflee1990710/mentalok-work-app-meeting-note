import {expect,test} from 'bun:test';
import {meetingView} from '../src/meeting-view.js';

test('restore only an existing meeting and recover from deletion',()=>{
  const notes=[{id:'first'},{id:'second'}];
  expect(meetingView(notes,{id:'second',expanded:false})).toEqual({id:'second',expanded:false});
  expect(meetingView(notes,{id:'removed',expanded:false})).toEqual({id:'first',expanded:true});
  expect(meetingView([],null)).toEqual({id:'',expanded:true});
});
