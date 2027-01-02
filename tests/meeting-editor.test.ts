/** @module tests/meeting-editor — exercise the real React editor without a paid model. */
import {test,expect} from 'bun:test';
import {chromium} from 'playwright-core';
import {existsSync} from 'node:fs';
const executablePath=process.env.MENTALOK_BROWSER_EXECUTABLE || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium',chromium.executablePath()].find(p=>existsSync(p));
test.skipIf(!executablePath)('append while composing keeps focus and cursor, undo preserves draft',async()=>{
  const browser=await chromium.launch({executablePath});
  try{
    const page=await browser.newPage({locale:'zh-TW',reducedMotion:'reduce'});
    const bundle=await Bun.build({entrypoints:['src/main.tsx'],target:'browser',format:'iife'});
    if(!bundle.success)throw bundle.logs[0];
    page.setDefaultTimeout(3500);
    page.on('pageerror',error=>console.error(error.message));
    await page.route('https://meeting.test/',route=>route.fulfill({contentType:'text/html',body:'<div id="root"></div>'}));
    await page.goto('https://meeting.test/');
    await page.evaluate(()=>{
      const docs=new Map(),state:any={views:[],pending:[]};
      Object.assign(window,{state,mentalokWeb:{getTheme:async()=>'light',onThemeChange(){},onLifecycle(){},
        database:async(json:string)=>{const {method,id,value,collection,after}=JSON.parse(json);const key=collection+id;
          if(method==='data.transaction'){
            return JSON.parse(json).calls.map((call:any)=>{
              const k=call.collection+call.id;
              if(call.method==='data.get')return docs.get(k)?.value??null;
              if(call.method==='data.put'&&state.failSave)throw Error('offline');
              if(call.method==='data.put')docs.set(k,call);else docs.delete(k);
              return true;
            });
          }
          if(method==='data.put'){if(state.failSave)throw Error('offline');docs.set(key,{id,value,collection});return true}
          if(method==='data.get')return docs.get(key)?.value;
          return after?[]:[...docs.values()].filter(r=>r.collection===collection&&!r.value.removed);
        },invoke:async(method:string,args:any)=>{
          if(method.startsWith('agent.')){(state.calls??=[]).push({method,args});return {id:'queued'}}
          if(method==='workflow.state')return structuredClone(state);
          if(args.operation==='register')state.views=[{...args.input,until:Date.now()+15000}];
          if(args.operation==='finish'){state.result=args.input.output;delete state.command}
          if(args.operation==='ack')state.pending=[];return true;
        }}});
    });
    await page.addScriptTag({content:await bundle.outputs[0]!.text()});
    await page.addStyleTag({content:await Bun.file('src/style.css').text()});
    // Start on an older host, then switch tokens without remounting the editor.
    await page.locator('header .new').waitFor();
    const colors=()=>page.evaluate(()=>[getComputedStyle(document.documentElement).backgroundColor,getComputedStyle(document.querySelector('button.new')!).color]);
    expect(await colors()).toEqual(['rgb(255, 255, 255)','rgb(255, 255, 255)']);
    for(const mode of ['dark','light']){
      await page.evaluate(mode=>{
        const root=document.documentElement;
        root.dataset.mentalokTheme=mode;
        root.style.colorScheme=mode;
        root.style.setProperty('--mentalok-background',mode==='dark'?'#123456':'#fedcba');
        root.style.setProperty('--mentalok-accent-foreground','#abcdef');
      },mode);
      expect(await colors()).toEqual([mode==='dark'?'rgb(18, 52, 86)':'rgb(254, 220, 186)','rgb(171, 205, 239)']);
    }
    await page.setViewportSize({width:375,height:650});
    await page.locator('header .new').click();const editor=page.locator('textarea[data-source=body]');
    await page.getByRole('button',{name:'重點'}).click();
    expect(await editor.inputValue()).toBe('重點\n• ');
    expect(await editor.evaluate(el=>el===document.activeElement)).toBe(true);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(375);
    await page.setViewportSize({width:900,height:700});
    await page.locator('header [aria-expanded=false]').click();
    expect(await page.locator('nav time').innerText()).toBe('今天');
    await editor.fill('- [ ] 準備簡報');
    await page.getByRole('checkbox',{name:'準備簡報'}).check();
    expect(await editor.inputValue()).toBe('- [x] 準備簡報');
    // Read the actual React draft while storage rejects every save.
    await page.waitForFunction(()=>(window as any).state.views[0]?.meetingId!=='empty');
    await page.evaluate(()=>{(window as any).state.failSave=true});
    await editor.fill('未儲存');
    const calls=()=>page.evaluate(()=>(window as any).state.calls);
    await editor.evaluate((el:any)=>el.setSelectionRange(1,3));
    await editor.dispatchEvent('contextmenu',{clientX:48,clientY:48,button:2});
    await page.getByRole('menuitem',{name:'加入對話'}).click();
    expect((await calls())[0]).toMatchObject({method:'agent.draftMessage',args:{focus:false,context:[{type:'selection',text:'儲存'}]}});
    await editor.evaluate((el:any)=>el.setSelectionRange(0,0));
    await editor.dispatchEvent('contextmenu',{clientX:48,clientY:48,button:2});
    await page.getByRole('menuitem',{name:'詢問 Agent'}).click();
    expect((await calls())[1].args).toMatchObject({focus:true,context:[{type:'resource'}]});
    await page.evaluate(()=>{
      const s=(window as any).state;
      s.command={id:'read',operation:'get_meeting',data:{},token:s.views[0].token,until:Date.now()+30000};
    });
    await page.waitForFunction(()=>(window as any).state.result);
    expect(await page.evaluate(()=>(window as any).state.result.body)).toBe('未儲存');
    await page.evaluate(()=>{(window as any).state.failSave=false});
    await editor.fill('原稿');
    await page.locator('nav').getByText('原稿').waitFor();
    await editor.evaluate((el:any)=>{el.setSelectionRange(1,1);el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));});
    await page.waitForFunction(()=>(window as any).state.views.length);
    await page.evaluate(()=>{const s=(window as any).state;s.pending=[{sequence:1,meetingId:s.views[0].meetingId,points:['摘要'],actions:['聯絡設計師','確認日期'],decisions:['週五上線']}]});
    await page.locator('article').waitFor({timeout:4000});
    expect(await editor.evaluate((el:any)=>[el===document.activeElement,el.selectionStart,el.value])).toEqual([true,1,'原稿']);
    await editor.dispatchEvent('compositionend');
    await page.locator('article li').first().evaluate(el=>window.getSelection()!.selectAllChildren(el));
    await page.locator('article li').first().dispatchEvent('contextmenu',{clientX:64,clientY:64,button:2});
    await page.getByRole('menuitem',{name:'加入對話'}).click();
    expect((await calls())[2].args.context[0]).toMatchObject({type:'selection',text:'摘要',range:expect.stringMatching(/^summary:1:\d+-\d+$/)});
    await page.locator('summary').click();
    const transcript=page.getByRole('textbox',{name:'逐字稿'});
    await transcript.fill('[09:00] Sam: 逐字內容');
    await transcript.evaluate((el:any)=>el.setSelectionRange(13,15));
    await transcript.dispatchEvent('contextmenu',{clientX:48,clientY:48,button:2});
    await page.getByRole('menuitem',{name:'詢問 Agent'}).click();
    expect((await calls())[3].args.context[0]).toMatchObject({text:'逐字',range:expect.stringContaining('Sam')});
    const auto=page.getByRole('checkbox',{name:'完成時通知 Agent'});
    expect(await auto.isChecked()).toBe(false);
    await auto.check();
    expect(await calls()).toHaveLength(4);
    await page.getByRole('button',{name:'錄音已結束，確認轉錄完成'}).click();
    await page.waitForFunction(()=>(window as any).state.calls.length===5);
    expect((await calls())[4]).toMatchObject({method:'agent.sendMessage',args:{context:[{type:'resource'}]}});
    expect(JSON.stringify((await calls())[4])).not.toContain('逐字內容');
    const task=page.getByRole('checkbox',{name:'確認日期'});
    await task.check();
    await page.getByText('1 / 2').waitFor();
    await page.locator('nav button').first().click();
    await task.waitFor();
    expect(await task.isChecked()).toBe(true);
    await page.locator('article button').click();await page.locator('article').waitFor({state:'hidden',timeout:2000});
    expect(await editor.inputValue()).toBe('原稿');
    await page.locator('header .new').click();
    await page.locator('input.title').fill('週會');
    const remove=page.locator('.meta').getByRole('button',{name:'刪除'});
    const prompt=page.getByRole('alertdialog');
    await remove.click();
    expect(await prompt.innerText()).toContain('週會');
    await page.keyboard.press('Escape');
    await prompt.waitFor({state:'hidden'});
    expect(await page.locator('nav button').count()).toBe(2);
    await remove.click();
    await prompt.getByRole('button',{name:'刪除'}).click();
    await page.waitForFunction(()=>document.querySelectorAll('nav button').length===1);
    expect(await editor.inputValue()).toBe('原稿');
    await remove.click();
    await prompt.getByRole('button',{name:'刪除'}).click();
    await page.locator('.empty').waitFor();
  }finally{await browser.close()}
},15000);
