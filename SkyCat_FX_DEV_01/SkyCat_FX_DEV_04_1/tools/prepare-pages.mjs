// Only the reviewed static web entry points, scripts, styles and assets are published.
import {readFile, readdir, mkdir, copyFile, lstat} from 'node:fs/promises';
import {resolve, dirname, join, extname, relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {FILES, validateSnapshot} from '../extension/api-core.mjs';
import assert from 'node:assert/strict';
const source=fileURLToPath(new URL('../site/',import.meta.url));
const output=resolve(process.argv[2]||'');
if(!process.argv[2] || output===source || output.startsWith(source) || relative(output,source).startsWith('..')===false) throw Error('Specify a fresh output directory outside site');
const names=new Set(['index.html','index(order).html','goods.html','admin.html','skycat-mascot.png',
 'admin-test-config.js','admin.js','emailjs-config.js','goods-catalog.js','goods-commerce.js','goods-i18n.js','goods.js','inder(order_Java).js','script.js','skycat-api-core.mjs','skycat-api.mjs','skycat-cloud.js','skycat-components.js','skycat-currency.js','skycat-email.js','skycat-locale.js','skycat-store.js','supabase-config.js',
 'admin.css','goods-base.css','goods-entry.css','goods.css','index(order_CSS).css','skycat-component-integration.css','skycat-components.css','skycat-email.css','skycat-layout.css','style.css']);
const apiNames=['version.json',...FILES];
const raws=Object.fromEntries(await Promise.all(apiNames.map(async f=>[f,await readFile(join(source,'api',f),'utf8')])));
const {manifest,data}=await validateSnapshot(raws);
assert.equal(data.store.data.developmentUrl,'https://chughwa-03.github.io/SkyCatCafe-Chrome/');
const ext=JSON.parse(await readFile(new URL('../extension/manifest.json',import.meta.url),'utf8'));
assert.equal(ext.version,manifest.extensionVersion);
const configChecks={
 'admin-test-config.js':"window.SkyCatAdminTestConfig = Object.freeze({enabled:false,allowPublicDemo:false,email:'',password:''});",
 'emailjs-config.js':"window.SkyCatEmailConfig = Object.freeze({enabled:false,serviceId:'',templateId:'',publicKey:''});",
 'supabase-config.js':"window.SkyCatCloudConfig = Object.freeze({enabled:false,url:'',publishableKey:''});"
};
for(const [name,expected] of Object.entries(configChecks)){
 const raw=await readFile(join(source,name),'utf8');
 assert.equal(raw.replace(/^\/\*[\s\S]*?\*\//,'').trim(),expected,'Public config must remain disabled: '+name);
}
const files=[];
async function walk(dir){for(const entry of await readdir(dir,{withFileTypes:true})){
 const full=join(dir,entry.name), rel=relative(source,full).replaceAll('\\','/');
 if(entry.isSymbolicLink()) throw Error('Symlink not allowed: '+rel);
 if(entry.isDirectory()){if(rel==='tests')continue;if(rel==='api'||rel==='assets'||rel.startsWith('assets/'))await walk(full);else throw Error('Unexpected directory: '+rel);continue;}
 if(rel==='api/.gitattributes')continue;
 if(!(names.has(rel)||apiNames.some(f=>rel==='api/'+f)||(/^assets\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(webp|png|jpg|svg)$/.test(rel))))throw Error('Unapproved public file: '+rel);
 if(!entry.isFile())throw Error('Invalid file: '+rel);
 if(/\.(html|js|mjs|json|css|svg)$/.test(rel)){
  const raw=await readFile(full,'utf8');
  if(/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:gh[pousr]_[a-zA-Z0-9]{20,}|github_pat_[a-zA-Z0-9_]{20,}|sb_secret_[a-zA-Z0-9_-]{16,}|sk-[a-zA-Z0-9]{20,})\b|eyJ[a-zA-Z0-9_-]{15,}\.[a-zA-Z0-9_-]{15,}\.[a-zA-Z0-9_-]{15,}/.test(raw))throw Error('Possible secret: '+rel);
 }
 files.push(rel);
}}
await walk(source);
for(const rel of [...names,...apiNames.map(f=>'api/'+f)])assert(files.includes(rel),'Missing '+rel);
for(const x of [...data.menu.items,...data.goods.items,...data.characters.items])if(x.image)assert(files.includes(x.image),'Missing asset '+x.image);
try{await lstat(output);throw Error('Output already exists; use a new directory');}catch(e){if(e.code!=='ENOENT')throw e;}
await mkdir(output,{recursive:true});
for(const rel of files){await mkdir(dirname(join(output,rel)),{recursive:true});await copyFile(join(source,rel),join(output,rel));}
console.log(`PAGES_READY: ${files.length} files; ${manifest.dataVersion}; 10 JSON / 9 hashes verified; admin/email/cloud disabled.`);
