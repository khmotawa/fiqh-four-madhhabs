// npm run import -- --dry-run | npm run import
// Run ONLY on a machine you control. Secret key must never enter browser or Git.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createClient} from '@supabase/supabase-js';
const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const d=JSON.parse(fs.readFileSync(path.join(base,'data/normalized.json'),'utf8'));
if(process.argv.includes('--dry-run')){console.log('DRY RUN',d.counts);process.exit(0)}
const url=process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!url||!secret)throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY (server only) are required.');
if(secret.startsWith('sb_publishable_'))throw new Error('Cannot use publishable key for import.');
const s=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
async function upsert(table,rows,onConflict='id'){
 for(let i=0;i<rows.length;i+=100){
   const piece=rows.slice(i,i+100);
   const {error}=await s.from(table).upsert(piece,{onConflict});
   if(error)throw new Error(`${table} rows ${i+1}-${i+piece.length}: ${error.message}`);
 }
 console.log(`OK ${table}: ${rows.length}`);
}
// Preserve previously approved publication states on RE-runs: import initial source only once.
const {count, error:countError}=await s.from('issues').select('id',{count:'exact',head:true});
if(countError)throw countError;
if(count>0 && !process.argv.includes('--allow-existing')) {
 throw new Error(`Database already has ${count} issues. Refusing to overwrite editor-reviewed records. Run on an empty project or manually reconcile.`);
}
if(count>0)throw new Error('Explicit migration for existing records is intentionally not automated.');
await upsert('books',d.books);
await upsert('chapters',d.chapters);
await upsert('issues',d.issues);
await upsert('madhhab_opinions',d.opinions,'issue_id,madhhab');
await upsert('issue_citations',d.citations,'issue_id,source_order');
console.log('Imported; all issues start needs_review and published=false.');
