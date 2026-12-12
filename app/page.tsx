export default function Home(){
  return <main className="login-page">
    <div className="login-card welcome-card">
      <div className="brand-kicker">PRIVATE RESEARCH WORKSPACE</div>
      <h1>موسوعة فقه المذاهب الأربعة</h1>
      <p>مساحة التحقيق العلمي الخاصة</p>
      <a className="primary welcome-action" href="/admin">فتح لوحة الإدارة</a>
      <a className="secondary welcome-action" href="/admin#passkey-settings">إعدادات الدخول بالبصمة</a>
      <small>الدخول إلى الإدارة والإعدادات يتطلب حسابًا مصرحًا له. إذا لم تكن مسجلًا للدخول، ستنتقل إلى صفحة تسجيل الدخول.</small>
    </div>
  </main>;
}
