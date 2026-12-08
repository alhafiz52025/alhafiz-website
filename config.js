// config.js - إعدادات الاتصال الآمنة وربط Google Drive وقائمة المشروعات الكاملة
window.SB_URL = window.SB_URL || 'https://fwyacpvbhwdlivzeiper.supabase.co';
window.SB_KEY = window.SB_KEY || 'sb_publishable_6xYRIb6tT-Na8wvnDoGMsQ_EeMfQzdz';

// رابط Google Apps Script للأرشفة التلقائية للمرفقات وملفات PDF (15 جيجابايت)
window.GOOGLE_DRIVE_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxEVAzR45MBtslo9oFFJqWtvBgNK6y7MYBt5fwMAkLtkW0MkUAbFiTVyFEJq-JLfvjz/exec';

// القائمة الكاملة والشاملة للمشروعات الصغيرة (كل مشروع منفصل على حدة دون أي تجميع)
window.SMALL_PROJECT_TYPES = [
  // أولاً: مشروعات الإنتاج الحيواني والداجني
  'تربية دواجن تسمين (فراخ بيضاء)',
  'تربية دواجن بياض لإنتاج البيض',
  'تربية بط ومسكوفي',
  'تربية أرانب (بطاريات أرانب)',
  'تربية حمام منزلي',
  'تربية أغنام (خراف)',
  'تربية ماعز',
  'تسمين عجول',
  'تربية أبقار حلابة',
  'تربية جاموس حلاب',
  'منحل لإنتاج عسل النحل',

  // ثانياً: المشروعات التجارية والغذائية
  'محل بقالة ومواد غذائية',
  'بيع خضروات طازجة',
  'بيع فاكهة طازجة',
  'توزيع خضروات وفاكهة (تروسيكل)',
  'محل عطارة وتوابل وبقوليات',
  'محل بيع مجمدات ولحوم ودواجن مجمدة',
  'محل جزارة وبيع لحوم بلدية',
  'محل بيع أسماك طازجة',
  'مسمط ومشويات أسماك',
  'مخبز بلدي',
  'مخبز أفرنجي وحلويات',
  'تصنيع مخبوزات ومعجنات منزلية',
  'تصنيع وتعبئة الألبان والجبن الفلاحي',
  'عربة فول وطعمية',
  'عربة مأكولات سريعة (ساندوتشات)',
  'عربة مشروبات ساخنة وباردة',
  'مطبخ منزلي لتجهيز الوجبات والمأكولات',
  'تجارة وتوزيع مياه معدنية ومشروبات',
  'توزيع أسطوانات بوتاجاز',

  // ثالثاً: المشروعات الحرفية والورش الصناعية
  'ورشة نجارة أخشاب',
  'ورشة تصنيع أثاث وموبيليا',
  'ورشة حدادة ولحام معادن',
  'ورشة ألوميتال وزجاج',
  'ورشة سباكة وأدوات صحية',
  'ورشة كهرباء منازل',
  'ورشة صيانة أجهزة كهربائية منزلية',
  'ورشة صيانة ثلاجات وتكييفات',
  'ورشة إصلاح وصيانة دراجات نارية وتروسيكلات',
  'ورشة إصلاح إطارات سيارات (كاوتش)',
  'ورشة ميكانيكا سيارات',
  'ورشة سمكرة ودهان سيارات',
  'ورشة تصنيع طوب أسمنتي وبلاط',

  // رابعاً: المشروعات المنزلية والنسائية والحرف اليدوية
  'خياطة وتفصيل ملابس',
  'تطريز يدوي وآلي',
  'شغل تريكو وكروشيه',
  'تصنيع مفروشات وملايات سرير',
  'تصنيع شنط يدوية وجلدية',
  'تصنيع إكسسوارات وهدايا يدوية',
  'تصنيع منظفات سائلة وصابون منزلي',
  'تعبئة وتغليف مواد غذائية وحبوب',

  // خامساً: محلات التجارة والخدمات المتنوعة
  'محل منظفات وورقيات',
  'محل ملابس جاهزة رجالي',
  'محل ملابس جاهزة حريمي',
  'محل ملابس أطفال',
  'محل أحذية وشنط',
  'محل أدوات منزلية وبلاستيكات',
  'محل أدوات مكتبية ومدرسية',
  'مركز تصوير مستندات وطباعة',
  'محل صيانة هواتف محمولة',
  'محل إكسسوارات هواتف محمولة',
  'صالون حلاقة رجالي',
  'كوافير وتجميل للسيدات',
  'مغسلة ملابس وكي بالبخار',
  'مغسلة سجاد ومفروشات',
  'مغسلة سيارات',
  'محل بيع أعلاف وحبوب',
  'محل بيع أسمدة ومبيدات ومستلزمات زراعية',
  'محل حدايد وبويات',
  'محل قطع غيار دراجات نارية وتروسيكلات',
  'محل بيع أدوات كهربائية وإضاءة',
  'تروسيكل لنقل البضائع والركاب',

  // خيار الإضافة الحرة في نهاية القائمة
  'إضافة مشروع غير موجود في القائمة'
];
// === إعدادات السيرفر الداخلي ووضع الطوارئ (Offline-First) ===
window.HYBRID_SERVER_CONFIG = {
  cloudUrl: window.SB_URL || 'https://supabase.co',
  cloudKey: window.SB_KEY || 'sb_publishable_6xYRIb6tT-Na8wvnDoGMsQ_EeMfQzdz',
  localServerUrl: localStorage.getItem('hf_local_server_url') || 'http://192.168.1.100:8000',
  enableStandaloneOffline: true,
  enableAudioAlerts: true
};
// === إرسال رسائل البريد الإلكتروني تلقائياً في الخلفية عبر Google Apps Script ===
window.sendSystemEmail = async function({ to, subject, text, body }) {
  const cleanTo = String(to || '').trim();
  const cleanText = String(text || body || '').trim();
  if (!cleanTo || !cleanText) return false;

  const webAppUrl = String(window.GOOGLE_DRIVE_WEB_APP_URL || '').trim();
  if (!webAppUrl) return false;

  try {
    const formBody = new URLSearchParams();
    formBody.append('payload', JSON.stringify({
      action: 'send_email',
      to: cleanTo,
      subject: subject || 'مؤسسة الحافظ للتنمية والخدمات',
      text: cleanText
    }));

    const res = await fetch(webAppUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: formBody.toString()
    });
    const json = await res.json();
    return Boolean(json && json.status === 'success');
  } catch (err) {
    console.warn('sendSystemEmail error:', err);
    return false;
  }
};


