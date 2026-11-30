import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const base = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = JSON.parse(fs.readFileSync(path.join(base, 'data/original-v1.5.json'), 'utf8'));
const MAP = {'الحنفية':'الحنفية','الحنفي':'الحنفية','المالكية':'المالكية','المالكي':'المالكية','الشافعية':'الشافعية','الشافعي':'الشافعية','الحنابلة':'الحنابلة','الحنبلي':'الحنابلة'};
const books=[],chapters=[],issues=[],opinions=[],citations=[],unrecognized=[];
for(let bidx=0;bidx<(source.books||[]).length;bidx++) {
  const b=source.books[bidx];
  books.push({id:b.id,title:b.title,topic_group:b.group||null,sort_order:bidx+1});
  for(let cidx=0;cidx<(b.chapters||[]).length;cidx++) {
    const ch=b.chapters[cidx];
    chapters.push({id:ch.id,book_id:b.id,title:ch.title,sort_order:cidx+1});
    for(const i of ch.issues||[]) {
      if(!/^FQ-\d{3}-\d{3}-\d{3,}$/.test(i.id))throw new Error(`Invalid issue ID: ${i.id}`);
      if(i.chapter_id!==ch.id||!i.id.startsWith(ch.id+'-'))throw new Error(`Issue-chapter mismatch ${i.id}`);
      issues.push({id:i.id,chapter_id:ch.id,title:i.title,kind:i.kind,
        intro:i.intro||'',summary:i.summary||'',other_opinions:i.other||'',
        conclusion:i.conclusion||'',constraints:i.constraints||'',original_status:i.status||'',
        original_payload:i,review_status:'needs_review',published:false});
      for(const [orig, content] of Object.entries(i.opinions||{})) {
        const madhhab=MAP[orig];if(!madhhab){unrecognized.push({issue:i.id,school:orig});continue;}
        opinions.push({issue_id:i.id,madhhab,content:String(content),original_key:orig});
      }
      for(let j=0;j<(i.sources||[]).length;j++){
        const s=i.sources[j];const url=s.url;
        if(!/^https?:\/\//.test(url||''))throw new Error(`Invalid source URL on ${i.id}`);
        citations.push({issue_id:i.id,source_order:j+1,label:s.label||String(s.name||'النص الأصلي'),url,original_reference:s});
      }
    }
  }
}
function unique(arr,key) {const seen=new Set();for(const x of arr){const v=key(x);if(seen.has(v))throw new Error('Duplicate '+v);seen.add(v);}}
unique(books,x=>x.id);unique(chapters,x=>x.id);unique(issues,x=>x.id);unique(opinions,x=>x.issue_id+'|'+x.madhhab);unique(citations,x=>x.issue_id+'|'+x.source_order);
if(unrecognized.length)throw new Error('Unrecognized school labels '+JSON.stringify(unrecognized));
const counts={books:books.length,chapters:chapters.length,issues:issues.length,opinions:opinions.length,citations:citations.length};
if(JSON.stringify(counts)!==JSON.stringify({books:56,chapters:459,issues:72,opinions:184,citations:249})) {
  console.error('Observed counts differ from initial assumptions. Review before import:',counts);
  if(issues.length!==72||citations.length!==249||books.length!==56||chapters.length!==459)process.exit(1);
}
const normalized={source_version:source.version,generated_at:new Date().toISOString(),counts,books,chapters,issues,opinions,citations};
fs.writeFileSync(path.join(base,'data/normalized.json'),JSON.stringify(normalized,null,2));
console.log(JSON.stringify(counts));
