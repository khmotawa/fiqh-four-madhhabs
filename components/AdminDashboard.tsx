'use client';
import {useCallback,useEffect,useMemo,useState} from 'react';
import {getSupabase} from '@/lib/supabase';
import {PasskeySettings} from './PasskeySettings';
import type {Book,Chapter,Citation,Issue,IssueLite,Opinion,Role} from './models';

const SCHOOLS=['الحنفية','المالكية','الشافعية','الحنابلة'];
const REVIEW_OPTIONS=[
 {value:'needs_review',label:'تحتاج إلى مراجعة'},
 {value:'in_review',label:'قيد المراجعة'},
 {value:'approved',label:'معتمدة علميًا'},
 {value:'published',label:'مُعتمدة للنشر (تبقى خاصة في هذه المرحلة)'}
];
function normalizeArabic(s:string){return (s||'').normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').toLowerCase()}
function errText(e:unknown){return e instanceof Error?e.message:String(e)}
function cleanIssue(i:Issue){return {title:i.title.trim(),kind:i.kind,intro:i.intro,summary:i.summary,other_opinions:i.other_opinions,conclusion:i.conclusion,constraints:i.constraints}}

export function AdminDashboard(){
 const [role,setRole]=useState<Role|null>(null);
 const [busy,setBusy]=useState(true);
 const [saving,setSaving]=useState(false);
 const [err,setErr]=useState('');
 const [message,setMessage]=useState('');
 const [books,setBooks]=useState<Book[]>([]);
 const [chapters,setChapters]=useState<Chapter[]>([]);
 const [items,setItems]=useState<IssueLite[]>([]);
 const [bookFilter,setBookFilter]=useState('');
 const [chapterFilter,setChapterFilter]=useState('');
 const [kindFilter,setKindFilter]=useState('');
 const [statusFilter,setStatusFilter]=useState('');
 const [query,setQuery]=useState('');
 const [selected,setSelected]=useState('');
 const [draft,setDraft]=useState<Issue|null>(null);
 const [opinions,setOpinions]=useState<Opinion[]>([]);
 const [citations,setCitations]=useState<Citation[]>([]);
 const [audits,setAudits]=useState<{id:number;table_name:string;action:string;changed_at:string;actor:string|null}[]>([]);
 const [reviewStatus,setReviewStatus]=useState('needs_review');
 const [reviewNote,setReviewNote]=useState('');
 const [newSourceLabel,setNewSourceLabel]=useState('');
 const [newSourceUrl,setNewSourceUrl]=useState('');
 const [addMode,setAddMode]=useState(false);
 const [showAudit,setShowAudit]=useState(false);
 const [allLoaded,setAllLoaded]=useState(true);
 const canEdit=role==='owner'||role==='editor';
 const canReview=role==='owner'||role==='reviewer';

 const initialize=useCallback(async()=>{
  setBusy(true);setErr('');
  try{
   const sb=getSupabase();
   const {data:{user},error:userError}=await sb.auth.getUser();
   if(userError)throw userError;
   if(!user){window.location.assign('/login');return}
   const profile=await sb.from('app_members').select('role').eq('user_id',user.id).maybeSingle();
   if(profile.error)throw profile.error;
   if(!profile.data){setErr('الحساب مسجل لكن لم تُمنح له صلاحية دخول الموسوعة. أضف المالك إلى app_members من لوحة SQL.');setRole(null);return}
   setRole(profile.data.role as Role);
   const [b,c,i]=await Promise.all([
      sb.from('books').select('id,title,sort_order,topic_group').order('sort_order').limit(1000),
      sb.from('chapters').select('id,book_id,title,sort_order').order('id').limit(1000),
      sb.from('issues').select('id,title,chapter_id,kind,original_status,review_status',{count:'exact'}).order('id').range(0,999)
   ]);
   if(b.error)throw b.error;if(c.error)throw c.error;if(i.error)throw i.error;
   setBooks((b.data||[]) as Book[]);setChapters((c.data||[]) as Chapter[]);setItems((i.data||[]) as IssueLite[]);
   setAllLoaded((i.count||0)<=1000);
  }catch(e){setErr(errText(e))}finally{setBusy(false)}
 },[]);
 useEffect(()=>{void initialize()},[initialize]);

 const loadDetail=useCallback(async(id:string)=>{
  setSelected(id);setDraft(null);setErr('');setMessage('');setAddMode(false);
  const sb=getSupabase();
  const [x,o,c,a]=await Promise.all([
   sb.from('issues').select('id,chapter_id,title,kind,intro,summary,other_opinions,conclusion,constraints,original_status,review_status,published').eq('id',id).single(),
   sb.from('madhhab_opinions').select('id,issue_id,madhhab,content,original_key').eq('issue_id',id),
   sb.from('issue_citations').select('id,issue_id,source_order,label,url').eq('issue_id',id).order('source_order'),
   sb.from('issue_audit').select('id,table_name,action,changed_at,actor').eq('issue_id',id).order('changed_at',{ascending:false}).limit(20)
  ]);
  const error=x.error||o.error||c.error||a.error;
  if(error){setErr(error.message);return}
  const current=x.data as Issue;setDraft(current);
  setOpinions((o.data||[]) as Opinion[]);setCitations((c.data||[]) as Citation[]);
  setAudits((a.data||[]) as typeof audits);setReviewStatus(current.review_status);setReviewNote('');
 },[]);

 const filteredChapters=useMemo(()=>chapters.filter(c=>!bookFilter||c.book_id===bookFilter),[chapters,bookFilter]);
 const filteredIssues=useMemo(()=>items.filter(x=>(!chapterFilter||x.chapter_id===chapterFilter)&&(!bookFilter||x.chapter_id.startsWith(bookFilter+'-'))&&(!kindFilter||x.kind===kindFilter)&&(!statusFilter||x.review_status===statusFilter)&&(!query||normalizeArabic(x.title+' '+x.id).includes(normalizeArabic(query)))),[items,query,bookFilter,chapterFilter,kindFilter,statusFilter]);
 const bookName=(id:string)=>books.find(b=>b.id===id)?.title||id;
 const chapterName=(id:string)=>chapters.find(c=>c.id===id)?.title||id;
 const changeDraft=(field:keyof Issue,value:string)=>setDraft(p=>p?{...p,[field]:value}:p);
 const opinionFor=(school:string)=>opinions.find(x=>x.madhhab===school)?.content||'';
 const setOpinion=(school:string,content:string)=>setOpinions(old=>{
   const existing=old.find(x=>x.madhhab===school);
   return existing?old.map(x=>x.madhhab===school?{...x,content}:x):[...old,{issue_id:selected,madhhab:school,content}];
 });

 async function save(){
  if(!draft||!canEdit)return;
  if(!draft.title.trim()){setErr('عنوان المسألة مطلوب');return}
  setSaving(true);setErr('');setMessage('');
  try{
   const sb=getSupabase();
   const {error}=await sb.from('issues').update(cleanIssue(draft)).eq('id',draft.id);
   if(error)throw error;
   for(const opinion of opinions.filter(o=>o.content.trim())){
    const {error:opError}=await sb.from('madhhab_opinions').upsert({issue_id:draft.id,madhhab:opinion.madhhab,content:opinion.content,original_key:opinion.original_key||opinion.madhhab},{onConflict:'issue_id,madhhab'});
    if(opError)throw opError;
   }
   setItems(old=>old.map(i=>i.id===draft.id?{...i,title:draft.title,kind:draft.kind}:i));
   await loadDetail(draft.id);
   setMessage('حُفظت التعديلات في قاعدة البيانات وسُجلت في سجل التدقيق.');
  }catch(e){setErr('فشل حفظ بعض البيانات: '+errText(e))}finally{setSaving(false)}
 }

 async function addIssue(){
  if(!canEdit)return;
  const chapter=chapterFilter||chapters[0]?.id;
  if(!chapter){setErr('اختر بابًا أولًا');return}
  const used=items.filter(i=>i.chapter_id===chapter).map(i=>Number(i.id.slice(chapter.length+1))).filter(n=>Number.isFinite(n));
  const next=(Math.max(0,...used)+1).toString().padStart(3,'0');
  const id=`${chapter}-${next}`;
  if(!window.confirm(`إضافة مسألة جديدة بالرقم الثابت ${id}؟`))return;
  setSaving(true);setErr('');
  try{
   const {error}=await getSupabase().from('issues').insert({id,chapter_id:chapter,title:'مسألة جديدة — حرّر العنوان',kind:'dispute',review_status:'needs_review',published:false});
   if(error)throw error;
   setItems(old=>[...old,{id,title:'مسألة جديدة — حرّر العنوان',chapter_id:chapter,kind:'dispute' as const,review_status:'needs_review',original_status:''}].sort((a,b)=>a.id.localeCompare(b.id)));
   setAddMode(true);await loadDetail(id);setMessage('تم إنشاء مسألة غير منشورة. حرّرها ثم احفظ.');
  }catch(e){setErr(errText(e))}finally{setSaving(false)}
 }

 async function addCitation(){
  if(!selected||!canEdit)return;
  let url:URL;
  try{url=new URL(newSourceUrl);if(!['http:','https:'].includes(url.protocol))throw Error('protocol')}
  catch{setErr('رابط المصدر يجب أن يبدأ بـ https:// أو http://');return}
  if(!newSourceLabel.trim()){setErr('اذكر اسم المصدر أو رقم الصفحة');return}
  setSaving(true);setErr('');
  try{
   const source_order=Math.max(0,...citations.map(c=>c.source_order))+1;
   const {error}=await getSupabase().from('issue_citations').insert({issue_id:selected,source_order,label:newSourceLabel.trim(),url:url.href});
   if(error)throw error;
   setNewSourceLabel('');setNewSourceUrl('');await loadDetail(selected);
   setMessage('أُضيف المرجع إلى المسألة.');
  }catch(e){setErr(errText(e))}finally{setSaving(false)}
 }

 async function deleteCitation(c:Citation){
  if(!c.id||!canEdit||!window.confirm('حذف رابط هذا المرجع؟ سيظل أثر الحذف في سجل التدقيق.'))return;
  setSaving(true);setErr('');
  try{const {error}=await getSupabase().from('issue_citations').delete().eq('id',c.id);if(error)throw error;
    await loadDetail(selected);setMessage('حُذف الرابط وسُجّل التغيير.');
  }catch(e){setErr(errText(e))}finally{setSaving(false)}
 }
 async function submitReview(){
  if(!selected||!canReview)return;
  const statusLabel=REVIEW_OPTIONS.find(x=>x.value===reviewStatus)?.label||reviewStatus;
  if(!window.confirm(`اعتماد حالة «${statusLabel}» للمسألة؟`))return;
  setSaving(true);setErr('');
  try{
   const {error}=await getSupabase().rpc('fiqh_review_issue',{p_issue_id:selected,p_status:reviewStatus,p_note:reviewNote});
   if(error)throw error;
   setItems(old=>old.map(i=>i.id===selected?{...i,review_status:reviewStatus}:i));
   await loadDetail(selected);setMessage('سُجل قرار المراجعة. لا توجد واجهة نشر عام في هذه النسخة الخاصة.');
  }catch(e){setErr(errText(e))}finally{setSaving(false)}
 }
 async function signOut(){await getSupabase().auth.signOut();window.location.assign('/login')}

 if(busy)return <main className="empty">جارٍ فتح المنصة الخاصة…</main>;
 if(!role)return <main className="login-page"><div className="login-card"><h2>تعذر فتح لوحة الإدارة</h2><div className="alert">{err||'لا توجد صلاحية.'}</div><button className="secondary" onClick={signOut}>خروج</button></div></main>;
 return <>
  <header className="navbar">
   <div><h1>موسوعة فقه المذاهب الأربعة</h1><p>مساحة التحرير الخاصة · الحساب: {role} · لم يُنشر المحتوى للعموم</p></div>
   <nav className="row" aria-label="روابط الإدارة"><a className="secondary navbar-link" href="/admin">لوحة الإدارة</a><a className="secondary navbar-link" href="#passkey-settings">إعدادات البصمة</a><button className="secondary" onClick={signOut}>تسجيل الخروج</button></nav>
  </header>
  <PasskeySettings/>
  <div className="layout">
   <aside className="panel sidebar">
    <div className="row between"><strong>فهرس المسائل</strong><span className="count">{filteredIssues.length} من {items.length}</span></div>
    {!allLoaded&&<div className="notice">عُرض أول 1000 مسألة فقط. يلزم تفعيل الصفحات للعدد الأكبر.</div>}
    <input aria-label="بحث في عنوان المسألة" placeholder="ابحث بعنوان المسألة أو رقمها…" value={query} onChange={e=>setQuery(e.target.value)}/>
    <div className="grid-two">
     <select aria-label="الكتاب" value={bookFilter} onChange={e=>{setBookFilter(e.target.value);setChapterFilter('')}}>
      <option value="">جميع الكتب</option>{books.map(b=><option value={b.id} key={b.id}>{b.title}</option>)}
     </select>
     <select aria-label="الباب" value={chapterFilter} onChange={e=>setChapterFilter(e.target.value)}>
      <option value="">جميع الأبواب</option>{filteredChapters.map(c=><option value={c.id} key={c.id}>{c.title}</option>)}
     </select>
     <select aria-label="تصنيف المسألة" value={kindFilter} onChange={e=>setKindFilter(e.target.value)}><option value="">اتفاق وخلاف</option><option value="agreement">اتفاق</option><option value="dispute">خلاف</option></select>
     <select aria-label="حالة التحقيق" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="">جميع الحالات</option>{REVIEW_OPTIONS.map(o=><option value={o.value} key={o.value}>{o.label}</option>)}</select>
    </div>
    {canEdit&&<button className="primary" onClick={addIssue} disabled={saving}>+ إنشاء مسألة في الباب المحدد</button>}
    <div className="list-scroller"><ul className="issue-list">{filteredIssues.map(item=><li key={item.id}><button className={selected===item.id?'selected':''} onClick={()=>void loadDetail(item.id)}><strong>{item.title}</strong><small>{item.id}</small><span className="badge">{item.review_status==='needs_review'?'تحتاج مراجعة':item.review_status}</span></button></li>)}</ul></div>
   </aside>
   <main className="panel main-panel">
    {err&&<div className="alert">{err}</div>}
    {message&&<div className="notice">{message}</div>}
    {!draft?<div className="empty"><h2>اختر مسألة من الفهرس</h2><p>تظهر هنا الأحكام والروايات وروابط المصادر وبيانات التحقيق. لا يمكن النشر العام من هذه الواجهة.</p></div>:<>
      <div className="toolbar"><span className="badge gold">{draft.id}</span><span className="badge">{draft.review_status}</span><span className="spacer"/>{canEdit&&<button className="primary" onClick={save} disabled={saving}>{saving?'جارٍ الحفظ…':'حفظ التعديلات'}</button>}</div>
      <h2>{draft.title}</h2><p className="muted">{bookName(draft.chapter_id.slice(0,6))} / {chapterName(draft.chapter_id)}</p>
      <div className="notice">الحالة الأصلية: {draft.original_status||'غير محددة'} · حالة المراجعة الحالية: {draft.review_status}. لا تعني حالة التوثيق التاريخية إذنًا بالنشر.</div>
      <div className="form-group"><label>عنوان المسألة</label><input value={draft.title} disabled={!canEdit} onChange={e=>changeDraft('title',e.target.value)}/></div>
      <div className="form-group"><label>نوع المسألة</label><select value={draft.kind} disabled={!canEdit} onChange={e=>changeDraft('kind',e.target.value)}><option value="agreement">اتفاق المذاهب الأربعة</option><option value="dispute">خلاف المذاهب</option></select></div>
      <div className="form-group"><label>تصوير المسألة</label><textarea value={draft.intro} disabled={!canEdit} onChange={e=>changeDraft('intro',e.target.value)}/></div>
      <div className="form-group"><label>الحكم الموجز عند الاتفاق</label><textarea value={draft.summary} disabled={!canEdit} onChange={e=>changeDraft('summary',e.target.value)}/></div>
      <h3>أقوال المذاهب</h3>
      <div className="grid-two">{SCHOOLS.map(s=><div className="school-card" key={s}><div className="form-group"><label>{s}</label><textarea rows={6} value={opinionFor(s)} disabled={!canEdit} onChange={e=>setOpinion(s,e.target.value)}/></div></div>)}</div>
      <div className="notice">الروايات الموروثة محفوظة نصيًا كما وردت. لا تُقسّم تلقائيًا إلى روايات مستقلة حتى يتأكد المحقق من نسبتها.</div>
      <div className="form-group"><label>الأقوال والروايات الأخرى</label><textarea rows={4} value={draft.other_opinions} disabled={!canEdit} onChange={e=>changeDraft('other_opinions',e.target.value)}/></div>
      <div className="form-group"><label>خلاصة الخلاف</label><textarea value={draft.conclusion} disabled={!canEdit} onChange={e=>changeDraft('conclusion',e.target.value)}/></div>
      <div className="form-group"><label>القيود والاستثناءات</label><textarea value={draft.constraints} disabled={!canEdit} onChange={e=>changeDraft('constraints',e.target.value)}/></div>
      <h3>المصادر وروابط النصوص</h3>
      <div className="stack">{citations.map(c=><div className="reference row between" key={c.id||c.source_order}><div className="source-meta"><strong>{c.source_order}. {c.label}</strong><a href={c.url} target="_blank" rel="noopener noreferrer">{c.url}</a></div>{canEdit&&<button className="danger small-btn" disabled={saving} onClick={()=>void deleteCitation(c)}>حذف</button>}</div>)}</div>
      {canEdit&&<div className="stack" style={{marginTop:15}}><div className="grid-two"><input aria-label="اسم المرجع" placeholder="الكتاب والجزء والصفحة" value={newSourceLabel} onChange={e=>setNewSourceLabel(e.target.value)}/><input aria-label="رابط النص" placeholder="https://…" dir="ltr" value={newSourceUrl} onChange={e=>setNewSourceUrl(e.target.value)}/></div><div><button className="secondary" disabled={saving} onClick={addCitation}>إضافة مصدر موثق</button></div></div>}
      <h3>قرار المراجعة العلمية</h3>
      {canReview?<div className="stack"><select value={reviewStatus} onChange={e=>setReviewStatus(e.target.value)}>{REVIEW_OPTIONS.map(o=><option value={o.value} key={o.value}>{o.label}</option>)}</select><textarea placeholder="تعليق المراجع وملاحظاته" value={reviewNote} onChange={e=>setReviewNote(e.target.value)}/><div><button className="primary" disabled={saving} onClick={submitReview}>تسجيل قرار المراجعة</button></div></div>:<div className="notice">تغيير حالة التحقيق أو الاعتماد يتطلب صلاحية المراجع العلمي أو المالك.</div>}
      <hr className="divider"/>
      <div className="toolbar"><strong>سجل تعديلات المسألة</strong><button className="secondary" onClick={()=>setShowAudit(p=>!p)}>{showAudit?'إخفاء':'إظهار'} آخر 20 تعديلًا</button></div>
      {showAudit&&<div className="stack" style={{marginTop:10}}>{audits.length?audits.map(a=><div key={a.id} className="reference"><span className="badge">{a.action}</span> {a.table_name} <span className="tiny">{new Date(a.changed_at).toLocaleString('ar-SA')}</span></div>):<p className="muted">لا يوجد سجل ظاهر بعد.</p>}</div>}
     </>}
   </main>
  </div>
 </>;
}
