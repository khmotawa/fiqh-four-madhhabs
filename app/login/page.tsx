'use client';
import {useEffect,useState} from 'react';
import {getSupabase} from '@/lib/supabase';

function loginError(err:unknown){
  const value=err instanceof Error?err.message:String(err);
  if(value.includes('passkey_disabled'))return 'الدخول بالبصمة لم يُفعّل بعد في إعدادات Supabase الخاصة بالموسوعة.';
  if(value.includes('webauthn_credential_not_found'))return 'لا توجد بصمة مسجلة لهذا الحساب. ادخل بكلمة المرور أولًا ثم سجل مفتاح المرور من لوحة الإدارة.';
  if(value.includes('NotAllowedError')||value.includes('cancelled')||value.includes('canceled'))return 'أُلغيت عملية التحقق من الهاتف. يمكنك المحاولة مجددًا.';
  if(value.includes('SecurityError'))return 'لا يمكن استخدام البصمة إلا من عنوان HTTPS معتمد لهذا الموقع.';
  return value||'تعذر تسجيل الدخول؛ يمكنك استخدام كلمة المرور.';
}

export default function Login(){
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [passkeyReady,setPasskeyReady]=useState(false);
  useEffect(()=>{setPasskeyReady(window.isSecureContext&&typeof window.PublicKeyCredential!=='undefined')},[]);

  async function login(e:React.FormEvent){
    e.preventDefault();setBusy(true);setError('');
    try{
      const {error}=await getSupabase().auth.signInWithPassword({email,password});
      if(error)throw error;
      window.location.assign('/admin');
    }catch(err){setError(loginError(err));setBusy(false)}
  }

  async function loginWithPasskey(){
    setBusy(true);setError('');
    try{
      if(!window.isSecureContext||typeof window.PublicKeyCredential==='undefined')
        throw new Error('المتصفح أو الاتصال الحالي لا يدعم مفاتيح المرور. جرّب Chrome على هاتفك مع اتصال HTTPS.');
      const {error}=await getSupabase().auth.signInWithPasskey();
      if(error)throw error;
      window.location.assign('/admin');
    }catch(err){setError(loginError(err));setBusy(false)}
  }

  return <main className="login-page">
    <form className="login-card" onSubmit={login}>
      <div className="brand-kicker">PRIVATE RESEARCH WORKSPACE</div>
      <h1>موسوعة فقه المذاهب الأربعة</h1>
      <p>دخول المحرر العلمي</p>
      {passkeyReady&&<>
        <button className="primary passkey-login" type="button" onClick={loginWithPasskey} disabled={busy}>
          {busy?'جارٍ التحقق…':'الدخول بالبصمة أو قفل الوجه'}
        </button>
        <small className="passkey-hint">أول مرة؟ ادخل بكلمة المرور، ثم فعّل بصمة جهازك من لوحة الإدارة.</small>
        <div className="login-divider"><span>أو الدخول بكلمة المرور</span></div>
      </>}
      <label>البريد الإلكتروني<input required autoComplete="username" type="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label>كلمة المرور<input required autoComplete="current-password" type="password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
      {error&&<div className="alert" role="alert">{error}</div>}
      <button className="primary" type="submit" disabled={busy}>{busy?'جارٍ التحقق…':'دخول المنصة'}</button>
      <a className="secondary welcome-action" href="/admin">لديك جلسة دخول؟ فتح لوحة الإدارة</a>
      <small>لا يوجد تسجيل عام. تضاف الحسابات المصرح لها من مسؤول المشروع فقط.</small>
    </form>
  </main>;
}
