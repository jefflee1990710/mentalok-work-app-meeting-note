/** @module tests/meeting-package — check the portable archive, not Desktop installation policy. */
import {expect,test} from 'bun:test';

test('SDK dependencies do not point outside the app', async () => {
  const pkg = await Bun.file('package.json').json();
  expect(pkg.dependencies['@mentalok.io/app-sdk']).toBe('0.5.0');
  expect(pkg.dependencies['@mentalok.io/react']).toBe('0.7.0');
  const lock = await Bun.file('package-lock.json').json();
  for (const name of ['app-sdk','react']) {
    const id = `@mentalok.io/${name}`;
    expect(lock.packages[`node_modules/${id}`]).toMatchObject({resolved:`file:mentalok.io-${name}-${pkg.dependencies[id]}.tgz`, integrity:expect.stringMatching(/^sha512-/)});
  }
});

test('packed Meeting Notes includes the offline UI and automation tools', async () => {
  const {unzipSync,strFromU8} = await import('fflate');
  const {parseWebManifest} = await import('@mentalok.io/app-sdk/web-manifest');
  const files = unzipSync(new Uint8Array(await Bun.file('dist/app.mentalokapp').arrayBuffer()));
  const manifest = parseWebManifest(JSON.parse(strFromU8(files['mentalok.json']!)));
  expect(manifest.id).toBe('mentalok.meeting-notes');
  expect(manifest.tools).toHaveLength(2);
  for (const key of ['index.html','automation.js','automation.json']) expect(files['dist/'+key]?.length).toBeGreaterThan(0);
  for (const [,path] of strFromU8(files['dist/index.html']!).matchAll(/(?:src|href)="\.\/(.*?)"/g)) expect(files[`dist/${path}`]?.length).toBeGreaterThan(0);
});
