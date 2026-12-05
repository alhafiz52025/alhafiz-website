// security-hardening.js - النسخة النظيفة النهائية
(function() {
  const TOKEN_KEY = 'hf_secure_session_token';
  const VAULT_KEY = 'hf_secure_vault_sha256';

  async function sha256Hex(str) {
    const buf = new TextEncoder().encode(String(str || ''));
    const hash = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // حقن تصريح المرور الآمن (x-hf-token) تلقائياً في طلبات Supabase
  const origFetch = window.fetch.bind(window);
  window.fetch = function(input, init = {}) {
    const urlStr = typeof input === 'string' ? input : (input?.url || '');
    const sbBase = (window.SB_URL || 'supabase.co').replace(/^https?:\/\//, '');
    if (urlStr.includes(sbBase) || urlStr.includes('/rest/v1/') || urlStr.includes('/rpc/')) {
      const token = sessionStorage.getItem(TOKEN_KEY) || '';
      if (token) {
        init.headers = new Headers(init.headers || {});
        init.headers.set('x-hf-token', token);
      }
    }
    return origFetch(input, init);
  };

  // فتح واتساب ويب للكمبيوتر أو التطبيق للموبايل بدون تكرار https
  window.triggerInstantWhatsApp = function(rawPhone, messageText) {
    const clean = String(rawPhone || '').replace(/\D/g, '');
    if (!clean) return;
    const intl = clean.startsWith('20') ? clean : ('20' + clean.replace(/^0/, ''));
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const u = new URL('https://whatsapp.com');
    u.hostname = isMobile ? 'https://whatsapp.com' : 'https://whatsapp.com';
    u.pathname = '/send';
    u.searchParams.set('phone', intl);
    u.searchParams.set('text', messageText || '');
    window.open(u.toString(), '_blank', 'noopener,noreferrer');
  };

  window.send2FACodeToWhatsApp = async function() {
    const email = (document.getElementById('login-email')?.value || '').trim().toLowerCase();
    if (!email) return alert('⚠️ أدخل البريد الإلكتروني واضغط تسجيل الدخول أولاً.');
    const { data, error } = await window.supabaseClient.rpc('get_staff_otp_wa_link', { p_email: email });
    if (error || !data?.ok) {
      return alert('❌ ' + (data?.msg || error?.message || 'اضغط تسجيل الدخول أولاً لتوليد الرمز.'));
    }
    window.triggerInstantWhatsApp(data.phone, data.msg);
  };
  window.send2FACodeToEmail = async function() {
    const email = (document.getElementById('login-email')?.value || '').trim().toLowerCase();
    const driveUrl = String(window.GOOGLE_DRIVE_WEB_APP_URL || '').trim();
    if (!email) return alert('⚠️ أدخل البريد الإلكتروني أولاً.');
    const { data, error } = await window.supabaseClient.rpc('get_staff_otp_wa_link', { p_email: email });
    if (error || !data?.ok) {
      return alert('❌ ' + (data?.msg || error?.message || 'اضغط تسجيل الدخول أولاً لتوليد الرمز.'));
    }
    const formBody = new URLSearchParams();
    formBody.append('payload', JSON.stringify({
      action: 'send_email',
      to: email,
      subject: 'رمز تأكيد الدخول (OTP) - مؤسسة الحافظ للتنمية والخدمات',
      text: data.msg
    }));
    try {
      const res = await fetch(driveUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: formBody.toString()
      });
      const json = await res.json();
      if (json && json.status === 'success') {
        alert('✅ تم إرسال رمز التحقق بنجاح! افتح مجلد (المرسلة Sent) أو (كل البريد All Mail) في Gmail.');
      } else {
        alert('❌ رد سيرفر البريد: ' + (json?.message || JSON.stringify(json)));
      }
    } catch (err) {
      alert('❌ خطأ في الاتصال بسيرفر البريد: ' + err.message);
    }
  };

  window.addEventListener('DOMContentLoaded', () => {
    window.complete2FALogin = async function() {
      const email = (document.getElementById('login-email')?.value || '').trim().toLowerCase();
      const pass = (document.getElementById('login-pass')?.value || '').trim();
      const codeInput = (document.getElementById('login-otp-input')?.value || '').trim();
      if (!email || !codeInput) return alert('⚠️ يرجى كتابة رمز التحقق.');

      const { data, error } = await window.supabaseClient.rpc('verify_staff_otp', { p_email: email, p_otp: codeInput });
      if (error || !data?.ok) return alert('❌ ' + (data?.msg || error?.message || 'رمز التحقق غير صحيح.'));

      if (data.token) sessionStorage.setItem(TOKEN_KEY, data.token);
      if (pass) {
        const digest = await sha256Hex(email + ':' + pass);
        const vault = JSON.parse(localStorage.getItem(VAULT_KEY) || '{}');
        vault[email] = { digest, savedAt: Date.now() };
        localStorage.setItem(VAULT_KEY, JSON.stringify(vault));
      }

      const { data: cred } = await window.supabaseClient.rpc('verify_staff_credentials', { p_email: email, p_pass: pass });
      if (cred && cred.user) {
        window.currentUser = cred.user;
        sessionStorage.setItem('hf_current_user', JSON.stringify(window.currentUser));
        document.getElementById('login-2fa-box')?.classList.add('hidden');
        if (typeof window.routeLoggedInUser === 'function') window.routeLoggedInUser(window.currentUser);
      }
    };

    window.logoutUser = function() {
      sessionStorage.removeItem(TOKEN_KEY);
      window.currentUser = null;
      sessionStorage.removeItem('hf_current_user');
      document.getElementById('dashboard-area')?.classList.add('hidden');
      document.getElementById('login-box')?.classList.remove('hidden');
    };
  });
})();
