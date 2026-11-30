'use client';
import {useState} from 'react';
import {getSupabase} from '@/lib/supabase';
export default function Login(){
  const [email,setEmail]=useState(''); const [password,setPassword]=useState('');
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  async function login(e:React.FormEvent){
    e.preventDefault();setBusy(true);setError('');
    try{const {error}=await getSupabase().auth.signInWithPassword({email,password});
      if(error)throw error;window.location.assign('/admin');
    }catch(err){setError(err instanceof Error?err.message:'تعذر تسجيل الدخول');setBusy(false)}
  }
  return <main className="login-page"><form className="login-card" onSubmit={login}>
    <div className="brand-kicker">PRIVATE RESEARCH WORKSPACE</div>
    <h1>موسوعة فقه المذاهب الأربعة</h1><p>دخول المحرر العلمي</p>
    <label>البريد الإلكتروني<input required autoComplete="email" type="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>
    <label>كلمة المرور<input required autoComplete="current-password" type="password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
    {error&&<div className="alert">{error}</div>}
    <button className="primary" type="submit" disabled={busy}>{busy?'جارٍ التحقق…':'دخول المنصة'}</button>
    <small>لا يوجد تسجيل عام. تضاف الحسابات المصرح لها من مسؤول المشروع فقط.</small>
  </form></main>;
}
