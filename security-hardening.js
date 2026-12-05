// security-hardening.js - نسخة متكاملة ومراجعة
(function () {
  const TOKEN_KEY = 'hf_secure_session_token';
  const USER_KEY = 'hf_current_user';
  const VAULT_KEY = 'hf_secure_vault_sha256';
  const origFetch = window.fetch.bind(window);

  async function sha256Hex(str) {
    const buf = new TextEncoder().encode(String(str || ''));
    const hash = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  function isSupabaseRequest(urlStr) {
    const sbBase = String(window.SB_URL || 'supabase.co')
      .replace(/^https?:\/\//, '')
      .replace(/\/+$/, '');
    return (
      (sbBase && urlStr.includes(sbBase)) ||
      urlStr.includes('/rest/v1/') ||
      urlStr.includes('/rpc/')
    );
  }

  // حقن تصريح المرور الآمن (x-hf-token) تلقائياً في طلبات Supabase
  window.fetch = function (input, init = {}) {
    const urlStr = typeof input === 'string' ? input : (input?.url || '');
    if (isSupabaseRequest(urlStr)) {
      const token = sessionStorage.getItem(TOKEN_KEY) || '';
      if (token) {
        const nextInit = { ...init };
        const headers = new Headers(init.headers || {});
        if (!headers.has('x-hf-token')) {
          headers.set('x-hf-token', token);
        }
        nextInit.headers = headers;
        return origFetch(input, nextInit);
      }
    }
    return origFetch(input, init);
  };

  async function requestOtpPayload(email) {
    if (!window.supabaseClient?.rpc) {
      return { ok: false, msg: 'عميل قاعدة البيانات غير متاح.' };
    }
    const { data, error } = await window.supabaseClient.rpc('get_staff_otp_wa_link', {
      p_email: email,
    });
    if (error || !data?.ok) {
      return {
        ok: false,
        msg: data?.msg || error?.message || 'اضغط تسجيل الدخول أولاً لتوليد الرمز.',
      };
    }
    return { ok: true, data };
  }

  // فتح واتساب ويب للكمبيوتر أو التطبيق للموبايل بدون تكرار https
  window.triggerInstantWhatsApp = function (rawPhone, messageText) {
    const clean = String(rawPhone || '').replace(/\D/g, '');
    if (!clean) return;
    const intl = clean.startsWith('20') ? clean : '20' + clean.replace(/^0+/, '');
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const u = new URL('https://whatsapp.com');
    u.hostname = isMobile ? 'api.whatsapp.com' : 'web.whatsapp.com';
    u.pathname = '/send';
    u.searchParams.set('phone', intl);
    u.searchParams.set('text', messageText || '');
    window.open(u.toString(), '_blank', 'noopener,noreferrer');
  };

  window.send2FACodeToWhatsApp = async function () {
    const email = (document.getElementById('login-email')?.value || '').trim().toLowerCase();
    if (!email) return alert('⚠️ أدخل البريد الإلكتروني واضغط تسجيل الدخول أولاً.');

    const res = await requestOtpPayload(email);
    if (!res.ok) return alert('❌ ' + res.msg);

    window.triggerInstantWhatsApp(res.data.phone, res.data.msg);
  };

  window.send2FACodeToEmail = async function () {
    const email = (document.getElementById('login-email')?.value || '').trim().toLowerCase();
    const driveUrl = String(window.GOOGLE_DRIVE_WEB_APP_URL || '').trim();

    if (!email) return alert('⚠️ أدخل البريد الإلكتروني أولاً.');
    if (!driveUrl) return alert('⚠️ رابط خدمة البريد غير مضبوط.');

    const res = await requestOtpPayload(email);
    if (!res.ok) return alert('❌ ' + res.msg);

    try {
      await origFetch(driveUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'send_email',
          to: email,
          subject: 'رمز تأكيد الدخول (OTP) - مؤسسة الحافظ للتنمية والخدمات',
          text: res.data.msg,
        }),
      });
      alert('✅ تم إرسال أمر البريد بنجاح! افتح مجلد (المرسلة Sent) أو (كل البريد All Mail) في Gmail خلال 5 ثوانٍ.');
    } catch (err) {
      alert('❌ خطأ في الاتصال: ' + (err?.message || err));
    }
  };

  window.complete2FALogin = async function () {
    const email = (document.getElementById('login-email')?.value || '').trim().toLowerCase();
    const pass = (document.getElementById('login-pass')?.value || '').trim();
    const codeInput = (document.getElementById('login-otp-input')?.value || '').trim();

    if (!email || !codeInput) return alert('⚠️ يرجى كتابة رمز التحقق.');

    const { data, error } = await window.supabaseClient.rpc('verify_staff_otp', {
      p_email: email,
      p_otp: codeInput,
    });
    if (error || !data?.ok) {
      return alert('❌ ' + (data?.msg || error?.message || 'رمز التحقق غير صحيح.'));
    }

    if (data.token) {
      sessionStorage.setItem(TOKEN_KEY, data.token);
    }

    if (pass) {
      const digest = await sha256Hex(email + ':' + pass);
      const vault = JSON.parse(localStorage.getItem(VAULT_KEY) || '{}');
      vault[email] = { digest, savedAt: Date.now() };
      localStorage.setItem(VAULT_KEY, JSON.stringify(vault));
    }

    const { data: cred, error: credError } = await window.supabaseClient.rpc(
      'verify_staff_credentials',
      { p_email: email, p_pass: pass }
    );

    if (!credError && cred?.user) {
      window.currentUser = cred.user;
      sessionStorage.setItem(USER_KEY, JSON.stringify(window.currentUser));
      document.getElementById('login-2fa-box')?.classList.add('hidden');
      if (typeof window.routeLoggedInUser === 'function') {
        window.routeLoggedInUser(window.currentUser);
      }
    } else {
      alert('❌ تعذر إتمام التحقق من بيانات الحساب.');
    }
  };

  window.logoutUser = function () {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
    window.currentUser = null;

    const otpInput = document.getElementById('login-otp-input');
    if (otpInput) otpInput.value = '';

    document.getElementById('login-2fa-box')?.classList.add('hidden');
    document.getElementById('dashboard-area')?.classList.add('hidden');
    document.getElementById('login-box')?.classList.remove('hidden');
  };
})();
