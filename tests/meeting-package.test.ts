/** @module tests/meeting-package — check the portable archive, not Desktop installation policy. */
import {expect,test} from 'bun:test';

test('SDKs are pinned to public npm releases', async () => {
  const pkg = await Bun.file('package.json').json();
  const lock = await Bun.file('package-lock.json').json();
  for (const [name, version] of [['app-sdk','0.5.0'], ['react','0.7.0']] as const) {
    const id = `@mentalok.io/${name}`;
    expect(pkg.dependencies[id]).toBe(version);
    expect(lock.packages[`node_modules/${id}`]).toMatchObject({
      version, resolved: `https://registry.npmjs.org/${id}/-/${name}-${version}.tgz`,
      integrity: expect.stringMatching(/^sha512-/),
    });
  }
});

test('packed Meeting Notes includes the offline UI and automation tools', async () => {
  const {unzipSync,strFromU8} = await import('fflate');
  const {parseWebManifest} = await import('@mentalok.io/app-sdk/web-manifest');
  const files = unzipSync(new Uint8Array(await Bun.file('dist/app.mentalokapp').arrayBuffer()));
  const manifest = parseWebManifest(JSON.parse(strFromU8(files['mentalok.json']!)));
  expect(manifest.id).toBe('mentalok.meeting-notes');
  expect(manifest.icon).toBe('icon.png');
  expect(files['icon.png']?.length).toBeGreaterThan(0);
  expect(manifest.tools).toHaveLength(2);
  for (const key of ['index.html','automation.js','automation.json']) expect(files['dist/'+key]?.length).toBeGreaterThan(0);
  for (const [,path] of strFromU8(files['dist/index.html']!).matchAll(/(?:src|href)="\.\/(.*?)"/g)) expect(files[`dist/${path}`]?.length).toBeGreaterThan(0);
});
