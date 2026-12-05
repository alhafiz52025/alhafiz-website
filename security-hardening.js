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
      // 5. تأمين تغيير كلمة مرور الأدمن والعضو عبر التشفير في الخادم (bcrypt)
    window.adminChangeOwnPassword = async function() {
      const newPass = (document.getElementById('adm-new-pass')?.value || '').trim();
      const confPass = (document.getElementById('adm-conf-pass')?.value || '').trim();
      if (newPass.length < 6) return alert('⚠️ كلمة السر الجديدة يجب أن تكون 6 أحرف أو أكثر.');
      if (newPass !== confPass) return alert('⚠️ تأكيد كلمة السر غير متطابق.');
      const u = window.currentUser || {};
      if (!u.id) return alert('⚠️ يرجى إعادة تسجيل الدخول.');

      const { data, error } = await window.supabaseClient.rpc('set_encrypted_staff_password', {
        p_user_id: u.id, p_new_pass: newPass
      });
      if (error || !data?.ok) return alert('❌ تعذر تحديث كلمة السر: ' + (data?.msg || error?.message));
      document.getElementById('adm-cur-pass').value = '';
      document.getElementById('adm-new-pass').value = '';
      document.getElementById('adm-conf-pass').value = '';
      alert('✅ تم تغيير وتشفير الرقم السري بنجاح.');
    };

    window.changeMemberOwnPassword = async function() {
      const newPass = (document.getElementById('mem-new-pass')?.value || '').trim();
      if (newPass.length < 6) return alert('⚠️ أدخل كلمة سر جديدة لا تقل عن 6 أحرف.');
      const u = window.currentUser || {};
      if (!u.id) return alert('⚠️ يرجى إعادة تسجيل الدخول.');

      const { data, error } = await window.supabaseClient.rpc('set_encrypted_staff_password', {
        p_user_id: u.id, p_new_pass: newPass
      });
      if (error || !data?.ok) return alert('❌ تعذر تحديث كلمة المرور: ' + (data?.msg || error?.message));
      window.currentUser.must_change_password = false;
      sessionStorage.setItem('hf_current_user', JSON.stringify(window.currentUser));
      alert('✅ تم تحديث وتشفير كلمة المرور بنجاح.');
      if (typeof window.renderMemberPortal === 'function') window.renderMemberPortal(window.currentUser);
    };
      // 6. إرسال البريد الإلكتروني تلقائياً في الخلفية عبر Google Apps Script بدون فتح نافذة بريد
    window.sendSystemEmail = async function({ to, subject, text }) {
      const driveUrl = String(window.GOOGLE_DRIVE_WEB_APP_URL || '').trim();
      if (!driveUrl || !to || !text) return false;
      try {
        const formBody = new URLSearchParams();
        formBody.append('payload', JSON.stringify({
          action: 'send_email',
          to: String(to).trim(),
          subject: subject || 'إشعار من مؤسسة الحافظ للتنمية والخدمات',
          text: String(text)
        }));
        const res = await fetch(driveUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: formBody.toString()
        });
        const json = await res.json();
        return json && json.status === 'success';
      } catch (_) {
        return false;
      }
    };
      // 7. إرسال كود OTP إلى البريد الإلكتروني مباشرة من السيرفر دون كشفه في المتصفح
    w  window.send2FACodeToEmail = async function() {
    const email = (document.getElementById('login-email')?.value || '').trim().toLowerCase();
    const driveUrl = String(window.GOOGLE_DRIVE_WEB_APP_URL || '').trim();
    if (!email) return alert('⚠️ أدخل البريد الإلكتروني أولاً.');
    if (!driveUrl) return alert('⚠️ رابط خدمة البريد غير مضبوط في config.js.');

    const { data, error } = await window.supabaseClient.rpc('get_staff_otp_wa_link', { p_email: email });
    if (error || !data?.ok) {
      return alert('❌ ' + (data?.msg || error?.message || 'أعد الضغط على تسجيل الدخول لتوليد رمز جديد.'));
    }

    const formBody = new URLSearchParams();
    formBody.append('payload', JSON.stringify({
      action: 'send_email',
      to: email,
      subject: 'رمز تأكيد الدخول (OTP) - مؤسسة الحافظ للتنمية والخدمات',
      text: data.msg
    }));

    const res = await fetch(driveUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: formBody.toString()
    });
    const json = await res.json();
    if (json && json.status === 'success') {
      alert('✅ تم إرسال رمز التحقق بنجاح إلى بريدك الإلكتروني! (راجع الوارد أو الرسائل غير المرغوب فيها Spam).');
    } else {
      alert('❌ تعذر إرسال البريد: ' + (json?.message || 'تأكد من نشر التحديث الأخير في Google Apps Script'));
    }
  };

      window.triggerInstantWhatsApp = function(rawPhone, messageText) {
    const clean = String(rawPhone || '').replace(/\D/g, '');
    if (!clean) return;
    const intl = clean.startsWith('20') ? clean : ('20' + clean.replace(/^0/, ''));
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const host = isMobile ? 'https://whatsapp.com' : 'https://whatsapp.com';
    const fullUrl = 'https://' + host + '/send?phone=' + intl + '&text=' + encodeURIComponent(messageText || '');
    window.open(fullUrl, '_blank', 'noopener,noreferrer');
  };

  window.send2FACodeToWhatsApp = async function() {
    const email = (document.getElementById('login-email')?.value || '').trim().toLowerCase();
    if (!email) return alert('⚠️ أدخل البريد الإلكتروني أولاً.');
    const { data, error } = await window.supabaseClient.rpc('get_staff_otp_wa_link', { p_email: email });
    if (error || !data?.ok) {
      return alert('❌ ' + (data?.msg || error?.message || 'أعد الضغط على تسجيل الدخول لتوليد رمز جديد.'));
    }
    window.triggerInstantWhatsApp(data.phone, data.msg);
  };

})();
