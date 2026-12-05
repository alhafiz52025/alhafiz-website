// security-hardening.js - طبقة الحماية الشاملة وتشفير الجلسات وواتساب ويب
(function() {
  const TOKEN_KEY = 'hf_secure_session_token';
  const VAULT_KEY = 'hf_secure_vault_sha256';

  // 1. دالة تشفير SHA-256 لبصمة الدخول المحلية
  async function sha256Hex(str) {
    const buf = new TextEncoder().encode(String(str || ''));
    const hash = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // 2. حقن تصريح المرور الآمن (x-hf-token) تلقائياً في جميع طلبات Supabase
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

  // 3. إصلاح إرسال الواتساب ليعمل على الكمبيوتر (WhatsApp Web) والموبايل بدون نافذة خطأ
  window.triggerInstantWhatsApp = function(rawPhone, messageText) {
    const clean = String(rawPhone || '').replace(/\D/g, '');
    if (!clean) return;
    const intl = clean.startsWith('20') ? clean : ('20' + clean.replace(/^0/, ''));
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const base = isMobile ? 'https://whatsapp.com' : 'https://whatsapp.com';
    const url = `${base}?phone=${intl}&text=${encodeURIComponent(messageText || '')}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // 4. تأمين تسجيل الدخول وحفظ التصريح وتشفير البصمة المحلية
  window.addEventListener('DOMContentLoaded', () => {
    const origComplete2FA = window.complete2FALogin;
    if (typeof origComplete2FA === 'function') {
      window.complete2FALogin = async function() {
        const email = (document.getElementById('login-email')?.value || '').trim().toLowerCase();
        const pass = (document.getElementById('login-pass')?.value || '').trim();
        const codeInput = (document.getElementById('login-otp-input')?.value || '').trim();
        if (!email || !codeInput) return alert('⚠️ يرجى كتابة رمز التحقق.');

        const { data, error } = await window.supabaseClient.rpc('verify_staff_otp', { p_email: email, p_otp: codeInput });
        if (error || !data || !data.ok) {
          return alert('❌ ' + (data?.msg || error?.message || 'رمز التحقق غير صحيح أو منتهي الصلاحية.'));
        }

        if (data.token) sessionStorage.setItem(TOKEN_KEY, data.token);
        if (pass) {
          const digest = await sha256Hex(email + ':' + pass);
          const vault = JSON.parse(localStorage.getItem(VAULT_KEY) || '{}');
          vault[email] = { digest, savedAt: Date.now() };
          localStorage.setItem(VAULT_KEY, JSON.stringify(vault));
        }

        // استكمال الدخول وتوجيه الأدمن أو العضو
        const { data: cred } = await window.supabaseClient.rpc('verify_staff_credentials', { p_email: email, p_pass: pass });
        if (cred && cred.user) {
          window.currentUser = cred.user;
          sessionStorage.setItem('hf_current_user', JSON.stringify(window.currentUser));
          document.getElementById('login-2fa-box')?.classList.add('hidden');
          if (typeof window.routeLoggedInUser === 'function') window.routeLoggedInUser(window.currentUser);
        }
      };
    }

    // مسح تصريح الجلسة عند تسجيل الخروج
    const origLogout = window.logoutUser;
    if (typeof origLogout === 'function') {
      window.logoutUser = function() {
        sessionStorage.removeItem(TOKEN_KEY);
        origLogout();
      };
    }
  });
})();
