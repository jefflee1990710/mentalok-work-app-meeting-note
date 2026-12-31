/** @module pack — SDK 0.10.0 validates the base manifest; preserve validated extensions in the archive. */
import {execFileSync} from 'node:child_process';
import {cpSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {unzipSync, zipSync} from 'fflate';

const json = readFileSync('mentalok.json');
const utf8 = new TextDecoder('utf-8', {fatal:true});
const {skills = [], ...base} = JSON.parse(utf8.decode(json));
// The pinned packer rejects tool extensions. Validate before projecting its input only.
base.tools = base.tools.map(({semantics, ...tool}) => {
  const {operation,requiresRevision,idempotency,verification,...extra} = semantics;
  if (!['read','search','create','update','delete','export','visual'].includes(operation)
    || (requiresRevision !== undefined && typeof requiresRevision !== 'boolean')
    || (idempotency !== undefined && idempotency !== 'request-id')
    || (verification !== undefined && !base.tools.some(t => t.name === verification && t.semantics.operation === 'read'))
    || Object.keys(extra).length) throw Error(`Invalid semantics: ${tool.name}`);
  return tool;
});
const output = 'dist/app.mentalokapp';
const stage = mkdtempSync('.pack-');
try {
  // Never rewrite the source manifest or leave a skill-less package in dist.
  cpSync('dist', join(stage, 'dist'), {recursive:true, verbatimSymlinks:true});
  cpSync('icon.png', join(stage, 'icon.png'));
  writeFileSync(join(stage, 'mentalok.json'), JSON.stringify(base));
  execFileSync(process.execPath, [join(process.cwd(), 'node_modules/@mentalok.io/app-sdk/pack.js')], {cwd:stage});
  const files = unzipSync(readFileSync(join(stage, output)));
  if (!Array.isArray(skills) || skills.length > 8) throw Error('Invalid skills');
  const names = new Set();
  for (const skill of skills) {
    const {name, description, path} = skill;
    if (Object.keys(skill).length !== 3 || typeof name !== 'string' || name.length > 48 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)
      || names.has(name) || path !== `skills/${name}/SKILL.md` || typeof description !== 'string'
      || !description.trim() || !/^[ -~]{1,200}$/.test(description)) throw Error('Invalid skill metadata');
    names.add(name);
    const bytes = files[`dist/${path}`];
    if (!bytes?.length || bytes.length > 32768 || bytes.includes(0) || !utf8.decode(bytes).trim()) throw Error(`Invalid skill: ${name}`);
  }
  files['mentalok.json'] = json;
  const bytes = Buffer.from(zipSync(files, {mtime:new Date(2000, 0, 1)}));
  if (bytes.length > 32 * 1024 ** 2 || Object.values(files).reduce((n, f) => n + f.length, 0) > 128 * 1024 ** 2) throw Error('Package too large');
  if (process.argv.includes('--validate')) {
    if (!bytes.equals(readFileSync(output))) throw Error('Stale package');
  } else {
    writeFileSync(join(stage, output), bytes);
    renameSync(join(stage, output), output);
  }
} finally {
  rmSync(stage, {recursive:true, force:true});
}
