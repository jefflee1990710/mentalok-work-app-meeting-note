/** @module tests/meeting-package — check the portable archive, not Desktop installation policy. */
import {expect,test} from 'bun:test';

test('meeting drafts and notifications use only the required agent permissions',async()=>{
  const {permissions}=await Bun.file('mentalok.json').json();
  expect(permissions.filter((name:string)=>name.startsWith('agent.')).sort()).toEqual(['agent.draft','agent.message','agent.request','agent.tools']);
});

test('meeting tools declare structured operations and live verification targets',async()=>{
  const {tools}=await Bun.file('mentalok.json').json();
  const semantics=Object.fromEntries(tools.map((t:any)=>[t.name,t.semantics]));
  for(const name of ['current_meeting','get_meeting','list_meetings','open_meeting'])expect(semantics[name]).toEqual({operation:'read'});
  expect(semantics.search_meetings).toEqual({operation:'search'});
  expect(semantics.export_meeting).toEqual({operation:'export'});
  expect(semantics.create_meeting).toEqual({operation:'create',verification:'get_meeting'});
  for(const name of ['update_meeting','update_note','delete_note','delete_meeting','append_note']){
    expect(semantics[name]).toMatchObject({operation:name.startsWith('delete')?'delete':'update',requiresRevision:true,verification:'get_meeting'});
  }
  expect(semantics.append_note.idempotency).toBe('request-id');
});

test('SDKs are pinned with integrity checks', async () => {
  const pkg = await Bun.file('package.json').json();
  const lock = await Bun.file('package-lock.json').json();
  const sdk='file:vendor/mentalok.io-app-sdk-0.10.0.tgz';
  expect(pkg.dependencies['@mentalok.io/app-sdk']).toBe(sdk);
  expect(lock.packages['node_modules/@mentalok.io/app-sdk']).toMatchObject({version:'0.10.0',resolved:sdk,integrity:expect.stringMatching(/^sha512-/)});
  expect(lock.packages[''].dependencies['@mentalok.io/app-sdk']).toBe(sdk);
});

test('ships meeting capture and decision follow-up guides in the archive', async () => {
  const {unzipSync,strFromU8} = await import('fflate');
  const files = unzipSync(new Uint8Array(await Bun.file('dist/app.mentalokapp').arrayBuffer()));
  const manifest = JSON.parse(strFromU8(files['mentalok.json']!));
  expect(manifest).toEqual(await Bun.file('mentalok.json').json());
  expect(manifest.skills?.map((s: {name:string}) => s.name)).toEqual(['meeting-notes', 'meeting-follow-ups']);
  for (const {name, path, description} of manifest.skills) {
    expect(path).toBe(`skills/${name}/SKILL.md`);
    expect(description).toMatch(/^[ -~]{1,200}$/);
    const bytes = files[`dist/${path}`]!;
    expect(bytes.length).toBeLessThanOrEqual(32768);
    const guide = new TextDecoder('utf-8', {fatal:true}).decode(bytes);
    expect(guide).toBe(await Bun.file(`public/${path}`).text());
    for (const tool of name === 'meeting-notes' ? ['current_meeting', 'append_note', 'requestId'] : ['search_meetings', 'get_meeting', 'update_note']) expect(guide).toContain(tool);
  }
});

test('packed Meeting Notes includes the offline UI and automation tools', async () => {
  const {unzipSync,strFromU8} = await import('fflate');
  const {parseWebManifest} = await import('@mentalok.io/app-sdk/web-manifest');
  const files = unzipSync(new Uint8Array(await Bun.file('dist/app.mentalokapp').arrayBuffer()));
  const {skills, ...base} = JSON.parse(strFromU8(files['mentalok.json']!));
  const manifest = parseWebManifest({...base,tools:base.tools.map(({semantics,...tool}:any)=>tool)});
  expect(manifest.id).toBe('mentalok.meeting-notes');
  // The SDK color scheme can differ from the OS media query.
  const css=Object.keys(files).find(path=>path.endsWith('.css'))!;
  expect(strFromU8(files[css]!).includes('light-dark(')).toBe(true);
  expect(manifest.icon).toBe('icon.png');
  expect(files['icon.png']?.length).toBeGreaterThan(0);
  expect(manifest.tools).toHaveLength(12);
  for (const key of ['index.html','automation.js','automation.json']) expect(files['dist/'+key]?.length).toBeGreaterThan(0);
  for (const [,path] of strFromU8(files['dist/index.html']!).matchAll(/(?:src|href)="\.\/(.*?)"/g)) expect(files[`dist/${path}`]?.length).toBeGreaterThan(0);
});
