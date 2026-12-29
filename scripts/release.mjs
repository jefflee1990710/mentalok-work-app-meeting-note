/** @module release — sign only the portable Web archive in the isolated release job. */
import { createHash, createPrivateKey, sign } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'dist';
const manifest = JSON.parse(readFileSync('mentalok.json'));
const repository = 'jefflee1990710/mentalok-work-app-meeting-note';
const tag = `v${manifest.version}`;
if (process.env.GITHUB_REF_NAME !== tag || manifest.permissions.includes('runtime')) throw Error('Invalid Web release');
const name = 'app.mentalokapp';
const bytes = readFileSync(join(dir,name));
if (!bytes.length || bytes.length > 32 * 1024 ** 2) throw Error('Invalid package size');
const digest = createHash('sha256').update(bytes).digest('hex');
const payload = JSON.stringify({schema:1,repository,publisher:'Mentalok',tag,manifest,
  description:'Capture, edit and organize meeting notes with your workspace agent.',
  minCore:'1.0.33',minSdk: '0.10.0',os:'any',cpu:'any',asset:{name,digest,size:bytes.length},runtimes:[]});
const key = createPrivateKey(process.env.WORKAPP_SIGNING_KEY);
if (key.asymmetricKeyType !== 'ed25519') throw Error('Expected Ed25519');
const signature = sign(null,Buffer.from(payload),key).toString('base64');
writeFileSync(join(dir,'workapp-v1.json'),JSON.stringify({payload,signature}));
writeFileSync(join(dir,'SHA256SUMS'),`${digest}  ${name}\n`);
