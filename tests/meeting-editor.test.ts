/** @module tests/meeting-editor — exercise the real React editor without a paid model. */
import {test,expect} from 'bun:test';
import {chromium} from 'playwright-core';
import {existsSync} from 'node:fs';
const executablePath=process.env.MENTALOK_BROWSER_EXECUTABLE || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium',chromium.executablePath()].find(p=>existsSync(p));
test.skipIf(!executablePath)('append while composing keeps focus and cursor, undo preserves draft',async()=>{
  const browser=await chromium.launch({executablePath});
  try{
    const page=await browser.newPage({locale:'zh-TW'});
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
          if(method==='data.put'){docs.set(key,{id,value,collection});return true}
          if(method==='data.get')return docs.get(key)?.value;
          return after?[]:[...docs.values()].filter(r=>r.collection===collection&&!r.value.removed);
        },invoke:async(method:string,args:any)=>{
          if(method==='workflow.state')return structuredClone(state);
          if(args.operation==='register')state.views=[{...args.input,until:Date.now()+15000}];
          if(args.operation==='ack')state.pending=[];return true;
        }}});
    });
    await page.addScriptTag({content:await bundle.outputs[0]!.text()});
    await page.addStyleTag({content:await Bun.file('src/style.css').text()});
    await page.setViewportSize({width:375,height:650});
    await page.locator('header .new').click();const editor=page.locator('textarea');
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
    await editor.fill('原稿');
    await page.locator('nav').getByText('原稿').waitFor();
    await editor.evaluate((el:any)=>{el.setSelectionRange(1,1);el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));});
    await page.waitForFunction(()=>(window as any).state.views.length);
    await page.evaluate(()=>{const s=(window as any).state;s.pending=[{sequence:1,meetingId:s.views[0].meetingId,points:['摘要'],actions:['聯絡設計師','確認日期'],decisions:['週五上線']}]});
    await page.locator('article').waitFor({timeout:4000});
    expect(await editor.evaluate((el:any)=>[el===document.activeElement,el.selectionStart,el.value])).toEqual([true,1,'原稿']);
    await editor.dispatchEvent('compositionend');
    const task=page.getByRole('checkbox',{name:'確認日期'});
    await task.check();
    await page.getByText('1 / 2').waitFor();
    await page.locator('nav button').first().click();
    await task.waitFor();
    expect(await task.isChecked()).toBe(true);
    await page.locator('article button').click();await page.locator('article').waitFor({state:'hidden',timeout:2000});
    expect(await editor.inputValue()).toBe('原稿');
  }finally{await browser.close()}
},15000);
