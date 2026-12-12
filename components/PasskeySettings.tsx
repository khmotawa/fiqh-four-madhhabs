'use client';
import {useEffect,useState} from 'react';
import {getSupabase} from '@/lib/supabase';

type RegisteredPasskey={
  id:string;
  friendly_name?:string|null;
  created_at?:string|null;
  last_used_at?:string|null;
};

function passkeyError(err:unknown){
  const message=err instanceof Error?err.message:String(err);
  if(message.includes('passkey_disabled'))return 'يجب أولًا تفعيل Passkeys من لوحة Supabase → Authentication → Passkeys وتحديد نطاق الموقع.';
  if(message.includes('webauthn_credential_exists'))return 'مفتاح المرور لهذا الجهاز مسجل بالفعل.';
  if(message.includes('email_not_confirmed'))return 'يجب تأكيد البريد الإلكتروني للحساب أولًا.';
  if(message.includes('NotAllowedError')||message.includes('cancelled')||message.includes('canceled'))return 'أُلغيت العملية من الهاتف.';
  if(message.includes('SecurityError'))return 'تأكد من استخدام رابط الموقع الرسمي عبر HTTPS وأن نطاقه مسجل في إعدادات Supabase.';
  return message||'تعذر إتمام العملية.';
}

export function PasskeySettings(){
  const [expanded,setExpanded]=useState(false);
  const [supported,setSupported]=useState(false);
  const [busy,setBusy]=useState(false);
  const [keys,setKeys]=useState<RegisteredPasskey[]>([]);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');

  useEffect(()=>{setSupported(window.isSecureContext&&typeof window.PublicKeyCredential!=='undefined')},[]);
  useEffect(()=>{
    const openFromLink=()=>{if(window.location.hash==='#passkey-settings')setExpanded(true)};
    openFromLink();window.addEventListener('hashchange',openFromLink);
    return()=>window.removeEventListener('hashchange',openFromLink);
  },[]);

  async function refresh(){
    const {data,error}=await getSupabase().auth.passkey.list();
    if(error)throw error;
    setKeys((data||[]) as RegisteredPasskey[]);
  }

  async function toggle(){
    if(expanded){setExpanded(false);return}
    setExpanded(true);setBusy(true);setError('');setMessage('');
    try{await refresh()}
    catch(err){setError(passkeyError(err))}
    finally{setBusy(false)}
  }

  async function register(){
    if(!supported){setError('هذا الجهاز أو المتصفح لا يدعم استخدام مفاتيح المرور عبر اتصال HTTPS.');return}
    setBusy(true);setError('');setMessage('');
    try{
      const {data,error:userError}=await getSupabase().auth.getUser();
      if(userError)throw userError;
      if(!data.user)throw new Error('يجب تسجيل الدخول أولًا.');
      const {error}=await getSupabase().auth.registerPasskey();
      if(error)throw error;
      await refresh();
      setMessage('تم تسجيل مفتاح مرور جهازك بنجاح. يمكنك الآن الدخول بالبصمة من شاشة الدخول.');
    }catch(err){setError(passkeyError(err))}
    finally{setBusy(false)}
  }

  async function remove(id:string){
    if(!window.confirm('هل تريد إلغاء مفتاح المرور هذا؟ احتفظ بوسيلة دخول احتياطية.'))return;
    setBusy(true);setError('');setMessage('');
    try{
      const {error}=await getSupabase().auth.passkey.delete({passkeyId:id});
      if(error)throw error;
      await refresh();
      setMessage('حُذف مفتاح المرور. تستطيع الاستمرار بالدخول بكلمة المرور.');
    }catch(err){setError(passkeyError(err))}
    finally{setBusy(false)}
  }

  return <section id="passkey-settings" className="passkey-settings" aria-label="أمان الحساب ومفاتيح المرور">
    <button className="secondary" type="button" onClick={()=>void toggle()} aria-expanded={expanded}>
      {expanded?'إغلاق إعدادات البصمة':'إعدادات الدخول بالبصمة'}
    </button>
    {expanded&&<div className="passkey-settings-body">
      <h2>تسجيل بصمة الهاتف للدخول</h2>
      <p>بعد ربط مفتاح المرور بحسابك، يمكنك استخدام بصمة الإصبع أو الوجه أو رمز قفل الشاشة بحسب إعدادات هاتفك. الموقع لا يستلم صورة بصمتك.</p>
      {!supported&&<div className="alert">استخدم متصفح Chrome الحديث على الموقع الرسمي عبر HTTPS لتسجيل بصمة هاتفك.</div>}
      {error&&<div className="alert" role="alert">{error}</div>}
      {message&&<div className="notice" role="status">{message}</div>}
      <button className="primary" type="button" disabled={busy||!supported} onClick={()=>void register()}>
        {busy?'جارٍ التحقق…':'تفعيل الدخول ببصمة هذا الجهاز'}
      </button>
      <h3>مفاتيح المرور المسجلة</h3>
      {keys.length?<ul className="passkey-list">{keys.map(key=><li key={key.id}>
        <span><strong>{key.friendly_name||'مفتاح مرور'}</strong>
          <small>{key.created_at?'أُضيف: '+new Date(key.created_at).toLocaleDateString('ar-SA'):''}</small>
        </span>
        <button type="button" className="danger small-btn" disabled={busy} onClick={()=>void remove(key.id)}>إلغاء</button>
      </li>)}</ul>:<p className="muted">{busy?'جارٍ تحميل مفاتيح المرور…':'لا توجد مفاتيح مرور معروضة حتى الآن.'}</p>}
      <p className="tiny">لا تحذف آخر وسيلة دخول احتياطية. تظل كلمة المرور متاحة، ويمكن تسجيل أكثر من جهاز من خلال هذا القسم.</p>
    </div>}
  </section>;
}
