/* ================= EDIT BAGIAN INI ================= */
const VERIF_IMG = "assets/image-c7069daf.png";
const BRAND_IMG = "/assets/alstore-official.svg?v=2";
const LOGO_MARK = "assets/logo-a-white.svg?v=1";
const CONFIG = {
  supabaseUrl: "https://oktbpyuyveqegukfeydy.supabase.co",       // isi: Project URL dari Supabase (https://xxxx.supabase.co)
  supabaseKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rdGJweXV5dmVxZWd1a2ZleWR5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3NzcwMDIsImV4cCI6MjExMTM1MzAwMn0.Z4OxloR_WEwTWBUSd9J4nyHMRCVjvql028xGHlWWaU4",       // isi: anon / publishable key dari Supabase (BUKAN service_role)
  dripUrl: "https://dripervin.al-store.biz.id",   // Worker katalog Drip
  dripBuy: true,   // pembelian produk Drip: key asli dibeli server (Edge Function "checkout") dari Drip Client
  keyPrefix: "",   // opsional: 4 huruf awal key, mis. "rezz" -> rezz-xxxx-xxxx. Kosong = acak semua
  googleClientId: "819412954986-q3fp052r1ts6i23f2imt2rt1ggggqt8m.apps.googleusercontent.com",           // isi Client ID dari Google Cloud Console (xxxx.apps.googleusercontent.com) agar tombol Google aktif
  brandA: "Al", brandB: "STORE",
  about: "Toko digital otomatis 24 jam. Pilih produk, bayar, pesanan diproses cepat. Ganti teks ini dengan deskripsi tokomu.",
  wa: "6281234567890",              // format 62..., tanpa + dan spasi
  telegram: "https://t.me/username",
  channel: "https://t.me/username_channel",
  channel2: "https://t.me/username_backup",
  banners: [
    // pic: gambar banner penuh (tanpa teks & tombol). Urutan = urutan tampil.
    {title: "AL-STORE - Bayar pakai QRIS", pic: "assets/banner-qris.webp"},
    {title: "AL-STORE - Crypto Pay (SOL, BNB, BTC)", pic: "assets/banner-crypto.webp"},
    {title: "AL-STORE - Android Rooting Guide", pic: "assets/banner-root.webp"}
  ],
  ticker: {on: true, speed: 5, items: ["Selamat datang di toko kami", "Website digital store otomatis 24 jam", "100% aman & terpercaya", "Pesanan diproses cepat"]}
};
const PRODUCTS = [
  // img: URL gambar produk (opsional). sold: jumlah terjual (0 = disembunyikan).
  {id:"p1", name:"Produk Contoh 01", short:"CONTOH 01", cat:"NON ROOT", platform:"ANDROID", hue:225, sold:0, popular:1,
   how:["Langkah pertama","Langkah kedua","Langkah ketiga"],
   packages:[["1 Hari",5000],["7 Hari",25000],["30 Hari",80000]]},
  {id:"p2", name:"Produk Contoh 02", short:"CONTOH 02", cat:"IOS PANEL", platform:"iOS", hue:195, sold:0, popular:2,
   how:["Langkah pertama","Langkah kedua"],
   packages:[["1 Hari",6000],["7 Hari",30000]]},
  {id:"p3", name:"Produk Contoh 03", short:"CONTOH 03", cat:"FF PROXY", platform:"ANDROID", hue:265, sold:0, popular:3,
   how:["Langkah pertama","Langkah kedua"],
   packages:[["1 Hari",4000],["3 Hari",10000],["7 Hari",20000]]},
  {id:"p4", name:"Produk Contoh 04 (Android + iOS)", short:"CONTOH 04", cat:"ROOT PANEL", platform:"ANDROID", hue:210, sold:0,
   how:["Langkah pertama"], packages:[["1 Hari",7000],["7 Hari",35000]]},
  {id:"p5", name:"Produk Contoh 05", short:"CONTOH 05", cat:"PC PANEL", platform:"ANDROID", hue:240, sold:0,
   how:["Langkah pertama"], packages:[["1 Hari",3500]]},
  {id:"p6", name:"Produk Contoh 06", short:"CONTOH 06", cat:"IOS PANEL", platform:"iOS", hue:280, sold:0,
   how:["Langkah pertama"], packages:[["1 Hari",9000],["30 Hari",90000]]}
];
/* Unduhan & panduan pasang (bisa ditimpa per produk: tambahkan files:{android:[[nama,tipe,url]], ios:[...]} dan setup:{android:[{t,video}], ios:[...]} di produk) */
const GUIDE_DEFAULT = {
  files: {
    android: [["Aplikasi Utama (APK)", "APK", "#"], ["Tool Pendukung", "Tool", "#"]],
    ios: [["Aplikasi Utama (iOS)", "IPA", "#"], ["Tool Pendukung", "Tool", "#"]]
  },
  setup: {
    android: [{t: "TUTORIAL CARA PAKAI", video: ""}],
    ios: [{t: "TUTORIAL CARA PAKAI", video: ""}]
  }
};
/* Notifikasi "baru membeli": isi dari data ORDER ASLI tokomu. Kosong = tidak tampil. */
const RECENT_ORDERS = []; // contoh: [{who:"ab***", item:"Produk Contoh 01", ago:"5 menit yang lalu"}]
/* =================================================== */

const $ = id => document.getElementById(id);
const rp = n => "Rp" + Number(n).toLocaleString("id-ID");
/* ---------- Bahasa & mata uang tampilan. Harga produk tetap bersumber dari Rupiah. ---------- */
const USD_RATE = 16000;
const LOCALES = {
  id:{name:"Indonesia",flag:"🇮🇩",locale:"id-ID",currency:"IDR",rate:1},
  en:{name:"English",flag:"🇬🇧",locale:"en-US",currency:"USD",rate:16000},
  zh_tw:{name:"Taiwan",flag:"🇹🇼",locale:"zh-TW",currency:"TWD",rate:500},
  zh_cn:{name:"China",flag:"🇨🇳",locale:"zh-CN",currency:"CNY",rate:2200},
  bn:{name:"Bangladesh",flag:"🇧🇩",locale:"bn-BD",currency:"BDT",rate:122},
  hi:{name:"India",flag:"🇮🇳",locale:"hi-IN",currency:"INR",rate:190},
  vi:{name:"Vietnam",flag:"🇻🇳",locale:"vi-VN",currency:"VND",rate:0.62},
  th:{name:"Thailand",flag:"🇹🇭",locale:"th-TH",currency:"THB",rate:470}
};
const AUTH_TEXT = {"id":{"login":"Masuk","register":"Daftar akun","loginSub":"Masuk dengan email dan sandi.","registerSub":"Buat akun baru dengan nama, email, dan sandi.","googleLogin":"Lanjutkan dengan Google","googleRegister":"Daftar dengan Google","or":"atau","name":"Nama","email":"Email","password":"Sandi","namePlaceholder":"Nama kamu","emailPlaceholder":"nama@email.com","passwordPlaceholder":"Sandi kamu","passwordMin":"Minimal 6 karakter","submitLogin":"Masuk","submitRegister":"Daftar","haveAccount":"Sudah punya akun?","noAccount":"Belum punya akun?","close":"Tutup","nameRequired":"Isi nama dulu.","emailInvalid":"Email tidak valid.","passwordRequired":"Isi sandi dulu.","passwordMinError":"Sandi minimal 6 karakter.","emailExists":"Email sudah terdaftar. Silakan masuk.","emailMissing":"Email belum terdaftar. Silakan daftar dulu.","passwordWrong":"Sandi salah."},"en":{"login":"Sign in","register":"Create account","loginSub":"Sign in with your email and password.","registerSub":"Create an account with your name, email, and password.","googleLogin":"Continue with Google","googleRegister":"Sign up with Google","or":"or","name":"Name","email":"Email","password":"Password","namePlaceholder":"Your name","emailPlaceholder":"name@email.com","passwordPlaceholder":"Your password","passwordMin":"At least 6 characters","submitLogin":"Sign in","submitRegister":"Sign up","haveAccount":"Already have an account?","noAccount":"Don't have an account?","close":"Close","nameRequired":"Enter your name.","emailInvalid":"Invalid email address.","passwordRequired":"Enter your password.","passwordMinError":"Password must be at least 6 characters.","emailExists":"This email is already registered. Please sign in.","emailMissing":"This email is not registered. Please sign up first.","passwordWrong":"Incorrect password."},"zh_tw":{"login":"登入","register":"建立帳戶","loginSub":"使用電子郵件和密碼登入。","registerSub":"使用姓名、電子郵件和密碼建立新帳戶。","googleLogin":"使用 Google 繼續","googleRegister":"使用 Google 註冊","or":"或","name":"姓名","email":"電子郵件","password":"密碼","namePlaceholder":"您的姓名","emailPlaceholder":"name@email.com","passwordPlaceholder":"輸入密碼","passwordMin":"至少 6 個字元","submitLogin":"登入","submitRegister":"註冊","haveAccount":"已經有帳戶？","noAccount":"還沒有帳戶？","close":"關閉","nameRequired":"請輸入姓名。","emailInvalid":"電子郵件格式不正確。","passwordRequired":"請輸入密碼。","passwordMinError":"密碼至少需要 6 個字元。","emailExists":"此電子郵件已註冊，請直接登入。","emailMissing":"此電子郵件尚未註冊，請先建立帳戶。","passwordWrong":"密碼錯誤。"},"zh_cn":{"login":"登录","register":"创建账户","loginSub":"使用电子邮件和密码登录。","registerSub":"使用姓名、电子邮件和密码创建新账户。","googleLogin":"使用 Google 继续","googleRegister":"使用 Google 注册","or":"或","name":"姓名","email":"电子邮件","password":"密码","namePlaceholder":"你的姓名","emailPlaceholder":"name@email.com","passwordPlaceholder":"输入密码","passwordMin":"至少 6 个字符","submitLogin":"登录","submitRegister":"注册","haveAccount":"已经有账户？","noAccount":"还没有账户？","close":"关闭","nameRequired":"请输入姓名。","emailInvalid":"电子邮件格式无效。","passwordRequired":"请输入密码。","passwordMinError":"密码至少需要 6 个字符。","emailExists":"此电子邮件已注册，请直接登录。","emailMissing":"此电子邮件尚未注册，请先创建账户。","passwordWrong":"密码错误。"},"bn":{"login":"লগ ইন","register":"অ্যাকাউন্ট তৈরি করুন","loginSub":"ইমেইল ও পাসওয়ার্ড দিয়ে লগ ইন করুন।","registerSub":"নাম, ইমেইল ও পাসওয়ার্ড দিয়ে নতুন অ্যাকাউন্ট তৈরি করুন।","googleLogin":"Google দিয়ে চালিয়ে যান","googleRegister":"Google দিয়ে নিবন্ধন","or":"অথবা","name":"নাম","email":"ইমেইল","password":"পাসওয়ার্ড","namePlaceholder":"আপনার নাম","emailPlaceholder":"name@email.com","passwordPlaceholder":"আপনার পাসওয়ার্ড","passwordMin":"কমপক্ষে ৬ অক্ষর","submitLogin":"লগ ইন","submitRegister":"নিবন্ধন","haveAccount":"আগে থেকেই অ্যাকাউন্ট আছে?","noAccount":"অ্যাকাউন্ট নেই?","close":"বন্ধ করুন","nameRequired":"আপনার নাম লিখুন।","emailInvalid":"ইমেইল ঠিকানা সঠিক নয়।","passwordRequired":"পাসওয়ার্ড লিখুন।","passwordMinError":"পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।","emailExists":"এই ইমেইলটি আগে থেকেই নিবন্ধিত। লগ ইন করুন।","emailMissing":"এই ইমেইলটি নিবন্ধিত নয়। আগে নিবন্ধন করুন।","passwordWrong":"পাসওয়ার্ড ভুল।"},"hi":{"login":"लॉग इन","register":"खाता बनाएँ","loginSub":"ईमेल और पासवर्ड से लॉग इन करें।","registerSub":"नाम, ईमेल और पासवर्ड से नया खाता बनाएँ।","googleLogin":"Google से जारी रखें","googleRegister":"Google से साइन अप करें","or":"या","name":"नाम","email":"ईमेल","password":"पासवर्ड","namePlaceholder":"आपका नाम","emailPlaceholder":"name@email.com","passwordPlaceholder":"आपका पासवर्ड","passwordMin":"कम से कम 6 अक्षर","submitLogin":"लॉग इन","submitRegister":"साइन अप","haveAccount":"पहले से खाता है?","noAccount":"खाता नहीं है?","close":"बंद करें","nameRequired":"अपना नाम दर्ज करें।","emailInvalid":"ईमेल पता अमान्य है।","passwordRequired":"पासवर्ड दर्ज करें।","passwordMinError":"पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।","emailExists":"यह ईमेल पहले से पंजीकृत है। लॉग इन करें।","emailMissing":"यह ईमेल पंजीकृत नहीं है। पहले साइन अप करें।","passwordWrong":"पासवर्ड गलत है।"},"vi":{"login":"Đăng nhập","register":"Tạo tài khoản","loginSub":"Đăng nhập bằng email và mật khẩu.","registerSub":"Tạo tài khoản mới bằng tên, email và mật khẩu.","googleLogin":"Tiếp tục với Google","googleRegister":"Đăng ký bằng Google","or":"hoặc","name":"Tên","email":"Email","password":"Mật khẩu","namePlaceholder":"Tên của bạn","emailPlaceholder":"name@email.com","passwordPlaceholder":"Mật khẩu của bạn","passwordMin":"Ít nhất 6 ký tự","submitLogin":"Đăng nhập","submitRegister":"Đăng ký","haveAccount":"Đã có tài khoản?","noAccount":"Chưa có tài khoản?","close":"Đóng","nameRequired":"Vui lòng nhập tên.","emailInvalid":"Địa chỉ email không hợp lệ.","passwordRequired":"Vui lòng nhập mật khẩu.","passwordMinError":"Mật khẩu phải có ít nhất 6 ký tự.","emailExists":"Email này đã được đăng ký. Vui lòng đăng nhập.","emailMissing":"Email này chưa được đăng ký. Vui lòng đăng ký trước.","passwordWrong":"Mật khẩu không đúng."},"th":{"login":"เข้าสู่ระบบ","register":"สร้างบัญชี","loginSub":"เข้าสู่ระบบด้วยอีเมลและรหัสผ่าน","registerSub":"สร้างบัญชีใหม่ด้วยชื่อ อีเมล และรหัสผ่าน","googleLogin":"ดำเนินการต่อด้วย Google","googleRegister":"สมัครด้วย Google","or":"หรือ","name":"ชื่อ","email":"อีเมล","password":"รหัสผ่าน","namePlaceholder":"ชื่อของคุณ","emailPlaceholder":"name@email.com","passwordPlaceholder":"รหัสผ่านของคุณ","passwordMin":"อย่างน้อย 6 ตัวอักษร","submitLogin":"เข้าสู่ระบบ","submitRegister":"สมัครสมาชิก","haveAccount":"มีบัญชีอยู่แล้ว?","noAccount":"ยังไม่มีบัญชี?","close":"ปิด","nameRequired":"กรุณากรอกชื่อ","emailInvalid":"รูปแบบอีเมลไม่ถูกต้อง","passwordRequired":"กรุณากรอกรหัสผ่าน","passwordMinError":"รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร","emailExists":"อีเมลนี้ลงทะเบียนแล้ว กรุณาเข้าสู่ระบบ","emailMissing":"ยังไม่มีอีเมลนี้ในระบบ กรุณาสมัครก่อน","passwordWrong":"รหัสผ่านไม่ถูกต้อง"}};
const authText = key => (AUTH_TEXT[LANG] || AUTH_TEXT.id)[key] || AUTH_TEXT.id[key] || key;
let LANG="id"; try{ LANG=localStorage.getItem("alstore_lang") || "id"; }catch(_){}
if(!LOCALES[LANG]) LANG="id";
let CUR=LOCALES[LANG].currency;
try{ const saved=localStorage.getItem("alstore_cur"); if(saved && LANG==="id" && saved==="USD") { LANG="en"; CUR="USD"; } }catch(_){}
const cp = n => {
  const cfg=LOCALES[LANG], amount=Number(n||0)/cfg.rate;
  try{return new Intl.NumberFormat(cfg.locale,{style:"currency",currency:cfg.currency,maximumFractionDigits:cfg.currency==="IDR"||cfg.currency==="VND"?0:2,minimumFractionDigits:cfg.currency==="IDR"||cfg.currency==="VND"?0:2}).format(amount);}
  catch(_){return cfg.currency+" "+amount.toFixed(2);}
};
/* Harga katalog Drip admin memakai patokan asli $1 = Rp20.000; akun member tetap memakai kurs toko. */
const productPriceText = (n,p) => {
  if(isAdmin() && p && p.drip && CUR === "USD") {
    const amount = Number(n||0) / ADMIN_DRIP_IDR_RATE;
    return new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",minimumFractionDigits:2,maximumFractionDigits:2}).format(amount);
  }
  return cp(n);
};
async function setCur(c){
  const next=c==="IDR"?"id":"en";
  setLang(next);
}
async function setLang(code){
  if(!LOCALES[code]) return;
  LANG=code; CUR=LOCALES[code].currency;
  try{localStorage.setItem("alstore_lang",LANG);localStorage.setItem("alstore_cur",CUR);}catch(_){}
  try{const s=await ppSession();if(s)await s.sb.auth.updateUser({data:{currency:CUR,language:LANG}});}catch(e){console.warn("Simpan bahasa/mata uang akun:",e&&e.message||e);}
  location.reload();
}
(function(){
 const b=document.getElementById("curBtn"), l=document.getElementById("langBtn");
 if(b){b.textContent=CUR;b.title="Currency follows selected language";b.addEventListener("click",()=>{if(l)l.click();});}
 if(l){l.textContent=LOCALES[LANG].flag;l.title="Change language";l.addEventListener("click",()=>{
   const opts=Object.keys(LOCALES).map(k=>'<button type="button" class="lang-option" data-lang="'+k+'" style="display:flex;align-items:center;gap:12px;width:100%;padding:13px 15px;border:0;border-bottom:1px solid var(--line);background:transparent;color:var(--text);text-align:left;font:inherit"><span style="font-size:22px">'+LOCALES[k].flag+'</span><span style="flex:1;font-weight:700">'+LOCALES[k].name+'</span><small>'+LOCALES[k].currency+'</small>'+(LANG===k?'<b>✓</b>':'')+'</button>').join("");
   openModal('<div class="hd"><h5>🌐 Language / Bahasa</h5><button class="x" data-close aria-label="Close">×</button></div><div>'+opts+'</div>');
   $("modal").querySelectorAll("[data-lang]").forEach(x=>x.addEventListener("click",()=>setLang(x.dataset.lang)));
 });}
})();
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const CHAT_URL = "chat.html";   /* admin dihubungi lewat halaman chat, bukan WhatsApp */
const waLink = t => "https://wa.me/" + CONFIG.wa + (t ? "?text=" + encodeURIComponent(t) : "");
const cssUrl = u => "url('" + encodeURI(u).replace(/'/g, "%27").replace(/&/g, "&amp;") + "')";
const safeHref = h => (h === "WA" || /^#/.test(h) || /^https?:\/\//i.test(h)) ? h : "#list";

const DEFAULT_SHOP = {
  brandA: CONFIG.brandA, brandB: CONFIG.brandB, about: CONFIG.about,
  wa: CONFIG.wa, telegram: CONFIG.telegram, channel: CONFIG.channel, channel2: CONFIG.channel2, logo: LOGO_MARK, howUrl: "",
  how: "1. Pilih produk dan paket yang kamu mau.\n2. Isi nama dan nomor WhatsApp aktif.\n3. Tekan Beli Sekarang, lalu kirim pesanan ke admin lewat WhatsApp.\n4. Ikuti arahan admin untuk pembayaran dan penerimaan pesananmu.",
  faq: "Berapa lama pesanan diproses?\nAdmin memproses secepatnya setelah pesananmu masuk. Jam proses mengikuti jam online admin.\n\nBagaimana cara membayar?\nAdmin akan memberi tahu metode pembayaran lewat WhatsApp setelah pesananmu masuk.\n\nBisa refund?\nProduk digital yang sudah dikirim tidak dapat direfund, kecuali ada kendala dari pihak toko.",
  terms: "1. Dengan memesan, kamu setuju mengikuti syarat ini.\n2. Pastikan produk, paket, dan data yang kamu isi sudah benar sebelum memesan.\n3. Produk digital yang sudah dikirim tidak dapat dikembalikan, kecuali terbukti bermasalah dari pihak toko.\n4. Toko berhak menolak atau membatalkan pesanan yang mencurigakan.\n5. Syarat ini dapat berubah sewaktu-waktu.",
  privacy: "Situs ini tidak menyimpan data pribadimu di server.\nNama dan nomor WhatsApp hanya dipakai untuk menyusun pesan pesanan yang kamu kirim sendiri ke admin lewat WhatsApp.\nUntuk pertanyaan soal data, hubungi admin lewat Chat."
};
const DEFAULT_DB = {products: PRODUCTS, banners: CONFIG.banners, ticker: CONFIG.ticker};
function slugify(n){ return String(n || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "") || "produk"; }
function ensureSlugs(list){ const used = new Set(); list.forEach(p => { const base = p.slug ? slugify(p.slug) : slugify(p.name); let s = base, n = 2; while(used.has(s)) s = base + "-" + n++; used.add(s); p.slug = s; }); return list; }
function normDB(d){
  d = d || {};
  const t = Object.assign({on:true, speed:5, items:[]}, d.ticker || {});
  const products = (Array.isArray(d.products) ? d.products : []).map(p => ({
    id: p.id || "p" + Math.random().toString(36).slice(2, 8), name: p.name || "Produk", short: p.short || p.name || "PRODUK",
    cat: p.cat || "Lainnya", platform: p.platform || "ANDROID", hue: 262 + ((+p.hue || 0) % 50), img: p.img || "", sold: p.sold || 0, rating: Math.min(5, Math.max(0, +p.rating || 0)), reviews: Math.max(0, Math.round(+p.reviews || 0)),
    desc: p.desc || "", how: Array.isArray(p.how) ? p.how : [],
    packages: (Array.isArray(p.packages) ? p.packages : []).filter(k => k && k[0] && k[1] > 0),
    popular: p.popular || 0, slug: p.slug || "", drip: p.drip ? 1 : 0,
    files: (p.files && typeof p.files === "object") ? p.files : null, setup: (p.setup && typeof p.setup === "object") ? p.setup : null, ver: p.ver || ""
  })).filter(p => p.packages.length);
  ensureSlugs(products);
  const banners = (Array.isArray(d.banners) ? d.banners : []).map(b => ({
    title: b.title || "", text: b.text || "", cta: b.cta || "", href: b.href || "#list", cls: b.cls || "s0", img: b.img || "", pic: b.pic || "",
    logos: (Array.isArray(b.logos) ? b.logos : []).filter(x => typeof x === "string" && x)
  })).filter(b => b.title);
  const sd = d.strips || {}, mk = (k, ttl) => ({title: (sd[k] && sd[k].title) || ttl, items: ((sd[k] && sd[k].items) || []).filter(x => x && x.img).map(x => ({img: x.img}))});
  const sh = d.shop || {}, shop = {};
  Object.keys(DEFAULT_SHOP).forEach(k => shop[k] = (typeof sh[k] === "string" && sh[k].trim()) ? sh[k] : DEFAULT_SHOP[k]);
  return {products, banners, ticker: t, shop, strips: {games: mk("games", "Game Populer"), pay: mk("pay", "Galeri Lainnya")}};
}
let DB = normDB(clone(DEFAULT_DB));
const S = {cat:"ALL", q:"", pid:null, pkg:0, qty:1, pay:"QRIS", tab:"buy", guest:"", slide:0, promoCode:"", promoDiscount:0, promoBase:0};
const prod = () => DB.products.find(p => p.id === S.pid);

let flashT = 0;
function flash(msg){
  const el = $("flash"); el.textContent = msg; el.hidden = false;
  clearTimeout(flashT); flashT = setTimeout(() => el.hidden = true, 3200);
}

/* ---------- tema terang / gelap ---------- */
const THEME_KEY = "alstore_theme";
const getTheme = () => { try{ const t = localStorage.getItem(THEME_KEY); return t === "light" || t === "dark" ? t : null; }catch(_){ return null; } };
function setTheme(t, keep = true){
  document.documentElement.setAttribute("data-theme", t);
  if(keep){ try{ localStorage.setItem(THEME_KEY, t); }catch(_){} }
  const m = document.querySelector('meta[name="theme-color"]'); if(m) m.content = t === "light" ? "#f6f2ff" : "#07040f";
  const mt = $("mTheme"); if(mt && mt.querySelector("span")) mt.querySelector("span").textContent = t === "light" ? "Ganti ke tema gelap" : "Ganti ke tema terang";
}
function askTheme(){
  const w = document.createElement("div");
  w.className = "thm"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true"); w.setAttribute("aria-label", "Pilih tema");
  w.innerHTML = `<div class="box"><h3>Pilih tampilan</h3><p>Pilih warna yang nyaman untuk matamu. Bisa diganti kapan saja lewat menu.</p>
    <div class="opts"><button type="button" data-t="light"><i></i>Terang</button><button type="button" data-t="dark"><i></i>Gelap</button></div></div>`;
  w.addEventListener("click", e => { const b = e.target.closest("button[data-t]"); if(!b) return; setTheme(b.dataset.t); w.remove(); });
  document.body.appendChild(w);
  w.querySelector("button").focus();
}
{ const t = getTheme(); setTheme(t || "dark", false); }
$("mTheme").addEventListener("click", e => { e.preventDefault(); setTheme((document.documentElement.getAttribute("data-theme") === "light") ? "dark" : "light"); });


/* ---------- static bits ---------- */
const waNum = v => { v = String(v || "").replace(/\D/g, ""); return v.startsWith("0") ? "62" + v.slice(1) : v; };
function applyShop(){
  const sh = DB.shop;
  Object.assign(CONFIG, {brandA: sh.brandA, brandB: sh.brandB, about: sh.about, wa: waNum(sh.wa), telegram: sh.telegram, channel: sh.channel, channel2: sh.channel2});
  { const pv = ($("productView") && !$("productView").hidden && S.pid) ? prod() : null; document.title = pv ? pv.name + " — " + brandName() : brandName() + " — Digital Store Otomatis 24 Jam"; }
  const brandHTML = `<img class="brandimg" src="${BRAND_IMG}" alt="${esc(brandName())}">`;
  const brandVHTML = brandHTML + `<img class="vbadge" src="${VERIF_IMG}" alt="Terverifikasi" title="Terverifikasi">`;
  $("brand").innerHTML = brandVHTML; $("brandP").innerHTML = brandVHTML; $("brand2").innerHTML = brandHTML;
  $("brand3").textContent = CONFIG.brandA + CONFIG.brandB;
  { const l = ((CONFIG.brandA.match(/[A-Za-z0-9]/) || ["A"])[0]).toUpperCase();
    { const fb = LOGO_MARK;
      document.querySelectorAll('link[rel~="icon"]').forEach(x => { x.removeAttribute("sizes"); x.removeAttribute("type"); x.href = fb; }); }
    const md = document.querySelector('meta[name="description"]'); if(md) md.content = CONFIG.about; }
  { const lg = $("logo"); lg.innerHTML = `<img src="${LOGO_MARK}" alt="AL-STORE">`; }
  $("aboutText").textContent = CONFIG.about;
  ["soWa","mWa"].forEach(i => { const a = $(i); a.href = CHAT_URL; a.removeAttribute("target"); a.removeAttribute("rel"); });
  const dead = u => !u || /\/username/i.test(u);
  [[["soTg"], CONFIG.telegram], [["soCh"], CONFIG.channel]].forEach(([ids, url]) => ids.forEach(i => { $(i).href = url; $(i).style.display = dead(url) ? "none" : ""; }));
}
$("yr").textContent = new Date().getFullYear();
applyShop();
let INFO_OPEN = false;
const INFO_T = {how:"Cara Beli", faq:"Bantuan / FAQ", terms:"Syarat Ketentuan", privacy:"Kebijakan Privasi"};
function showInfo(k){
  const pushedInfo = pushUrl(null, slugOfInfo(k)); INFO_OPEN = true; if(pushedInfo) OV_HIST = true;
  openModal(`<div class="hd"><h5>${esc(INFO_T[k])}</h5><button class="x" data-close aria-label="${authText("close")}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="info">${esc(DB.shop[k])}</div>${k === "faq" ? `<a class="wa" href="${waLink("Halo admin, saya mau tanya.")}" target="_blank" rel="noopener" style="text-decoration:none;display:block;text-align:center">Chat admin</a>` : ""}`);
}
$("howBtn").addEventListener("click", () => {
  const u = String((DB.shop && DB.shop.howUrl) || "").trim();
  if(/^https:\/\//i.test(u)) window.open(u, "_blank", "noopener"); else showInfo("how");
});
const HELP_OF = {faq:"faq", terms:"syarat", warranty:"garansi", privacy:"privasi"};
document.addEventListener("click", e => {
  const h = e.target.closest("[data-help]"); if(h){ e.preventDefault(); if(PG.name === "help" && !$("pageView").hidden) helpGo(h.dataset.help); else showPage("help", h.dataset.help); return; }
  const a = e.target.closest("[data-info]"); if(!a) return;
  e.preventDefault();
  if(HELP_OF[a.dataset.info]) showPage("help", HELP_OF[a.dataset.info]); else showInfo(a.dataset.info);
});

/* ---------- tiles / cards ---------- */
function tile(p){
  const inner = p.img
    ? `<img src="${esc(p.img)}" alt="${esc(p.name)}" loading="lazy">`
    : `<div class="box" style="color:#fff;background:linear-gradient(160deg,hsl(${p.hue} 70% 18%),#05020c);border:2px solid hsl(${p.hue} 90% 58%);box-shadow:0 0 18px hsl(${p.hue} 90% 50% / .45)">${esc(p.short)}</div>`;
  const off = dripOff(p);
  return `<div class="tile${off ? " off" : ""}">${inner}${off ? `<span class="mnt">${off === "maintenance" ? "MAINTENANCE" : "STOK HABIS"}</span>` : ""}</div>`;
}
/* produk Drip yang semua paketnya tidak bisa dibeli: "maintenance" atau "empty" ("" = ada yang bisa dibeli) */
function dripOff(p){
  if(!p.drip || !p.packages.length || p.packages.some(k => k[3] === "ready")) return "";
  return p.packages.some(k => k[3] === "maintenance") ? "maintenance" : "empty";
}
/* urutan produk di beranda: FF PROXY dulu, lalu NON ROOT, IOS, ROOT, PC; produk yang tidak bisa dibeli di paling bawah tiap kategori */
const ALL_ORDER = ["FF PROXY", "NON ROOT", "IOS PANEL", "ROOT PANEL", "PC PANEL", "RESELLER"];
function gridRank(p){ const i = ALL_ORDER.indexOf(p.cat), cat = i < 0 ? ALL_ORDER.length : i; return (dripOff(p) ? 100 : 0) + cat; }
const minPrice = p => Math.min(...p.packages.map(x => x[1]));
function card(p, rank){
  return `<article class="card">${rank ? `<span class="rank">#${rank}</span>` : ""}${tile(p)}
    <div class="name">${esc(p.name)}</div>
    <div><small>Mulai dari</small><div class="price">${productPriceText(minPrice(p),p)}</div></div>
    ${p.sold ? `<div class="sold">${p.sold.toLocaleString("id-ID")} terjual</div>` : ""}
    <button class="go" data-id="${esc(p.id)}">${dripOff(p) ? "Detail" : "Beli"}</button></article>`;
}
function gridCard(p){
  const star = '<svg viewBox="0 0 24 24" width="14" height="14" fill="#facc15" aria-hidden="true"><path d="M12 2l3 6.9 7.5.7-5.7 5 1.7 7.4L12 18.1 5.5 22l1.7-7.4-5.7-5 7.5-.7z"/></svg>';
  const pill = p.rating > 0 ? `<span class="pill2">${star}${p.rating.toFixed(1)}${p.reviews ? " (" + p.reviews.toLocaleString("id-ID") + ") ulasan" : ""}</span>` : (p.sold ? `<span class="pill2">${p.sold.toLocaleString("id-ID")} terjual</span>` : "");
  return `<article class="pc"><div class="go" data-id="${esc(p.id)}">${tile(p)}</div>
    <div class="pb"><div class="pcat">${esc(p.cat)}<span class="vf">${IC.check}</span></div>
      <div class="pn go" data-id="${esc(p.id)}">${esc(p.name)}</div>
      ${pill}
      <div class="pp"><span class="pf">Mulai dari</span>${cp(minPrice(p))}</div>
      <button type="button" class="go pbtn" data-id="${esc(p.id)}">${IC.bag}${dripOff(p) ? "Detail" : "Beli"}</button></div></article>`;
}
function renderRail(){
  const pop = DB.products.filter(p => p.popular).sort((a,b) => a.popular - b.popular);
  $("popSec").hidden = !pop.length;
  $("rail").innerHTML = pop.map((p,i) => card(p, i + 1)).join("");
}
/* urutan kategori di beranda. Isi cat produk dengan salah satu nama ini; kategori lain di luar daftar tetap muncul di belakang */
const CATEGORIES = ["NON ROOT", "FF PROXY", "IOS PANEL", "ROOT PANEL", "PC PANEL"];
const cats = () => [...new Set([...CATEGORIES, ...DB.products.map(p => p.cat)])];
function renderPills(){
  if(S.cat !== "ALL" && !cats().includes(S.cat)) S.cat = "ALL";
  $("pills").innerHTML = ["ALL", ...cats()].map(c =>
    `<button class="pill" data-c="${esc(c)}" aria-pressed="${S.cat===c}">${esc(c)}</button>`).join("");
}
function renderGrid(){
  const q = S.q.trim().toLowerCase();
  const list = DB.products.filter(p => (S.cat==="ALL" || p.cat===S.cat) && p.name.toLowerCase().includes(q)).sort((a, b) => gridRank(a) - gridRank(b));
  const dz = typeof DRIP !== "undefined" ? DRIP : {};
  $("grid").innerHTML = list.length ? list.map(p => gridCard(p)).join("") : `<p class="empty">${dz.pending ? "Memuat produk…" : dz.failed ? "Gagal memuat produk. Muat ulang halaman." : !q && S.cat !== "ALL" ? "Belum ada produk di kategori ini." : "Produk tidak ditemukan."}</p>`;
}

/* ---------- banner ---------- */
function renderBanner(){
  const bs = DB.banners;
  document.querySelector(".banner").hidden = !bs.length;
  $("slides").innerHTML = bs.map(b => {
    if(b.pic) return `<div class="slide pic"><img src="${esc(b.pic)}" alt="${esc(b.title)}" draggable="false"></div>`;
    const href = safeHref(b.href);
    const bg = b.img ? ` style="background-image:linear-gradient(90deg,rgba(5,2,12,.82),rgba(5,2,12,.3)),${cssUrl(b.img)};background-size:cover;background-position:center"` : "";
    return `<div class="slide ${esc(b.cls)}"${bg}><h2>${esc(b.title)}</h2>${b.text ? `<p>${esc(b.text)}</p>` : ""}${(b.logos || []).length ? `<div class="lg">${b.logos.map(u => `<span><img src="${esc(u)}" alt="" loading="lazy"></span>`).join("")}</div>` : ""}${b.cta ? `<a href="${href === "WA" ? waLink() : esc(href)}" ${/^#/.test(href) ? "" : 'target="_blank" rel="noopener"'}>${esc(b.cta)}</a>` : ""}</div>`;
  }).join("");
  $("dots").innerHTML = bs.length > 1 ? bs.map((_,i) => `<button aria-label="Slide ${i+1}" data-i="${i}"></button>`).join("") : "";
  goSlide(0);
}
function goSlide(i){
  S.slide = i;
  $("slides").style.transform = `translateX(-${i*100}%)`;
  [...$("dots").children].forEach((d,k) => d.setAttribute("aria-current", k===i));
  autoSlide();
}
let autoT = 0;
function autoSlide(){
  clearInterval(autoT);
  if(matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  autoT = setInterval(() => { if(DB.banners.length > 1) goSlide((S.slide + 1) % DB.banners.length); }, 4500);
}
$("dots").addEventListener("click", e => { const b = e.target.closest("button"); if(b) goSlide(+b.dataset.i); });
/* geser manual (swipe / drag) */
(function(){
  const box = document.querySelector(".banner"), sl = $("slides");
  let x0 = 0, y0 = 0, dx = 0, w = 1, down = false, lock = false, moved = false;
  box.addEventListener("pointerdown", e => {
    if(DB.banners.length < 2 || (e.pointerType === "mouse" && e.button !== 0) || e.target.closest(".dots")) return;
    down = true; lock = false; moved = false; x0 = e.clientX; y0 = e.clientY; dx = 0; w = box.clientWidth || 1;
  });
  box.addEventListener("pointermove", e => {
    if(!down) return;
    dx = e.clientX - x0; const dy = e.clientY - y0;
    if(!lock){
      if(Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)){ down = false; return; }
      if(Math.abs(dx) > 8){ lock = true; clearInterval(autoT); sl.style.transition = "none"; try{ box.setPointerCapture(e.pointerId); }catch(_){} }
    }
    if(lock){ moved = true; sl.style.transform = `translateX(calc(-${S.slide*100}% + ${dx}px))`; }
  });
  const end = () => {
    if(!down) return; down = false;
    if(!lock) return; lock = false;
    sl.style.transition = "";
    const n = DB.banners.length; let i = S.slide;
    if(dx < -w * .15) i = (i + 1) % n; else if(dx > w * .15) i = (i - 1 + n) % n;
    goSlide(i);
  };
  box.addEventListener("pointerup", end); box.addEventListener("pointercancel", end);
  box.addEventListener("click", e => { if(moved){ e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
})();

/* ---------- teks berjalan ---------- */
function mountTicker(el, t){
  const items = (t.items || []).map(s => String(s).trim()).filter(Boolean);
  if(!t.on || !items.length){ el.hidden = true; el.innerHTML = ""; return; }
  const reps = Math.max(2, Math.ceil(8 / items.length));
  const grp = hid => `<div class="tk-group"${hid ? ' aria-hidden="true"' : ""}>${Array.from({length:reps}, () => items.map(s => `<span>${esc(s)}</span>`).join("")).join("")}</div>`;
  el.hidden = false;
  el.innerHTML = `<div class="tk-track">${grp(0)}${grp(1)}</div>`;
  const tr = el.firstChild;
  requestAnimationFrame(() => {
    const w = tr.firstChild.offsetWidth || 800;
    tr.style.setProperty("--dur", Math.max(8, w / ((+t.speed || 5) * 12)) + "s");
  });
}

/* ---------- toast order ---------- */
let ti = 0;
function showToast(){
  if(!RECENT_ORDERS.length || !$("homeView").offsetParent) return;
  const o = RECENT_ORDERS[ti++ % RECENT_ORDERS.length];
  $("toast").innerHTML = `<b>${esc(o.who)}</b>Membeli ${esc(o.item)}<br><small>${esc(o.ago)}</small>`;
  $("toast").hidden = false;
  setTimeout(() => $("toast").hidden = true, 4000);
}
if(RECENT_ORDERS.length){ setTimeout(showToast, 3000); setInterval(showToast, 12000); }


/* ---------- layer: drawer & modal ---------- */
function openModal(html){ ovPush(); $("ov").hidden = false; const m = $("modal"); m.innerHTML = html; m.hidden = false; const f = m.querySelector("button,a"); if(f) f.focus(); }
/* history overlay: tombol back / swipe menutup drawer & popup, bukan keluar web */
let OV_HIST = false, STALE = 0;
const HTTPS_OK = () => /^https?:$/.test(location.protocol);
function ovPush(){
  if(OV_HIST || INFO_OPEN || ROUTING || !HTTPS_OK()) return;
  if(STALE){ STALE = 0; OV_HIST = true; return; }
  try{ history.pushState({n: ((history.state && history.state.n) || 0) + 1, ov: 1}, "", location.href); OV_HIST = true; }catch(_){}
}
function dismiss(){ if(OV_HIST && HTTPS_OK()) history.back(); else closeAll(); }
function closeAll(){ if(INFO_OPEN){ INFO_OPEN = false; if(!OV_HIST && !ROUTING && HTTPS_OK()){ try{ history.replaceState({n: (history.state && history.state.n) || 0}, "", urlFor(null)); }catch(_){} } } if(OV_HIST){ OV_HIST = false; STALE = 1; } $("ov").hidden = true; $("drawer").hidden = true; $("modal").hidden = true; $("modal").innerHTML = ""; }
$("modal").addEventListener("click", e => { if(e.target.closest("[data-close]")) dismiss(); });
const ADMIN_EMAIL = "alpintandjung@gmail.com";
let USER = null; try{ USER = JSON.parse(localStorage.getItem("alstore_user")); }catch(_){ USER = null; }
let AUTH_ADMIN_VERIFIED = false, AUTH_CHECK_SEQ = 0;
const isAdmin = () => !!(AUTH_ADMIN_VERIFIED && USER && String(USER.email).toLowerCase() === ADMIN_EMAIL);
function renderDrawer(){
  const nm = (USER && USER.name) || S.guest || "Tamu";
  $("drawerUser").innerHTML = `<div class="row"><div class="av">${esc(nm[0].toUpperCase())}</div>
    <div><div class="nm">@${esc(nm)}</div><span class="role">${isAdmin() ? "Admin" : PPX.isReseller ? "Reseller Basic" : "Member"}</span></div></div>`;
  $("adminSlot").innerHTML = isAdmin() ? `<a href="#" data-dm="admin" role="button"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5z" fill="currentColor"/><path d="M9 12l2 2 4-4" stroke="#07040f"/></svg><span>Panel Admin</span></a><a href="#" data-dm="adminguide" role="button"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg><span>Kelola Link Panduan</span></a>` : "";
  try{ if(dripSaldoOn()){ const t = $("drawerUser").querySelector(".topup"); if(t) t.style.setProperty("display", "none", "important"); } syncPpobMenu(); }catch(_){}
}
let LG_MODE = "login";
function openLogin(mode){
  LG_MODE = mode === "register" ? "register" : "login";
  const reg = LG_MODE === "register";
  openModal(`<div class="hd"><h5>${authText(reg ? "register" : "login")}</h5><button class="x" data-close aria-label="Tutup"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <p class="sub" style="margin-top:0">${authText(reg ? "registerSub" : "loginSub")}</p>
    <button type="button" class="gbtn" id="lgGoogle" style="margin-top:0"><svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.9 2.4 30.4 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.5-4.1 7-10.2 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>${authText(reg ? "googleRegister" : "googleLogin")}</button>
    <div class="gdiv">${authText("or")}</div>
    ${reg ? `<label class="lb" for="lgName" style="margin-top:10px;display:block">${authText("name")}</label>
    <input class="in" id="lgName" autocomplete="name" placeholder="${authText("namePlaceholder")}">` : ""}
    <label class="lb" for="lgMail" style="margin-top:10px;display:block">${authText("email")}</label>
    <input class="in" id="lgMail" type="email" autocomplete="email" inputmode="email" placeholder="${authText("emailPlaceholder")}">
    <label class="lb" for="lgPass" style="margin-top:10px;display:block">${authText("password")}</label>
    <input class="in" id="lgPass" type="password" autocomplete="${reg ? "new-password" : "current-password"}" placeholder="${authText(reg ? "passwordMin" : "passwordPlaceholder")}">
    <div class="err" id="lgErr" role="alert"></div>
    <button type="button" class="cta" id="lgGo" style="margin-top:14px;width:100%">${authText(reg ? "submitRegister" : "submitLogin")}</button>
    <p class="sub" style="text-align:center;margin:14px 0 0">${authText(reg ? "haveAccount" : "noAccount")} <a href="#" data-lgmode="${reg ? "login" : "register"}" style="color:var(--accent-2);font-weight:800">${authText(reg ? "submitLogin" : "submitRegister")}</a></p>`);
  $(reg ? "lgName" : "lgMail").focus();
  $("lgGoogle").onclick = googleLogin;
}
/* ---------- login Google (Google Identity Services) ---------- */
let GIS_READY = null, GIS_INIT = false;
function loadGIS(){
  if(GIS_READY) return GIS_READY;
  GIS_READY = new Promise((ok, no) => {
    if(window.google && google.accounts && google.accounts.id) return ok();
    const sc = document.createElement("script"); sc.src = "https://accounts.google.com/gsi/client"; sc.async = true; sc.defer = true;
    sc.onload = ok; sc.onerror = () => { GIS_READY = null; no(new Error("gagal")); };
    document.head.appendChild(sc);
  });
  return GIS_READY;
}
function jwtPayload(t){
  const b = String(t).split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(decodeURIComponent(atob(b).split("").map(c => "%" + c.charCodeAt(0).toString(16).padStart(2, "0")).join("")));
}
function onGoogle(resp){
  try{
    const d = jwtPayload(resp.credential);
    if(!d.email || d.email_verified === false) throw new Error("email");
    USER = {name: d.name || d.email.split("@")[0], email: String(d.email).toLowerCase(), pic: d.picture || "", via: "google"};
    runLoad(() => {
    lsSet("alstore_user", USER); S.guest = USER.name; fillBuyer(); try{ cloudSignIn(resp.credential).then(syncAccountCurrency); }catch(_){}
    closeAll(); syncPay(); dripBalLoad(true); flash("Login berhasil. Halo, " + USER.name + "!");
    if(PENDING_SLUG){ const h = PENDING_SLUG; PENDING_SLUG = ""; openBySlug(h); } else openDrawer();
    });
  }catch(_){ const e = $("lgErr"); if(e) e.textContent = "Login Google gagal. Coba lagi."; }
}
async function googleLogin(){
  const err = $("lgErr"), btn = $("lgGoogle");
  if(!CONFIG.googleClientId){ err.textContent = "Login Google belum dikonfigurasi (isi CONFIG.googleClientId)."; return; }
  if(!/^https?:$/.test(location.protocol)){ err.textContent = "Login Google hanya jalan lewat https:// (hosting), bukan file lokal."; return; }
  err.textContent = ""; btn.disabled = true;
  try{
    await loadGIS();
    if(!GIS_INIT){ google.accounts.id.initialize({client_id: CONFIG.googleClientId, callback: onGoogle, auto_select: false, cancel_on_tap_outside: true}); GIS_INIT = true; }
    google.accounts.id.prompt(n => { if(n.isNotDisplayed && (n.isNotDisplayed() || n.isSkippedMoment())){ renderGoogleBtn(); } });
  }catch(_){ err.textContent = "Tidak bisa memuat Google. Cek koneksi lalu coba lagi."; }
  btn.disabled = false;
}
function renderGoogleBtn(){
  const m = $("modal"); if(!m || m.hidden || !$("lgGoogle")) return;
  let box = $("gBox"); if(!box){ box = document.createElement("div"); box.id = "gBox"; box.style.cssText = "display:flex;justify-content:center;margin-top:10px"; $("lgGoogle").after(box); }
  $("lgGoogle").hidden = true;
  google.accounts.id.renderButton(box, {theme:"outline", size:"large", text:"continue_with", shape:"pill", width: Math.min(300, m.clientWidth - 40)});
}
async function hashPw(pw, salt){
  const str = salt + ":" + pw;
  try{
    if(window.crypto && crypto.subtle){
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
    }
  }catch(_){}
  let h1 = 5381, h2 = 52711; for(let i = 0; i < str.length; i++){ const c = str.charCodeAt(i); h1 = (h1 * 33) ^ c; h2 = (h2 * 33) ^ c; }
  return "f" + (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16);
}
function syncPay(){ try{ if(!$("productView").hidden) updTotal(); }catch(_){} }
function loginOk(acc){ runLoad(() => {
  USER = {name: acc.name, email: acc.email};
  lsSet("alstore_user", USER); S.guest = USER.name; fillBuyer();
  syncAccountCurrency(); closeAll(); syncPay(); dripBalLoad(true); flash("Login berhasil. Halo, " + USER.name + "!");
  if(PENDING_SLUG){ const h = PENDING_SLUG; PENDING_SLUG = ""; openBySlug(h); } else openDrawer();
}); }
function cloudMail(m){ return String(m).toLowerCase().replace("@", "_at_") + "@member.alstore.chat"; }
async function cloudAuthEmail(mail, pw, name){
  if(!cloudOn()) return; const sb = await cloudClient(); if(!sb) return;
  try{
    const em = cloudMail(mail);
    let r = await sb.auth.signInWithPassword({email: em, password: pw});
    if(r.error) r = await sb.auth.signUp({email: em, password: pw, options: {data: {name: name, real_email: mail}}});
    if(r.error) console.warn("Supabase akun:", r.error.message);
  }catch(_){}
}
async function doLogin(){
  const err = $("lgErr"), reg = LG_MODE === "register";
  const name = reg ? $("lgName").value.trim() : "", mail = $("lgMail").value.trim().toLowerCase(), pw = $("lgPass").value;
  if(reg && !name){ err.textContent = authText("nameRequired"); return; }
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)){ err.textContent = authText("emailInvalid"); return; }
  if(!pw){ err.textContent = authText("passwordRequired"); return; }
  const accs = lsGet("alstore_accounts", {});
  if(reg){
    if(pw.length < 6){ err.textContent = authText("passwordMinError"); return; }
    if(accs[mail]){ err.textContent = authText("emailExists"); return; }
    const salt = Math.random().toString(36).slice(2) + Date.now().toString(36);
    accs[mail] = {name, email: mail, salt, hash: await hashPw(pw, salt)};
    lsSet("alstore_accounts", accs);
    await cloudAuthEmail(mail, pw, name);
    loginOk(accs[mail]);
  } else {
    const a = accs[mail];
    if(!a){ err.textContent = authText("emailMissing"); return; }
    if(await hashPw(pw, a.salt) !== a.hash){ err.textContent = authText("passwordWrong"); return; }
    await cloudAuthEmail(mail, pw, a.name);
    loginOk(a);
  }
}
function openAdmin(){ showPage("admin"); }
async function renderAdminPage(body){
  $("pgTitle").textContent = "Panel Admin";
  const menu = `<button type="button" class="cta" data-gonav="admindrip" style="margin-top:0">Produk Drip &amp; Harga</button>
    <button type="button" class="cta" data-gonav="adminresellerprice" style="margin-top:10px">Harga Produk Reseller</button>
    <button type="button" class="cta" data-gonav="adminreseller" style="margin-top:10px">Produk Reseller (Modal &amp; Harga)</button>
    <button type="button" class="cta" data-gonav="adminpromo" style="margin-top:10px">Kelola Kode Promo</button>
    <button type="button" class="cta" data-gonav="adminbanner" style="margin-top:10px">Kelola Banner Beranda</button>
    <button type="button" class="cta" data-gonav="adminlb" style="margin-top:10px">Edit Leaderboard</button>
    <button type="button" class="cta" data-gonav="adminguide" style="margin-top:10px">Kelola Link Panduan</button>
    <button type="button" class="cta" data-gonav="adminticker" style="margin-top:10px">Edit Teks Berjalan</button>
    <button type="button" class="cta" data-gonav="adminplat" style="margin-top:10px">Label Platform Produk</button>
    <button type="button" class="cta" data-gonav="adminppc" style="margin-top:10px">Produk PPOB (Tambah Manual)</button>
    <button type="button" class="cta" data-gonav="adminsaldo" style="margin-top:10px">Saldo &amp; Order PPOB</button>
    <button type="button" class="cta" data-gonav="admintesti" style="margin-top:10px">Ulasan Pembeli</button>`;
  body.innerHTML = `<p class="mut" style="margin:0 0 12px">${esc(USER.email)} · mengambil histori dari Supabase</p>
    <div id="adminHistory"><p class="empty">Memuat histori semua akun…</p></div>${menu}
    <a class="cta" style="text-decoration:none" href="${CHAT_URL}">Buka Chat Admin</a>`;
  try{
    const s = await ppSession();
    if(!s) throw new Error("Sesi admin tidak tersedia. Masuk ulang lalu coba lagi.");
    const [or, pr] = await Promise.all([
      s.sb.from("store_orders").select("id,user_id,buyer,product_name,package_label,qty,total,method,status,created_at,paid_at").order("created_at",{ascending:false}).limit(100),
      s.sb.from("payments").select("id,user_id,purpose,method,amount,usd_amount,status,created_at,paid_at,tx_signature,crypto_tx_hint").order("created_at",{ascending:false}).limit(100)
    ]);
    if(or.error) throw or.error;
    if(pr.error) throw pr.error;
    const orders = Array.isArray(or.data) ? or.data : [];
    const deps = (Array.isArray(pr.data) ? pr.data : []).filter(x => x.purpose === "deposit");
    const pending = orders.filter(o => o.status === "pending").length + deps.filter(d => d.status === "pending").length;
    const sum = orders.reduce((a,o)=>a+(Number(o.total)||0),0);
    const stat = (l,v)=>`<div class="pgcard" style="margin:0;text-align:center"><small class="mut">${l}</small><div style="font-weight:800;font-size:18px">${v}</div></div>`;
    const orderHtml = orders.slice(0,20).map(o=>`<div class="hist"><b>${esc(o.product_name||"Pesanan")}</b> · ${esc(o.package_label||"")} x${Number(o.qty)||1}<br><small>${esc(o.id)} · ${rp(o.total)} · ${esc(o.method||"-")} · ${esc(o.status||"-")}<br>Akun: ${esc(o.buyer||String(o.user_id||"").slice(0,8))} · ${esc(new Date(o.created_at).toLocaleString("id-ID"))}</small></div>`).join("");
    const depHtml = deps.slice(0,20).map(d=>`<div class="hist"><b>${cp(d.amount)}</b> · ${esc(String(d.method||"").toUpperCase())}<br><small>${esc(d.id)} · ${esc(d.status||"-")} · Akun: ${esc(String(d.user_id||"").slice(0,8))}<br>${esc(new Date(d.created_at).toLocaleString("id-ID"))}${d.tx_signature||d.crypto_tx_hint ? " · TXID: "+esc(d.tx_signature||d.crypto_tx_hint) : ""}</small></div>`).join("");
    const target = body.querySelector("#adminHistory");
    if(target) target.innerHTML = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px">${stat("Produk",DB.products.length)}${stat("Pesanan",orders.length)}${stat("Menunggu",pending)}${stat("Total order",rp(sum))}</div>
      <div class="pgcard"><h4 class="ph">Pesanan terbaru · Supabase</h4>${orderHtml||'<p class="mut">Belum ada pesanan.</p>'}</div>
      <div class="pgcard"><h4 class="ph">Deposit terbaru · Supabase</h4>${depHtml||'<p class="mut">Belum ada deposit.</p>'}</div>`;
  }catch(e){
    const target=body.querySelector("#adminHistory");
    if(target) target.innerHTML=`<div class="pgcard"><p class="err">Histori Supabase gagal dimuat: ${esc(e&&e.message||"Coba lagi.")}</p><button type="button" class="ghost out" onclick="renderPage()">Coba lagi</button></div>`;
  }
}
function openDrawer(){ renderDrawer(); dripBalLoad(); ovPush(); $("ov").hidden = false; $("drawer").hidden = false; $("closeD").focus(); }
function infoModal(t, txt){ openModal(`<div class="hd"><h5>${esc(t)}</h5><button class="x" data-close aria-label="Tutup"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="info">${esc(txt)}</div>`); }
let DEFERRED_INSTALL = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); DEFERRED_INSTALL = e; });
window.addEventListener("appinstalled", () => { DEFERRED_INSTALL = null; flash("Aplikasi berhasil dipasang."); });
async function installApp(){
  if(matchMedia("(display-mode: standalone)").matches || navigator.standalone){ closeAll(); flash("Aplikasi sudah terpasang."); return; }
  if(DEFERRED_INSTALL){
    const ev = DEFERRED_INSTALL; DEFERRED_INSTALL = null; closeAll();
    try{ ev.prompt(); await ev.userChoice; }catch(_){}
    return;
  }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  infoModal("Pasang Aplikasi", ios
    ? "1. Buka lewat Safari.\n2. Tekan tombol Bagikan.\n3. Pilih \"Tambah ke Layar Utama\"."
    : "Popup instal belum tersedia di browser ini.\n1. Buka situs lewat Chrome (alamat https).\n2. Buka menu browser (titik tiga).\n3. Pilih \"Instal aplikasi\" atau \"Tambahkan ke layar utama\".");
}
/* kembali dari halaman yang dibuka lewat menu titik 3 -> menu titik 3 terbuka lagi */
let DRAWER_RET = false, REOPEN = false;
function maybeReopenDrawer(force){
  if(!REOPEN) return;
  /* showHome dibungkus runLoad (tertunda ~750ms): kalau beranda belum tampil, tunggu — runLoad memanggil ulang setelah selesai */
  if($("homeView").hidden && !force) return;
  REOPEN = false;
  if(DRAWER_RET && USER && !$("homeView").hidden && $("drawer").hidden && $("modal").hidden){ DRAWER_RET = false; openDrawer(); }
}
const DM_PAGES = ["admin","adminguide","topup","hist","track","vault","guide","lb","like","ppob"];
const DM_WA = {
  key:"Halo admin, saya mau reset key.\nProduk: \nKey: "
};
$("drawer").addEventListener("click", e => {
  const a = e.target.closest("[data-dm]"); if(!a) return;
  e.preventDefault(); const k = a.dataset.dm;
  if(DM_PAGES.indexOf(k) > -1) DRAWER_RET = true;
  if(DM_WA[k]) window.open(waLink(DM_WA[k]), "_blank", "noopener");
  else if(k === "admin") showPage("admin");
  else if(k === "adminguide") showPage("adminguide");
  else if(k === "topup") showPage("deposit");
  else if(k === "hist") showPage("orders", "a");
  else if(k === "track") showPage("orders", "b");
  else if(k === "vault") showPage("keys", "a");
  else if(k === "guide") showPage("guide", "a", "");
  else if(k === "lb") showPage("lb");
  else if(k === "like") showPage("like", "a");
  else if(k === "ppob") showPage("ppob", "a");
  else if(k === "app") installApp();
  else if(k === "app_old") infoModal("Pasang Aplikasi", "1. Buka menu browser (titik tiga).\n2. Pilih \"Tambahkan ke layar utama\" atau \"Install aplikasi\".\n3. Konfirmasi, lalu buka toko dari layar utama.");
  else if(k === "logout"){ runLoad(() => { USER = null; DBAL.idr = null; DBAL.usd = null; try{ localStorage.removeItem("alstore_user"); }catch(_){} try{ cloudSignOut(); }catch(_){} S.guest = ""; fillBuyer(); closeAll(); syncPay(); flash("Kamu sudah keluar."); if(!$("pageView").hidden || !$("productView").hidden) showHome(); }); }
});
$("menuBtn").onclick = () => { if(USER) openDrawer(); else openLogin(); };
$("modal").addEventListener("click", e => { if(e.target.id === "lgGo") doLogin(); const sw = e.target.closest("[data-lgmode]"); if(sw){ e.preventDefault(); openLogin(sw.dataset.lgmode); } });
$("modal").addEventListener("keydown", e => { if(e.key === "Enter" && e.target.tagName === "INPUT" && e.target.id && e.target.id.startsWith("lg")) doLogin(); });
if(USER){ S.guest = USER.name; fillBuyer(); }
$("closeD").onclick = dismiss;
$("ov").onclick = dismiss;
document.addEventListener("keydown", e => { if(e.key === "Escape") dismiss(); });

/* ---------- link produk: setiap produk punya alamat sendiri ---------- */
const PRODUCT_PATHS = false;   // true: /produk/nama-produk (butuh route Worker) | false: /?produk=nama-produk
let ROUTING = false;
function brandName(){ return [CONFIG.brandA, CONFIG.brandB].filter(Boolean).join(""); }
/* link per halaman: ?produk=slug | ?halaman=deposit|riwayat|lacak|leaderboard|cek-id|status-like|cara-beli|faq|syarat|privasi */
const PAGE_SLUGS = {"admin-harga-reseller":["adminresellerprice","a",1], "admin-promo":["adminpromo","a",1], "admin-leaderboard":["adminlb","a",1], "admin-reseller":["adminreseller","a",1], "admin-markup":["adminmarkup","a",1], "admin-drip":["admindrip","a",1], "admin-teks-berjalan":["adminticker","a",1], "admin-platform":["adminplat","a",1], "admin-banner":["adminbanner","a",1], "admin-saldo":["adminsaldo","a",1], "admin-ulasan":["admintesti","a",1], "admin-produk-ppob":["adminppc","a",1], admin:["admin","a",1], "admin-panduan":["adminguide","a",1], panduan:["guide","a",1], "riwayat-key":["keys","a",1], pesanan:["order","a",0], deposit:["deposit","a",1], riwayat:["orders","a",1], lacak:["orders","b",1], leaderboard:["lb","a",0], "cek-id":["like","a",1], "status-like":["like","b",1], ppob:["ppob","a",1], "riwayat-ppob":["ppob","b",1], faq:["help","faq",0], syarat:["help","syarat",0], garansi:["help","garansi",0], privasi:["help","privasi",0]};
const INFO_SLUGS = {"cara-beli":"how"};
const slugOfPage = (n, t) => Object.keys(PAGE_SLUGS).find(k => PAGE_SLUGS[k][0] === n && PAGE_SLUGS[k][1] === (t || "a")) || "";
const slugOfInfo = k => Object.keys(INFO_SLUGS).find(x => INFO_SLUGS[x] === k) || "";
let PENDING_SLUG = "";
function urlFor(p, hal, ex){
  const q = new URLSearchParams(location.search); q.delete("produk"); q.delete("halaman"); q.delete("item");
  if(ex) Object.keys(ex).forEach(k => { if(ex[k]) q.set(k, ex[k]); });
  if(p && !PRODUCT_PATHS) q.set("produk", p.slug || slugify(p.name));
  if(hal) q.set("halaman", hal);
  const qs = q.toString();
  return (p && PRODUCT_PATHS ? "/produk/" + p.slug : "/") + (qs ? "?" + qs : "");
}
function pushUrl(p, hal, ex){
  if(ROUTING || !HTTPS_OK()) return false;
  try{
    if(OV_HIST){ OV_HIST = false; STALE = 1; }
    const u = urlFor(p, hal, ex), n = (history.state && history.state.n) || 0;
    if(STALE){ STALE = 0; history.replaceState({n}, "", u); return true; }
    if(location.pathname + location.search !== u){ history.pushState({n: n + 1}, "", u); return true; }
  }catch(_){}
  return false;
}
function replaceUrl(p, hal, ex){ if(!HTTPS_OK()) return; try{ history.replaceState({n: (history.state && history.state.n) || 0}, "", urlFor(p, hal, ex)); }catch(_){} }
/* tombol kembali di layar = sama seperti tombol back HP; kalau tidak ada riwayat, pakai fallback */
function goBack(fb){
  if(HTTPS_OK() && history.state && history.state.n > 0){ history.back(); return; }
  replaceUrl(null, ""); fb();
}
function slugFromUrl(){ const m = location.pathname.match(/^\/produk\/([a-z0-9-]+)\/?$/); return m ? m[1] : (new URLSearchParams(location.search).get("produk") || "").toLowerCase().replace(/[^a-z0-9-]/g, ""); }
function halFromUrl(){ return (new URLSearchParams(location.search).get("halaman") || "").toLowerCase().replace(/[^a-z0-9-]/g, ""); }
function openBySlug(h){
  if(INFO_SLUGS[h]){ showInfo(INFO_SLUGS[h]); return true; }
  const pg = PAGE_SLUGS[h]; if(!pg) return false;
  if(pg[2] && !USER){ PENDING_SLUG = h; showHome(); openLogin(); return true; }
  if(/^admin/.test(pg[0]) && !isAdmin()){ flash("Akses khusus admin."); showHome(); return true; }
  let ex = ""; if(pg[0] === "guide"){ const it = new URLSearchParams(location.search).get("item"), pr = DB.products.find(x => x.slug === it); if(pr) ex = pr.id; }
  showPage(pg[0], pg[1], ex); return true;
}
function routeFromUrl(initial){
  const lk = guestLock();
  if(lk){
    ROUTING = true;
    try{
      if(!initial && (!$("modal").hidden || !$("drawer").hidden)) closeAll();
      if(!($("pageView").hidden === false && PG.name === "order" && PG.oid === lk)) showPage("order", "a", lk);
      replaceUrl(null, "pesanan");
    } finally { ROUTING = false; }
    return true;
  }
  const sl = slugFromUrl(), hal = halFromUrl(); ROUTING = true;
  try{
    if(!initial && (!$("modal").hidden || !$("drawer").hidden)) closeAll();
    if(sl){ let p = DB.products.find(x => x.slug === sl); if(!p && (sl === "undefined" || sl === "null")) p = DB.products.find(x => x.id === "al-reseller-basic" || x.reseller); if(p){ openProduct(p.id); return true; } if(initial) return false; showHome(); return true; }
    if(hal && openBySlug(hal)) return true;
    if(!$("productView").hidden || !$("pageView").hidden){ closeAll(); showHome(); REOPEN = true; }
    else if(!$("modal").hidden) closeAll();
    return true;
  } finally { ROUTING = false; }
}
window.addEventListener("popstate", () => {
  if(STALE){ STALE = 0; history.back(); return; }   /* lewati entri overlay yang sudah tertutup */
  OV_HIST = false; routeFromUrl(false); maybeReopenDrawer();
});
try{ if(HTTPS_OK()) history.replaceState({n: (history.state && history.state.n) || 0}, "", location.href); }catch(_){}
document.addEventListener("click", async e => {
  if(!e.target.closest("[data-share]")) return;
  const p = prod(); if(!p) return; const url = location.origin + urlFor(p);
  try{ if(navigator.share){ await navigator.share({title:p.name, url}); return; } }catch(_){ return; }
  try{ await navigator.clipboard.writeText(url); flash("Link produk disalin."); }catch(_){ prompt("Salin link produk:", url); }
});


/* ---------- posisi scroll per halaman (biar kembali tetap di tempat semula) ---------- */
try{ if("scrollRestoration" in history) history.scrollRestoration = "manual"; }catch(_){}
const SCR = (() => { try{ return JSON.parse(sessionStorage.getItem("alstore_scr")) || {}; }catch(_){ return {}; } })();
const scrKey = () => location.pathname + location.search;
window.addEventListener("scroll", () => { if(typeof pgLoading !== "undefined" && pgLoading) return; SCR[scrKey()] = window.scrollY; try{ sessionStorage.setItem("alstore_scr", JSON.stringify(SCR)); }catch(_){} }, {passive:true});   /* jangan simpan posisi saat transisi loading (URL sudah berubah tapi layar belum) */
/* ROUTING = navigasi back/forward -> kembalikan posisi lama; klik baru -> mulai dari atas */
/* behavior:"instant" -> abaikan scroll-behavior:smooth di CSS, kalau tidak halaman tampil di atas lalu meluncur sendiri ke posisi lama */
function restoreScroll(){ window.scrollTo({top: ROUTING ? (SCR[scrKey()] || 0) : 0, left: 0, behavior: "instant"}); }

/* ---------- views ---------- */
function showHome(){ { const lk = guestLock(); if(lk){ showPage("order", "a", lk); return; } } clearInterval(cdTimer); $("pageView").hidden = true; pushUrl(null); document.title = brandName() + " — Digital Store Otomatis 24 Jam"; $("homeView").hidden = false; $("productView").hidden = true; restoreScroll(); }
function fillBuyer(){ $("who").textContent = S.guest ? "@" + S.guest : ""; }
function openProduct(id){
  { const lk = guestLock(); if(lk){ showPage("order", "a", lk); flash("Selesaikan pesananmu dulu. Tekan Kembali ke Beranda kalau sudah selesai."); return; } }
  DRAWER_RET = false; S.pid = id; S.pkg = 0; S.qty = 1; S.tab = "buy"; S.promoCode = ""; S.promoDiscount = 0; S.promoBase = 0; $("err").textContent = "";
  const p = prod();
  $("pcard").innerHTML = `${tile(p)}<div><h2>${esc(p.name)}</h2></div>`;
  clearInterval(cdTimer); $("pageView").hidden = true;
  $("homeView").hidden = true; $("productView").hidden = false;
  fillBuyer(); renderPkgs(); setTab("buy"); updTotal(); restoreScroll();
  pushUrl(p); document.title = p.name + " — " + brandName();
}
function renderPkgs(){
  const p = prod(), off = k => !!(p.drip && k[3] && k[3] !== "ready");
  if(off(p.packages[S.pkg] || [])){ const f = p.packages.findIndex(k => !off(k)); S.pkg = f < 0 ? 0 : f; }
  $("pk").innerHTML = p.packages.map((k,i) => {
    const lab = !p.drip || !off(k) ? "Stok tersedia" : (k[3] === "maintenance" ? "Maintenance" : "Stok habis");
    return `<button class="pkg" data-i="${i}" aria-pressed="${S.pkg===i}"${off(k) ? ' disabled style="opacity:.45"' : ""}><small>${esc(k[0])}</small><b>${productPriceText(k[1],p)}</b><br><i>${lab}</i></button>`;
  }).join("");
}
function setTab(t){
  S.tab = "buy"; $("tBuy").hidden = false;
}
const PPX = {saldo: null, isReseller: false, orders: [], loaded: false, loading: false, busy: false, t: 0, timer: null, chs: null, deb: 0};
const ADMIN_DRIP_IDR_RATE = 20000;   /* khusus tampilan/perhitungan saldo Drip akun admin: $1 = Rp20.000 */
var DBAL = {idr: null, usd: null, err: "", t: 0, busy: false};   /* saldo wallet Drip (khusus admin) */
const dripSaldoOn = () => isAdmin();   /* admin selalu pakai saldo Drip (bukan saldo internal) */
const saldoTxt = n => (CUR !== "IDR" && dripSaldoOn() && DBAL.usd != null && Number.isFinite(Number(DBAL.usd))) ? cp(Number(DBAL.usd)*USD_RATE) : cp(n);   /* admin: USD asli dari Drip; member: Rupiah / kurs toko */
const getSaldo = () => dripSaldoOn() ? Math.max(0, Number(DBAL.idr) || 0) : Math.max(0, Number(PPX.saldo) || 0);   /* member: profiles.saldo; admin: saldo Drip */
async function dripBalLoad(force){
  const url = String(CONFIG.dripUrl || "").replace(/\/$/, "");
  if(!url || !isAdmin() || DBAL.busy || (!force && Date.now() - DBAL.t < 20000)) return;
  DBAL.busy = true;
  try{
    let s = null;   /* habis login Google, sesi cloud butuh beberapa detik: tunggu, jangan menyerah (dulu "busy" nyangkut sampai refresh) */
    for(let i = 0; i < 12 && !s; i++){ s = await ppSession(); if(!s) await new Promise(r => setTimeout(r, 700)); }
    if(!s){ DBAL.err = "Sesi login belum siap. Coba buka menu lagi."; return; }
    const r = await fetch(url + "/admin/balance", {method: "POST", headers: {"Content-Type": "application/json", Authorization: "Bearer " + s.session.access_token}, body: "{}"});
    const j = await r.json().catch(() => ({}));
    if(r.ok && Number.isFinite(Number(j.usd))){ DBAL.usd = Number(j.usd); DBAL.idr = Math.round(DBAL.usd * ADMIN_DRIP_IDR_RATE); DBAL.err = ""; }
    else DBAL.err = j.error || "Gagal memuat saldo Drip.";
  }catch(_){ DBAL.err = "Worker Drip tidak bisa dihubungi."; }
  finally{ DBAL.t = Date.now(); DBAL.busy = false; }
  try{ ppRerender(); if(!$("drawer").hidden) renderDrawer(); }catch(_){}
}
const PPOB_MIN = 10000;   /* menu PPOB baru muncul kalau saldo >= Rp10.000 */
function syncPpobMenu(){ const ok = getSaldo() >= PPOB_MIN; document.querySelectorAll('[data-dm="ppob"]').forEach(a => { if(ok) a.style.removeProperty("display"); else a.style.setProperty("display", "none", "important"); }); }
function usdOnly(){   /* mata uang tampilan asing: QRIS/Solana disembunyikan, crypto tetap boleh dipilih */
  ["QRIS", "Solana"].forEach(m => { const x = document.querySelector('.pay[data-m="' + m + '"]'); if(x){ x.hidden = true; x.style.display = "none"; } });
  if(S.pay === "QRIS" || S.pay === "Solana"){
    S.pay = "Saldo";
    document.querySelectorAll(".pay").forEach(x => x.setAttribute("aria-pressed", x.dataset.m === "Saldo"));
  }
}
function refreshPay(total){
  const usd = CUR !== "IDR";
  const b = document.querySelector('.pay[data-m="Saldo"]'); if(!b) return;
  const pd = (() => { try{ return prod(); }catch(_){ return null; } })();
  const sm = b.querySelector("small");
  if(!USER || (dripSaldoOn() && !(pd && (pd.drip || pd.reseller)))){   /* admin: saldo Drip hanya untuk produk Drip */
    if(usd){   /* mode USD: Saldo satu-satunya metode, tampil abu-abu dengan alasannya */
      b.hidden = false; b.style.display = ""; b.classList.add("nsf"); b.disabled = true; b.setAttribute("aria-disabled", "true");
      sm.textContent = !USER ? "Masuk dulu untuk bayar pakai saldo" : "Saldo Drip hanya untuk produk Drip";
      return;
    }
    b.hidden = true; b.style.display = "none";
    if(S.pay === "Saldo"){ S.pay = "QRIS"; document.querySelectorAll(".pay").forEach(x => x.setAttribute("aria-pressed", x.dataset.m === "QRIS")); }
    return;
  }
  b.hidden = false; b.style.display = ""; b.disabled = false; b.removeAttribute("aria-disabled");
  const sal = getSaldo(), ok = sal >= total;
  b.classList.toggle("nsf", !ok); b.disabled = !ok; b.setAttribute("aria-disabled", String(!ok));   /* saldo kurang: abu-abu & tidak bisa ditekan */
  const sn = dripSaldoOn() && !!(pd && pd.drip) ? "Saldo Drip" : "Saldo kamu";
  sm.textContent = ok ? "Bayar pakai saldo · " + sn + " " + saldoTxt(sal) : "Saldo tidak cukup · " + sn + " " + saldoTxt(sal) + (usd && !dripSaldoOn() ? " · isi saldo dulu" : "");
  if(!ok && S.pay === "Saldo" && !usd){
    S.pay = "QRIS";
    document.querySelectorAll(".pay").forEach(x => x.setAttribute("aria-pressed", x.dataset.m === "QRIS"));
  }
}
function updTotal(){
  const baseTotal = prod().packages[S.pkg][1] * S.qty;
  if(S.promoCode && S.promoBase !== baseTotal){ S.promoCode = ""; S.promoDiscount = 0; S.promoBase = 0; const pi = $("promoInput"), pm = $("promoMsg"); if(pi) pi.value = ""; if(pm) pm.textContent = "Paket/jumlah berubah. Terapkan ulang kode promo."; }
  const discount = S.promoCode && S.promoBase === baseTotal ? Math.min(S.promoDiscount, Math.max(0, baseTotal - 1)) : 0;
  const total = Math.max(1, baseTotal - discount);
  $("qn").textContent = S.qty;
  $("tl").textContent = discount ? `Total setelah promo (${S.qty} item)` : `Total (${S.qty} item)`;
  $("tt").textContent = cp(total);
  refreshPay(total);
  /* produk maintenance / stok habis: metode bayar abu-abu & tidak bisa ditekan, bar Beli Sekarang disembunyikan */
  const offAll = !!dripOff(prod());
  document.querySelectorAll(".pay").forEach(b => {
    if(offAll){ b.disabled = true; b.classList.remove("nsf"); b.setAttribute("aria-disabled", "true"); b.setAttribute("aria-pressed", "false"); b.style.filter = "grayscale(1)"; }
    else { b.style.filter = ""; if(b.dataset.m === "QRIS") b.disabled = false; }
  });
  if(!offAll){ const q = document.querySelector('.pay[data-m="QRIS"]'); if(q && S.pay === "QRIS") q.setAttribute("aria-pressed", "true"); }
  if(CUR !== "IDR") usdOnly();
  const bar = document.querySelector(".bar"); if(bar) bar.style.display = offAll ? "none" : "";
  const mw = document.querySelector("#productView main.wrap"); if(mw) mw.style.paddingBottom = offAll ? "24px" : "110px";
  return total;
}

let pgLoading = false, LOAD_ON = false;
/* layar loading untuk semua perpindahan halaman, login dan logout */
function runLoad(fn, ctx, args){
  if(pgLoading || !LOAD_ON) return fn.apply(ctx, args || []);
  pgLoading = true;
  const routing = ROUTING;
  const ov = document.createElement("div"); ov.className = "pgload";
  ov.innerHTML = '<div class="pgbar"><i></i></div><div class="pgspin"></div>';
  document.body.appendChild(ov);
  setTimeout(() => {
    const prev = ROUTING; ROUTING = routing;
    try{ fn.apply(ctx, args || []); }catch(_){ } finally { ROUTING = prev; }
    if(REOPEN) maybeReopenDrawer(true);   /* beranda sudah tampil -> buka lagi menu titik 3 */
    ov.classList.add("out"); setTimeout(() => { ov.remove(); pgLoading = false; }, 200);
  }, 750);
}
function openProductLoad(id){ if(pgLoading) return; runLoad(openProduct, null, [id]); }
{ const _sp = showPage, _sh = showHome, _op = openProduct;
  showPage = function(){ return runLoad(_sp, this, arguments); };
  showHome = function(){ return runLoad(_sh, this, arguments); };
  openProduct = function(){ return runLoad(_op, this, arguments); }; }
document.addEventListener("click", e => { const go = e.target.closest(".go"); if(go) openProductLoad(go.dataset.id); });
$("pills").addEventListener("click", e => { const b = e.target.closest(".pill"); if(!b) return; S.cat = b.dataset.c; renderPills(); renderGrid(); });
$("q").addEventListener("input", e => { S.q = e.target.value; renderGrid(); });
$("back").onclick = () => goBack(showHome);
$("pk").addEventListener("click", e => { const b = e.target.closest(".pkg"); if(!b) return; S.pkg = +b.dataset.i; renderPkgs(); updTotal(); });
$("promoApply").onclick = async () => {
  const p = prod(), input = $("promoInput"), msg = $("promoMsg"), btn = $("promoApply");
  const code = String(input?.value || "").trim().toUpperCase();
  if(!p?.drip || p.reseller){ msg.textContent = "Kode promo hanya berlaku untuk produk otomatis Drip."; return; }
  if(!/^[A-Z0-9_-]{3,32}$/.test(code)){ msg.textContent = "Masukkan kode promo yang valid."; return; }
  const base = p.packages[S.pkg][1] * S.qty; btn.disabled = true; msg.textContent = "Memeriksa kode promo…";
  try{
    const j = await coCall({action:"promo_check", code, base_total:base});
    S.promoCode = j.code; S.promoDiscount = Number(j.discount) || 0; S.promoBase = base;
    msg.textContent = "Promo berhasil diterapkan. Hemat " + rp(S.promoDiscount) + ".";
    updTotal();
  }catch(e){ S.promoCode=""; S.promoDiscount=0; S.promoBase=0; msg.textContent = (e && e.message) || "Kode promo tidak dapat digunakan."; updTotal(); }
  finally{ btn.disabled = false; }
};
document.querySelectorAll(".pay").forEach(b => b.onclick = () => {
  if(b.classList.contains("nsf")){ flash(CUR !== "IDR" && !USER ? "Masuk dulu untuk bayar pakai saldo." : CUR !== "IDR" ? "Saldo tidak cukup. Isi saldo dulu lewat menu." : "Saldo tidak cukup."); return; }
  S.pay = b.dataset.m;
  document.querySelectorAll(".pay").forEach(x => x.setAttribute("aria-pressed", x === b));
});
$("minus").onclick = () => { S.qty = Math.max(1, S.qty - 1); updTotal(); };
$("plus").onclick = () => { S.qty = Math.min(10, S.qty + 1); updTotal(); };
function orderMsg(o){
  return "Halo admin, saya mau pesan.\nID Pesanan: " + o.id + "\nNama: " + (o.buyer || "-") + (o.phone ? "\nNo. WhatsApp: " + o.phone : "") +
    "\nProduk: " + o.name + "\nPaket: " + o.pkg + " x" + o.qty + "\nTotal: " + rp(o.total) + "\nMetode bayar: " + o.method + (keysOf(o).length ? "\nKey: " + keysOf(o).join(", ") : "");
}
$("buy").onclick = () => {
  if(dripOff(prod())) return;
  { const p0 = prod(), k0 = p0.packages[S.pkg]; if(p0.drip){ if(!k0 || k0[3] !== "ready"){ flash("Paket ini sedang tidak tersedia."); return; } if(!CONFIG.dripBuy){ flash("Pembelian produk ini segera dibuka."); return; } } }
  if(S.pay === "Saldo"){   /* hanya metode Saldo yang memeriksa login dan saldo; QRIS/semua crypto tidak boleh dialihkan ke saldo karena kurs tampilan */
    if(!USER){ flash("Masuk dulu untuk bayar pakai saldo."); openLogin(); return; }
    if(getSaldo() < prod().packages[S.pkg][1] * S.qty){ flash("Saldo tidak cukup. Isi saldo dulu lewat menu."); return; }
  }
  if(prod().reseller && !USER){ flash("Masuk dulu untuk membeli Reseller Basic."); openLogin(); return; }
  const name = (USER && USER.name) || S.guest || "Tamu";
  if(!USER && S.pay === "Saldo") S.pay = "QRIS";
  $("err").textContent = "";
  const p = prod(), pk = p.packages[S.pkg], total = updTotal(), phone = "";
  const X = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  openModal(`<div class="done"><div class="hd" style="justify-content:center"><h5>${S.pay === "Saldo" ? "Konfirmasi Pembelian" : "Konfirmasi Pesanan"}</h5></div><small style="color:var(--muted)">${S.pay === "Saldo" ? "Cek lagi pembelianmu. Lanjutkan beli pakai saldo?" : "Cek lagi pesananmu. Lanjutkan?"}</small>
    <div class="sum"><div><span>Produk</span><b>${esc(p.name)} · ${esc(pk[0])} × ${S.qty}</b></div><div><span>Total</span><b>${cp(total)}</b></div><div><span>Metode</span><b>${esc(S.pay)}</b></div></div>
    <button type="button" class="wa" id="cfOk" style="width:100%;border:0">${S.pay === "Saldo" ? "Beli" : "Konfirmasi Pesanan"}</button>
    <button type="button" class="ghost" data-close style="margin-top:8px">Batal</button></div>`);
  $("cfOk").onclick = async () => {
    if(S.pay === "Saldo" && getSaldo() < total){ closeAll(); updTotal(); flash("Saldo tidak cukup."); return; }
    if(!USER && S.pay === "Saldo") S.pay = "QRIS";
    const oid = saveOrder(p, pk, S.qty, total, S.pay);
    if(!USER) lsSet("alstore_active", oid);
    const list = lsGet("alstore_orders", []); if(list[0] && list[0].id === oid){ list[0].baseTotal = pk[1] * S.qty; list[0].promoCode = S.promoCode || ""; list[0].promoDiscount = S.promoCode ? S.promoDiscount : 0; list[0].buyer = name; list[0].phone = phone;
      if(p.drip || p.reseller){ list[0].drip = 1; list[0].reseller = !!p.reseller; list[0].sku = pk[2] || ""; list[0].ref = (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16))); }   /* Drip / Reseller diproses server */
      lsSet("alstore_orders", list); }
    if(USER && !(p.drip || p.reseller)) await ordPersist(oid);
    closeAll(); showPage("order", "a", oid);
  };
};


function renderStrips(){
  const el = $("strips"); if(!el) return;
  const st = DB.strips || {};
  el.innerHTML = [["games","g"],["pay",""]].map(([k,c]) => {
    const g = st[k]; if(!g || !g.items.length) return "";
    const one = g.items.map(x => `<div class="it ${c}"><img src="${esc(x.img)}" alt="" loading="lazy"></div>`).join("");
    const reps = Math.max(2, Math.ceil(10 / g.items.length));
    const half = one.repeat(reps);
    return `<div class="gx"><h4>${esc(g.title)}</h4><div class="mq"><div class="tr" style="--d:${Math.max(18, g.items.length * reps * 3)}s">${half}${half}</div></div></div>`;
  }).join("");
}
function refreshAll(){
  applyShop();
  renderStrips();
  renderBanner(); mountTicker($("ticker"), DB.ticker);
  renderRail(); renderPills(); renderGrid();
}

/* ---------- halaman menu: isi saldo, pesanan, leaderboard, auto like ---------- */
/* ---------- PPOB: produk dari API penyedia ---------- */
const PP_API = {
  url: "https://oktbpyuyveqegukfeydy.supabase.co/functions/v1/ppob",   // Edge Function Supabase (API key Melo disimpan di server)
  headers: {apikey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rdGJweXV5dmVxZWd1a2ZleWR5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3NzcwMDIsImV4cCI6MjExMTM1MzAwMn0.Z4OxloR_WEwTWBUSd9J4nyHMRCVjvql028xGHlWWaU4", Authorization: "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rdGJweXV5dmVxZWd1a2ZleWR5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3NzcwMDIsImV4cCI6MjExMTM1MzAwMn0.Z4OxloR_WEwTWBUSd9J4nyHMRCVjvql028xGHlWWaU4"},   // anon key Supabase (aman dipublikasikan)
  markupPct: 0,       // JANGAN diisi di sini: untung diatur di server (tabel ppob_settings), harga dari server sudah termasuk untung
  markupFlat: 0
};
const PP_CATS = [
  {id:"topup", name:"E-Wallet", ph:"No. HP e-wallet, mis. 08123456789", zone:false},
  {id:"game", name:"Game", ph:"User ID game", zone:true},
  {id:"pulsa", name:"Pulsa", ph:"No. HP, mis. 08123456789", zone:false},
  {id:"data", name:"Data", ph:"No. HP, mis. 08123456789", zone:false}
];
/* contoh data (format mirip Digiflazz). Format lain juga bisa: id/sku/code, name/product_name, price/harga, brand, category */
const PP_DEMO = [
  {buyer_sku_code:"dana10", product_name:"DANA 10.000", category:"E-Money", brand:"DANA", price:10500},
  {buyer_sku_code:"dana50", product_name:"DANA 50.000", category:"E-Money", brand:"DANA", price:50700},
  {buyer_sku_code:"ovo20", product_name:"OVO 20.000", category:"E-Money", brand:"OVO", price:20600},
  {buyer_sku_code:"gopay25", product_name:"GoPay 25.000", category:"E-Money", brand:"GOPAY", price:25600},
  {buyer_sku_code:"ff70", product_name:"Free Fire 70 Diamond", category:"Games", brand:"FREE FIRE", price:9800},
  {buyer_sku_code:"ff140", product_name:"Free Fire 140 Diamond", category:"Games", brand:"FREE FIRE", price:19200},
  {buyer_sku_code:"ml86", product_name:"Mobile Legends 86 Diamond", category:"Games", brand:"MOBILE LEGENDS", price:22000},
  {buyer_sku_code:"ml172", product_name:"Mobile Legends 172 Diamond", category:"Games", brand:"MOBILE LEGENDS", price:43500},
  {buyer_sku_code:"tsel10", product_name:"Telkomsel 10.000", category:"Pulsa", brand:"TELKOMSEL", price:10900},
  {buyer_sku_code:"tsel25", product_name:"Telkomsel 25.000", category:"Pulsa", brand:"TELKOMSEL", price:25600},
  {buyer_sku_code:"xl10", product_name:"XL 10.000", category:"Pulsa", brand:"XL", price:10800},
  {buyer_sku_code:"tseld3", product_name:"Telkomsel Data 3GB 30 Hari", category:"Data", brand:"TELKOMSEL", price:27500},
  {buyer_sku_code:"xld5", product_name:"XL Data 5GB 30 Hari", category:"Data", brand:"XL", price:38000}
];

/* ---------- PPOB server: saldo, order otomatis, riwayat ---------- */
async function ppSession(){
  const sb = await cloudClient(); if(!sb) return null;
  const r = await sb.auth.getSession();
  return r && r.data && r.data.session ? {sb, session: r.data.session} : null;
}
async function syncAccountCurrency(){
  try{
    const s = await ppSession(); if(!s) return;
    const meta = s.session.user && s.session.user.user_metadata || {};
    let localLang = null;
    try { localLang = localStorage.getItem("alstore_lang"); } catch(_){}
    // A language explicitly selected on this device wins over stale account metadata.
    if(localLang && LOCALES[localLang]){
      LANG=localLang; CUR=LOCALES[LANG].currency;
      try{localStorage.setItem("alstore_cur",CUR);}catch(_){}
      if(meta.language!==LANG || meta.currency!==CUR){
        await s.sb.auth.updateUser({data:{currency:CUR,language:LANG}});
      }
    }else if(meta.language && LOCALES[meta.language]){
      LANG=meta.language; CUR=LOCALES[LANG].currency;
      try{localStorage.setItem("alstore_lang",LANG);localStorage.setItem("alstore_cur",CUR);}catch(_){}
    }else if(meta.currency && Object.keys(LOCALES).some(k=>LOCALES[k].currency===meta.currency)){
      LANG=Object.keys(LOCALES).find(k=>LOCALES[k].currency===meta.currency);
      CUR=LOCALES[LANG].currency;
      try{localStorage.setItem("alstore_lang",LANG);localStorage.setItem("alstore_cur",CUR);}catch(_){}
    }else{
      await s.sb.auth.updateUser({data:{currency:CUR,language:LANG}});
    }
    const lb=$("langBtn"), cb=$("curBtn");
    if(lb)lb.textContent=LOCALES[LANG].flag;
    if(cb)cb.textContent=CUR;
    applyUiLanguage();
    if(PG.name === "lb") renderPage();
  }catch(e){ console.warn("Muat mata uang akun:", e && e.message || e); }
}
if(USER) setTimeout(syncAccountCurrency, 1200);
async function ppCall(body){
  const s = await ppSession(); if(!s){ const e = new Error("LOGIN"); e.status = 401; throw e; }
  const r = await fetch(PP_API.url, {method: "POST", headers: {"Content-Type": "application/json", apikey: CONFIG.supabaseKey, Authorization: "Bearer " + s.session.access_token}, body: JSON.stringify(body)});
  let j = {}; try{ j = await r.json(); }catch(_){}
  if(!r.ok){ const e = new Error(j.error || "Gagal memproses. Coba lagi."); e.status = r.status; throw e; }
  return j;
}
function ppErr(e){ return e && (e.status === 401 || e.message === "LOGIN") ? "Order PPOB butuh login Google. Keluar lalu masuk lagi pakai Google." : (e && e.message) || "Gagal memproses. Coba lagi."; }
/* ---------- QRIS asli lewat Mutasiku (Edge Function Supabase "pay") ---------- */
async function agpCall(body){
  const s = await ppSession();
  const tok = s ? s.session.access_token : CONFIG.supabaseKey;
  const r = await fetch("https://oktbpyuyveqegukfeydy.supabase.co/functions/v1/pay", {method: "POST", headers: {"Content-Type": "application/json", apikey: CONFIG.supabaseKey, Authorization: "Bearer " + tok}, body: JSON.stringify(body)});
  let j = {}; try{ j = await r.json(); }catch(_){}
  if(!r.ok){ const e = new Error(j.error || "Gagal memproses. Coba lagi."); e.status = r.status; throw e; }
  return j;
}
let QRLIB = null;
function qrLib(){
  if(window.qrcode) return Promise.resolve();
  if(QRLIB) return QRLIB;
  QRLIB = new Promise((ok, no) => { const sc = document.createElement("script"); sc.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js"; sc.onload = ok; sc.onerror = () => { QRLIB = null; no(); }; document.head.appendChild(sc); });
  return QRLIB;
}
function qrSvg(str){
  try{ const q = window.qrcode(0, "M"); q.addData(String(str)); q.make(); return q.createSvgTag({cellSize: 6, margin: 3, scalable: true}); }catch(_){ return ""; }
}
function qrFill(id, str, img){
  if(img){ const el = $(id); if(el) el.innerHTML = `<img src="${esc(img)}" alt="Scan QRIS" width="220" height="220" style="display:block;margin:0 auto;width:220px;height:220px;max-width:100%;background:#fff;border-radius:8px;image-rendering:pixelated" onerror="this.outerHTML='<p class=&quot;mut&quot;>QR gagal dimuat. Pakai tombol &quot;Buka halaman bayar&quot;.</p>'">`; return; }
  qrLib().then(() => { const el = $(id); if(el) el.innerHTML = qrSvg(str) || '<p class="mut">QR gagal dibuat. Pakai tombol "Buka halaman bayar".</p>'; }).catch(() => { const el = $(id); if(el) el.innerHTML = '<p class="mut">QR gagal dimuat. Pakai tombol "Buka halaman bayar".</p>'; });
}
function ppSaldoText(){ return PPX.saldo != null ? rp(PPX.saldo) : (PPX.loaded ? "—" : "Memuat…"); }
function ppHistHTML(){
  if(!PPX.loaded) return `<p class="empty">Memuat…</p>`;
  if(PPX.saldo == null) return `<p class="empty">Masuk dengan Google untuk melihat riwayat PPOB.</p>`;
  if(!PPX.orders.length) return `<p class="empty">Belum ada pesanan PPOB.</p>`;
  const lab = {pending: "Diproses", processing: "Diproses", success: "Berhasil", failed: "Gagal"};
  return PPX.orders.map(o => `<div class="hist"><b>${esc(o.product_name)} · ${rp(o.price)}</b><small>${esc(o.target)}${o.zone ? " (" + esc(o.zone) + ")" : ""} · ${esc(fmtDate(o.created_at))} · <b>${lab[o.status] || esc(o.status)}</b></small>`
    + (o.status === "success" && o.serial_number ? `<small>SN: ${esc(o.serial_number)}</small>` : "")
    + (o.status === "failed" ? `<small>${esc(o.error || "Gagal diproses")}</small>` : "") + `</div>`).join("");
}
function ppRerender(){
  const s = $("ppSaldo"); if(s) s.textContent = ppSaldoText();
  const d = $("depSaldo"); if(d) d.textContent = saldoTxt(getSaldo());
  try{ if(!$("productView").hidden) updTotal(); }catch(_){}
  const h = $("ppHist"); if(h) h.innerHTML = ppHistHTML();
  try{ syncPpobMenu(); }catch(_){}
  try{ if(!$("drawer").hidden) renderDrawer(); }catch(_){}   /* menu titik tiga terbuka: saldo ikut diperbarui tanpa refresh */
}
function ppReset(){
  PPX.saldo = null; PPX.isReseller = false; PPX.orders = []; PPX.loaded = false; PPX.t = 0;
  if(PPX.timer){ clearInterval(PPX.timer); PPX.timer = null; }
  if(PPX.chs){ try{ PPX.chs.forEach(c => c.unsubscribe()); }catch(_){} PPX.chs = null; }
  ppRerender();
}
async function ppTick(){
  if(document.hidden) return;
  try{ await ppCall({action: "refresh"}); }catch(_){}
  ppLoadMine();
}
function ppWatch(s){
  if(PPX.chs || !s) return;
  const uid = s.session.user.id, on = () => { clearTimeout(PPX.deb); PPX.deb = setTimeout(ppLoadMine, 400); };
  PPX.chs = [
    s.sb.channel("pp_orders_" + uid).on("postgres_changes", {event: "*", schema: "public", table: "ppob_orders", filter: "user_id=eq." + uid}, on).subscribe(),
    s.sb.channel("pp_prof_" + uid).on("postgres_changes", {event: "*", schema: "public", table: "profiles", filter: "id=eq." + uid}, on).subscribe()
  ];
}
async function ppLoadMine(){
  if(PPX.loading) return;
  PPX.loading = true; PPX.t = Date.now();
  try{
    const s = await ppSession();
    if(!s){ PPX.saldo = null; PPX.orders = []; }
    else{
      const [p, o] = await Promise.all([
        s.sb.from("profiles").select("saldo,is_reseller").eq("id", s.session.user.id).maybeSingle(),
        s.sb.from("ppob_orders").select("id,product_name,brand,target,zone,price,status,serial_number,error,created_at").order("created_at", {ascending: false}).limit(30)
      ]);
      PPX.saldo = p.data ? +p.data.saldo : 0; PPX.isReseller = !!p.data?.is_reseller; PPX.orders = o.data || [];
      ppWatch(s);
    }
  }catch(_){}
  PPX.loaded = true; PPX.loading = false;
  applyResellerMarkup(); refreshAll();
  const pend = PPX.orders.some(o => o.status === "pending" || o.status === "processing");
  if(pend && !PPX.timer) PPX.timer = setInterval(ppTick, 20000);
  if(!pend && PPX.timer){ clearInterval(PPX.timer); PPX.timer = null; }
  ppRerender();
}
async function ppBuy(){
  if(PPX.busy) return;
  const x = PPD.list.find(v => v.id === PG.sel), er = $("ppErr"); if(!x || !er) return;
  const no = $("ppNo").value.replace(/\D/g, ""), zone = $("ppZone") ? $("ppZone").value.replace(/\D/g, "").slice(0, 8) : "";
  if(no.length < 5 || no.length > 20){ er.textContent = "Nomor / ID tujuan tidak valid."; return; }
  if(x.z && !zone){ er.textContent = "Zone / Server wajib diisi untuk produk ini."; return; }
  er.textContent = "";
  if(!USER){ openLogin(); flash("Masuk dulu untuk membeli PPOB."); return; }
  const s = await ppSession();
  if(!s){ er.textContent = "Order PPOB butuh login Google. Keluar lalu masuk lagi pakai Google."; return; }
  if(PPX.saldo != null && PPX.saldo < x.price){ er.textContent = "Saldo PPOB kurang (" + rp(PPX.saldo) + "). Isi saldo dulu."; return; }
  if(!confirm("Beli " + x.name + "\nTujuan: " + no + (zone ? " (" + zone + ")" : "") + "\nHarga: " + rp(x.price) + "\n\nSaldo PPOB akan dipotong. Lanjut?")) return;
  PPX.busy = true; const btn = document.querySelector('[data-act="ppob"]'); if(btn) btn.disabled = true;
  try{
    const j = await ppCall({action: "order", sku: x.id, target: no, zone});
    flash(j.message || "Pesanan diproses.");
    PG.tab = "b"; PG.sel = ""; PG.ppno = ""; PG.ppzone = "";
    await ppLoadMine(); renderPage();
  }catch(e){ er.textContent = ppErr(e); if(btn) btn.disabled = false; }
  PPX.busy = false;
}

/* ---------- Admin: tambah saldo user + lihat order PPOB ---------- */
async function renderAS(){
  $("pgTitle").textContent = "Saldo & Order PPOB";
  $("pgBody").innerHTML = `<div class="pgcard"><h4 class="ph">${IC.wallet}Tambah saldo user</h4>
    <p class="mut" style="margin:0 0 10px">User harus pernah login Google di web ini. Cocokkan nominal dengan bukti bayar dulu.</p>
    <label class="lb" for="asMail">Email user</label><input class="in" id="asMail" type="email" inputmode="email" autocomplete="off" placeholder="nama@gmail.com">
    <label class="lb" for="asAmt" style="margin-top:10px;display:block">Nominal (Rp)</label><input class="in" id="asAmt" inputmode="numeric" autocomplete="off" placeholder="Rp 0">
    <label class="lb" for="asNote" style="margin-top:10px;display:block">Catatan (opsional)</label><input class="in" id="asNote" autocomplete="off" maxlength="100" placeholder="mis. transfer DANA 27 Nov">
    <div class="err" id="asErr" role="alert"></div>
    <button type="button" class="cta" data-act="asadd">Tambah saldo</button>
    <button type="button" class="ghost" data-act="assub" style="margin-top:8px">Kurangi saldo (koreksi)</button></div>
    <div class="pgcard"><h4 class="ph">${IC.hist}Order PPOB terbaru</h4><div id="asList"><p class="empty">Memuat…</p></div></div>`;
  const s = await ppSession(), box = $("asList"); if(!box) return;
  if(!s){ box.innerHTML = `<p class="empty">Login Google sebagai admin untuk memuat data.</p>`; return; }
  const r = await s.sb.from("ppob_orders").select("id,product_name,price,cost,target,status,created_at,profiles(email)").order("created_at", {ascending: false}).limit(25);
  if(r.error){ box.innerHTML = `<p class="empty">Gagal memuat. Pastikan SQL PPOB sudah dijalankan dan kamu login Google admin.</p>`; return; }
  const lab = {pending: "Diproses", processing: "Diproses", success: "Berhasil", failed: "Gagal"};
  box.innerHTML = (r.data || []).length ? r.data.map(o => `<div class="hist"><b>${esc(o.product_name)} · ${rp(o.price)}</b><small>${esc(o.profiles && o.profiles.email || "-")} · ${esc(o.target)} · ${esc(fmtDate(o.created_at))} · <b>${lab[o.status] || esc(o.status)}</b>${o.status === "success" ? " · untung " + rp(o.price - o.cost) : ""}</small></div>`).join("") : `<p class="empty">Belum ada order PPOB.</p>`;
}
async function asApply(sign){
  const er = $("asErr"), mail = $("asMail").value.trim().toLowerCase(), amt = +String($("asAmt").value).replace(/\D/g, "") || 0, note = $("asNote").value.trim().slice(0, 100);
  if(!/^\S+@\S+\.\S+$/.test(mail)){ er.textContent = "Email user tidak valid."; return; }
  if(amt < 1 || amt > 100000000){ er.textContent = "Nominal tidak valid."; return; }
  er.textContent = "";
  const s = await ppSession(); if(!s){ er.textContent = "Login Google sebagai admin dulu (keluar lalu masuk lagi)."; return; }
  if(!confirm((sign > 0 ? "Tambah " : "Kurangi ") + rp(amt) + " untuk " + mail + "?")) return;
  const r = await s.sb.rpc("admin_add_saldo", {p_email: mail, p_amount: sign * amt, p_note: note || null});
  if(r.error){
    const m = r.error.message || "";
    er.textContent = /NOT_ADMIN/.test(m) ? "Bukan akun admin. Login Google pakai email admin." : /USER_NOT_FOUND/.test(m) ? "Email itu belum pernah login Google di web ini." : /check|saldo/i.test(m) ? "Saldo user tidak cukup untuk dikurangi." : "Gagal. Coba lagi.";
    return;
  }
  flash("Berhasil. Saldo " + mail + " sekarang " + rp(r.data));
  $("asAmt").value = ""; $("asNote").value = "";
  renderAS();
}

const PPD = {list:[], loaded:false, loading:false, err:"", demo:false, fresh:false};
function ppCatOf(r){
  const s = String(r.category || r.type || r.kategori || "").toLowerCase();
  if(/data|internet|paket/.test(s)) return "data";
  if(/pulsa|telepon|sms/.test(s)) return "pulsa";
  if(/game|voucher/.test(s)) return "game";
  return "topup";
}
function normPP(r){
  if(!r || typeof r !== "object") return null;
  const id = String(r.buyer_sku_code || r.sku || r.code || r.id || ""), name = String(r.product_name || r.name || r.title || "");
  const base = +(r.price != null ? r.price : (r.selling_price != null ? r.selling_price : r.harga));
  if(!id || !name || !(base > 0)) return null;
  if(r.seller_product_status === false || r.buyer_product_status === false || r.active === false || /gangguan|kosong|nonaktif|inactive/i.test(String(r.status || ""))) return null;
  const price = Math.ceil(base * (1 + (+PP_API.markupPct || 0) / 100) + (+PP_API.markupFlat || 0));
  return {id, name, brand: String(r.brand || r.provider || name.split(" ")[0] || "Lainnya").toUpperCase(), cat: ppCatOf(r), price, z: !!r.zone};
}
async function ppLoad(){
  if(PPD.loading) return;
  PPD.loading = true; PPD.err = "";
  try{
    if(PP_API.url){
      const r = await fetch(PP_API.url, {headers: PP_API.headers || {}, cache: PPD.fresh ? "reload" : "default"}); PPD.fresh = false;
      if(!r.ok){ let m = ""; try{ const jj = await r.json(); m = jj && jj.error ? jj.error : ""; }catch(_){} throw new Error("HTTP " + r.status + (m ? " - " + m : "")); }
      const j = await r.json();
      const arr = Array.isArray(j) ? j : (j.data || j.products || []);
      PPD.list = arr.map(normPP).filter(Boolean); PPD.demo = false;
    } else { PPD.list = PP_DEMO.map(normPP).filter(Boolean); PPD.demo = true; }
    PPD.loaded = true;
  }catch(e){ PPD.err = "Produk gagal dimuat. Coba lagi." + (isAdmin() ? " [Info admin: " + (e && e.message ? e.message : e) + "]" : ""); }
  PPD.loading = false;
  if(!$("pageView").hidden && PG.name === "ppob") renderPage();
}
function ppListHTML(){
  if(PPD.loading) return `<p class="empty">Memuat produk…</p>`;
  if(PPD.err) return `<p class="empty">${esc(PPD.err)}</p><button type="button" class="cta" data-act="ppretry">Muat ulang</button>`;
  if(PPD.demo && !isAdmin()) return `<p class="empty">Produk belum tersedia.</p>`;
  const q = (PG.q || "").trim().toLowerCase();
  const l = PPD.list.filter(x => x.cat === PG.cat && (!PG.brand || x.brand === PG.brand) && (!q || x.name.toLowerCase().includes(q) || x.brand.toLowerCase().includes(q))).sort((a, b) => a.price - b.price);
  if(!l.length) return `<p class="empty">${q ? "Produk tidak ditemukan." : "Belum ada produk di kategori ini."}</p>`;
  return l.slice(0, 80).map(x => `<button type="button" class="pprow" data-act="ppsel" data-id="${esc(x.id)}" aria-pressed="${PG.sel === x.id}"><span class="ppn"><b>${esc(x.name)}</b><small>${esc(x.brand)}</small></span><span class="ppp">${rp(x.price)}</span></button>`).join("") + (l.length > 80 ? `<p class="mut" style="text-align:center">Menampilkan 80 dari ${l.length} produk. Pakai pencarian untuk mempersempit.</p>` : "");
}
document.addEventListener("input", e => {
  if(e.target.id === "ppQ"){ PG.q = e.target.value; const el = $("ppList"); if(el) el.innerHTML = ppListHTML(); }
  else if(e.target.id === "ppNo") PG.ppno = e.target.value;
  else if(e.target.id === "ppZone") PG.ppzone = e.target.value;
});
const DEPOSIT = {min:1000, max:5000000, quick:[10000,20000,50000,100000,200000,500000], bonusText:""}; // bonusText: isi promo bonus jika ada
const depositMinQris = () => PPX.isReseller ? 5000 : 1000;
const LEADERBOARD = {top:[], last:[]}; // isi: [{name:"ab***", orders:12, total:"Rp 50.000"}] (urut peringkat 1 dst)
/* riwayat pesanan dipisah per akun: login akun lain di HP yang sama tidak melihat riwayat akun ini. Tanpa login = riwayat tamu */
const LS_PER_USER = ["alstore_orders", "alstore_active", "alstore_deps", "alstore_gdone"];
const lsKey = k => (USER && USER.email && LS_PER_USER.indexOf(k) >= 0) ? k + ":" + String(USER.email).toLowerCase() : k;
const lsGet = (k, d) => { try{ const v = JSON.parse(localStorage.getItem(lsKey(k))); return v == null ? d : v; }catch(_){ return d; } };
const lsSet = (k, v) => { try{ localStorage.setItem(lsKey(k), JSON.stringify(v)); }catch(_){} try{ cloudPush(k, v); }catch(_){} };
const ic = (d, f) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="${f ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  hist:ic('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>'),
  track:ic('<circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>'),
  key:ic('<circle cx="8" cy="15" r="4"/><path d="M10.8 12.2L20 3M16 7l3 3M14 9l2 2"/>'),
  arrow:ic('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  xeye:ic('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  xeyeoff:ic('<path d="M3 3l18 18M10.6 6.1A9.7 9.7 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3.1 3.8M6.5 7.6A16.6 16.6 0 0 0 2 12s3.6 6 10 6a9.6 9.6 0 0 0 4-.9M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'),
  xdl:ic('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'),
  xchev:ic('<path d="M9 5l7 7-7 7"/>'),
  xflag:ic('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
  xplay:ic('<circle cx="12" cy="12" r="9"/><path d="M10 8.5l6 3.5-6 3.5z"/>'),
  xext:ic('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
  xphone:ic('<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/>'),
  xwrench:ic('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.1L3 17.7 6.3 21l6.3-6.3a4 4 0 0 0 5.1-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>'),
  xcube:ic('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>'),
  xhead:ic('<path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v5H5a1 1 0 0 1-1-1zM20 14h-3v5h2a1 1 0 0 0 1-1z"/>'),
  xsearch:ic('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
  copy:ic('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>'),
  wallet:ic('<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16" cy="14.5" r="1" fill="currentColor"/>'),
  bolt:ic('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>', 1),
  gift:ic('<rect x="3" y="8" width="18" height="4"/><path d="M5 12v8h14v-8M12 8v12M12 8c-2 0-4-1-4-3s3-2 4 3zM12 8c2 0 4-1 4-3s-3-2-4 3z"/>'),
  trophy:ic('<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 20h8"/>'),
  clock:ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  bag:ic('<path d="M6 8h12l1 12H5z"/><path d="M9 8a3 3 0 0 1 6 0"/>'),
  check:ic('<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>'),
  crown:ic('<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>')
};
const fmtDate = t => { try{ return new Date(t).toLocaleString("id-ID", {day:"2-digit", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit"}); }catch(_){ return ""; } };
async function copyText(t){ try{ await navigator.clipboard.writeText(t); flash("Disalin."); }catch(_){ prompt("Salin:", t); } }

/* ---------- kunci pesanan tamu: key/QRIS tidak boleh hilang sebelum tamu menekan "Kembali ke Beranda" ---------- */
function clearGuestLock(){ lsSet("alstore_active", ""); }
function guestLock(){
  if(USER) return "";
  const id = lsGet("alstore_active", ""); if(!id) return "";
  const l = lsGet("alstore_orders", []), o = l.find(x => x.id === id);
  if(!o){ clearGuestLock(); return ""; }
  if(o.status === "pending" && !o.drip && Date.now() > o.ts + PAY_MIN * 60000){ o.status = "fail"; lsSet("alstore_orders", l); }   /* pesanan Drip: status ditentukan server */
  if(o.status === "fail"){ clearGuestLock(); return ""; }
  return id;
}
function saveOrder(p, pk, qty, total, method){
  const id = "ALS-" + Date.now();
  const list = lsGet("alstore_orders", []);
  list.unshift({id, pid:p.id, name:p.name, pkg:pk[0], qty, total, method, ts:Date.now(), status:"pending"});
  lsSet("alstore_orders", list.slice(0, 100));
  return id;
}

/* logo kecil BNB & BTC (inline, tanpa file gambar) */
const CRY_IC = {
  BNB: '<svg width="24" height="24" viewBox="0 0 32 32" aria-label="BNB" role="img"><circle cx="16" cy="16" r="16" fill="#F3BA2F"/><path fill="#fff" d="M12.1 14.2 16 10.3l3.9 3.9 2.3-2.3L16 5.7l-6.2 6.2zM5.7 16l2.3-2.3 2.3 2.3-2.3 2.3zm6.4 1.8L16 21.7l3.9-3.9 2.3 2.3L16 26.3l-6.2-6.2zm9.6-1.8 2.3-2.3 2.3 2.3-2.3 2.3zM18.3 16 16 13.7 14.3 15.4l-.2.2-.4.4L16 18.3z"/></svg>',
  ETH: '<svg width="24" height="24" viewBox="0 0 32 32" aria-label="ETH" role="img"><circle cx="16" cy="16" r="16" fill="#627EEA"/><path fill="#fff" d="M16 4 8.5 16.2 16 20.6l7.5-4.4zM16 28l-7.5-10.1 7.5 4.4 7.5-4.4z"/></svg>',
  POL: '<svg width="24" height="24" viewBox="0 0 32 32" aria-label="POL" role="img"><circle cx="16" cy="16" r="16" fill="#8247E5"/><path fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" d="m10 12 5-3 5 3v5l-5 3-5-3zm10 0 3-2 3 2v5l-3 2-3-2"/></svg>',
  BTC: '<svg width="24" height="24" viewBox="0 0 32 32" aria-label="BTC" role="img"><circle cx="16" cy="16" r="16" fill="#F7931A"/><path fill="#fff" d="M22.2 14c.3-2-1.2-3.1-3.3-3.8l.7-2.7-1.6-.4-.7 2.6-1.3-.3.7-2.7-1.6-.4-.7 2.7-1-.3-2.3-.6-.4 1.8 1.2.3c.7.2.8.6.8 1l-.8 3.1.2.1-.2-.1-1.1 4.4c-.1.2-.3.5-.8.4l-1.2-.3-.8 1.9 2.2.5 1.2.3-.7 2.8 1.6.4.7-2.7 1.3.3-.7 2.7 1.6.4.7-2.8c2.8.5 4.9.3 5.8-2.2.7-2-.1-3.2-1.5-3.9 1.1-.3 1.9-1 2.1-2.5zm-3.8 5.3c-.5 2-3.9.9-5 .6l.9-3.6c1.1.3 4.6.8 4.1 3zm.5-5.4c-.5 1.8-3.3.9-4.2.7l.8-3.2c.9.2 3.9.6 3.4 2.5z"/></svg>'
};
const DEP = {cur: null, list: null, timer: 0, busy: false, method: ""};   /* method: "qris" (Rupiah) | "solana" (USD, ditangani solana.js) */
const DEP_LAB = {pending: "Menunggu pembayaran", paid: "Berhasil", expired: "Kedaluwarsa", cancel: "Dibatalkan"};
function depHistHTML(){
  if(!USER) return `<p class="empty" style="text-align:center">Masuk dengan Google untuk isi saldo.</p>`;
  if(!DEP.list) return `<p class="empty" style="text-align:center">Memuat…</p>`;
  if(!DEP.list.length) return `<p class="empty" style="text-align:center">Belum ada deposit.</p>`;
  return DEP.list.map(d => `<div class="hist"><b>${rp(d.amount)}</b><small>${["solana", "bnb", "eth", "pol", "btc"].includes(d.method) ? ({solana: "Solana", bnb: "BNB", eth: "Ethereum", pol: "Polygon", btc: "BTC"})[d.method] + (d.usd_amount != null ? " · $" + Number(d.usd_amount).toFixed(2) : "") + " · " : ""}${esc(fmtDate(d.created_at))} · ${esc(DEP_LAB[d.status] || d.status)}</small></div>`).join("");
}
async function depLoad(){
  const s = await ppSession(); if(!s){ DEP.list = []; const h0 = $("depHist"); if(h0) h0.innerHTML = depHistHTML(); return; }
  try{ const r = await s.sb.from("deposits").select("id,amount,status,created_at,method,usd_amount").order("created_at", {ascending: false}).limit(20); DEP.list = r.data || []; }catch(_){ DEP.list = DEP.list || []; }
  const h = $("depHist"); if(h) h.innerHTML = depHistHTML();
}
function depQrCard(){
  const c = DEP.cur;
  return `<div class="pgcard" style="text-align:center"><small>Scan QRIS untuk isi saldo</small>
    <div class="qrbox" id="depQr" style="min-height:220px"><p class="mut">Memuat QR…</p></div>
    <div class="big" style="margin-top:10px">${rp(c.amount)}</div>
    <p class="mut" style="margin-top:4px">Bayar sebelum <b id="depCd">--:--</b></p>
    <p class="mut" id="depSt">Menunggu pembayaran…</p>
    ${c.checkout_url ? `<a class="ghost" style="display:block;text-decoration:none;margin-top:8px;text-align:center" target="_blank" rel="noopener" href="${esc(c.checkout_url)}">Buka halaman bayar</a>` : ""}
    <button type="button" class="ghost" data-act="depchk" style="margin-top:8px">Cek status pembayaran</button></div>`;
}
function depStopPoll(){ clearInterval(DEP.timer); DEP.timer = 0; }
async function depCheck(manual){
  const c = DEP.cur; if(!c) return;
  try{
    const j = await agpCall({action: "check_deposit", id: c.id});
    if(!DEP.cur || DEP.cur.id !== c.id) return;
    if(j.status === "paid"){ depStopPoll(); DEP.cur = null; await ppLoadMine(); flash("Saldo bertambah " + cp(c.amount) + "."); if(PG.name === "deposit"){ PG.dep = 0; renderPage(); } return; }
    if(j.status === "expired" || j.status === "cancel"){ depStopPoll(); DEP.cur = null; flash("QRIS kedaluwarsa. Buat deposit baru."); if(PG.name === "deposit") renderPage(); return; }
    if(manual) flash("Belum ada pembayaran masuk.");
  }catch(e){ if(manual) flash(ppErr(e)); }
}
function depStartPoll(){
  depStopPoll(); const c = DEP.cur; if(!c) return;
  qrFill("depQr", c.qr_string, c.qr_image);
  const exp = c.expiry_ts || (Date.now() + 15 * 60000);
  const tick = () => { const el = $("depCd"); if(!el){ depStopPoll(); return; }
    const left = Math.max(0, exp - Date.now()); el.textContent = String(Math.floor(left / 60000)).padStart(2, "0") + ":" + String(Math.floor(left % 60000 / 1000)).padStart(2, "0");
    if(left <= 0){ depStopPoll(); DEP.cur = null; renderPage(); } };
  tick();
  let n = 0; DEP.timer = setInterval(() => { if(PG.name !== "deposit" || !$("depCd")){ depStopPoll(); return; } tick(); if(++n % 2 === 0 && !document.hidden) depCheck(false); }, 2500);
}
async function depCreate(){
  const er = $("depErr"), v = PG.dep;
  if(!USER){ openLogin(); flash("Masuk dulu untuk isi saldo."); return; }
  if(v < depositMinQris() || v > DEPOSIT.max){ er.textContent = "Minimal top up QRIS " + rp(depositMinQris()) + " dan maksimal " + rp(DEPOSIT.max) + "."; return; }
  if(DEP.busy) return;
  er.textContent = ""; DEP.busy = true;
  const btn = document.querySelector('[data-act="deposit"]'); if(btn) btn.disabled = true;
  try{
    const j = await agpCall({action: "create_deposit", amount: v});
    DEP.cur = {id: j.id, amount: j.amount, qr_string: j.qr_string, qr_image: j.qr_image || "", checkout_url: j.checkout_url || "", expiry_ts: j.expiry_time ? Date.parse(String(j.expiry_time).replace(" ", "T") + "+07:00") || 0 : 0};
    if(PG.name === "deposit") renderPage();
  }catch(e){ const x = $("depErr"); if(x) x.textContent = ppErr(e); if(btn) btn.disabled = false; }
  DEP.busy = false;
}

let PG = {name:"", tab:"a", filter:"all", dep:0};
let cdTimer = 0;
const pgExtra = () => (PG.name === "guide" && PG.oid) ? {item: (DB.products.find(x => x.id === PG.oid) || {}).slug} : null;
function showPage(name, tab, extra){
  { const lk = guestLock(); if(lk && name !== "guide"){ name = "order"; tab = "a"; extra = lk; } }
  if(/^admin/.test(name) && !isAdmin()){ flash("Akses khusus admin."); return; }
  closeAll(); clearInterval(cdTimer); PG.proc = null; if(name === "adminguide") GA = null; if(name === "adminreseller") RSE = null; if(name === "adminmarkup") MK = null; if(name !== "admindrip") DRA = null; if(name === "adminbanner") BN = null; if(name === "adminlb") LBE = null; if(name === "adminticker") TKE = null; if(name === "adminplat") PLE = null; if(name === "adminppc") PPCE = null;
  PG = {name, tab: tab || "a", filter:"all", dep: PG.dep || 0, oid: extra || ""};
  $("homeView").hidden = true; $("productView").hidden = true; $("pageView").hidden = false;
  renderPage(); restoreScroll(); pushUrl(null, slugOfPage(name, PG.tab), pgExtra());
}
function leavePage(){ clearInterval(cdTimer); showHome(); }
function seg(a, b){ return `<div class="seg2" role="group"><button type="button" data-act="tab" data-t="a" aria-pressed="${PG.tab==="a"}">${a}</button><button type="button" data-act="tab" data-t="b" aria-pressed="${PG.tab==="b"}">${b}</button></div>`; }

/* geser halus ke bagian yang dipilih (tanpa render ulang halaman) */
function helpGo(k, setUrl){
  const sec = document.getElementById("help-" + k); if(!sec) return;
  PG.tab = k;
  document.querySelectorAll("[data-hgo]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.hgo === k)));
  const y = k === "faq" ? 0 : sec.getBoundingClientRect().top + window.scrollY - 76;
  window.scrollTo({top: Math.max(0, y), left: 0, behavior: "smooth"});
  if(setUrl !== false) replaceUrl(null, k);
}
document.addEventListener("click", e => {
  const g = e.target.closest("[data-hgo]"); if(!g) return;
  e.preventDefault(); helpGo(g.dataset.hgo);
});
const RESET_BOT = "https://t.me/Dripclient_resetbot";   /* ‼️ 𝐃ʀɪᴩᴄʟɪᴇɴᴛ 𝐊ᴇʏ 𝐑ᴇꜱᴇᴛ 𝐁ᴏᴛ ‼️ */
function helpHTML(){
  const B = esc(brandName()), wa = CHAT_URL, upd = "29 November 2026";
  const q = (t, a) => `<details><summary>${t}</summary>${a}</details>`;
  return `<div class="hlp">
  <h2 class="pgh">Pusat Bantuan</h2>
  <p class="mut">Jawaban cepat seputar pembelian, key, garansi, dan privasi. Terakhir diperbarui ${upd}.</p>
  <div class="pgcard"><a href="${wa}" style="text-decoration:none;color:var(--text)"><b>Chat Admin</b><small>Komplain, klaim garansi, bantuan pesanan</small></a></div>
  <div class="pgcard"><a href="${RESET_BOT}" target="_blank" rel="noopener" style="text-decoration:none;color:var(--text)"><b>Reset Key</b><small>Bot reset (produk tertentu)</small></a></div>
  <div class="pills2" role="group" style="margin-top:14px">${[["faq","FAQ"],["syarat","Syarat &amp; Ketentuan"],["garansi","Garansi"],["privasi","Privasi"]].map(([k,l]) => `<button type="button" data-hgo="${k}" aria-pressed="${PG.tab===k}">${l}</button>`).join("")}</div>

  <section id="help-faq" class="pgcard"><h3>FAQ</h3><p>Ketuk pertanyaan untuk melihat jawabannya.</p>
    <h4>Pembelian &amp; pembayaran</h4>
    ${q("Bagaimana cara membeli?", `<ol><li>Buka halaman utama, pilih produk, lalu tekan <b>Beli</b>.</li><li>Pilih paket dan jumlah (maksimal 10 per transaksi), lalu pilih metode pembayaran.</li><li>Tekan <b>Beli Sekarang</b>, cek ringkasan, lalu konfirmasi pesanan.</li><li>Setelah pembayaran terkonfirmasi, pesananmu diproses otomatis.</li></ol>`)}
    ${q("Metode pembayaran apa saja yang tersedia?", `<p><b>QRIS</b> (bisa dibayar dari e-wallet atau m-banking yang mendukung QRIS) dan <b>Saldo</b> (untuk akun yang sudah login dan punya saldo). Proses QRIS paling lambat 1-3 menit.</p>`)}
    ${q("Sudah bayar, tapi pesanan belum masuk. Bagaimana?", `<p>Tunggu sampai 3 menit dan jangan menutup halaman. Jika lebih dari 10 menit belum ada, hubungi admin dan kirim <b>ID pesanan</b> (berawalan ALS-) beserta bukti pembayaran.</p>`)}
    ${q("Saya lupa menyimpan key / halaman tertutup.", `<p>Buka <b>Pesanan Saya</b> di halaman utama. Kalau masih belum ketemu, hubungi admin dengan ID pesananmu. Sebaiknya simpan key begitu muncul.</p>`)}
    ${q("Apakah harus daftar akun untuk membeli?", `<p>Tidak wajib. Akun dibutuhkan untuk membayar dengan saldo dan deposit.</p>`)}
    <h4>Produk &amp; pemakaian</h4>
    ${q("Key saya tidak bisa dipakai atau muncul error.", `<ul><li>Salin ulang key secara lengkap, tanpa spasi di awal atau akhir.</li><li>Pastikan versi aplikasi, perangkat, dan paket sesuai.</li></ul><p>Kalau masih gagal, ajukan klaim sesuai <a href="?halaman=garansi" data-help="garansi">Kebijakan Garansi</a>.</p>`)}
    ${q("Bagaimana cara reset key atau ganti perangkat?", `<p>Untuk produk yang mendukung, gunakan bot <a href="${RESET_BOT}" target="_blank" rel="noopener">Reset Key</a> di Telegram. Jika produkmu tidak didukung bot, tanyakan ke admin.</p>`)}
    ${q("Apakah akun game saya aman dari banned?", `<p>Kami <b>tidak dapat menjamin</b>. Penggunaan cheat atau mod dapat melanggar ketentuan game, dan semua risiko ada pada pengguna. Lihat <a href="?halaman=syarat" data-help="syarat">Syarat &amp; Ketentuan</a>.</p>`)}
    <p class="mut" style="margin-top:12px">Tidak ada yang cocok? <a href="${wa}">Tanya admin</a>.</p>
  </section>

  <section id="help-syarat" class="pgcard"><h3>Syarat &amp; Ketentuan</h3>
    <p>Dengan membeli atau membuat akun di ${B}, kamu dianggap telah membaca dan menyetujui ketentuan berikut.</p>
    <h4>1. Produk</h4><p>${B} menjual key lisensi digital untuk aplikasi, panel, dan mod game pihak ketiga. Produk berupa barang digital, dikirim otomatis setelah pembayaran terkonfirmasi. Tidak ada pengiriman fisik.</p>
    <h4>2. Risiko penggunaan</h4><p>Penggunaan cheat atau mod dapat melanggar ketentuan penyedia game dan berisiko membuat akun dibatasi atau diblokir. Pembeli memakai produk atas kemauan dan risiko sendiri. ${B} tidak menjamin akun bebas dari sanksi dan tidak bertanggung jawab atas kehilangan akun, item, atau progres game.</p>
    <h4>3. Pemesanan dan pembayaran</h4><ul><li>Harga yang berlaku adalah harga yang tampil saat pesanan dibuat. Harga dan promo dapat berubah sewaktu-waktu.</li><li>Pembeli wajib memastikan paket, durasi, dan perangkat sesuai sebelum membayar.</li><li>Maksimal 10 item per transaksi.</li></ul>
    <h4>4. Pengiriman key</h4><p>Key tampil di halaman setelah pembayaran terkonfirmasi. Key juga bisa diambil lewat Pesanan Saya atau dengan ID pesanan melalui admin.</p>
    <h4>5. Penggunaan yang dilarang</h4><ul><li>Membagikan, menjual ulang, atau menyebarkan key tanpa izin (kecuali reseller resmi).</li><li>Menyalahgunakan sistem: bot, eksploitasi celah, transaksi palsu, atau chargeback curang.</li><li>Menyerang atau mengganggu layanan dan pengguna lain.</li></ul><p>Pelanggaran dapat berakibat key dinonaktifkan, akun ditangguhkan, dan saldo ditahan tanpa penggantian.</p>
    <h4>6. Akun dan saldo</h4><p>Kamu bertanggung jawab menjaga kerahasiaan password akunmu. Saldo hanya dapat dipakai untuk pembelian di ${B} dan tidak dapat diuangkan, kecuali ditentukan lain oleh admin.</p>
    <h4>7. Perubahan layanan</h4><p>Kami dapat mengubah, menunda, atau menghentikan produk atau fitur sewaktu-waktu. Ketentuan ini dapat diperbarui, dan versi terbaru selalu ada di halaman ini.</p>
  </section>

  <section id="help-garansi" class="pgcard"><h3>Kebijakan Garansi</h3>
    <p>Garansi berlaku untuk kendala dari sisi key atau layanan kami, bukan untuk risiko penggunaan.</p>
    <div class="sum"><b>Ringkasnya:</b> key yang gagal terbit atau tidak dapat diaktifkan karena kesalahan dari kami akan <b>diganti atau dikembalikan dananya</b>, bila klaim diajukan maksimal <b>24 jam</b> setelah pembelian.</div>
    <h4>Yang dijamin</h4><ul><li><b>Key tidak terbit.</b> Pembayaran sudah masuk tetapi key tidak diterima.</li><li><b>Key tidak valid sejak awal.</b> Key ditolak saat pertama kali diaktifkan padahal sudah dimasukkan dengan benar.</li><li><b>Stok habis setelah pembayaran.</b> Kamu bisa memilih key pengganti atau pengembalian dana.</li><li><b>Pembayaran ganda.</b> Dikembalikan atau dijadikan saldo.</li></ul>
    <h4>Yang tidak termasuk garansi</h4><ul><li>Akun game terkena banned, dibatasi, atau kehilangan item dan progres.</li><li>Salah memilih produk, paket, durasi, atau perangkat.</li><li>Key yang sudah aktif dan terpakai, atau dibagikan ke pihak lain.</li><li>Kendala akibat perangkat, versi aplikasi, jaringan, atau pembaruan game, selama key sendiri berfungsi.</li><li>Penyalahgunaan yang melanggar <a href="?halaman=syarat" data-help="syarat">Syarat &amp; Ketentuan</a>.</li><li>Perubahan pikiran setelah key diterima.</li></ul>
    <h4>Cara mengajukan klaim</h4><ol><li>Hubungi admin lewat <a href="${wa}">Chat</a>.</li><li>Sertakan <b>ID pesanan</b>, nama produk dan paket, bukti pembayaran, serta screenshot atau video kendala.</li><li>Admin memeriksa klaim. Jika disetujui, penggantian key atau pengembalian dana diproses setelah verifikasi.</li></ol>
    <p>Klaim yang diajukan setelah jangka waktu di atas, atau tanpa data pendukung, dapat ditolak.</p>
  </section>

  <section id="help-privasi" class="pgcard"><h3>Kebijakan Privasi</h3>
    <p>Data apa yang kami simpan dan untuk apa.</p>
    <h4>Data yang kami kumpulkan</h4><ul><li>Nama dan data kontak yang kamu isi saat membeli.</li><li>Email dan akun Google jika kamu login, beserta saldo dan riwayat transaksi.</li><li>Data pesanan: produk, jumlah, nominal, status pembayaran, dan key yang diterbitkan.</li><li>Data teknis dasar untuk keamanan dan pencegahan penyalahgunaan.</li></ul>
    <h4>Untuk apa data dipakai</h4><ul><li>Memproses pesanan dan mengirim key.</li><li>Memberikan bantuan, memeriksa klaim garansi, dan mencegah penipuan.</li></ul>
    <h4>Dibagikan ke siapa</h4><p>Kami tidak menjual data pribadi. Data hanya diteruskan seperlunya ke penyedia layanan yang membantu operasional (misalnya penyedia pembayaran QRIS), serta ke pihak berwenang jika diwajibkan hukum.</p>
    <h4>Penyimpanan dan hak kamu</h4><p>Data disimpan selama diperlukan untuk operasional, pembukuan, dan penanganan klaim. Kamu dapat meminta koreksi atau penghapusan data akun dengan menghubungi admin.</p>
  </section>
  <p class="mut" style="text-align:center;margin:18px 0"><a href="${wa}">Masih butuh bantuan? Hubungi admin</a></p>
  </div>`;
}
/* ---------- riwayat pesanan dari server (tabel store_orders, dibatasi RLS ke pemilik akun).
   Digabung dengan catatan lokal supaya pesanan dari bot Telegram / perangkat lain ikut tampil di web. ---------- */
const ORS = {t: 0, busy: false};
async function ordPersist(id){
  if(!USER) return false;
  const o = lsGet("alstore_orders", []).find(x => x.id === id);
  if(!o || o.drip || o.reseller) return false;
  try{
    const s = await ppSession(); if(!s) return false;
    const r = await fetch(CONFIG.supabaseUrl + "/functions/v1/order-sync", {method:"POST",headers:{"Content-Type":"application/json",apikey:CONFIG.supabaseKey,Authorization:"Bearer "+s.session.access_token},body:JSON.stringify({action:"save",order:{id:o.id,pid:o.pid||"",name:o.name,pkg:o.pkg,qty:o.qty,total:o.total,method:o.method,buyer:o.buyer||"",phone:o.phone||"",ts:o.ts}})});
    const j = await r.json().catch(()=>({}));
    if(!r.ok) throw new Error(j.error || "Riwayat gagal disimpan ke akun.");
    ORS.t = 0; return true;
  }catch(e){ console.warn("Simpan riwayat akun:",e&&e.message||e); return false; }
}
async function ordSync(force){
  if(!USER || ORS.busy || (!force && Date.now() - ORS.t < 15000)) return;
  ORS.busy = true;
  try{
    const s = await ppSession(); if(!s) return;
    const r = await s.sb.from("store_orders").select("id,product_id,product_name,package_label,qty,unit_price,total,method,status,keys,created_at,drip_sku,payment_id,paid_at").eq("user_id", s.session.user.id).order("created_at", {ascending: false}).limit(100);
    if(r.error || !Array.isArray(r.data)) return;
    const l = lsGet("alstore_orders", []), idx = {};
    l.forEach(o => { idx[o.id] = o; if(o.srv && o.srv.id) idx[o.srv.id] = o; });
    let changed = false;
    const serverIds = new Set(r.data.map(v => v.id));
    r.data.forEach(v => {
      const st = v.status === "done" || v.status === "fail" ? v.status : "pending";
      const keys = (Array.isArray(v.keys) ? v.keys : []).filter(k => typeof k === "string" && k);
      const isDrip = !!v.drip_sku || String(v.product_id||"").startsWith("d-") || String(v.product_id||"").startsWith("al-reseller-");
      const o = idx[v.id];
      if(!o){
        l.push({id:v.id,pid:v.product_id||"",name:v.product_name,pkg:v.package_label,qty:v.qty,total:v.total,method:v.method,ts:Date.parse(v.created_at)||Date.now(),status:st,keys,key:keys[0]||"",drip:isDrip,ext:true,remote:true});
        changed = true;
      } else {
        if(o.remote || o.ext || o.srv || o.drip){
          if(o.status !== st){o.status=st;changed=true;}
          if(st==="done" && keys.length && keysOf(o).join("|")!==keys.join("|")){o.keys=keys;o.key=keys[0];changed=true;}
        }
        if(!o.remote){o.remote=true;changed=true;}
        if(!o.drip && isDrip){o.drip=true;changed=true;}
      }
    });
    // Migrasikan pesanan pending lama dari localStorage perangkat ini ke akun, satu kali saat riwayat dibuka.
    for(const old of l.slice(0,100)){
      if(old.status==="pending" && !old.drip && !old.reseller && !serverIds.has(old.id)){
        const ok = await ordPersist(old.id);
        if(ok) serverIds.add(old.id);
      }
    }
    if(changed){
      l.sort((a,b)=>(b.ts||0)-(a.ts||0));
      lsSet("alstore_orders",l.slice(0,100));
      if(PG.name==="orders"){const a=document.activeElement;if(!(a&&/^(INPUT|TEXTAREA)$/.test(a.tagName)))renderPage();}
    }
  }catch(e){console.warn("Sinkron riwayat:",e&&e.message||e);} finally{ORS.t=Date.now();ORS.busy=false;}
}
function renderPage(){
  const n = PG.name, body = $("pgBody");
  if(n === "help"){
    $("pgTitle").textContent = "Pusat Bantuan";
    body.innerHTML = helpHTML();
    const sec = document.getElementById("help-" + PG.tab);
    if(sec && !ROUTING && PG.tab !== "faq") setTimeout(() => helpGo(PG.tab, false), 250);
  } else if(n === "deposit"){
    $("pgTitle").textContent = "Isi Saldo";
    if(!DEP.method) DEP.method = CUR !== "IDR" ? "solana" : "qris";   /* mode USD: langsung Solana; selain itu QRIS */
    if(["bnb","eth","pol","btc"].includes(DEP.method) && !(window.CRY_ON && window.CRY_ON[DEP.method.toUpperCase()])) DEP.method = CUR !== "IDR" ? "solana" : "qris";
    const solM = DEP.method === "solana", cryM = ["bnb","eth","pol","btc"].includes(DEP.method), qrM = !solM && !cryM;
    const cryBtn = (m, ic, t) => window.CRY_ON && window.CRY_ON[m.toUpperCase()] ? `<button type="button" data-act="depm" data-m="${m}" aria-pressed="${DEP.method === m}">${ic}<span>${t}</span></button>` : "";
    body.innerHTML = `<div class="al-page-tabs" role="group">
        <button type="button" data-act="tab" data-t="a" aria-pressed="${PG.tab !== "b"}"><span>＋</span> Add Money</button>
        <button type="button" data-act="tab" data-t="b" aria-pressed="${PG.tab === "b"}"><span>◷</span> Deposit History <i>${(DEP.list || []).length}</i></button>
      </div>
      ${PG.tab === "b" ? `<section class="al-panel"><h2 class="al-panel-title">${IC.hist} Deposit History</h2><div id="depHist">${depHistHTML()}</div></section>` : `
      <div class="al-wallet-banner"><span class="al-wallet-icon">${IC.wallet}</span><div><b>Instant Wallet Top-Up</b><small>Saldo masuk otomatis setelah pembayaran terverifikasi</small></div><span class="al-verified">✓ AUTO VERIFIED</span></div>
      <div class="al-balance-card"><small>${dripSaldoOn() ? "SALDO DRIP" : "AVAILABLE BALANCE"}</small><strong id="depSaldo">${saldoTxt(getSaldo())}</strong></div>
      <section class="al-panel"><h2 class="al-panel-title">Enter Deposit Amount</h2><p class="mut">Pilih nominal isi saldo akun kamu</p>
        <div class="al-methods" role="group"><button type="button" data-act="depm" data-m="qris" aria-pressed="${qrM}"><img src="assets/image-6e3ce645.png" alt="QRIS"><span>QRIS / Rupiah</span></button><button type="button" data-act="depm" data-m="solana" aria-pressed="${solM}"><img src="assets/solana-logo.png" alt="Solana"><span>Solana · USD</span></button>${cryBtn("bnb", CRY_IC.BNB, "BNB · USD")}${cryBtn("eth", CRY_IC.ETH, "ETH · USD")}${cryBtn("pol", CRY_IC.POL, "POL · USD")}${cryBtn("btc", CRY_IC.BTC, "BTC · USD")}</div>
        ${solM ? `<div id="solDep"></div>` : cryM ? `<div id="cryDep"></div>` : `<label class="lb" for="depIn">Nominal deposit (Rupiah)</label>
        <input class="in" id="depIn" inputmode="numeric" autocomplete="off" placeholder="Rp 0" value="${PG.dep ? rp(PG.dep) : ""}">
        <div class="qgrid">${DEPOSIT.quick.map(v => `<button type="button" data-act="quick" data-v="${v}">${rp(v)}</button>`).join("")}</div>
        ${DEPOSIT.bonusText ? `<div class="bonus">${IC.gift}<span>${esc(DEPOSIT.bonusText)}</span></div>` : ""}
        <p class="mut">Minimal ${rp(depositMinQris())} • Maksimal ${rp(DEPOSIT.max)}</p>
        <div class="err" id="depErr" role="alert"></div>
        <button type="button" class="cta" data-act="deposit">${IC.wallet}Bayar pakai QRIS</button>
        <p class="mut" style="margin-top:10px">Scan QRIS, saldo bertambah otomatis setelah pembayaran terdeteksi.</p>
        ${DEP.cur ? depQrCard() : ""}`}</section>`}`;
    if(cryM){ if(window.cryDepRender) window.cryDepRender(DEP.method.toUpperCase()); else { const cd = $("cryDep"); if(cd) cd.innerHTML = `<div class="pgcard"><p class="empty" style="text-align:center">Memuat…</p></div>`; } }   /* UI BNB/BTC ada di crypto.js */
    else if(solM){ if(window.solDepRender) window.solDepRender(); else { const sd = $("solDep"); if(sd) sd.innerHTML = `<div class="pgcard"><p class="empty" style="text-align:center">Memuat…</p></div>`; } }   /* UI Solana ada di solana.js */
    else if(DEP.cur) depStartPoll();
    depLoad();
  } else if(n === "orders"){
    $("pgTitle").textContent = "Pesanan Saya";
    ordSync();
    const all = lsGet("alstore_orders", []);
    const cnt = {all:all.length, done:all.filter(o => o.status==="done").length, pending:all.filter(o => o.status==="pending").length, fail:all.filter(o => o.status==="fail").length};
    let h = `<h2 class="pgh">Pesanan Saya</h2><p class="mut">${PG.tab==="a" ? all.length + " order tercatat di perangkat ini" : "Cek status pesanan dengan ID"}</p>
      <div class="seg2" role="group"><button type="button" data-act="tab" data-t="a" aria-pressed="${PG.tab==="a"}">${IC.hist}Riwayat</button><button type="button" data-act="tab" data-t="b" aria-pressed="${PG.tab==="b"}">${IC.track}Lacak Pesanan</button></div>`;
    if(PG.tab === "a"){
      h += `<div class="pills2">${[["all","Semua"],["done","Selesai"],["pending","Pending"],["fail","Gagal"]].map(([k,l]) => `<button type="button" data-act="filter" data-f="${k}" aria-pressed="${PG.filter===k}">${l} <i>${cnt[k]}</i></button>`).join("")}</div>`;
      const list = all.filter(o => PG.filter === "all" || o.status === PG.filter);
      h += list.length ? list.map(orderCard).join("") : `<p class="empty" style="text-align:center">Belum ada pesanan.</p>`;
    } else {
      h += `<div class="pgcard"><label class="lb" for="trkIn">ID pesanan</label><div class="inrow"><input class="in" id="trkIn" placeholder="Contoh: ALS-1700000000000" autocomplete="off"><button type="button" class="btn" data-act="track">Lacak</button></div>
        <p class="mut">ID pesanan ada di tab Riwayat dan di pesan yang kamu kirim ke admin. Jangan bagikan ID ke sembarang orang.</p></div><div id="trkOut"></div>`;
    }
    body.innerHTML = h;
  } else if(n === "order"){
    renderOrderPage(body);
  } else if(n === "admin"){
    renderAdminPage(body);
  } else if(n === "adminguide"){
    renderGA();
  } else if(n === "adminsaldo"){
    renderAS();
  } else if(n === "admindrip"){
    renderDRP();
  } else if(n === "adminreseller"){
    renderResellerAdmin();
  } else if(n === "adminresellerprice"){
    renderRM();
  } else if(n === "adminpromo"){
    renderPromoAdmin();
  } else if(n === "adminbanner"){
    renderBN();
  } else if(n === "adminticker"){
    renderTKE();
  } else if(n === "adminplat"){
    renderPLE();
  } else if(n === "admintesti"){
    renderTSA();
  } else if(n === "adminppc"){
    renderPPC();
  } else if(n === "adminlb"){
    renderLBE();
  } else if(n === "guide"){
    renderGuidePage(body);
  } else if(n === "account"){
    renderAccountPage(body);
  } else if(n === "keys"){
    renderKeysPage(body);
  } else if(n === "ppob"){
    $("pgTitle").textContent = "PPOB";
    if(!PG.cat) PG.cat = PP_CATS[0].id;
    if(!PPX.loading && Date.now() - PPX.t > 20000) ppLoadMine();
    const head = `<h2 class="pgh">PPOB</h2><p class="mut">Top up, game, pulsa &amp; paket data. Diproses otomatis dari saldo PPOB kamu.</p>
      <div class="pgcard row2"><div><small>Saldo PPOB</small><div class="big" id="ppSaldo">${ppSaldoText()}</div></div><button type="button" class="ghost" data-act="ppdep" style="width:auto;margin:0;padding:8px 14px">Isi saldo</button></div>${seg("Beli", "Riwayat")}`;
    if(PG.tab === "b"){
      body.innerHTML = head + `<div class="pgcard"><h4 class="ph">${IC.hist}Riwayat PPOB</h4><div id="ppHist">${ppHistHTML()}</div></div>`;
    } else {
      const cat = PP_CATS.find(c => c.id === PG.cat) || PP_CATS[0];
      const brands = [...new Set(PPD.list.filter(x => x.cat === cat.id).map(x => x.brand))].sort();
      const sel = PPD.list.find(x => x.id === PG.sel && x.cat === cat.id);
      body.innerHTML = head
        + (PPD.demo && isAdmin() ? `<div class="pgcard"><p class="mut">Mode contoh (hanya admin yang melihat ini). Isi <b>PP_API.url</b> di kode agar produk diambil dari penyedia API.</p></div>` : "")
        + `<div class="pills">${PP_CATS.map(c => `<button type="button" class="pill" data-act="ppcat" data-id="${c.id}" aria-pressed="${c.id === cat.id}">${esc(c.name)}</button>`).join("")}</div>`
        + (brands.length > 1 ? `<div class="pills"><button type="button" class="pill" data-act="ppbrand" data-b="" aria-pressed="${!PG.brand}">Semua</button>${brands.map(b => `<button type="button" class="pill" data-act="ppbrand" data-b="${esc(b)}" aria-pressed="${PG.brand === b}">${esc(b)}</button>`).join("")}</div>` : "")
        + (sel ? `<div class="pgcard" id="ppForm"><h4 class="ph">${IC.bolt}${esc(sel.name)}</h4><p class="mut" style="margin:0 0 10px">${esc(sel.brand)} · <b>${rp(sel.price)}</b></p>
            <label class="lb" for="ppNo">${esc(cat.ph)}</label><input class="in" id="ppNo" inputmode="numeric" autocomplete="off" placeholder="${esc(cat.ph)}" value="${esc(PG.ppno || "")}">
            ${cat.zone || sel.z ? `<label class="lb" for="ppZone" style="margin-top:10px;display:block">Zone / Server ID${sel.z ? "" : " (jika ada)"}</label><input class="in" id="ppZone" inputmode="numeric" autocomplete="off" placeholder="mis. 2001" value="${esc(PG.ppzone || "")}">` : ""}
            <div class="err" id="ppErr" role="alert"></div>
            <button type="button" class="cta" data-act="ppob">${IC.bolt}Beli sekarang</button></div>` : "")
        + `<input class="in" id="ppQ" type="search" placeholder="Cari produk…" autocomplete="off" value="${esc(PG.q || "")}" style="margin-bottom:10px">`
        + `<div id="ppList">${ppListHTML()}</div>`;
      if(!PPD.loaded && !PPD.loading && !PPD.err) ppLoad();
    }
  } else if(n === "like"){
    $("pgTitle").textContent = "Auto Like Free Fire";
    body.innerHTML = `<h2 class="pgh">Auto Like Free Fire</h2><p class="mut">Cek ID pemain dan pantau pengiriman like harian pesananmu lewat admin.</p>
      ${seg("Cek ID Pemain", "Status &amp; Riwayat")}
      <div class="pgcard"><label class="lb" for="uidIn">UID Free Fire</label><input class="in" id="uidIn" inputmode="numeric" placeholder="mis. 1234567890" autocomplete="off">
      <div class="err" id="uidErr" role="alert"></div>
      <button type="button" class="cta" data-act="like">${PG.tab==="a" ? "Cek ID lewat admin" : "Cek status lewat admin"}</button></div>`;
  } else if(n === "lb"){
    $("pgTitle").textContent = "Leaderboard";
    const cfg = lbCfg(), t = Array.isArray(LB_LIVE) ? LB_LIVE : cfg.top, last = cfg.last, now = new Date();
    lbRefresh();
    const mon = now.toLocaleString("id-ID", {month:"long", year:"numeric"});
    const pm = new Date(now.getFullYear(), now.getMonth() - 1, 1).toLocaleString("id-ID", {month:"long", year:"numeric"});
    const row = (u, i, bar) => `<div class="lbrow"><span class="rk">${i}</span><span class="av">${esc((u.name || "?")[0].toUpperCase())}</span><div class="who2"><b>@${esc(u.name)}</b><small>${esc(u.orders)} order</small></div><b class="tot">${lbTot(u.total)}</b></div>`;
    const pod = i => t[i] ? `<div class="pod p${i+1}"><span class="av">${esc((t[i].name || "?")[0].toUpperCase())}</span><b>@${esc(t[i].name)}</b><small>${esc(t[i].orders)} order</small><small>Total belanja</small><b class="tot">${lbTot(t[i].total)}</b></div>` : "";
    body.innerHTML = `<div class="lbhero"><span class="lbic">${IC.trophy}</span><h2 class="pgh" style="text-align:center">Rebut Top 3 Bulan Ini!</h2><p class="mut" style="text-align:center">${esc(mon)}</p>
      ${cfg.prizes.some(Boolean) ? "" : `<div class="bonusb">${IC.gift}<span>Top 1 – 3 mendapat bonus saldo dari toko</span></div>`}
      <small class="mut" style="display:block;text-align:center;margin-top:14px">Leaderboard reset dalam</small>
      <div class="cd"><div><b id="cdD">00</b><small>Hari</small></div><div><b id="cdH">00</b><small>Jam</small></div><div><b id="cdM">00</b><small>Menit</small></div><div><b id="cdS">00</b><small>Detik</small></div></div></div>
      ${cfg.prizes.some(Boolean) ? `<div class="pgcard" style="margin-top:14px"><h4 class="ph">${IC.gift}Hadiah Juara</h4>${cfg.prizes.map((z, i) => z ? `<div class="lbrow"><span class="rk">${i + 1}</span><div class="who2"><b>Juara ${i + 1}</b><small>${lbPrize(z)}</small></div></div>` : "").join("")}</div>` : ""}
      ${t.length ? `<div class="podium">${pod(1)}${pod(0)}${pod(2)}</div>
        ${t.length > 3 ? `<div class="pgcard"><h4 class="ph">Di luar zona bonus</h4>${t.slice(3).map((u,i) => row(u, i + 4)).join("")}</div>` : ""}` : `<div class="pgcard"><p class="empty" style="text-align:center">Belum ada data peringkat bulan ini.</p></div>`}
      <button type="button" class="cta" data-act="home">${IC.bolt}Belanja Sekarang &amp; Naik Peringkat</button>
      ${last.length ? `<div class="pgcard" style="margin-top:14px"><h4 class="ph">${IC.crown}Juara Bulan Lalu <small class="mut">${esc(pm)}</small></h4>${last.map((u,i) => row(u, i + 1)).join("")}</div>` : ""}
      <p class="mut" style="text-align:center;margin-top:16px">Peringkat dihitung dari total belanja sukses. Reset otomatis setiap tanggal ${cfg.day} pukul ${cfg.time.replace(":", ".")} ${LBZ[cfg.tz]}.</p>
      <div class="live" role="status"><i aria-hidden="true"></i><span>Live · diperbarui otomatis</span></div>`;
    const tick = () => {
      if(!$("cdD")){ clearInterval(cdTimer); return; }
      lbRefresh();
      const nx = lbNext(cfg);
      let s = Math.max(0, Math.floor((nx - Date.now()) / 1000));
      const d = Math.floor(s / 86400); s %= 86400; const h = Math.floor(s / 3600); s %= 3600;
      const p2 = v => String(v).padStart(2, "0");
      $("cdD").textContent = p2(d); $("cdH").textContent = p2(h); $("cdM").textContent = p2(Math.floor(s / 60)); $("cdS").textContent = p2(s % 60);
    };
    tick(); cdTimer = setInterval(tick, 1000);
  }
}
/* ---------- halaman pesanan: demo QRIS -> sukses ---------- */
const PAY_MIN = 15;
function fakeQR(seed){
  const N = 29; let x = 0; for(const ch of String(seed)) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
  const inFinder = (r, c) => (r < 8 && c < 8) || (r < 8 && c >= N - 8) || (r >= N - 8 && c < 8);
  const finder = (r, c) => { const rr = r % (N - 7 > r ? 99 : 1); return 0; };
  let d = "";
  const box = (r0, c0) => { for(let r = 0; r < 7; r++) for(let c = 0; c < 7; c++){ const edge = r === 0 || r === 6 || c === 0 || c === 6, core = r >= 2 && r <= 4 && c >= 2 && c <= 4; if(edge || core) d += `M${c0 + c} ${r0 + r}h1v1h-1z`; } };
  box(0, 0); box(0, N - 7); box(N - 7, 0);
  for(let r = 0; r < N; r++) for(let c = 0; c < N; c++){ if(inFinder(r, c)) continue; if(rnd() > .52) d += `M${c} ${r}h1v1h-1z`; }
  return `<svg viewBox="-2 -2 ${N + 4} ${N + 4}" width="220" height="220" role="img" aria-label="QRIS demo"><rect x="-2" y="-2" width="${N + 4}" height="${N + 4}" rx="2" fill="#fff"/><path d="${d}" fill="#07040f"/></svg>`;
}
function stepper(st){
  const steps = [["Pesan", "ok"], [st === "done" ? "Dibayar" : st === "fail" ? "Gagal" : "Menunggu", st === "pending" ? "on" : st === "fail" ? "bad" : "ok"], ["Sukses", st === "done" ? "ok" : "off"]];
  return `<div class="stp">${steps.map(([l, c], k) => `<div class="stp-i ${c}"><i>${c === "ok" ? "✓" : c === "bad" ? "✕" : k + 1}</i><span>${l}</span></div>`).join('<b class="stp-l"></b>')}</div>`;
}
/* ---------- QRIS pesanan asli (Mutasiku) ---------- */
const OQ = {busy: false, err: "", timer: 0};
function oqStop(){ clearInterval(OQ.timer); OQ.timer = 0; }
async function oqCreate(id){
  if(OQ.busy) return;
  const l = lsGet("alstore_orders", []), o = l.find(x => x.id === id); if(!o || o.status !== "pending" || o.pay) return;
  OQ.busy = true; OQ.err = "";
  try{
    const j = await agpCall({action: "create_order_qris", ref: o.id, amount: o.total});
    if(j.status === "paid"){setOrderStatus(id,"done");if(PG.name==="order"&&PG.oid===id)renderPage();flash("Pembayaran sudah diterima.");return;}
    if(j.status === "expired" || j.status === "cancel"){setOrderStatus(id,"fail");if(PG.name==="order"&&PG.oid===id)renderPage();return;}
    const l2 = lsGet("alstore_orders", []), o2 = l2.find(x => x.id === id);
    if(o2){ o2.pay = {id: j.id, qr_string: j.qr_string, qr_image: j.qr_image || "", checkout_url: j.checkout_url || "", exp: j.expiry_time ? Date.parse(String(j.expiry_time).replace(" ", "T") + "+07:00") || 0 : 0}; lsSet("alstore_orders", l2); }
  }catch(e){ OQ.err = (e && e.message) || "Gagal membuat QRIS."; }
  OQ.busy = false;
  if(PG.name === "order" && PG.oid === id) renderPage();
}
async function oqCheck(id, manual){
  const o = lsGet("alstore_orders", []).find(x => x.id === id); if(!o || !o.pay || o.status !== "pending") return;
  try{
    const j = await agpCall({action: "check_order", id: o.pay.id});
    if(j.status === "paid"){ oqStop(); setOrderStatus(id, "done"); clearGuestLock(); if(PG.name === "order" && PG.oid === id) renderPage(); flash("Pembayaran berhasil."); return; }
    if(j.status === "expired" || j.status === "cancel"){ oqStop(); setOrderStatus(id, "fail"); if(PG.name === "order" && PG.oid === id) renderPage(); return; }
    if(manual) flash("Belum ada pembayaran masuk.");
  }catch(e){ if(manual) flash((e && e.message) || "Gagal cek status."); }
}
function oqStart(id){
  oqStop();
  const o = lsGet("alstore_orders", []).find(x => x.id === id); if(!o) return;
  if(!o.pay){ if(!OQ.err) oqCreate(id); return; }
  qrFill("ordQr", o.pay.qr_string, o.pay.qr_image);
  let n = 0; OQ.timer = setInterval(() => { if(PG.name !== "order" || PG.oid !== id || !$("ordQr")){ oqStop(); return; } if(++n % 2 === 0 && !document.hidden) oqCheck(id, false); }, 2500);
}
/* ---------- Pesanan produk Drip: dibuat & diproses di server (Edge Function "checkout").
   Harga dicek ulang dari katalog, pembayaran QRIS Mutasiku / saldo, lalu key ASLI dibeli dari Drip. ---------- */
const DO = {busy: {}, err: {}, timer: 0};
const saldoReload = () => isAdmin() ? dripBalLoad(true) : ppLoadMine();   /* admin bayar dari saldo Drip */
async function coCall(body){
  const s = await ppSession();
  const tok = s ? s.session.access_token : CONFIG.supabaseKey;
  const r = await fetch(CONFIG.supabaseUrl + "/functions/v1/checkout", {method: "POST", headers: {"Content-Type": "application/json", apikey: CONFIG.supabaseKey, Authorization: "Bearer " + tok}, body: JSON.stringify(body)});
  let j = {}; try{ j = await r.json(); }catch(_){}
  if(!r.ok){ const e = new Error(j.error || "Gagal memproses. Coba lagi."); e.status = r.status; throw e; }
  return j;
}
function doApply(id, v){
  const l = lsGet("alstore_orders", []), o = l.find(x => x.id === id); if(!o || !v) return null;
  o.srv = {id: v.id, token: v.token};
  o.reseller = !!v.reseller || v.pid === "al-reseller-basic";
  o.total = Number(v.total ?? o.total); o.promoCode = v.promo_code || o.promoCode || ""; o.promoDiscount = Number(v.discount_amount ?? o.promoDiscount ?? 0);
  o.sv = {paid: !!v.paid, qr_image: v.qr_image || "", checkout_url: v.checkout_url || "", exp: v.expires ? Date.parse(v.expires) || 0 : 0, waitBalance: !!v.waitBalance, needAdmin: !!v.needAdmin, refunded: !!v.refunded};
  if(v.status === "done"){ o.status = "done"; o.keys = (v.keys || []).filter(k => typeof k === "string" && k); o.key = o.keys[0] || ""; }
  else if(v.status === "fail") o.status = "fail";
  lsSet("alstore_orders", l); return o;
}
const doRerender = id => { if(PG.name === "order" && PG.oid === id) renderPage(); };
async function doCreate(id){
  const o = lsGet("alstore_orders", []).find(x => x.id === id);
  if(!o || o.srv || o.status !== "pending" || DO.busy[id]) return;
  DO.busy[id] = 1; DO.err[id] = "";
  try{
    const request = {action: o.reseller ? "reseller_create" : "create", sku: o.sku, qty: o.qty, method: o.method, ref: o.ref, expect: o.baseTotal || o.total, expect_currency: "IDR", promo_code: o.promoCode || "", buyer: o.buyer || ""};
    let j;
    try { j = await coCall(request); }
    catch(e) {
      /* Harga katalog bisa berubah setelah halaman dibuka. Ambil katalog tanpa cache,
         samakan total lokal dengan harga server terbaru, lalu ulangi satu kali sebelum
         menyatakan pesanan gagal. Pemeriksaan harga server tetap aktif. */
      if(!o.reseller && e && e.status === 409 && /Harga produk baru saja berubah/i.test(e.message || "")) {
        if(isAdmin()) await dripCostLoad(); else await dripLoad(true);
        const freshProduct = DB.products.find(p => p.drip && p.packages.some(k => k[2] === o.sku));
        const freshPackage = freshProduct && freshProduct.packages.find(k => k[2] === o.sku);
        const freshUnit = freshPackage ? Math.round(Number(freshPackage[1])) : 0;
        if(Number.isSafeInteger(freshUnit) && freshUnit > 0) {
          const freshBase = freshUnit * o.qty;
          if(freshBase !== Number(o.baseTotal || o.total)) {
            o.baseTotal = freshBase;
            const freshDiscount = Math.min(Number(o.promoDiscount) || 0, Math.max(0, freshBase - 1));
            o.total = Math.max(1, freshBase - freshDiscount);
            request.expect = freshBase;
            const saved = lsGet("alstore_orders", []);
            const pos = saved.findIndex(x => x.id === id);
            if(pos >= 0) { saved[pos] = o; lsSet("alstore_orders", saved); }
            j = await coCall(request);
          } else throw e;
        } else throw e;
      } else throw e;
    }
    const o2 = doApply(id, j.order);
    if(o.method === "Saldo") saldoReload();
    if(o2 && o2.status === "done"){ clearGuestLock(); if(o2.reseller) ppLoadMine(); flash(o2.reseller ? "Reseller Basic aktif. Akun kamu sudah menjadi reseller." : "Pembelian berhasil. Key sudah siap."); }
  }catch(e){
    DO.err[id] = (e && e.message) || "Gagal membuat pesanan.";
    /* error pasti (input/harga/stok/saldo): pesanan ditutup. Error jaringan: boleh dicoba lagi dengan ref yang sama (aman, tidak dobel). */
    if(e && [400, 401, 402, 404, 409].includes(e.status)){ const l = lsGet("alstore_orders", []), x = l.find(y => y.id === id); if(x){ x.status = "fail"; x.err = DO.err[id]; lsSet("alstore_orders", l); } clearGuestLock(); }
  }
  DO.busy[id] = 0; doRerender(id);
}
async function doCheck(id, manual){
  const o = lsGet("alstore_orders", []).find(x => x.id === id); if(!o || !o.srv || o.status !== "pending" || DO.busy[id]) return;
  DO.busy[id] = 1;
  try{
    const before = JSON.stringify([o.status, o.sv]);
    const o2 = doApply(id, (await coCall({action: "status", id: o.srv.id, token: o.srv.token})).order);
    if(o2 && o2.status === "done"){ clearGuestLock(); if(o2.method === "Saldo") saldoReload(); if(o2.reseller) ppLoadMine(); flash(o2.reseller ? "Reseller Basic aktif." : "Key sudah siap."); }
    if(o2 && o2.status === "fail" && o2.method === "Saldo") saldoReload();
    if(o2 && JSON.stringify([o2.status, o2.sv]) !== before){ DO.busy[id] = 0; doRerender(id); return; }
    if(manual) flash(o2 && o2.sv && o2.sv.paid ? "Pembayaran diterima, key sedang diambil." : "Belum ada pembayaran masuk.");
  }catch(e){ if(manual) flash((e && e.message) || "Gagal cek status."); }
  DO.busy[id] = 0;
}
async function doCancel(id){
  const o = lsGet("alstore_orders", []).find(x => x.id === id); if(!o) return;
  if(!o.srv){ setOrderStatus(id, "fail"); clearGuestLock(); doRerender(id); return; }
  try{ doApply(id, (await coCall({action: "cancel", id: o.srv.id, token: o.srv.token})).order); clearGuestLock(); }
  catch(e){ flash((e && e.message) || "Pesanan tidak bisa dibatalkan."); await doCheck(id, false); }
  doRerender(id);
}
function doStop(){ clearInterval(DO.timer); DO.timer = 0; }
function doStart(id){
  doStop();
  DO.timer = setInterval(() => { if(PG.name !== "order" || PG.oid !== id){ doStop(); return; } if(!document.hidden) doCheck(id, false); }, 4000);
}
function renderDripPending(body, o){
  const sv = o.sv || {}, err = DO.err[o.id], cd = (d, t) => `<p class="mut" style="margin-top:4px">${t} <b id="payCd">--:--</b></p>`;
  $("pgTitle").textContent = "Pembayaran";
  let h = stepper("pending"), card;
  if(!o.srv){
    card = `<div class="pgcard" style="text-align:center">${err ? `<p class="err">${esc(err)}</p>` : `<div class="pgspin" style="position:static;margin:8px auto"></div><p class="mut" style="margin-top:8px">${o.method === "Saldo" ? "Memproses pembelian…" : "Membuat QRIS…"}</p>`}</div>
      ${orderCard(o)}
      ${err ? `<button type="button" class="cta" data-act="doretry" style="width:100%;margin-top:12px">Coba lagi</button>` : ""}
      <button type="button" class="ghost out" data-act="cancel" style="margin-top:8px">Batalkan pesanan</button>`;
  } else if(!sv.paid && o.method === "QRIS"){
    card = `<div class="pgcard" style="text-align:center"><small>Scan QRIS untuk membayar</small>
      <div class="qrbox" id="ordQr" style="min-height:220px"><p class="mut">Memuat QR…</p></div>
      <div class="big" style="margin-top:10px">${rp(o.total)}</div>
      ${cd(sv.exp, "Bayar sebelum")}
      <p class="mut">Menunggu pembayaran…</p>
      ${sv.checkout_url ? `<a class="ghost" style="display:block;text-decoration:none;margin-top:8px;text-align:center" target="_blank" rel="noopener" href="${esc(sv.checkout_url)}">Buka halaman bayar</a>` : ""}</div>
      ${orderCard(o)}
      <button type="button" class="cta" data-act="pay" style="width:100%;margin-top:12px">Cek status pembayaran</button>
      <button type="button" class="ghost out" data-act="cancel" style="margin-top:8px">Batalkan pesanan</button>`;
  } else if(sv.needAdmin){
    card = `<div class="pgcard" style="text-align:center"><h2 class="pgh">Pembayaran diterima</h2><p class="mut">Key belum bisa diambil otomatis dan perlu dicek admin. Kirim ID pesanan ini ke admin.</p><a class="cta" style="text-decoration:none;display:block;margin-top:10px" href="${CHAT_URL}">Hubungi admin</a></div>${orderCard(o)}`;
  } else {
    card = `<div class="pgcard" style="text-align:center"><div class="pgspin" style="position:static;margin:8px auto"></div><h2 class="pgh" style="margin-top:8px">Pembayaran diterima</h2>
      <p class="mut">${sv.waitBalance ? "Stok key sedang diisi ulang. Key dikirim otomatis begitu tersedia. Halaman ini boleh ditutup, cek lagi lewat Riwayat Pesanan." : "Mengambil key dari server…"}</p></div>${orderCard(o)}
      <button type="button" class="ghost" data-act="pay" style="margin-top:12px">Cek status</button>`;
  }
  body.innerHTML = h + card;
  if(!o.srv && !err) doCreate(o.id);
  if(o.srv){
    doStart(o.id);
    if(!sv.paid && o.method === "QRIS"){
      qrFill("ordQr", "", sv.qr_image);
      const exp = sv.exp || (o.ts + 10 * 60000);
      const tick = () => { const el = $("payCd"); if(!el){ clearInterval(cdTimer); return; }
        const left = Math.max(0, exp - Date.now()); el.textContent = String(Math.floor(left / 60000)).padStart(2, "0") + ":" + String(Math.floor(left % 60000 / 1000)).padStart(2, "0");
        if(left <= 0){ clearInterval(cdTimer); setTimeout(() => doCheck(o.id, false), 3000); } };
      tick(); cdTimer = setInterval(tick, 1000);
    }
  }
}
let orderTick = 0;
function renderOrderPage(body){
  clearInterval(cdTimer); doStop();
  const all = lsGet("alstore_orders", []), o = all.find(x => x.id === PG.oid) || all[0];
  if(!o){ body.innerHTML = `<p class="empty" style="text-align:center">Pesanan tidak ditemukan.</p>`; return; }
  if(o.drip && o.status === "pending"){ renderDripPending(body, o); return; }
  const deadline = (o.pay && o.pay.exp) ? Math.min(o.ts + PAY_MIN * 60000, o.pay.exp) : o.ts + PAY_MIN * 60000; // QRIS Mutasiku berlaku ±10 menit
  if(o.status === "pending" && Date.now() > deadline){ o.status = "fail"; lsSet("alstore_orders", all); }
  $("pgTitle").textContent = o.status === "done" ? "Pembayaran Sukses" : "Pembayaran";
  if(PG.proc && o.status === "pending" && o.method === "Saldo"){ renderProc(body, o); return; }
  let h = stepper(o.status);
  if(o.status === "pending" && o.method === "Saldo"){
    h += `<div class="pgcard" style="text-align:center"><small>Bayar pakai saldo</small>
      <div class="big" style="margin-top:6px">${rp(o.total)}</div>
      <p class="mut" style="margin-top:4px">Saldo kamu ${cp(getSaldo())} · Sisa setelah bayar ${cp(Math.max(0, getSaldo() - o.total))}</p>
      <p class="mut" style="margin-top:4px">Konfirmasi sebelum <b id="payCd">--:--</b></p></div>
      ${orderCard(o)}
      <div class="swp" id="swp"><div class="swp-f" id="swpF"></div><div class="swp-t">Geser untuk konfirmasi</div><div class="swp-h" id="swpH">${IC.arrow}</div></div>
      <button type="button" class="ghost out" data-act="cancel" style="margin-top:12px">Batalkan pesanan</button>`;
  } else if(o.status === "pending"){
    const q = o.pay;
    h += `<div class="pgcard" style="text-align:center"><small>Scan QRIS untuk membayar</small>
      <div class="qrbox" id="ordQr" style="min-height:220px">${q ? '<p class="mut">Memuat QR…</p>' : (OQ.err ? `<p class="err">${esc(OQ.err)}</p>` : '<p class="mut">Membuat QRIS…</p>')}</div>
      <div class="big" style="margin-top:10px">${rp(o.total)}</div>
      <p class="mut" style="margin-top:4px">Bayar sebelum <b id="payCd">--:--</b></p>
      <p class="mut" id="ordSt">${q ? "Menunggu pembayaran…" : ""}</p>
      ${q && q.checkout_url ? `<a class="ghost" style="display:block;text-decoration:none;margin-top:8px;text-align:center" target="_blank" rel="noopener" href="${esc(q.checkout_url)}">Buka halaman bayar</a>` : ""}</div>
      ${orderCard(o)}
      ${OQ.err && !q ? `<button type="button" class="cta" data-act="oqretry" style="width:100%;margin-top:12px">Coba buat QRIS lagi</button>` : `<button type="button" class="cta" data-act="pay" style="width:100%;margin-top:12px">Cek status pembayaran</button>`}
      <button type="button" class="ghost out" data-act="cancel" style="margin-top:8px">Batalkan pesanan</button>`;
  } else if(o.status === "done"){
    h += `<div class="pgcard" style="text-align:center"><div style="font-size:44px;line-height:1;color:var(--ok)">✓</div><h2 class="pgh" style="margin-top:8px">Pembayaran sukses</h2><p class="mut">${o.reseller ? "Pembayaran sukses. Akun kamu sudah aktif sebagai Reseller Basic." : o.drip ? "Key kamu sudah siap. Salin dan simpan baik-baik." : "Pesananmu sedang diproses admin."}</p></div>
      ${orderCard(Object.assign({}, o, {__opt: {reveal: true, drop: true}}))}
      ${reviewBox(o)}
      <button type="button" class="cta" data-act="guide" style="margin-top:14px;background:#22c55e;color:#04210f">Panduan Pasang</button>
      <button type="button" class="ghost" data-act="hist" style="margin-top:8px">Lihat Riwayat Pesanan</button>
      <button type="button" class="ghost" data-act="home" style="margin-top:8px">Kembali ke Beranda</button>`;
  } else {
    h += `<div class="pgcard" style="text-align:center"><h2 class="pgh">Pesanan dibatalkan / kedaluwarsa</h2><p class="mut">${o.err ? esc(o.err) + " " : ""}${o.sv && o.sv.refunded ? "Saldo sudah dikembalikan. " : ""}Silakan buat pesanan baru.</p></div>${orderCard(o)}
      <button type="button" class="ghost" data-act="home" style="margin-top:12px">Kembali ke Beranda</button>`;
  }
  body.innerHTML = h;
  if(o.status === "pending" && o.method === "Saldo") initSwipe(o);
  if(o.status === "pending" && o.method !== "Saldo") oqStart(o.id);
  if(o.status === "pending"){
    const tick = () => { const el = $("payCd"); if(!el){ clearInterval(cdTimer); return; }
      const left = Math.max(0, deadline - Date.now()); el.textContent = String(Math.floor(left / 60000)).padStart(2, "0") + ":" + String(Math.floor(left % 60000 / 1000)).padStart(2, "0");
      if(left <= 0){ clearInterval(cdTimer); renderPage(); } };
    tick(); cdTimer = setInterval(tick, 1000);
  }
}
function genKey(){ const c = "abcdefghijklmnopqrstuvwxyz", part = () => Array.from({length:4}, () => c[Math.floor(Math.random() * c.length)]).join(""), pf = String(CONFIG.keyPrefix || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 4); return (pf || part()) + "-" + part() + "-" + part(); }
const keysOf = o => Array.isArray(o.keys) && o.keys.length ? o.keys : (o.key ? [o.key] : []);
const fmtDay = t => { try{ return new Date(t).toLocaleDateString("id-ID", {day:"2-digit", month:"short", year:"numeric"}).toUpperCase(); }catch(_){ return ""; } };
const doneOrders = () => lsGet("alstore_orders", []).filter(o => o.status === "done");
const prodOfOrder = o => DB.products.find(p => p.id === o.pid) || DB.products.find(p => p.name === o.name) || null;
function guideData(p, plat){
  const ov = (lsGet("alstore_guides", {})[p.id] || {})[plat];
  if(ov && Array.isArray(ov.files) && Array.isArray(ov.setup)) return {files: ov.files, steps: ov.setup};
  const f = (p.files && Array.isArray(p.files[plat]) && p.files[plat].length) ? p.files[plat] : GUIDE_DEFAULT.files[plat];
  const st = (p.setup && Array.isArray(p.setup[plat]) && p.setup[plat].length) ? p.setup[plat] : GUIDE_DEFAULT.setup[plat];
  return {files: f, steps: st};
}
function purchasedProducts(){
  const seen = {}, out = [];
  doneOrders().forEach(o => { const p = prodOfOrder(o); if(p && !seen[p.id]){ seen[p.id] = 1; out.push(p); } });
  return out;
}
let ACCOUNT_PROFILE = {username:"", avatar_url:""};
let ACCOUNT_AVATAR_FILE = null;
async function accountProfileLoad(){
  const s=await ppSession(); if(!s) return;
  const r=await s.sb.from("profiles").select("name,username,avatar_url").eq("id",s.session.user.id).maybeSingle();
  if(r.error||!r.data) return;
  ACCOUNT_PROFILE={username:r.data.username||"",avatar_url:r.data.avatar_url||""};
  if(USER){USER.name=r.data.username||r.data.name||USER.name;USER.username=r.data.username||"";USER.pic=r.data.avatar_url||USER.pic||"";lsSet("alstore_user",USER);}
  if(PG.name==="account") renderAccountPage($("pgBody"),false);
}
async function accountProfileSave(){
  const msg=$("accountProfileMsg"),btn=$("pgBody").querySelector('[data-act="account-save"]');
  const username=(($("accountUsername")||{}).value||"").trim();
  if(!/^[a-zA-Z0-9._]{3,20}$/.test(username)){if(msg)msg.textContent="Username 3–20 karakter: huruf, angka, titik, dan underscore.";return;}
  const s=await ppSession();if(!s){if(msg)msg.textContent="Silakan login terlebih dahulu.";return;}
  if(btn){btn.disabled=true;btn.textContent="Menyimpan…";}
  try{
    let avatarUrl=ACCOUNT_PROFILE.avatar_url||(USER&&USER.pic)||"";
    if(ACCOUNT_AVATAR_FILE){
      const ext=ACCOUNT_AVATAR_FILE.type==="image/png"?"png":ACCOUNT_AVATAR_FILE.type==="image/webp"?"webp":"jpg";
      const path=s.session.user.id+"/"+Date.now()+"."+ext;
      const up=await s.sb.storage.from("avatars").upload(path,ACCOUNT_AVATAR_FILE,{contentType:ACCOUNT_AVATAR_FILE.type,cacheControl:"3600",upsert:false});
      if(up.error)throw up.error;
      avatarUrl=s.sb.storage.from("avatars").getPublicUrl(path).data.publicUrl;
    }
    const upd=await s.sb.from("profiles").update({username:username,name:username,avatar_url:avatarUrl}).eq("id",s.session.user.id).select("id").maybeSingle();
    if(upd.error)throw upd.error;if(!upd.data)throw new Error("Profil tidak dapat diperbarui. Coba login ulang.");
    const auth=await s.sb.auth.updateUser({data:{username:username,full_name:username,avatar_url:avatarUrl}});
    if(auth.error)throw auth.error;
    ACCOUNT_PROFILE={username,avatar_url:avatarUrl};USER=Object.assign({},USER||{email:s.session.user.email},{name:username,username,pic:avatarUrl});
    lsSet("alstore_user",USER);S.guest=username;fillBuyer();ACCOUNT_AVATAR_FILE=null;
    if(msg)msg.textContent="Profil berhasil diperbarui.";renderAccountPage($("pgBody"),false);flash("Username dan foto profil berhasil disimpan.");
  }catch(e){
    console.warn("Simpan profil:",e);
    if(msg)msg.textContent=(e&&(e.code==="23505"||/duplicate key|unique/i.test(e.message||""))?"Username sudah dipakai. Pilih yang lain.":(e.message||"Gagal menyimpan profil."));
    if(btn){btn.disabled=false;btn.textContent="Simpan Perubahan";}
  }
}
async function accountRefreshBalance(button){
  if(!button||button.dataset.loading==="1")return;
  button.dataset.loading="1";button.disabled=true;button.classList.add("is-refreshing");
  button.setAttribute("aria-busy","true");
  try{
    if(isAdmin()) await dripBalLoad(true);
    else await ppLoadMine();
    if(PG.name==="account") renderAccountPage($("pgBody"),false);
    flash("Saldo berhasil diperbarui.");
  }catch(e){
    flash("Gagal memperbarui saldo. Coba lagi.");
  }finally{
    const current=$("pgBody").querySelector('[data-act="account-refresh"]');
    if(current){current.disabled=false;current.dataset.loading="0";current.classList.remove("is-refreshing");current.removeAttribute("aria-busy");}
  }
}
function renderAccountPage(body,loadProfile=true){
  $("pgTitle").textContent="Account";
  const nm=(USER&&USER.name)||S.guest||"Member",email=(USER&&USER.email)||"Akun lokal";
  const orders=lsGet("alstore_orders",[]),completed=orders.filter(o=>o.status==="done");
  const spent=completed.reduce((sum,o)=>sum+(Number(o.total)||0),0);
  const avatarUrl=(USER&&USER.pic)||ACCOUNT_PROFILE.avatar_url||"";
  const avatar=avatarUrl?'<img src="'+esc(avatarUrl)+'" alt="Foto profil">':'<span>'+esc(nm.slice(0,1).toUpperCase())+'</span>';
  const username=(USER&&USER.username)||ACCOUNT_PROFILE.username||nm;
  body.innerHTML=`<section class="al-account-hero"><div class="al-avatar">${avatar}</div><div><h2>Hello, ${esc(nm)}</h2><p>${esc(email)}</p><small>${isAdmin()?"Administrator":PPX.isReseller?"Reseller Member":"AL-STORE Member"}</small></div></section>
    <section class="al-balance-card"><small>AVAILABLE BALANCE</small><strong>${saldoTxt(getSaldo())}</strong><button type="button" class="account-refresh-btn" data-act="account-refresh" aria-label="Refresh saldo" title="Refresh saldo"><span class="account-refresh-icon" aria-hidden="true">↻</span></button></section>
    <div class="al-stats"><div><strong>${orders.length}</strong><span>TOTAL ORDERS</span></div><div><strong>${cp(spent)}</strong><span>TOTAL SPENT</span></div></div>
    <section class="al-level-card"><small>YOUR LEVEL</small><h2>${spent>=1000000?"Gold":spent>=250000?"Silver":"Starter"}</h2><p>Total spent ${cp(spent)}</p><div class="al-level-track"><i style="width:${Math.min(100,spent/1000000*100)}%"></i></div></section>
    <section class="al-panel"><h2 class="al-panel-title">Edit Profile</h2>
      <label class="al-profile-photo" for="accountAvatar"><span class="al-avatar">${avatar}</span><span><b>Ganti foto profil</b><small>JPG, PNG, WEBP · Maks. 3 MB</small></span></label>
      <input id="accountAvatar" type="file" accept="image/jpeg,image/png,image/webp" class="al-file-input">
      <label class="al-profile-label" for="accountUsername">Username</label>
      <input id="accountUsername" class="al-profile-input" maxlength="20" autocomplete="username" value="${esc(username)}" placeholder="contoh: ervin_store">
      <small class="al-profile-hint">3–20 karakter, huruf, angka, titik, atau underscore.</small>
      <button type="button" class="cta" data-act="account-save" style="width:100%;margin-top:14px">Simpan Perubahan</button>
      <div id="accountProfileMsg" class="mut" role="status" style="margin-top:8px"></div>
      <div class="al-account-row" style="margin-top:18px"><span>✉</span><div><b>Email</b><small>${esc(email)}</small></div></div>
      <button type="button" class="al-logout" data-act="account-logout">Logout</button></section>`;
  if(loadProfile&&USER)accountProfileLoad().catch(e=>console.warn("Load account profile:",e));
}
function renderKeysPage(body){
  $("pgTitle").textContent = "My Key";
  const sort = PG.sort || "new";
  const allOrders = lsGet("alstore_orders", []).slice().sort((a,b)=>(b.ts||0)-(a.ts||0));
  body.innerHTML = `<div class="al-page-tabs" role="group">
      <button type="button" data-act="tab" data-t="a" aria-pressed="${PG.tab !== "b"}"><span>▦</span> My Key</button>
      <button type="button" data-act="tab" data-t="b" aria-pressed="${PG.tab === "b"}"><span>▣</span> My Orders <i>${allOrders.length}</i></button>
    </div>
    ${PG.tab === "b" ? `<section class="al-panel"><h2 class="al-panel-title">My Orders</h2><div>${allOrders.length ? allOrders.map(orderCard).join("") : `<div class="al-empty"><span>▢</span><b>No orders found</b><small>Pesanan yang berhasil dibuat akan muncul di sini.</small></div>`}</div></section>` : `
    <section class="al-panel"><h2 class="al-panel-title">${IC.hist} My Key</h2>
      <div class="inrow" style="margin:0 0 12px;align-items:center">${IC.xsearch}<input class="in" id="kq" placeholder="Cari produk, paket, atau key" autocomplete="off" value="${esc(PG.q || "")}"></div>
      <div class="platseg"><button type="button" data-act="ksort" data-v="new" aria-pressed="${sort === "new"}">Terbaru</button><button type="button" data-act="ksort" data-v="old" aria-pressed="${sort === "old"}">Terlama</button></div>
      <div id="kList"></div><p class="mut" id="kCount" style="text-align:center;margin-top:14px"></p>
    </section>`}`;
  if(PG.tab !== "b") fillKeys();
}
function fillKeys(){
  const box = $("kList"); if(!box) return;
  const all = doneOrders().filter(o => keysOf(o).length), q = (PG.q || "").trim().toLowerCase();
  let list = all.filter(o => !q || (o.name + " " + o.pkg + " " + keysOf(o).join(" ")).toLowerCase().includes(q));
  list.sort((a, b) => PG.sort === "old" ? a.ts - b.ts : b.ts - a.ts);
  let h = "", day = "";
  list.forEach(o => {
    const d = fmtDay(o.ts); if(d !== day){ day = d; h += `<div class="kday">${esc(d)}</div>`; }
    const p = prodOfOrder(o);
    h += `<article class="kcard"><div class="kh"><span class="oic">${IC.bag}</span><div><b>${esc(o.name)}</b><span class="kchip">${esc(o.pkg)} × ${esc(o.qty)}</span></div></div>
      ${keyBoxes(o)}
      <div class="kf"><b class="kpr">${cp(o.total)}</b><span>· ${esc(fmtDate(o.ts))}</span>${p ? `<button type="button" class="sm" data-act="gopen" data-id="${esc(p.id)}">Panduan</button>` : ""}<button type="button" class="lnk" data-act="trk" data-id="${esc(o.id)}">Detail${IC.xchev}</button></div></article>`;
  });
  box.innerHTML = h || `<p class="empty" style="text-align:center;margin-top:24px">${all.length ? "Tidak ada key yang cocok." : "Belum ada key. Key muncul setelah pembelianmu sukses."}</p>`;
  const c = $("kCount"); if(c) c.textContent = list.length + " dari " + all.length + " key";
}
function renderGuidePage(body){
  $("pgTitle").textContent = "Panduan Pasang";
  const p = PG.oid ? DB.products.find(x => x.id === PG.oid) : null;
  if(p && purchasedProducts().some(x => x.id === p.id)) return renderGuideDetail(body, p);
  PG.oid = "";
  const items = purchasedProducts();
  body.innerHTML = `<div class="pgcard row2"><div><h2 class="pgh" style="margin:0">Unduhan</h2><p class="mut" style="margin:4px 0 0">Aplikasi dan panduan pasang untuk produk yang kamu beli</p></div><span class="wic">${IC.xdl}</span></div>
    <div class="pgcard" style="text-align:center;padding:10px"><b>${items.length}</b> <small class="mut" style="font-weight:800;letter-spacing:.1em">PRODUK</small></div>
    ${items.length ? `<div class="pgcard"><div class="inrow" style="margin:0;align-items:center">${IC.xsearch}<input class="in" id="gq" placeholder="Cari produk kamu" autocomplete="off" value="${esc(PG.q || "")}"></div></div><div id="gList"></div>`
      : `<div class="pgcard" style="text-align:center"><p class="mut">Belum ada produk yang dibeli. Panduan dan unduhan muncul setelah pembelianmu sukses.</p><button type="button" class="cta" data-act="home">Belanja sekarang</button></div>`}`;
  fillGuideList();
}
function fillGuideList(){
  const box = $("gList"); if(!box) return;
  const q = (PG.q || "").trim().toLowerCase();
  const items = purchasedProducts().filter(p => !q || p.name.toLowerCase().includes(q));
  box.innerHTML = items.map(p => {
    const a = guideData(p, "android"), i = guideData(p, "ios");
    return `<button type="button" class="lrow" data-act="gopen" data-id="${esc(p.id)}"><span class="oic">${IC.bag}</span><div><b>${esc(p.name)}</b><small>${a.files.length + i.files.length} file · ${a.steps.length} langkah panduan</small></div>${IC.xchev}</button>`;
  }).join("") || `<p class="empty" style="text-align:center">Tidak ada produk yang cocok.</p>`;
}
function renderGuideDetail(body, p){
  const plat = PG.plat === "ios" || PG.plat === "android" ? PG.plat : (/ios/i.test(p.platform) && !/android/i.test(p.platform) ? "ios" : "android");
  PG.plat = plat;
  $("pgTitle").textContent = p.name;
  const g = guideData(p, plat), done = lsGet("alstore_gdone", {});
  const key = i => p.id + "|" + plat + "|" + i;
  const nDone = g.steps.filter((_, i) => done[key(i)]).length;
  const last = doneOrders().filter(o => prodOfOrder(o) && prodOfOrder(o).id === p.id).sort((a, b) => b.ts - a.ts)[0];
  const wa = t => CHAT_URL;
  body.innerHTML = `<button type="button" class="lnk" data-act="gback" style="padding-left:0">← Semua unduhan</button>
    <div class="pgcard row2"><div><h2 class="pgh" style="margin:0">${esc(p.name)}</h2><p class="mut" style="margin:4px 0 0">${last ? "Dibeli " + esc(fmtDay(last.ts)) : ""}</p></div><span class="wic">${IC.xdl}</span></div>
    <div class="platseg"><button type="button" data-act="plat" data-v="android" aria-pressed="${plat === "android"}">Android</button><button type="button" data-act="plat" data-v="ios" aria-pressed="${plat === "ios"}">iOS</button></div>
    <div class="shd"><em>1</em>Unduh</div>
    <div class="pgcard" style="padding:4px 12px">${g.files.map(f => `<div class="dlrow"><span class="oic">${/tool/i.test(f[1]) ? IC.xwrench : IC.xcube}</span><div><b>${esc(f[0])}</b><small>${esc(f[1])}</small></div><button type="button" class="dlbtn" data-act="dlf" data-u="${esc(f[2] || "")}">${IC.xdl}Unduh</button></div>`).join("")}</div>
    <div class="shd"><em>2</em>Panduan pasang<span>${nDone}/${g.steps.length} selesai</span></div>
    ${g.steps.map((st, i) => `<div class="pgcard stepc"><div style="display:flex;align-items:center;gap:12px"><button type="button" class="gnum ${done[key(i)] ? "ok" : ""}" data-act="gdone" data-k="${esc(key(i))}" aria-label="Tandai selesai">${done[key(i)] ? "✓" : i + 1}</button><b style="font-size:15px">${esc(st.t)}</b></div>
      ${st.video ? `<button type="button" class="vidbox" data-act="video" data-u="${esc(st.video)}">${IC.xplay}<span>Tonton video ${IC.xext}</span></button>` : `<button type="button" class="vidbox" disabled>${IC.xplay}<span>Video belum tersedia</span></button>`}
      <div style="text-align:right;margin-top:10px"><a class="lnk" style="display:inline-flex;text-decoration:none" href="${wa()}">${IC.xflag}&nbsp;Laporkan masalah</a></div></div>`).join("")}
    <div class="pgcard row2"><span style="font-weight:600">Macet di satu langkah?</span><a class="sm" style="text-decoration:none;display:inline-flex;gap:6px;align-items:center;padding:10px 12px" href="${wa()}">${IC.xhead}Hubungi dukungan</a></div>`;
}

/* ---------- admin: kelola link web & video panduan pasang ---------- */
const GA_KEY = "alstore_guides";
let GA = null;
const isUrl = u => /^https?:\/\//i.test(u);
function gaLoad(pid, plat){
  const p = DB.products.find(x => x.id === pid), g = guideData(p, plat);
  GA = {pid, plat,
    files: g.files.map(f => ({n: f[0] || "", t: f[1] || "", u: (f[2] && f[2] !== "#") ? f[2] : ""})),
    steps: g.steps.map(x => ({t: x.t || "", v: x.video || ""}))};
}
function renderGA(){
  const body = $("pgBody"), y = window.scrollY;
  $("pgTitle").textContent = "Kelola Link Panduan";
  if(!GA){
    if(!DB.products.length){ body.innerHTML = `<p class="mut">Belum ada produk.</p>`; return; }
    const p0 = DB.products[0]; gaLoad(p0.id, /ios/i.test(p0.platform) && !/android/i.test(p0.platform) ? "ios" : "android");
  }
  const opts = DB.products.map(x => `<option value="${esc(x.id)}"${x.id === GA.pid ? " selected" : ""}>${esc(x.name)}</option>`).join("");
  const custom = !!(lsGet(GA_KEY, {})[GA.pid] || {})[GA.plat];
  body.innerHTML = `<p class="mut" style="margin:0 0 10px">Link web unduhan &amp; link video untuk panduan pasang. ${custom ? "Sudah diatur admin." : "Masih memakai bawaan."}</p>
    <select class="in" id="gaProd" aria-label="Pilih produk">${opts}</select>
    <div class="platseg" style="margin:0 0 12px"><button type="button" data-ga-plat="android" aria-pressed="${GA.plat === "android"}">Android</button><button type="button" data-ga-plat="ios" aria-pressed="${GA.plat === "ios"}">iOS</button></div>
    <div class="pgcard"><h4 class="ph">Link web / unduhan</h4>
    ${GA.files.map((f, i) => `<div class="hist"><input class="in" data-ga="fn" data-i="${i}" placeholder="Nama (mis. Aplikasi Utama)" value="${esc(f.n)}"><input class="in" data-ga="ft" data-i="${i}" placeholder="Tipe (APK, IPA, Tool)" value="${esc(f.t)}"><input class="in" data-ga="fu" data-i="${i}" placeholder="https://link-web-atau-unduhan" inputmode="url" autocapitalize="off" value="${esc(f.u)}" style="margin-bottom:6px"><button type="button" class="sm" data-ga-del="f" data-i="${i}">Hapus</button></div>`).join("") || `<p class="mut">Belum ada link.</p>`}
    <button type="button" class="sm" data-ga-add="f" style="margin-top:6px">+ Tambah link web</button></div>
    <div class="pgcard"><h4 class="ph">Langkah &amp; link video</h4>
    ${GA.steps.map((x, i) => `<div class="hist"><input class="in" data-ga="st" data-i="${i}" placeholder="Judul langkah (mis. Cara Pakai)" value="${esc(x.t)}"><input class="in" data-ga="sv" data-i="${i}" placeholder="https://link-video (YouTube, dll)" inputmode="url" autocapitalize="off" value="${esc(x.v)}" style="margin-bottom:6px"><button type="button" class="sm" data-ga-del="s" data-i="${i}">Hapus</button></div>`).join("") || `<p class="mut">Belum ada langkah.</p>`}
    <button type="button" class="sm" data-ga-add="s" style="margin-top:6px">+ Tambah video / langkah</button></div>
    <p class="mut" id="gaErr" style="color:#ff6b6b;margin-top:10px"></p>
    <button type="button" class="cta" data-ga-save style="margin-top:0">Simpan</button>
    ${custom ? `<button type="button" class="sm" data-ga-reset style="margin:10px auto 0">Kembalikan ke bawaan</button>` : ""}`;
  window.scrollTo(0, y);
}
$("pgBody").addEventListener("input", e => {
  const k = e.target.dataset && e.target.dataset.ga; if(!k || !GA) return;
  const i = +e.target.dataset.i, v = e.target.value;
  if(k === "fn") GA.files[i].n = v; else if(k === "ft") GA.files[i].t = v; else if(k === "fu") GA.files[i].u = v.trim();
  else if(k === "st") GA.steps[i].t = v; else if(k === "sv") GA.steps[i].v = v.trim();
});
$("pgBody").addEventListener("change", e => {
  if(e.target.id !== "gaProd" || !GA) return;
  const p = DB.products.find(x => x.id === e.target.value); if(!p) return;
  gaLoad(p.id, /ios/i.test(p.platform) && !/android/i.test(p.platform) ? "ios" : "android"); renderGA();
});
$("pgBody").addEventListener("change",e=>{
  if(e.target.id==="accountAvatar"){
    const f=e.target.files&&e.target.files[0];if(!f)return;
    if(!/^image\/(jpeg|png|webp)$/.test(f.type)||f.size>3*1024*1024){flash("Foto harus JPG, PNG, atau WEBP maksimal 3 MB.");e.target.value="";ACCOUNT_AVATAR_FILE=null;return;}
    ACCOUNT_AVATAR_FILE=f;const msg=$("accountProfileMsg");if(msg)msg.textContent="Foto dipilih. Tekan Simpan Perubahan.";
    const preview=URL.createObjectURL(f),av=$("pgBody").querySelector(".al-profile-photo .al-avatar");if(av)av.innerHTML='<img src="'+preview+'" alt="Pratinjau foto">';
  }
});
$("pgBody").addEventListener("click", e => {
  const t = e.target;
  const nv = t.closest("[data-gonav]"); if(nv){  showPage(nv.dataset.gonav); return; }
  if(!GA || !$("gaProd")) return;
  let b;
  if((b = t.closest("[data-ga-plat]"))){ gaLoad(GA.pid, b.dataset.gaPlat); renderGA(); }
  else if((b = t.closest("[data-ga-add]"))){ if(b.dataset.gaAdd === "f") GA.files.push({n:"", t:"", u:""}); else GA.steps.push({t:"", v:""}); renderGA(); }
  else if((b = t.closest("[data-ga-del]"))){ (b.dataset.gaDel === "f" ? GA.files : GA.steps).splice(+b.dataset.i, 1); renderGA(); }
  else if(t.closest("[data-ga-reset]")){
    const all = lsGet(GA_KEY, {}); if(all[GA.pid]){ delete all[GA.pid][GA.plat]; if(!Object.keys(all[GA.pid]).length) delete all[GA.pid]; lsSet(GA_KEY, all); }
    gaLoad(GA.pid, GA.plat); renderGA(); flash("Dikembalikan ke bawaan.");
  }
  else if(t.closest("[data-ga-save]")){
    const er = $("gaErr");
    const files = GA.files.filter(f => f.n.trim() || f.u), steps = GA.steps.filter(x => x.t.trim() || x.v);
    for(const f of files){ if(!f.n.trim()){ er.textContent = "Nama link web wajib diisi."; return; } if(f.u && !isUrl(f.u)){ er.textContent = "Link web harus diawali http:// atau https://"; return; } }
    for(const x of steps){ if(!x.t.trim()){ er.textContent = "Judul langkah wajib diisi."; return; } if(x.v && !isUrl(x.v)){ er.textContent = "Link video harus diawali http:// atau https://"; return; } }
    const all = lsGet(GA_KEY, {}); all[GA.pid] = all[GA.pid] || {};
    all[GA.pid][GA.plat] = {files: files.map(f => [f.n.trim(), f.t.trim() || "Link", f.u]), setup: steps.map(x => ({t: x.t.trim(), video: x.v}))};
    lsSet(GA_KEY, all); gaLoad(GA.pid, GA.plat); renderGA(); flash("Link panduan disimpan.");
  }
});

/* ---------- markup harga & banner beranda (edit dari panel admin) ---------- */
const MK_KEY = "alstore_markup", BN_KEY = "alstore_banners";
const RS_KEY = "alstore_reseller";
const RM_KEY = "alstore_reseller_markup";
let RM = null;
let RSE = null;
function resellerPrices(){
  const v=lsGet(RS_KEY, {});
  return {
    basic:Math.max(0,Math.round(+v.basic||0)),
    cost:Math.max(0,Math.round(+v.cost||0)),
    hidden:!!v.hidden
  };
}
function applyResellerProducts(){
  const cfg=resellerPrices();
  const automatic=cfg.cost;
  const price=cfg.basic>0?cfg.basic:automatic;
  DB.products=DB.products.filter(p=>!p.reseller && p.id!=="al-reseller-basic");
  if(price>0 && !cfg.hidden) DB.products.push({
    id:"al-reseller-basic",slug:"reseller-basic",name:"Reseller Basic",short:"RESELLER BASIC",cat:"RESELLER",platform:"DIGITAL",
    hue:278,img:"assets/reseller-alstore.webp",sold:0,popular:0,desc:"Aktifkan akun AlSTORE menjadi reseller. Status reseller tetap aktif meskipun harga produk berubah.",
    how:["Masuk ke akun AlSTORE.","Pilih Reseller Basic dan selesaikan pembayaran.","Setelah pembayaran terverifikasi, akun otomatis diaktifkan sebagai reseller."],
    packages:[["Aktivasi Reseller",price]],reseller:1,manualPrice:1,drip:0
  });
}
function renderResellerAdmin(){
  $("pgTitle").textContent="Produk Reseller";
  const p=resellerPrices(), automatic=p.cost, shown=p.basic>0?p.basic:automatic;
  const profit=shown-p.cost;
  $("pgBody").innerHTML=`<p class="mut" style="margin:0 0 12px">Atur modal dan harga jual Reseller Basic. Harga otomatis mengikuti modal (untung 0%). Isi Harga manual untuk menentukan harga jual sendiri. Keuntungan dihitung otomatis dan perubahan harga hanya berlaku untuk pembelian baru; reseller yang sudah aktif tetap aktif.</p>
    <div class="pgcard">
      <b>Reseller Basic</b>
      <div class="hist" style="display:block;margin-top:10px;padding:12px">
        <b>Aktivasi Reseller</b>
        <div class="mut" style="margin-top:8px">Modal</div>
        <input class="in" id="rsCost" inputmode="numeric" placeholder="Masukkan modal (Rp)" value="${p.cost||""}">
        <div class="mut" style="margin-top:10px">Harga otomatis: <b id="rsAuto">${rp(automatic)}</b></div>
        <label class="lb" style="display:block;margin-top:10px">Harga manual (Rp) — kosong = otomatis</label>
        <input class="in" id="rsBasic" inputmode="numeric" placeholder="Kosong = harga otomatis" value="${p.basic||""}">
        <div class="mut" style="margin-top:10px">Harga tampil: <b id="rsShow">${rp(shown)}</b></div>
        <div class="mut" id="rsProfit" style="margin-top:4px">Untung: <b style="color:${profit>=0?"#16a34a":"#dc2626"}">${rp(profit)}</b></div>
        <label style="display:block;margin-top:12px;font-size:13px"><input type="checkbox" id="rsHide"${p.hidden?" checked":""}> Sembunyikan produk ini dari beranda</label>
      </div>
    </div>
    <p class="mut" id="rsErr" style="color:#ff6b6b"></p>
    <button type="button" class="cta" id="rsSave">Simpan &amp; terapkan</button>
    <p class="mut" style="margin-top:10px">Jika harga tampil Rp0 atau produk disembunyikan, produk tidak muncul di beranda. Pengaturan tersimpan ke Supabase dan berlaku di perangkat lain.</p>`;
  const num=v=>Math.max(0,Math.round(+String(v||"").replace(/[^0-9]/g,"")||0));
  const preview=()=>{
    const cost=num($("rsCost").value), manual=num($("rsBasic").value);
    const price=manual>0?manual:cost, gain=price-cost;
    $("rsAuto").textContent=rp(cost);
    $("rsShow").textContent=rp(price);
    $("rsProfit").innerHTML='Untung: <b style="color:'+(gain>=0?'#16a34a':'#dc2626')+'">'+rp(gain)+'</b>';
  };
  $("rsCost").addEventListener("input",preview);
  $("rsBasic").addEventListener("input",preview);
  $("rsSave").onclick=async()=>{
    const cost=num($("rsCost").value), basic=num($("rsBasic").value), hidden=$("rsHide").checked;
    const price=basic>0?basic:cost;
    if(!hidden && price<=0){$("rsErr").textContent="Isi modal atau harga manual terlebih dahulu.";return;}
    const value={basic,cost,hidden};
    lsSet(RS_KEY,value);
    await cloudPush(RS_KEY,value);
    applyResellerProducts(); captureBase(); refreshAll();
    flash("Pengaturan harga Reseller Basic disimpan.");
    renderResellerAdmin();
  };
}
let MK = null, BN = null;
/* harga dasar = harga asli produk (atau dari API supplier). Harga jual = dasar + markup.
   Kalau nanti DB diganti dari API: panggil captureBase(); applyMarkup(); refreshAll(); */
function captureBase(){ DB.products.forEach(p => { p.base = p.packages.map(k => k[1]); }); }
function markupOf(p){ return 0; }
function applyMarkup(){ DB.products.forEach(p => { if(p.drip || p.reseller || p.manualPrice) return; p.packages.forEach((k,i)=>{ k[1]=Number(p.base&&p.base[i]!=null?p.base[i]:k[1])||0; }); }); }
function resellerMarkupOf(p){ const m=lsGet(RM_KEY,{g:0,p:{}}), v=m.p&&m.p[p.id]; return Math.max(0,Math.round(+(v!=null&&typeof v!=="object"?v:m.g)||0)); }
var DMEMBER = {map:null};
function resellerCostOf(p,i){
  const pkg=p.packages[i], base=Number(p.base&&p.base[i]!=null?p.base[i]:pkg&&pkg[1])||0;
  if(p.drip){
    const sku=pkg&&pkg[2], supplierCost=sku && DCOST && DCOST.map ? DCOST.map[sku] : null;
    if(supplierCost!=null && Number(supplierCost)>0) return Math.ceil(Number(supplierCost));
  }
  return base;
}
function resellerMemberPriceOf(p,i){
  const pkg=p.packages[i], base=Number(p.base&&p.base[i]!=null?p.base[i]:pkg&&pkg[1])||0;
  if(p.drip){
    const sku=pkg&&pkg[2], value=sku && DMEMBER && DMEMBER.map ? DMEMBER.map[sku] : null;
    return value!=null && Number(value)>0 ? Math.ceil(Number(value)) : base;
  }
  const m=lsGet(MK_KEY,{g:0,p:{}}), own=m.p&&m.p[p.id];
  const markup=Math.max(0,Math.round(+(own!=null&&own!==""?own:m.g)||0));
  return base+markup;
}
function resellerPriceOf(p,i,base){
  const m=lsGet(RM_KEY,{g:0,p:{}}), row=m.p&&m.p[p.id];
  const v=row&&typeof row==="object"?row[i]:null;
  return v!=null&&v!==""&&Number.isFinite(+v)?Math.max(0,Math.round(+v)):base+resellerMarkupOf(p);
}
function applyResellerMarkup(){
  DB.products.forEach(p=>{
    if(p.reseller||p.manualPrice) return;
    p.packages.forEach((k,i)=>{
      const base=resellerCostOf(p,i);
      const sku=k[2], adminCost=isAdmin()&&p.drip&&DCOST&&DCOST.map&&sku?Number(DCOST.map[sku])||0:0;
      /* Admin selalu melihat harga modal asli Drip; member tetap memakai harga jual member. */
      k[1]=isAdmin()?(adminCost>0?adminCost:(p.drip?Number(p.base&&p.base[i]!=null?p.base[i]:k[1])||0:base+markupOf(p))):(PPX.isReseller?resellerPriceOf(p,i,base):(p.drip?Number(p.base&&p.base[i]!=null?p.base[i]:k[1])||0:base+markupOf(p)));
    });
  });
}
function applyBannerOverride(){ const bo = lsGet(BN_KEY, null); if(Array.isArray(bo)) DB.banners = normDB({banners: bo}).banners; }
/* ---------- teks berjalan & label platform (edit dari panel admin) ---------- */
const TK_KEY = "alstore_ticker", PL_KEY = "alstore_plat";
const PLAT_OPTS = ["ANDROID", "iOS", "ANDROID/iOS", "PC"];
let TKE = null, PLE = null, PL_Q = "";
function applyTickerOverride(){
  const t = lsGet(TK_KEY, null);
  if(t && typeof t === "object") DB.ticker = {on: t.on !== false, speed: Math.min(10, Math.max(1, +t.speed || 5)), items: (Array.isArray(t.items) ? t.items : []).map(s => String(s).trim()).filter(Boolean)};
}
/* label platform dipasang per ID produk, jadi tetap berlaku walau data produk dimuat ulang dari API.
   Setelah memuat produk dari API: panggil captureBase(); applyMarkup(); applyPlatOverride(); refreshAll(); */
function applyPlatOverride(){
  const m = lsGet(PL_KEY, {});
  DB.products.forEach(p => { if(p.platBase == null) p.platBase = p.platform; p.platform = (m && PLAT_OPTS.includes(m[p.id])) ? m[p.id] : p.platBase; });
}

function tkeLoad(){ const t = DB.ticker || {}; TKE = {on: t.on !== false, speed: +t.speed || 5, items: (t.items || []).slice()}; }
function renderTKE(){
  $("pgTitle").textContent = "Edit Teks Berjalan";
  if(!TKE) tkeLoad();
  const y = window.scrollY, custom = lsGet(TK_KEY, null) != null;
  $("pgBody").innerHTML = `<p class="mut" style="margin:0 0 10px">Teks berjalan di bawah banner beranda. ${custom ? "Sudah diatur admin." : "Masih memakai bawaan."}</p>
    <div class="pgcard"><label class="lb" style="display:flex;align-items:center;gap:10px;margin:0"><input type="checkbox" data-tk="on"${TKE.on ? " checked" : ""} style="width:18px;height:18px"> Tampilkan teks berjalan</label>
      <label class="lb" style="display:block;margin-top:14px">Kecepatan (1 pelan – 10 cepat)</label>
      <input class="in" data-tk="speed" type="number" min="1" max="10" inputmode="numeric" value="${TKE.speed}" style="margin-bottom:0"></div>
    ${TKE.items.map((s, i) => `<div class="pgcard"><b>Teks ${i + 1}</b>
      <input class="in" data-tk="item" data-i="${i}" placeholder="Isi teks" value="${esc(s)}" style="margin-top:8px">
      <button type="button" class="sm" data-tk-up="${i}"${i === 0 ? " disabled" : ""}>↑ Naik</button> <button type="button" class="sm" data-tk-del="${i}">Hapus</button></div>`).join("") || `<p class="mut">Belum ada teks — teks berjalan tidak tampil.</p>`}
    <button type="button" class="sm" data-tk-add style="margin-bottom:12px">+ Tambah teks</button>
    <button type="button" class="cta" data-tk-save style="margin-top:0">Simpan</button>
    ${custom ? `<button type="button" class="sm" data-tk-reset style="margin:10px auto 0">Kembalikan ke bawaan</button>` : ""}`;
  window.scrollTo(0, y);
}
$("pgBody").addEventListener("input", e => {
  const k = e.target.dataset && e.target.dataset.tk; if(!k || !TKE) return;
  if(k === "item") TKE.items[+e.target.dataset.i] = e.target.value;
  else if(k === "speed") TKE.speed = e.target.value;
});
$("pgBody").addEventListener("change", e => { if(TKE && e.target.dataset && e.target.dataset.tk === "on") TKE.on = e.target.checked; });
$("pgBody").addEventListener("click", e => {
  if(!TKE || !e.target.closest) return;
  const t = e.target; let b;
  if(t.closest("[data-tk-add]")){ TKE.items.push(""); renderTKE(); }
  else if((b = t.closest("[data-tk-del]"))){ TKE.items.splice(+b.dataset.tkDel, 1); renderTKE(); }
  else if((b = t.closest("[data-tk-up]"))){ const i = +b.dataset.tkUp; if(i > 0){ [TKE.items[i - 1], TKE.items[i]] = [TKE.items[i], TKE.items[i - 1]]; renderTKE(); } }
  else if(t.closest("[data-tk-reset]")){ cfgRemove(TK_KEY); DB.ticker = normDB(clone(DEFAULT_DB)).ticker; mountTicker($("ticker"), DB.ticker); tkeLoad(); renderTKE(); flash("Teks berjalan dikembalikan."); }
  else if(t.closest("[data-tk-save]")){
    const out = {on: !!TKE.on, speed: Math.min(10, Math.max(1, Math.round(+TKE.speed || 5))), items: TKE.items.map(s => String(s).trim()).filter(Boolean)};
    lsSet(TK_KEY, out); applyTickerOverride(); mountTicker($("ticker"), DB.ticker); tkeLoad(); renderTKE(); flash("Teks berjalan disimpan.");
  }
});

function pleLoad(){ const m = lsGet(PL_KEY, {}); PLE = Object.assign({}, m && typeof m === "object" ? m : {}); }
function renderPLE(){
  $("pgTitle").textContent = "Label Platform";
  if(!PLE) pleLoad();
  const q = PL_Q.trim().toLowerCase();
  const list = DB.products.filter(p => !q || p.name.toLowerCase().includes(q));
  const y = window.scrollY, n = Object.keys(PLE).length;
  const rows = list.map(p => {
    const cur = PLE[p.id] || "";
    return `<div class="pgcard"><b>${esc(p.name)}</b> <small class="mut">Bawaan: ${esc(p.platBase != null ? p.platBase : p.platform)}</small>
      <select class="in" data-pl="${esc(p.id)}" aria-label="Label ${esc(p.name)}" style="margin:8px 0 0">
        <option value=""${cur ? "" : " selected"}>(Ikuti bawaan)</option>
        ${PLAT_OPTS.map(o => `<option value="${esc(o)}"${cur === o ? " selected" : ""}>${esc(o)}</option>`).join("")}
      </select></div>`;
  }).join("") || `<p class="mut">Produk tidak ditemukan.</p>`;
  $("pgBody").innerHTML = `<p class="mut" style="margin:0 0 10px">Pilih produk, lalu tentukan produk itu untuk ANDROID, iOS, ANDROID/iOS, atau PC. Label tampil di kartu &amp; halaman produk. ${n} produk diberi label.</p>
    <input class="in" id="plSearch" type="search" placeholder="Cari produk..." value="${esc(PL_Q)}">
    ${rows}
    <button type="button" class="cta" data-pl-save style="margin-top:0">Simpan</button>
    ${n ? `<button type="button" class="sm" data-pl-reset style="margin:10px auto 0">Hapus semua label</button>` : ""}`;
  if(PL_Q){ const s = $("plSearch"); s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
  window.scrollTo(0, y);
}
$("pgBody").addEventListener("input", e => { if(PLE && e.target.id === "plSearch"){ PL_Q = e.target.value; renderPLE(); } });
$("pgBody").addEventListener("change", e => {
  const id = e.target.dataset && e.target.dataset.pl; if(!id || !PLE) return;
  if(e.target.value) PLE[id] = e.target.value; else delete PLE[id];
});
$("pgBody").addEventListener("click", e => {
  if(!PLE || !e.target.closest) return;
  if(e.target.closest("[data-pl-save]")){ lsSet(PL_KEY, PLE); applyPlatOverride(); refreshAll(); pleLoad(); renderPLE(); flash("Label platform disimpan."); }
  else if(e.target.closest("[data-pl-reset]")){ cfgRemove(PL_KEY); applyPlatOverride(); refreshAll(); pleLoad(); renderPLE(); flash("Label dihapus."); }
});

/* ---------- Admin: produk PPOB manual (disimpan di server, tabel ppob_custom) ---------- */
let PPCE = null;
const PPC_CATS = [["Games", "Game"], ["E-Wallet", "E-Wallet"], ["Pulsa", "Pulsa"], ["Data", "Paket Data"]];
const PPC_EMPTY = () => ({old: "", sku: "", name: "", brand: "", category: "Games", price: "", cost: "", zone: false, active: true});
function ppcLoad(){ PPCE = {form: PPC_EMPTY(), q: "", list: null, busy: false, err: ""}; ppcFetch(); }
async function ppcFetch(){
  const st = PPCE;
  try{ const j = await ppCall({action: "custom_list"}); if(PPCE === st){ st.list = j.data || []; st.err = ""; } }
  catch(e){ if(PPCE === st){ st.list = st.list || []; st.err = ppErr(e) + " (Pastikan SQL ppob_custom sudah dijalankan & function sudah di-deploy ulang)"; } }
  if(PPCE === st && PG.name === "adminppc") renderPPC();
}
function ppcAfterChange(){ PPD.fresh = true; PPD.loaded = false; PPD.list = []; PPD.err = ""; }
function renderPPC(){
  $("pgTitle").textContent = "Produk PPOB";
  if(!PPCE) ppcLoad();
  const y = window.scrollY, f = PPCE.form, all = PPCE.list || [], q = PPCE.q.trim().toLowerCase();
  const catName = id => (PPC_CATS.find(c => c[0] === id) || [0, id])[1];
  const list = all.filter(p => !q || String(p.name).toLowerCase().includes(q) || String(p.brand).toLowerCase().includes(q) || String(p.sku).toLowerCase().includes(q));
  $("pgBody").innerHTML = `<p class="mut" style="margin:0 0 10px">Tambah produk PPOB sendiri. Disimpan di server, jadi harga &amp; produk dipakai juga saat order. ${PPCE.list ? all.length + " produk manual." : "Memuat…"}</p>
    ${PPCE.err ? `<div class="pgcard"><p class="mut" style="margin:0">${esc(PPCE.err)}</p></div>` : ""}
    <div class="pgcard"><h4 class="ph">${f.old ? "Edit produk" : "Tambah produk"}</h4>
      <label class="lb" for="ppcName">Nama produk</label><input class="in" id="ppcName" data-ppc="name" placeholder="mis. Mobile Legends 86 Diamond" autocomplete="off" value="${esc(f.name)}">
      <label class="lb" for="ppcBrand" style="display:block;margin-top:10px">Brand / grup</label><input class="in" id="ppcBrand" data-ppc="brand" placeholder="mis. Mobile Legends" autocomplete="off" value="${esc(f.brand)}">
      <label class="lb" for="ppcCat" style="display:block;margin-top:10px">Kategori</label>
      <select class="in" id="ppcCat" data-ppc="category">${PPC_CATS.map(c => `<option value="${esc(c[0])}"${f.category === c[0] ? " selected" : ""}>${esc(c[1])}</option>`).join("")}</select>
      <label class="lb" for="ppcId" style="display:block;margin-top:10px">Kode SKU (sama persis dengan di Melo)</label><input class="in" id="ppcId" data-ppc="sku" placeholder="mis. ML86" autocomplete="off" autocapitalize="off"${f.old ? " readonly" : ""} value="${esc(f.sku)}">
      <label class="lb" for="ppcPrice" style="display:block;margin-top:10px">Harga jual ke pembeli (Rp)</label><input class="in" id="ppcPrice" data-ppc="price" type="number" min="1" inputmode="numeric" placeholder="mis. 22000" value="${esc(f.price)}">
      <label class="lb" for="ppcCost" style="display:block;margin-top:10px">Harga modal / max harga dari Melo (Rp)</label><input class="in" id="ppcCost" data-ppc="cost" type="number" min="0" inputmode="numeric" placeholder="wajib kalau SKU tidak ada di daftar Melo" value="${esc(f.cost)}">
      <p class="mut" style="margin:6px 0 0;font-size:12px">Kalau SKU sudah ada di produk Melo, modal otomatis dari Melo (kolom ini boleh kosong) dan harga jual di sini menimpa harga otomatis. Kalau SKU tidak ada di daftar sinkron, modal wajib diisi; Melo menolak order bila harga aslinya lebih mahal dari modal ini.</p>
      <label class="lb" style="display:flex;align-items:center;gap:10px;margin:12px 0 0"><input type="checkbox" data-ppc="zone"${f.zone ? " checked" : ""} style="width:18px;height:18px"> Wajib isi Zone / Server ID</label>
      <label class="lb" style="display:flex;align-items:center;gap:10px;margin:10px 0 0"><input type="checkbox" data-ppc="active"${f.active ? " checked" : ""} style="width:18px;height:18px"> Tampilkan di toko <small class="mut">(dimatikan = produk dengan SKU ini disembunyikan, termasuk produk dari Melo)</small></label>
      <div class="err" id="ppcErr" role="alert"></div>
      <button type="button" class="cta" data-ppc-save${PPCE.busy ? " disabled" : ""}>${f.old ? "Simpan perubahan" : "Tambah produk"}</button>
      ${f.old ? `<button type="button" class="sm" data-ppc-cancel style="margin:10px auto 0">Batal edit</button>` : ""}</div>
    ${all.length ? `<input class="in" id="ppcSearch" type="search" placeholder="Cari produk manual..." value="${esc(PPCE.q)}" style="margin-bottom:10px">` : ""}
    ${list.map(p => `<div class="pgcard"><b>${esc(p.name)}</b>${p.active === false ? ` <small class="mut">(disembunyikan)</small>` : ""}<br>
      <small class="mut">${esc(catName(p.category))} · ${esc(p.brand || "-")} · SKU: ${esc(p.sku)}${p.zone_required ? " · pakai Zone" : ""}</small>
      <div style="font-weight:800;margin:6px 0">${rp(+p.price || 0)} <small class="mut" style="font-weight:400">modal ${+p.cost > 0 ? rp(+p.cost) : "dari Melo"}</small></div>
      <button type="button" class="sm" data-ppc-edit="${esc(p.sku)}">Edit</button> <button type="button" class="sm" data-ppc-tog="${esc(p.sku)}">${p.active === false ? "Tampilkan" : "Sembunyikan"}</button> <button type="button" class="sm" data-ppc-del="${esc(p.sku)}">Hapus</button></div>`).join("") || (PPCE.list ? (all.length ? `<p class="mut">Produk tidak ditemukan.</p>` : `<p class="mut">Belum ada produk manual.</p>`) : "")}`;
  window.scrollTo(0, y);
}
function ppcPayload(p, over){ return Object.assign({sku: p.sku, name: p.name, brand: p.brand || "", category: p.category, price: +p.price, cost: +p.cost || 0, zone_required: !!p.zone_required, active: p.active !== false}, over || {}); }
async function ppcSend(item, okMsg, er){
  if(PPCE.busy) return; PPCE.busy = true;
  try{
    await ppCall({action: "custom_save", item});
    PPCE.form = PPC_EMPTY(); ppcAfterChange(); PPCE.busy = false;
    const j = await ppCall({action: "custom_list"}); PPCE.list = j.data || []; PPCE.err = "";
    renderPPC(); flash(okMsg);
  }catch(e){ PPCE.busy = false; if(er) er.textContent = ppErr(e); else flash(ppErr(e)); const b = document.querySelector("[data-ppc-save]"); if(b) b.disabled = false; }
}
$("pgBody").addEventListener("input", e => {
  if(!PPCE || !e.target.dataset) return;
  if(e.target.id === "ppcSearch"){ PPCE.q = e.target.value; renderPPC(); const s = $("ppcSearch"); if(s){ s.focus(); s.setSelectionRange(s.value.length, s.value.length); } return; }
  const k = e.target.dataset.ppc; if(!k || e.target.type === "checkbox") return;
  PPCE.form[k] = e.target.value;
});
$("pgBody").addEventListener("change", e => {
  if(!PPCE || !e.target.dataset || !e.target.dataset.ppc) return;
  PPCE.form[e.target.dataset.ppc] = e.target.type === "checkbox" ? e.target.checked : e.target.value;
});
$("pgBody").addEventListener("click", e => {
  if(!PPCE || !e.target.closest) return;
  const t = e.target; let b;
  if(t.closest("[data-ppc-save]")){
    const f = PPCE.form, er = $("ppcErr");
    const item = {sku: String(f.sku).trim().replace(/\s+/g, ""), name: String(f.name).trim(), brand: String(f.brand).trim(), category: f.category, price: Math.round(+f.price), cost: Math.round(+f.cost) || 0, zone_required: !!f.zone, active: f.active !== false};
    if(!item.name){ er.textContent = "Nama produk wajib diisi."; return; }
    if(!item.sku){ er.textContent = "Kode SKU wajib diisi."; return; }
    if(!(item.price > 0)){ er.textContent = "Harga jual harus lebih dari 0."; return; }
    if(item.cost > 0 && item.price < item.cost){ er.textContent = "Harga jual lebih kecil dari modal (rugi)."; return; }
    ppcSend(item, f.old ? "Produk diperbarui." : "Produk ditambahkan.", er);
  }
  else if(t.closest("[data-ppc-cancel]")){ PPCE.form = PPC_EMPTY(); renderPPC(); }
  else if((b = t.closest("[data-ppc-edit]"))){
    const p = (PPCE.list || []).find(x => x.sku === b.dataset.ppcEdit); if(!p) return;
    PPCE.form = {old: p.sku, sku: p.sku, name: p.name, brand: p.brand || "", category: p.category, price: p.price, cost: +p.cost > 0 ? p.cost : "", zone: !!p.zone_required, active: p.active !== false};
    renderPPC(); window.scrollTo(0, 0);
  }
  else if((b = t.closest("[data-ppc-tog]"))){
    const p = (PPCE.list || []).find(x => x.sku === b.dataset.ppcTog); if(!p) return;
    ppcSend(ppcPayload(p, {active: p.active === false}), p.active === false ? "Produk ditampilkan." : "Produk disembunyikan.");
  }
  else if((b = t.closest("[data-ppc-del]"))){
    const p = (PPCE.list || []).find(x => x.sku === b.dataset.ppcDel); if(!p) return;
    if(!confirm("Hapus produk \"" + p.name + "\"?")) return;
    ppCall({action: "custom_delete", sku: p.sku}).then(async () => {
      ppcAfterChange(); PPCE.form = PPC_EMPTY(); const j = await ppCall({action: "custom_list"}); PPCE.list = j.data || []; renderPPC(); flash("Produk dihapus.");
    }).catch(err => flash(ppErr(err)));
  }
});

captureBase(); applyMarkup(); applyBannerOverride(); applyTickerOverride(); applyPlatOverride();

/* ================= SINKRON SUPABASE (data admin dipakai bersama semua HP) =================
   Yang disinkronkan: markup, banner, teks berjalan, label platform, leaderboard, link panduan.
   Baca: semua pengunjung. Tulis: hanya admin (login Google) -> dijaga RLS di Supabase. */
var CLOUD_KEYS = ["alstore_markup", "alstore_reseller_markup", "alstore_banners", "alstore_ticker", "alstore_plat", "alstore_lb", "alstore_guides", "alstore_reseller"];
var CLOUD = {sb: null, ready: null, subbed: false};
function cloudOn(){ return !!(CONFIG.supabaseUrl && CONFIG.supabaseKey); }
function cloudLib(){
  if(window.supabase && window.supabase.createClient) return Promise.resolve();
  return new Promise((ok, no) => {
    const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"; s.async = true;
    s.onload = ok; s.onerror = no; document.head.appendChild(s);
  });
}
function cloudClient(){
  if(!cloudOn()) return Promise.resolve(null);
  if(CLOUD.ready) return CLOUD.ready;
  CLOUD.ready = cloudLib().then(() => {
    CLOUD.sb = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey);
    CLOUD.sb.auth.onAuthStateChange((_event, session) => {
      const seq = ++AUTH_CHECK_SEQ;
      AUTH_ADMIN_VERIFIED = false;
      if(!session || !session.access_token){ try{ refreshAll(); }catch(_){} return; }
      setTimeout(async () => {
        try{
          const {data, error} = await CLOUD.sb.auth.getUser(session.access_token);
          AUTH_ADMIN_VERIFIED = !error && !!data.user && String(data.user.email || "").toLowerCase() === ADMIN_EMAIL;
        }catch(_){ AUTH_ADMIN_VERIFIED = false; }
        if(seq !== AUTH_CHECK_SEQ) return;
        if(AUTH_ADMIN_VERIFIED && USER && String(USER.email).toLowerCase() === ADMIN_EMAIL){
          try{ cloudPull(true); dripCostLoad(); dripBalLoad(true); }catch(_){}
        }
        try{ if(!AUTH_ADMIN_VERIFIED && PG && /^admin/.test(PG.name)) showHome(); }catch(_){}
        try{ refreshAll(); }catch(_){}
      }, 0);
    });
    return CLOUD.sb;
  }).catch(() => { CLOUD.ready = null; return null; });
  return CLOUD.ready;
}
function cloudApplyAll(){
  const d = normDB(clone(DEFAULT_DB));
  DB.banners = d.banners; DB.ticker = d.ticker;
  applyResellerProducts(); captureBase(); applyMarkup(); applyResellerMarkup(); applyBannerOverride(); applyTickerOverride(); applyPlatOverride();
  refreshAll();
  try{
    const ae = document.activeElement, typing = ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName);
    if(!$("pageView").hidden && !typing && (PG.name === "lb" || PG.name === "guide")) renderPage();
  }catch(_){}
}
function cloudSetLocal(key, value){
  try{ if(value === undefined || value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); }catch(_){}
}
async function cloudPull(first){
  const sb = await cloudClient(); if(!sb) return;
  const {data, error} = await sb.from("site_config").select("key,value");
  if(error || !Array.isArray(data)) return;
  const have = {}; data.forEach(r => { have[r.key] = r.value; });
  const push = [];
  CLOUD_KEYS.forEach(k => {
    if(k in have) cloudSetLocal(k, have[k]);
    else if(first && isAdmin() && localStorage.getItem(k) != null){ push.push(k); }   /* admin: data lama di HP ini dinaikkan sekali */
    else if(!isAdmin()) cloudSetLocal(k, null);
  });
  cloudApplyAll();
  push.forEach(k => { try{ cloudPush(k, JSON.parse(localStorage.getItem(k))); }catch(_){} });
}
async function cloudSubscribe(){
  if(CLOUD.subbed) return; const sb = await cloudClient(); if(!sb) return; CLOUD.subbed = true;
  sb.channel("site_config_live").on("postgres_changes", {event: "*", schema: "public", table: "site_config"}, p => {
    const row = p.eventType === "DELETE" ? p.old : p.new; if(!row || CLOUD_KEYS.indexOf(row.key) < 0) return;
    cloudSetLocal(row.key, p.eventType === "DELETE" ? null : row.value);
    cloudApplyAll();
  }).subscribe();
}
async function cloudPush(key, value){
  if(!cloudOn() || CLOUD_KEYS.indexOf(key) < 0 || !isAdmin()) return;
  const sb = await cloudClient(); if(!sb) return;
  const {error} = await sb.from("site_config").upsert({key, value, updated_at: new Date().toISOString()});
  if(error) flash("Gagal simpan ke server. Keluar lalu login ulang pakai Google (akun admin).");
}
async function cfgRemove(key){
  try{ localStorage.removeItem(key); }catch(_){}
  if(!cloudOn() || !isAdmin()) return;
  const sb = await cloudClient(); if(!sb) return;
  const {error} = await sb.from("site_config").delete().eq("key", key);
  if(error) flash("Gagal hapus di server. Keluar lalu login ulang pakai Google (akun admin).");
}
async function cloudSignIn(idToken){
  if(!cloudOn() || !idToken) return; const sb = await cloudClient(); if(!sb) return;
  const {error} = await sb.auth.signInWithIdToken({provider: "google", token: idToken});
  if(error) console.warn("Supabase login:", error.message);
  else { cloudPull(true); try{ PPX.t = 0; PPX.loaded = false; }catch(_){} ppLoadMine(); try{ if(isAdmin()){ dripCostLoad(); dripBalLoad(true); } }catch(_){} }
}
async function cloudSignOut(){ try{ ppReset(); }catch(_){} try{ dripCostReset(); }catch(_){} if(!CLOUD.sb) return; try{ await CLOUD.sb.auth.signOut(); }catch(_){} }
if(cloudOn()){
  cloudPull(true).then(cloudSubscribe);
  ppLoadMine();
  document.addEventListener("visibilitychange", () => { if(!document.hidden) cloudPull(false); });   /* balik ke aplikasi -> ambil data terbaru */
  setInterval(() => { if(!document.hidden) cloudPull(false); }, 60000);                             /* cadangan kalau realtime putus */
}


function rmLoad(){ const m=lsGet(RM_KEY,{g:0,p:{}}); RM={g:m.g||0,p:Object.assign({},m.p||{})}; }

let PROMO_ADMIN = {items:[], edit:null, loaded:false, busy:false};
async function promoAdminLoad(){
  PROMO_ADMIN.busy = true;
  try{ const j = await coCall({action:"promo_admin_list"}); PROMO_ADMIN.items = Array.isArray(j.promos) ? j.promos : []; PROMO_ADMIN.loaded = true; }
  catch(e){ flash((e && e.message) || "Gagal memuat promo."); }
  PROMO_ADMIN.busy = false;
  if(PG.name === "adminpromo") renderPromoAdmin();
}
function promoDateInput(v){
  if(!v) return "";
  const d = new Date(v); if(Number.isNaN(d.getTime())) return "";
  const z = n => String(n).padStart(2,"0");
  return d.getFullYear()+"-"+z(d.getMonth()+1)+"-"+z(d.getDate())+"T"+z(d.getHours())+":"+z(d.getMinutes());
}
function promoForm(p){
  return {id:p?.id||"", code:p?.code||"", type:p?.discount_type||"percent", value:p?.discount_value||"", min:p?.min_order||0, max:p?.max_uses??"", starts:promoDateInput(p?.starts_at), expires:promoDateInput(p?.expires_at), active:p?.active!==false};
}
function renderPromoAdmin(){
  $("pgTitle").textContent = "Kelola Kode Promo";
  if(!PROMO_ADMIN.loaded && !PROMO_ADMIN.busy){ $("pgBody").innerHTML='<p class="mut">Memuat data promo…</p>'; promoAdminLoad(); return; }
  const p = PROMO_ADMIN.edit || promoForm(null);
  const list = PROMO_ADMIN.items.map(x=>'<div class="pgcard"><div class="row2"><div><b>'+esc(x.code)+'</b><small class="mut">'+(x.discount_type==="percent"?esc(x.discount_value)+"%":"Potongan "+rp(x.discount_value))+' · Min. '+rp(x.min_order||0)+'</small><small class="mut">Dipakai '+Number(x.used_count||0)+(x.max_uses==null?' / ∞':' / '+Number(x.max_uses))+' kali</small><small class="mut">'+(x.active?'Aktif':'Nonaktif')+(x.expires_at?' · Berakhir '+esc(fmtDate(x.expires_at)):'')+'</small></div><div><button class="sm" type="button" data-promo-edit="'+esc(x.id)+'">Edit</button><button class="sm" type="button" data-promo-del="'+esc(x.id)+'" style="margin-top:6px">Hapus</button></div></div></div>').join("");
  $("pgBody").innerHTML='<p class="mut">Buat kode promo untuk produk otomatis Drip. Diskon diperiksa ulang oleh server saat pesanan dibuat. Promo tidak berlaku untuk pembelian admin atau produk non-Drip.</p>'+
  '<div class="pgcard"><h4 class="ph">'+(p.id?'Edit promo':'Buat promo baru')+'</h4>'+
  '<label class="lb" for="promoCodeAdmin">Kode promo</label><input class="in" id="promoCodeAdmin" maxlength="32" autocapitalize="characters" value="'+esc(p.code)+'" placeholder="CONTOHHEMAT">'+
  '<label class="lb" for="promoTypeAdmin">Jenis diskon</label><select class="in" id="promoTypeAdmin"><option value="percent"'+(p.type==="percent"?' selected':'')+'>Persentase (%)</option><option value="fixed"'+(p.type==="fixed"?' selected':'')+'>Potongan nominal (Rp)</option></select>'+
  '<label class="lb" for="promoValueAdmin">Besar diskon</label><input class="in" id="promoValueAdmin" inputmode="numeric" type="number" min="1" value="'+esc(p.value)+'" placeholder="Mis. 10">'+
  '<label class="lb" for="promoMinAdmin">Minimal pembelian (Rp)</label><input class="in" id="promoMinAdmin" inputmode="numeric" type="number" min="0" value="'+esc(p.min)+'">'+
  '<label class="lb" for="promoMaxAdmin">Batas penggunaan (kosong = tanpa batas)</label><input class="in" id="promoMaxAdmin" inputmode="numeric" type="number" min="1" value="'+esc(p.max)+'" placeholder="Tanpa batas">'+
  '<label class="lb" for="promoStartAdmin">Mulai berlaku (opsional)</label><input class="in" id="promoStartAdmin" type="datetime-local" value="'+esc(p.starts)+'">'+
  '<label class="lb" for="promoEndAdmin">Berakhir (opsional)</label><input class="in" id="promoEndAdmin" type="datetime-local" value="'+esc(p.expires)+'">'+
  '<label style="display:flex;gap:8px;align-items:center;margin:12px 0"><input id="promoActiveAdmin" type="checkbox"'+(p.active?' checked':'')+'> Promo aktif</label>'+
  '<div class="err" id="promoAdminErr" role="alert"></div><button class="cta" type="button" data-promo-save>'+(p.id?'Simpan perubahan':'Buat kode promo')+'</button>'+
  (p.id?'<button class="ghost" type="button" data-promo-new style="margin-top:8px">Batal edit</button>':'')+'</div>'+
  '<h4 class="ph">Daftar promo ('+PROMO_ADMIN.items.length+')</h4>'+(list||'<p class="empty">Belum ada kode promo.</p>');
}
$("pgBody").addEventListener("click", async e=>{
  const t=e.target;
  if(t.closest("[data-promo-new]")){ PROMO_ADMIN.edit=null; renderPromoAdmin(); return; }
  const ed=t.closest("[data-promo-edit]");
  if(ed){ const x=PROMO_ADMIN.items.find(z=>z.id===ed.dataset.promoEdit); if(x){ PROMO_ADMIN.edit=promoForm(x); renderPromoAdmin(); } return; }
  const del=t.closest("[data-promo-del]");
  if(del){ if(!confirm("Hapus kode promo ini?")) return; try{ await coCall({action:"promo_admin_delete",id:del.dataset.promoDel}); PROMO_ADMIN.items=PROMO_ADMIN.items.filter(x=>x.id!==del.dataset.promoDel); PROMO_ADMIN.edit=null; renderPromoAdmin(); flash("Kode promo dihapus."); }catch(err){ flash(err.message||"Gagal menghapus promo."); } return; }
  if(!t.closest("[data-promo-save]")) return;
  const err=$("promoAdminErr"), code=$("promoCodeAdmin").value.trim().toUpperCase(), type=$("promoTypeAdmin").value;
  const value=Number($("promoValueAdmin").value), min=Number($("promoMinAdmin").value||0), max=$("promoMaxAdmin").value.trim();
  if(!/^[A-Z0-9_-]{3,32}$/.test(code)){err.textContent="Kode 3–32 karakter: huruf, angka, _ atau -.";return;}
  if(!Number.isSafeInteger(value)||value<1||(type==="percent"&&value>90)){err.textContent="Nilai diskon tidak valid. Persentase maksimal 90%.";return;}
  if(!Number.isSafeInteger(min)||min<0||(max&&(!Number.isSafeInteger(Number(max))||Number(max)<1))){err.textContent="Minimal pembelian atau kuota tidak valid.";return;}
  const starts=$("promoStartAdmin").value, expires=$("promoEndAdmin").value;
  if(starts&&expires&&new Date(starts)>=new Date(expires)){err.textContent="Tanggal berakhir harus setelah tanggal mulai.";return;}
  const btn=t.closest("[data-promo-save]"); btn.disabled=true;
  try{
    const j=await coCall({action:"promo_admin_save",id:PROMO_ADMIN.edit?.id||null,code,discount_type:type,discount_value:value,min_order:min,max_uses:max||null,starts_at:starts?new Date(starts).toISOString():null,expires_at:expires?new Date(expires).toISOString():null,active:$("promoActiveAdmin").checked});
    const idx=PROMO_ADMIN.items.findIndex(x=>x.id===j.promo.id); if(idx>=0) PROMO_ADMIN.items[idx]=j.promo; else PROMO_ADMIN.items.unshift(j.promo);
    PROMO_ADMIN.edit=null; renderPromoAdmin(); flash("Kode promo berhasil disimpan.");
  }catch(ex){err.textContent=ex.message||"Gagal menyimpan promo.";}finally{btn.disabled=false;}
});
function renderRM(){
  $("pgTitle").textContent="Harga Produk Reseller"; if(!RM) rmLoad();
  /* Ambil modal supplier dari endpoint katalog admin Drip yang sama dengan halaman Produk Drip & Harga. */
  if(DRIP.url && isAdmin() && (!DCOST || !DCOST.map || !Object.keys(DCOST.map).length) && !DCOST.busy) dripCostLoad();
  const num=v=>Math.max(0,Math.round(+v||0));
  const products=DB.products.filter(p=>!p.reseller&&!p.manualPrice);
  const rows=products.map(p=>{
    const saved=RM.p[p.id], legacy=typeof saved==="number"?saved:null;
    return `<div class="pgcard"><b>${esc(p.name)}</b> <small class="mut">${esc(p.platform)}${p.drip?" · DRIP":""}</small>
      ${p.packages.map((pkg,i)=>{
        const sku=pkg&&pkg[2];
        const dripCost=p.drip?(sku&&DCOST&&DCOST.map?DCOST.map[sku]:null):resellerCostOf(p,i);
        const dripMember=p.drip?(sku&&DMEMBER&&DMEMBER.map?DMEMBER.map[sku]:null):resellerMemberPriceOf(p,i);
        const costKnown=dripCost!=null&&Number(dripCost)>0;
        const memberKnown=dripMember!=null&&Number(dripMember)>0;
        const cost=costKnown?num(dripCost):num(resellerCostOf(p,i));
        const row=saved&&typeof saved==="object"?saved:{};
        const sell=row[i]!=null?num(row[i]):cost+num(legacy!=null?legacy:RM.g);
        const profit=sell-cost;
        const costText=p.drip?(costKnown?rp(cost):"Belum termuat dari Drip"):rp(cost);
        const memberText=p.drip?(memberKnown?rp(dripMember):"Belum termuat dari Drip"):rp(dripMember);
        const profitText=p.drip&&!costKnown?"Menunggu harga modal Drip":rp(profit);
        return `<div class="hist" style="margin-top:10px;padding:10px">
          <b>${esc(pkg[0])}</b>
          <div class="mut" style="margin-top:5px">Harga modal asli Drip: <b>${costText}</b></div>
          <div class="mut" style="margin-top:5px">Harga jual member: <b>${memberText}</b></div>
          <label class="lb" style="display:block;margin-top:8px">Harga jual reseller (Rp)</label>
          <input class="in" data-rm-price data-id="${esc(p.id)}" data-i="${i}" inputmode="numeric" value="${sell}" style="margin-bottom:6px">
          <div class="mut" data-rm-profit="${esc(p.id)}-${i}">Untung: <b style="color:${profit>=0?'#16a34a':'#dc2626'}">${profitText}</b></div>
        </div>`;
      }).join("")}
    </div>`;
  }).join("");
  const y=window.scrollY;
  const empty=DRIP.url&&DRIP.pending?'<p class="mut">Memuat katalog produk Drip…</p>':'<p class="mut">Belum ada produk yang bisa diatur. Pastikan katalog Drip berhasil dimuat.</p>';
  $("pgBody").innerHTML=`<p class="mut" style="margin:0 0 12px">Atur harga jual reseller untuk setiap varian produk. Harga modal asli Drip diambil dari data biaya supplier (cost), sedangkan harga jual member diambil terpisah dari harga manual/otomatis Drip. Jika data belum berhasil dimuat, akan ditampilkan "Belum termuat" agar tidak tertukar dengan harga lain. Keuntungan dihitung dari harga modal. Harga member tidak berubah.</p>
    ${rows||empty}
    <button type="button" class="cta" data-rm-save style="margin-top:0">Simpan harga reseller</button>`;
  window.scrollTo(0,y);
  if(DRIP.url&&!products.some(p=>p.drip)&&!DRIP.loading) dripLoad();
}
$("pgBody").addEventListener("input",e=>{
  if(!e.target.matches("[data-rm-price]"))return;
  const raw=e.target.value.replace(/[^0-9]/g,"");if(raw!==e.target.value)e.target.value=raw;
  const id=e.target.dataset.id,i=+e.target.dataset.i,p=DB.products.find(x=>x.id===id);
  const cost=p?resellerCostOf(p,i):0;
  const profit=(+raw||0)-cost, el=$("pgBody").querySelector('[data-rm-profit="'+id+'-'+i+'"]');
  if(el)el.innerHTML='Untung: <b style="color:'+(profit>=0?'#16a34a':'#dc2626')+'">'+rp(profit)+'</b>';
});
$("pgBody").addEventListener("click",e=>{
  if(!e.target.closest||!e.target.closest("[data-rm-save]"))return;
  const out={g:0,p:{}};
  $("pgBody").querySelectorAll("[data-rm-price]").forEach(input=>{
    const id=input.dataset.id,i=input.dataset.i;
    if(!out.p[id])out.p[id]={};
    out.p[id][i]=Math.max(0,Math.round(+input.value||0));
  });
  lsSet(RM_KEY,out);cloudPush(RM_KEY,out);applyResellerMarkup();refreshAll();rmLoad();renderRM();flash("Harga jual reseller disimpan.");
});
function mkLoad(){ const m = lsGet(MK_KEY, {g: 0, p: {}}); MK = {g: m.g || 0, p: Object.assign({}, m.p || {})}; }
function renderMK(){
  $("pgTitle").textContent = "Markup Harga";
  if(!MK) mkLoad();
  const num = v => Math.max(0, Math.round(+v || 0));
  const rows = DB.products.filter(p => !p.drip).map(p => {
    const own = MK.p[p.id], mk = num(own != null && own !== "" ? own : MK.g);
    return `<div class="pgcard"><b>${esc(p.name)}</b> <small class="mut">${esc(p.platform)}</small>
      <label class="lb" style="display:block;margin-top:8px">Markup produk ini (Rp) — kosong = pakai markup umum</label>
      <input class="in" data-mk="p" data-id="${esc(p.id)}" inputmode="numeric" placeholder="${num(MK.g)}" value="${own != null && own !== "" ? num(own) : ""}">
      ${p.base.map((b, i) => `<div class="hist" style="margin-top:6px"><small>${esc(p.packages[i][0])}: ${rp(b)} + ${rp(mk)} = <b>${rp(b + mk)}</b></small></div>`).join("")}</div>`;
  }).join("");
  const y = window.scrollY;
  $("pgBody").innerHTML = `<p class="mut" style="margin:0 0 10px">Harga jual = harga dasar + markup. Contoh: dasar Rp4.000 + markup Rp1.000 = Rp5.000.</p>
    <div class="pgcard"><label class="lb" style="display:block">Markup umum semua produk (Rp)</label>
    <input class="in" id="mkG" data-mk="g" inputmode="numeric" placeholder="0" value="${num(MK.g) || ""}"></div>
    ${rows}
    <button type="button" class="cta" data-mk-save style="margin-top:0">Simpan &amp; terapkan</button>
    <button type="button" class="sm" data-mk-reset style="margin:10px auto 0">Hapus semua markup</button>`;
  window.scrollTo(0, y);
}
$("pgBody").addEventListener("input", e => {
  const k = e.target.dataset && e.target.dataset.mk; if(!k || !MK) return;
  const v = e.target.value.replace(/[^0-9]/g, ""); if(v !== e.target.value) e.target.value = v;
  if(k === "g") MK.g = v; else if(v === "") delete MK.p[e.target.dataset.id]; else MK.p[e.target.dataset.id] = v;
});
$("pgBody").addEventListener("click", e => {
  if(!MK || !e.target.closest) return;
  if(e.target.closest("[data-mk-save]")){
    const out = {g: Math.max(0, Math.round(+MK.g || 0)), p: {}};
    Object.keys(MK.p).forEach(id => { out.p[id] = Math.max(0, Math.round(+MK.p[id] || 0)); });
    lsSet(MK_KEY, out); applyMarkup(); refreshAll(); mkLoad(); renderMK(); flash("Markup diterapkan.");
  } else if(e.target.closest("[data-mk-reset]")){
    lsSet(MK_KEY, {g: 0, p: {}}); applyMarkup(); refreshAll(); mkLoad(); renderMK(); flash("Markup dihapus.");
  }
});

function bnLoad(){ BN = DB.banners.map(b => ({title: b.title, text: b.text, cta: b.cta, href: b.href, img: b.img, pic: b.pic || "", cls: b.cls, logos: b.logos || []})); }
function renderBN(){
  $("pgTitle").textContent = "Kelola Banner";
  if(!BN) bnLoad();
  const y = window.scrollY, custom = Array.isArray(lsGet(BN_KEY, null));
  $("pgBody").innerHTML = `<p class="mut" style="margin:0 0 10px">Banner di beranda. ${custom ? "Sudah diatur admin." : "Masih memakai bawaan."} Link tombol: <b>#list</b>, <b>WA</b>, atau alamat https://…</p>
    ${BN.map((b, i) => `<div class="pgcard"><b>Banner ${i + 1}</b>
      <input class="in" data-bn="title" data-i="${i}" placeholder="Judul" value="${esc(b.title)}" style="margin-top:8px">
      <input class="in" data-bn="text" data-i="${i}" placeholder="Teks kecil (opsional)" value="${esc(b.text)}">
      <input class="in" data-bn="cta" data-i="${i}" placeholder="Teks tombol (opsional)" value="${esc(b.cta)}">
      <input class="in" data-bn="href" data-i="${i}" placeholder="Link tombol (#list / WA / https://…)" autocapitalize="off" value="${esc(b.href)}">
      <input class="in" data-bn="img" data-i="${i}" placeholder="Gambar latar (URL / nama file, opsional)" autocapitalize="off" value="${esc(b.img)}" style="margin-bottom:8px">
      <button type="button" class="sm" data-bn-up="${i}"${i === 0 ? " disabled" : ""}>↑ Naik</button> <button type="button" class="sm" data-bn-del="${i}">Hapus</button></div>`).join("") || `<p class="mut">Belum ada banner — beranda tanpa banner.</p>`}
    <button type="button" class="sm" data-bn-add style="margin-bottom:12px">+ Tambah banner</button>
    <p class="mut" id="bnErr" style="color:#ff6b6b"></p>
    <button type="button" class="cta" data-bn-save style="margin-top:0">Simpan</button>
    ${custom ? `<button type="button" class="sm" data-bn-reset style="margin:10px auto 0">Kembalikan ke bawaan</button>` : ""}`;
  window.scrollTo(0, y);
}
$("pgBody").addEventListener("input", e => {
  const k = e.target.dataset && e.target.dataset.bn; if(!k || !BN) return;
  BN[+e.target.dataset.i][k] = e.target.value;
});
$("pgBody").addEventListener("click", e => {
  if(!BN || !e.target.closest) return;
  const t = e.target; let b;
  if(t.closest("[data-bn-add]")){ BN.push({title: "", text: "", cta: "", href: "#list", img: "", cls: "s" + (BN.length % 3), logos: []}); renderBN(); }
  else if((b = t.closest("[data-bn-del]"))){ BN.splice(+b.dataset.bnDel, 1); renderBN(); }
  else if((b = t.closest("[data-bn-up]"))){ const i = +b.dataset.bnUp; if(i > 0){ [BN[i - 1], BN[i]] = [BN[i], BN[i - 1]]; renderBN(); } }
  else if(t.closest("[data-bn-reset]")){ cfgRemove(BN_KEY); DB.banners = normDB(clone(DEFAULT_DB)).banners; renderBanner(); bnLoad(); renderBN(); flash("Banner dikembalikan."); }
  else if(t.closest("[data-bn-save]")){
    const er = $("bnErr");
    for(const x of BN){
      if(!x.title.trim()){ er.textContent = "Judul banner wajib diisi (atau hapus banner kosong)."; return; }
      x.href = x.href.trim() || "#list";
      if(!(x.href === "WA" || /^#/.test(x.href) || /^https?:\/\//i.test(x.href))){ er.textContent = "Link tombol harus #list, WA, atau diawali https://"; return; }
    }
    lsSet(BN_KEY, BN.map(x => ({title: x.title.trim(), text: x.text.trim(), cta: x.cta.trim(), href: x.href, cls: x.cls, img: x.img.trim(), pic: x.pic || "", logos: x.logos})));
    applyBannerOverride(); renderBanner(); bnLoad(); renderBN(); flash("Banner disimpan.");
  }
});

/* cegah teks terpilih / menu "Salin-Terjemahkan" saat layar ditahan (kecuali kolom input & teks yang boleh disalin) */
const selOK = t => { const el = t && t.nodeType === 1 ? t : (t && t.parentElement); return !!(el && el.closest("input,textarea,select,[contenteditable],.sel,.info,.kbox code")); };
document.addEventListener("selectstart", e => { if(!selOK(e.target)) e.preventDefault(); });
document.addEventListener("contextmenu", e => { if(!selOK(e.target)) e.preventDefault(); });

/* ---------- leaderboard: zona waktu, jam reset, hadiah juara, peringkat (edit dari panel admin) ---------- */
const LB_KEY = "alstore_lb", LBZ = {7: "WIB", 8: "WITA", 9: "WIT"};
let LBE = null;
function lbCfg(){
  const c = lsGet(LB_KEY, {}) || {};
  const day = Math.min(28, Math.max(1, Math.round(+c.day) || 1));
  return {tz: LBZ[+c.tz] ? +c.tz : 7, day, time: /^([01]\d|2[0-3]):[0-5]\d$/.test(c.time || "") ? c.time : "00:00",
    prizes: [0, 1, 2].map(i => String((c.prizes || [])[i] || "")),
    top: Array.isArray(c.top) ? c.top : LEADERBOARD.top, last: Array.isArray(c.last) ? c.last : LEADERBOARD.last};
}
const lbTot = v => typeof v === "number" ? cp(v) : esc(v);
const lbPrize = v => { const s = String(v == null ? "" : v).trim(); return /^\d+(?:[.,]\d+)?$/.test(s) ? cp(Number(s.replace(",", "."))) : esc(s); };
function lbNext(c){
  const off = c.tz * 3600e3, hm = c.time.split(":").map(Number), sh = new Date(Date.now() + off), y = sh.getUTCFullYear(), m = sh.getUTCMonth();
  let nx = Date.UTC(y, m, c.day, hm[0], hm[1]) - off;
  if(nx <= Date.now()) nx = Date.UTC(y, m + 1, c.day, hm[0], hm[1]) - off;
  return nx;
}
const digits = v => String(v == null ? "" : v).replace(/\D/g, "");
var LB_LIVE = null, LB_LIVE_KEY = "", LB_FETCH = {busy: false, at: 0};
async function lbRefresh(force){
  const cfg = lbCfg(), off = cfg.tz * 3600000, shifted = new Date(Date.now() + off);
  const y = shifted.getUTCFullYear(), m = shifted.getUTCMonth();
  const from = Date.UTC(y, m, 1) - off, to = Date.UTC(y, m + 1, 1) - off;
  const key = y + "-" + m + "-" + cfg.tz;
  if(key !== LB_LIVE_KEY){ LB_LIVE_KEY = key; LB_LIVE = null; LB_FETCH.at = 0; }
  if(LB_FETCH.busy || (!force && Date.now() - LB_FETCH.at < 15000)) return;
  LB_FETCH.busy = true;
  try{
    const sb = await cloudClient(); if(!sb) return;
    const r = await sb.rpc("store_leaderboard", {p_from: new Date(from).toISOString(), p_to: new Date(to).toISOString()});
    if(r.error || !Array.isArray(r.data)) return;
    LB_LIVE = r.data.map(u => ({name: String(u.name || "Pembeli"), orders: Number(u.orders) || 0, total: Number(u.total) || 0}));
    if(PG.name === "lb") renderPage();
  }catch(e){ console.warn("Leaderboard:", e && e.message || e); }
  finally{ LB_FETCH.busy = false; LB_FETCH.at = Date.now(); }
}

function lbeLoad(){
  const c = lbCfg(), cv = u => ({name: String(u.name || ""), orders: digits(u.orders), total: digits(u.total)});
  LBE = {tz: c.tz, day: String(c.day), time: c.time, prizes: c.prizes.slice(), top: c.top.map(cv), last: c.last.map(cv)};
}
function renderLBE(){
  $("pgTitle").textContent = "Edit Leaderboard";
  if(!LBE) lbeLoad();
  const y = window.scrollY, custom = !!localStorage.getItem(LB_KEY);
  const rows = (k, ttl) => `<div class="pgcard"><h4 class="ph">${ttl}</h4>${LBE[k].map((u, i) => `<div class="hist"><input class="in" data-lbr="${k}" data-f="name" data-i="${i}" placeholder="Nama (mis. ab***)" value="${esc(u.name)}"><div style="display:flex;gap:6px"><input class="in" data-lbr="${k}" data-f="orders" data-i="${i}" inputmode="numeric" placeholder="Jumlah order" value="${esc(u.orders)}" style="min-width:0"><input class="in" data-lbr="${k}" data-f="total" data-i="${i}" inputmode="numeric" placeholder="Total belanja (Rp)" value="${esc(u.total)}" style="min-width:0"></div><button type="button" class="sm" data-lb-del="${k}" data-i="${i}" style="margin-top:6px">Hapus #${i + 1}</button></div>`).join("") || `<p class="mut">Belum ada data.</p>`}<button type="button" class="sm" data-lb-add="${k}" style="margin-top:6px">+ Tambah peringkat</button></div>`;
  $("pgBody").innerHTML = `<p class="mut" style="margin:0 0 10px">Atur jam reset, hadiah juara, dan daftar peringkat. ${custom ? "Sudah diatur admin." : "Masih memakai bawaan."}</p>
    <div class="pgcard"><h4 class="ph">Waktu reset</h4>
      <div class="platseg" style="grid-template-columns:repeat(3,1fr);margin-top:0">${[7, 8, 9].map(z => `<button type="button" data-lb-tz="${z}" aria-pressed="${LBE.tz === z}">${LBZ[z]}</button>`).join("")}</div>
      <div style="display:flex;gap:8px;margin-top:10px"><div style="flex:1"><label class="lb">Tanggal (1–28)</label><input class="in" data-lb="day" inputmode="numeric" value="${esc(LBE.day)}"></div><div style="flex:1"><label class="lb">Jam</label><input class="in" type="time" data-lb="time" value="${esc(LBE.time)}"></div></div></div>
    <div class="pgcard"><h4 class="ph">Hadiah juara</h4>${[0, 1, 2].map(i => `<label class="lb" style="margin-top:${i ? 8 : 0}px">Juara ${i + 1}</label><input class="in" data-lb="prize" data-i="${i}" placeholder="mis. Saldo Rp50.000" value="${esc(LBE.prizes[i])}">`).join("")}</div>
    ${rows("top", "Peringkat bulan ini")}${rows("last", "Juara bulan lalu")}
    <p class="mut" id="lbErr" style="color:#ff6b6b"></p>
    <button type="button" class="cta" data-lb-save style="margin-top:0">Simpan</button>
    ${custom ? `<button type="button" class="sm" data-lb-reset style="margin:10px auto 0">Kembalikan ke bawaan</button>` : ""}`;
  window.scrollTo(0, y);
}
$("pgBody").addEventListener("input", e => {
  const d = e.target.dataset || {}; if(!LBE) return;
  if(d.lb === "day"){ const v = digits(e.target.value); if(v !== e.target.value) e.target.value = v; LBE.day = v; }
  else if(d.lb === "time") LBE.time = e.target.value;
  else if(d.lb === "prize") LBE.prizes[+d.i] = e.target.value;
  else if(d.lbr){ let v = e.target.value; if(d.f !== "name"){ v = digits(v); if(v !== e.target.value) e.target.value = v; } LBE[d.lbr][+d.i][d.f] = v; }
});
$("pgBody").addEventListener("click", e => {
  if(!LBE || !e.target.closest) return;
  const t = e.target; let b;
  if((b = t.closest("[data-lb-tz]"))){ LBE.tz = +b.dataset.lbTz; renderLBE(); }
  else if((b = t.closest("[data-lb-add]"))){ LBE[b.dataset.lbAdd].push({name: "", orders: "", total: ""}); renderLBE(); }
  else if((b = t.closest("[data-lb-del]"))){ LBE[b.dataset.lbDel].splice(+b.dataset.i, 1); renderLBE(); }
  else if(t.closest("[data-lb-reset]")){ cfgRemove(LB_KEY); lbeLoad(); renderLBE(); flash("Leaderboard dikembalikan."); }
  else if(t.closest("[data-lb-save]")){
    const er = $("lbErr"), day = +LBE.day;
    if(!(day >= 1 && day <= 28)){ er.textContent = "Tanggal reset harus 1 sampai 28."; return; }
    if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(LBE.time)){ er.textContent = "Isi jam reset dengan benar."; return; }
    const clean = k => LBE[k].filter(u => u.name.trim() || u.orders || u.total);
    for(const k of ["top", "last"]) for(const u of clean(k)) if(!u.name.trim()){ er.textContent = "Nama peringkat wajib diisi."; return; }
    const out = k => clean(k).map(u => ({name: u.name.trim(), orders: +u.orders || 0, total: +u.total || 0}));
    lsSet(LB_KEY, {tz: LBE.tz, day, time: LBE.time, prizes: LBE.prizes.map(z => z.trim()), top: out("top"), last: out("last")});
    lbeLoad(); renderLBE(); flash("Leaderboard disimpan.");
  }
});

function initSwipe(o){
  const t = $("swp"), h = $("swpH"), f = $("swpF"); if(!t || !h) return;
  let sx = 0, x = 0, drag = false, max = 0;
  const set = v => { x = v; h.style.transform = "translateX(" + v + "px)"; f.style.width = (v + 52) + "px"; };
  h.addEventListener("pointerdown", e => { drag = true; sx = e.clientX - x; max = t.clientWidth - h.clientWidth - 8; h.classList.remove("back"); try{ h.setPointerCapture(e.pointerId); }catch(_){} e.preventDefault(); });
  h.addEventListener("pointermove", e => { if(drag) set(Math.min(max, Math.max(0, e.clientX - sx))); });
  const end = () => { if(!drag) return; drag = false;
    if(x >= max * 0.9){ set(max); startProc(o.id); }
    else { h.classList.add("back"); set(0); } };
  h.addEventListener("pointerup", end); h.addEventListener("pointercancel", end);
}
const PROC_STEPS = ["Verifikasi saldo", "Memotong saldo", "Mengambil key"];
function renderProc(body, o){
  const k = PG.proc.step;
  $("pgTitle").textContent = "Memproses";
  body.innerHTML = `<div class="pgcard"><h2 class="pgh" style="text-align:center;margin-bottom:14px">Mohon tunggu…</h2><div class="proc">${PROC_STEPS.map((l, i) => {
    const c = i < k ? "ok" : i === k ? "on" : "";
    return `<div class="proc-i ${c}"><i>${c === "ok" ? "✓" : ""}</i><span>${l}</span></div>`; }).join("")}</div></div>${orderCard(o)}`;
}
function startProc(id){
  PG.oid = id; PG.proc = {step:0}; renderPage();
  const run = () => {
    if(!PG.proc || PG.oid !== id) return;
    PG.proc.step++;
    if(PG.proc.step < PROC_STEPS.length){ renderPage(); cdTimer = setTimeout(run, 1100); return; }
    const l = lsGet("alstore_orders", []), o = l.find(x => x.id === id);
    PG.proc = null;
    if(!o || o.status !== "pending"){ renderPage(); return; }
    agpCall({action: "spend", amount: o.total, ref: o.id}).then(async () => {
      await ppLoadMine(); setOrderStatus(id, "done"); renderPage(); flash("Pembelian berhasil.");
    }).catch(async e => {
      if(e && e.status === 402){ const l2 = lsGet("alstore_orders", []), o2 = l2.find(x => x.id === id); if(o2){ o2.status = "fail"; lsSet("alstore_orders", l2); } await ppLoadMine(); renderPage(); flash("Saldo tidak cukup."); }
      else { renderPage(); flash((e && e.message) || "Gagal memproses. Coba lagi."); }
    });
  };
  cdTimer = setTimeout(run, 1100);
}
function setOrderStatus(id, st){ const l = lsGet("alstore_orders", []), o = l.find(x => x.id === id); if(o){ o.status = st; if(st === "done" && !o.drip && !keysOf(o).length){ o.keys = Array.from({length: Math.min(10, Math.max(1, +o.qty || 1))}, genKey); o.key = o.keys[0]; } lsSet("alstore_orders", l); } }
const maskKey = k => String(k).slice(0, 4) + "•".repeat(Math.max(8, String(k).length - 4));
function keyBox(k, o){
  o = o || {}; const hid = !o.reveal;
  return `<div class="kbox${o.drop ? " drop" : ""}"${o.drop ? ` style="--i:${o.i || 0}"` : ""}><div class="kmain"><small>KEY LISENSI</small><code data-full="${esc(k)}" data-hid="${hid ? 1 : 0}">${esc(hid ? maskKey(k) : k)}</code></div><button type="button" class="eye" data-act="eye" aria-label="Lihat atau sembunyikan key">${hid ? IC.xeye : IC.xeyeoff}</button><button type="button" class="kcopy" data-act="cpk" data-id="${esc(k)}">${IC.copy}Salin</button></div>`;
}
const keyBoxes = (o, opt) => keysOf(o).map((k, i) => keyBox(k, Object.assign({}, opt, {i}))).join("");
function orderCard(o){
  const lab = {done:"SELESAI", pending:"PENDING", fail:"GAGAL"}[o.status] || "PENDING";
  return `<article class="ord ${esc(o.status)}"><div class="ordh"><span class="oic">${IC.bag}</span><div><b>${esc(o.name)}</b><small>${esc(o.pkg)} × ${esc(o.qty)}</small></div><span class="stt ${esc(o.status)}">${lab}</span></div>
    <div class="ordm"><b>${cp(o.total)}</b><small>${IC.clock} ${esc(fmtDate(o.ts))}</small></div>
    ${o.status === "done" ? keyBoxes(o, o.__opt) : ""}
    <div class="ordid"><code>${esc(o.id)}</code><button type="button" class="sm" data-act="trk" data-id="${esc(o.id)}">${IC.track}Lacak</button><button type="button" class="sm" data-act="cp" data-id="${esc(o.id)}">${IC.copy}Salin</button></div>${o.status === "pending" && PG.name !== "order" ? `<button type="button" class="cta" data-act="payview" data-id="${esc(o.id)}" style="width:100%;margin-top:10px;padding:11px;font-size:14px">${o.method === "Saldo" ? "Lanjut bayar" : "Lihat QRIS"}</button>` : ""}</article>`;
}
function trackOrder(id){
  id = String(id || "").trim().toUpperCase(); const out = $("trkOut"); if(!out) return;
  if(!id){ out.innerHTML = `<div class="err">Isi ID pesanan dulu.</div>`; return; }
  const o = lsGet("alstore_orders", []).find(x => x.id.toUpperCase() === id);
  out.innerHTML = o ? orderCard(o) + `<p class="mut">Status diperbarui admin. Tanya admin bila pesananmu belum diproses.</p>`
    : `<div class="pgcard"><p class="mut">ID ini tidak ditemukan di perangkat ini. Kirim ID ke admin untuk dicek.</p><a class="cta" style="text-decoration:none" href="${CHAT_URL}">Tanya admin</a></div>`;
}
$("pgBack").onclick = () => goBack(() => { if(PG.name === "guide" && PG.oid){ PG.oid = ""; PG.plat = ""; renderPage(); window.scrollTo(0, 0); replaceUrl(null, "panduan"); } else { leavePage(); REOPEN = true; maybeReopenDrawer(); } });
$("pgBody").addEventListener("input", e => {
  if(e.target.id === "kq"){ PG.q = e.target.value; fillKeys(); return; }
  if(e.target.id === "gq"){ PG.q = e.target.value; fillGuideList(); return; }
  if(e.target.id === "depIn"){ const v = +String(e.target.value).replace(/\D/g, "") || 0; PG.dep = v; e.target.value = v ? rp(v) : ""; }
});
$("pgBody").addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if(!b) return; const a = b.dataset.act;
  if(a === "tab"){ PG.tab = b.dataset.t; renderPage(); replaceUrl(null, slugOfPage(PG.name, PG.tab)); }   /* ganti tab = halaman yang sama, jangan tambah riwayat back */
  else if(a === "filter"){ PG.filter = b.dataset.f; renderPage(); }
  else if(a === "quick"){ PG.dep = +b.dataset.v; renderPage(); }
  else if(a === "depchk"){ depCheck(true); }
  else if(a === "depm"){ if(DEP.method !== b.dataset.m){ DEP.method = b.dataset.m; renderPage(); } }
  else if(a === "cp" || a === "cpk") copyText(b.dataset.id);
  else if(a === "payview"){ showPage("order", "a", b.dataset.id); }
  else if(a === "trk"){ if(PG.name !== "orders") showPage("orders", "b"); PG.tab = "b"; renderPage(); replaceUrl(null, slugOfPage(PG.name, "b")); $("trkIn").value = b.dataset.id; trackOrder(b.dataset.id); }
  else if(a === "track") trackOrder($("trkIn").value);
  else if(a === "home"){ clearGuestLock(); DRAWER_RET = false; leavePage(); }
  else if(a === "hist") showPage("orders", "a");
  else if(a === "guide") showPage("guide", "a", "");
  else if(a === "gopen"){ PG.oid = b.dataset.id; if(PG.name !== "guide"){ showPage("guide", "a", b.dataset.id); } else { PG.plat = ""; renderPage(); window.scrollTo(0, 0); pushUrl(null, "panduan", pgExtra()); } }
  else if(a === "gback") $("pgBack").onclick();
  else if(a === "plat"){ PG.plat = b.dataset.v; renderPage(); }
  else if(a === "account-refresh"){ accountRefreshBalance(b); }
  else if(a === "account-save"){ accountProfileSave(); }
  else if(a === "account-logout"){ runLoad(() => { USER = null; DBAL.idr = null; DBAL.usd = null; try{ localStorage.removeItem("alstore_user"); }catch(_){} try{ cloudSignOut(); }catch(_){} S.guest = ""; fillBuyer(); closeAll(); syncPay(); flash("Kamu sudah keluar."); showHome(); }); }
  else if(a === "ksort"){ PG.sort = b.dataset.v; renderPage(); }
  else if(a === "gdone"){ const d = lsGet("alstore_gdone", {}); d[b.dataset.k] = !d[b.dataset.k]; lsSet("alstore_gdone", d); renderPage(); }
  else if(a === "dlf"){ const u = b.dataset.u; if(/^https?:\/\//i.test(u)) window.open(u, "_blank", "noopener"); else flash("Link unduhan belum diisi admin."); }
  else if(a === "video"){ const u = b.dataset.u; if(/^https?:\/\//i.test(u)) window.open(u, "_blank", "noopener"); else flash("Link video belum tersedia."); }
  else if(a === "eye"){ const c = b.parentNode.querySelector("code"); if(c){ const hid = c.dataset.hid === "1"; c.textContent = hid ? c.dataset.full : maskKey(c.dataset.full); c.dataset.hid = hid ? "0" : "1"; b.innerHTML = hid ? IC.xeyeoff : IC.xeye; } }
  else if(a === "pay"){ const od = lsGet("alstore_orders", []).find(x => x.id === PG.oid); if(od && od.drip) doCheck(PG.oid, true); else oqCheck(PG.oid, true); }
  else if(a === "oqretry"){ OQ.err = ""; renderPage(); }
  else if(a === "doretry"){ DO.err[PG.oid] = ""; renderPage(); }
  else if(a === "cancel"){
    const o0 = lsGet("alstore_orders", []).find(x => x.id === PG.oid);
    if(o0 && o0.drip){ doCancel(PG.oid); return; }
    if(o0 && o0.pay){ agpCall({action: "cancel", id: o0.pay.id}).catch(() => {}); }
    oqStop(); setOrderStatus(PG.oid, "fail"); clearGuestLock(); renderPage();
  }
  else if(a === "deposit"){ depCreate(); }
  else if(a === "ppcat"){ PG.cat = b.dataset.id; PG.brand = ""; PG.sel = ""; PG.q = ""; PG.ppno = ""; PG.ppzone = ""; renderPage(); }
  else if(a === "ppbrand"){ PG.brand = b.dataset.b; renderPage(); }
  else if(a === "ppsel"){ PG.sel = b.dataset.id; renderPage(); const f = $("ppForm"); if(f) f.scrollIntoView({block:"center"}); }
  else if(a === "ppretry"){ PPD.err = ""; renderPage(); }
  else if(a === "ppob"){ ppBuy(); }
  else if(a === "ppdep"){ showPage("deposit"); }
  else if(a === "asadd"){ asApply(1); }
  else if(a === "assub"){ asApply(-1); }
  else if(a === "like"){
    const u = $("uidIn").value.replace(/\D/g, ""), er = $("uidErr");
    if(u.length < 6 || u.length > 14){ er.textContent = "UID Free Fire tidak valid."; return; }
    er.textContent = "";
    window.open(waLink((PG.tab === "a" ? "Halo admin, saya mau cek ID Free Fire.\nUID: " : "Halo admin, saya mau cek status like.\nUID: ") + u), "_blank", "noopener");
  }
});

/* ---------- init ---------- */
/* PWA tanpa file tambahan: manifest + ikon dibuat langsung dari sini */
(function(){
  const run = im => { try{
    const letter = ((CONFIG.brandA.match(/[A-Za-z0-9]/) || ["A"])[0]).toUpperCase();
    const mk = n => { const c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d");
      if(im){ g.fillStyle = "#07040f"; g.fillRect(0, 0, n, n); g.globalCompositeOperation = "lighten"; g.drawImage(im, n*.08, n*.08, n*.84, n*.84); return c.toDataURL("image/png"); }
      g.fillStyle = "#8b3df5"; g.fillRect(0, 0, n, n); g.fillStyle = "#fff"; g.font = "800 " + Math.round(n*.6) + "px sans-serif";
      g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(letter, n/2, n/2 + n*.04); return c.toDataURL("image/png"); };
    const i192 = mk(192), i512 = mk(512), name = brandName();
    const man = {name: name, short_name: name, description: "Toko digital otomatis 24 jam.",
      start_url: location.origin + "/", scope: location.origin + "/", id: location.origin + "/", display: "standalone", orientation: "portrait",
      background_color: "#07040f", theme_color: "#07040f",
      icons: [{src:i192, sizes:"192x192", type:"image/png", purpose:"any"}, {src:i512, sizes:"512x512", type:"image/png", purpose:"any"}, {src:i512, sizes:"512x512", type:"image/png", purpose:"maskable"}]};
    const l = document.createElement("link"); l.rel = "manifest";
    l.href = "data:application/manifest+json;charset=utf-8," + encodeURIComponent(JSON.stringify(man));
    document.head.appendChild(l);
    const a = document.createElement("link"); a.rel = "apple-touch-icon"; a.href = i192; document.head.appendChild(a);
  }catch(_){} };
  const lg = DB.shop && DB.shop.logo; if(lg){ const im = new Image(); im.onload = () => run(im); im.onerror = () => run(null); im.src = lg; } else run(null);
})();

/* ================= PRODUK DRIP (otomatis dari Worker) + PANEL ADMIN HARGA ================= */
const DRIP = {url: String(CONFIG.dripUrl || "").replace(/\/$/, ""), loading: null, pending: false, failed: false};
if(DRIP.url){ DB.products = []; DRIP.pending = true; }   /* produk contoh tidak ditampilkan; produk asli dari Drip */
const DRIP_PLAT = {"Android": "ANDROID", "iOS": "iOS", "Android & iOS": "ANDROID + iOS"};
function dripHue(t){ let h = 0; for(const c of String(t)) h = (h * 31 + c.charCodeAt(0)) % 50; return 262 + h; }
function dripMap(p){
  return {id: "d-" + p.code, name: p.title, short: p.title, cat: String(p.category || "Lainnya").toUpperCase().replace(/-/g, " ").replace(/\s+/g, " ").trim(), platform: DRIP_PLAT[p.platform] || String(p.platform || "ANDROID").toUpperCase(),
    hue: dripHue(p.code), img: p.image || "", sold: 0, popular: 0, drip: 1,
    packages: (p.items || []).map(i => [i.duration || i.label, i.price, i.sku, i.status, i.stock])};
}
const DRIP_CK = "alstore_catalog_v1";
let dripRetry = 0;
function dripApply(j){
  const list = normDB({products: j.products.map(dripMap)}).products;
  if(!list.length) throw new Error("kosong");
  DB.products = list; DRIP.failed = false;
  applyResellerProducts(); captureBase(); applyMarkup(); applyAdminCost(); applyResellerMarkup(); applyPlatOverride(); refreshAll();
  if(PG.name==="rm") renderRM();
  if(isAdmin() && !(DCOST && DCOST.map)) dripCostLoad();
  return list;
}
/* Akun admin: harga produk Drip = harga modal (item.cost dari /admin/catalog), dibayar dari saldo Drip.
   Server checkout memakai harga yang sama untuk admin, jadi angka di layar = angka yang dipotong. */
var DCOST = {map: null, busy: false};
function applyAdminCost(){
  const on = isAdmin() && DCOST && DCOST.map;
  DB.products.forEach(p => { if(!p.drip) return; p.packages.forEach((k, i) => { const c = on ? DCOST.map[k[2]] : null; k[1] = c != null ? c : (p.base && p.base[i] != null ? p.base[i] : k[1]); }); });
}
async function dripCostLoad(){
  if(!DCOST) DCOST = {map: null, busy: false};
  if(!DRIP.url || !isAdmin() || DCOST.busy) return;
  DCOST.busy = true;
  try{
    const s = await ppSession(); if(!s) return;
    const r = await fetch(DRIP.url + "/admin/catalog", {method: "POST", headers: {"Content-Type": "application/json", Authorization: "Bearer " + s.session.access_token}, body: "{}"});
    const j = await r.json().catch(() => ({}));
    if(!r.ok || !Array.isArray(j.products)) return;
    const m = {}, member = {};
    j.products.forEach(p => (p.items || []).forEach(i => {
      const c = Math.ceil(+i.cost); if(c > 0) m[i.sku] = c;
      const mp = Math.ceil(+(i.manual || i.auto || i.price) || 0); if(mp > 0) member[i.sku] = mp;
    }));
    DCOST.map = m; DMEMBER.map = member; applyAdminCost(); applyResellerMarkup(); refreshAll(); if(PG.name==="rm") renderRM();
  }catch(_){}
  finally{ DCOST.busy = false; }
}
function dripCostReset(){ DCOST.map = null; applyAdminCost(); try{ refreshAll(); }catch(_){} }
function dripLoad(fresh){
  if(!DRIP.url) return Promise.resolve(false);
  if(DRIP.loading) return DRIP.loading;
  /* katalog tersimpan di HP ditampilkan dulu (instan), lalu diperbarui dari Worker di belakang layar */
  if(!DB.products.length){
    try{
      const c = JSON.parse(localStorage.getItem(DRIP_CK) || "null");
      if(c && c.j && Array.isArray(c.j.products) && Date.now() - c.t < 7 * 864e5){ dripApply(c.j); DRIP.pending = false; renderGrid(); }
    }catch(_){}
  }
  DRIP.loading = fetch(DRIP.url + "/catalog" + (fresh === true ? "?_fresh=" + Date.now() : ""), fresh === true ? {cache: "no-store", headers: {"Cache-Control": "no-cache, no-store"}} : undefined).then(r => r.json().then(j => ({ok: r.ok, j}))).then(({ok, j}) => {
    if(!ok || !Array.isArray(j.products)) throw new Error("catalog");
    const list = dripApply(j);
    try{ localStorage.setItem(DRIP_CK, JSON.stringify({t: Date.now(), j})); }catch(_){}
    /* ada produk yang fotonya belum terisi di Worker -> coba lagi diam-diam, tanpa perlu muat ulang halaman */
    /* Worker mengisi foto bertahap (maks 40 produk per putaran), produk urutan belakang (W/X/Z) baru kebagian di putaran akhir.
       Ulangi tanpa cache browser (Worker kasih max-age 15 dtk) sampai semua foto terisi. */
    if(list.some(p => !p.img) && dripRetry < 15){ dripRetry++; setTimeout(() => dripLoad(true), 5500); } else dripRetry = 0;
    return true;
  }).catch(() => { if(!DB.products.length){ DRIP.failed = true; renderGrid(); } return false; }).finally(() => { DRIP.loading = null; DRIP.pending = false; });
  return DRIP.loading;
}

var DRA = null;
function renderDRP(){
  $("pgTitle").textContent = "Produk Drip & Harga";
  if(!DRA){ DRA = {data: null, edits: {}, err: "", busy: false}; draFetch(); }
  draPaint();
}
async function draFetch(){
  const me = DRA; if(!me) return;
  try{
    const s = await ppSession(); if(!s) throw new Error("Login Google sebagai admin dulu.");
    const r = await fetch(DRIP.url + "/admin/catalog", {method: "POST", headers: {"Content-Type": "application/json", Authorization: "Bearer " + s.session.access_token}, body: "{}"});
    const j = await r.json().catch(() => ({}));
    if(!r.ok) throw new Error(j.error || "Gagal memuat produk Drip.");
    me.data = j; me.err = "";
  }catch(e){ me.err = String((e && e.message) || e); }
  if(DRA === me && PG.name === "admindrip") draPaint();
}
const draNum = v => { const n = Math.round(+String(v).replace(/[^0-9]/g, "")); return n > 0 ? n : null; };
function draState(it){
  const e = DRA.edits[it.sku] || {};
  return {manual: "price" in e ? e.price : it.manual, hidden: "hidden" in e ? e.hidden : it.hidden};
}
function draShow(it){
  const st = draState(it), price = st.manual || it.auto, gain = price - it.cost;
  return `${rp(price)} · untung ${gain >= 0 ? rp(gain) : "-" + rp(-gain)}`;
}
function draPaint(){
  const box = $("pgBody"); if(!DRA) return;
  if(DRA.err && !DRA.data){ box.innerHTML = `<p class="empty" style="text-align:center">${esc(DRA.err)}</p><button type="button" class="cta" data-dra="reload">Coba lagi</button>`; return; }
  if(!DRA.data){ box.innerHTML = `<p class="empty" style="text-align:center">Memuat produk Drip…</p>`; return; }
  const d = DRA.data;
  const cards = d.products.map(p => {
    const pk = "P:" + p.code, ph = pk in DRA.edits && "hidden" in DRA.edits[pk] ? DRA.edits[pk].hidden : p.hidden;
    const rows = p.items.map(it => {
      const st = draState(it), lab = it.status === "ready" ? "Stok " + it.stock : it.status === "maintenance" ? "Maintenance" : "Stok habis";
      return `<div class="hist" style="display:block;margin-top:8px">
        <b>${esc(it.duration)}</b> <small class="mut">· ${esc(lab)} · ${esc(it.sku)}</small><br>
        <small class="mut">Modal ${rp(it.cost)} · Otomatis ${rp(it.auto)}</small>
        <div style="display:flex;gap:8px;align-items:center;margin-top:6px">
          <input class="in" data-dk="${esc(it.sku)}" inputmode="numeric" placeholder="Harga manual (Rp)" value="${st.manual || ""}" style="flex:1">
          <label style="white-space:nowrap;font-size:13px"><input type="checkbox" data-dh="${esc(it.sku)}"${st.hidden ? " checked" : ""}> Sembunyi</label></div>
        <small>Harga tampil: <b data-show="${esc(it.sku)}">${draShow(it)}</b></small></div>`;
    }).join("");
    return `<div class="pgcard" data-n="${esc((p.title + " " + p.category).toLowerCase())}"><b>${esc(p.title)}</b> <small class="mut">${esc(p.category)} · ${esc(p.platform)}</small>
      <label style="display:block;margin-top:6px;font-size:13px"><input type="checkbox" data-dh="${esc(pk)}"${ph ? " checked" : ""}> Sembunyikan produk ini dari beranda</label>${rows}</div>`;
  }).join("");
  const y = window.scrollY, q = ($("draQ") && $("draQ").value) || "";
  box.innerHTML = `<p class="mut" style="margin:0 0 10px">Semua produk dari Drip muncul otomatis. Isi <b>Harga manual</b> untuk mematok harga jual per paket (kosong = harga otomatis: modal × kurs ${esc(d.rate)} + untung ${esc(d.markup)}%). Harga tampil di beranda dan halaman produk setelah disimpan.</p>
    ${DRA.err ? `<p class="empty">${esc(DRA.err)}</p>` : ""}
    <input class="in" id="draQ" placeholder="Cari produk…" value="${esc(q)}" style="margin-bottom:10px">
    ${cards || `<p class="empty">Belum ada produk dari Drip.</p>`}
    <button type="button" class="cta" data-dra="save"${DRA.busy ? " disabled" : ""} style="margin-top:0">${DRA.busy ? "Menyimpan…" : "Simpan &amp; terapkan"}</button>`;
  if(q) draFilter(q);
  window.scrollTo(0, y);
}
function draFilter(q){ q = q.trim().toLowerCase(); $("pgBody").querySelectorAll("[data-n]").forEach(c => { c.hidden = !!q && !c.dataset.n.includes(q); }); }
async function draSave(){
  if(!DRA || DRA.busy) return;
  const rows = [], find = k => { for(const p of DRA.data.products){ if("P:" + p.code === k) return {p}; for(const it of p.items) if(it.sku === k) return {it}; } return {}; };
  for(const k of Object.keys(DRA.edits)){
    const f = find(k), e = DRA.edits[k];
    if(f.it){ const st = draState(f.it); rows.push({key: k, price: st.manual || null, hidden: !!st.hidden}); }
    else if(f.p) rows.push({key: k, price: null, hidden: !!e.hidden});
  }
  if(!rows.length){ flash("Belum ada perubahan."); return; }
  DRA.busy = true; draPaint();
  try{
    const s = await ppSession(); if(!s) throw new Error("Login Google sebagai admin dulu.");
    for(let i = 0; i < rows.length; i += 150){
      const r = await fetch(DRIP.url + "/admin/save", {method: "POST", headers: {"Content-Type": "application/json", Authorization: "Bearer " + s.session.access_token}, body: JSON.stringify({items: rows.slice(i, i + 150)})});
      const j = await r.json().catch(() => ({})); if(!r.ok) throw new Error(j.error || "Gagal menyimpan.");
    }
    DRA.edits = {}; DRA.busy = false; DRA.err = "";
    await draFetch(); dripLoad(); flash("Harga disimpan dan diterapkan.");
  }catch(e){ if(DRA){ DRA.busy = false; DRA.err = String((e && e.message) || e); draPaint(); } flash(String((e && e.message) || e)); }
}
$("pgBody").addEventListener("input", e => {
  if(!DRA || !DRA.data || !e.target.dataset) return;
  if(e.target.id === "draQ"){ draFilter(e.target.value); return; }
  const k = e.target.dataset.dk; if(!k) return;
  const v = e.target.value.replace(/[^0-9]/g, ""); if(v !== e.target.value) e.target.value = v;
  (DRA.edits[k] = DRA.edits[k] || {}).price = draNum(v);
  for(const p of DRA.data.products) for(const it of p.items) if(it.sku === k){
    const el = [...$("pgBody").querySelectorAll("[data-show]")].find(x => x.dataset.show === k); if(el) el.textContent = draShow(it);
  }
});
$("pgBody").addEventListener("change", e => {
  if(!DRA || !DRA.data || !e.target.dataset || !e.target.dataset.dh) return;
  (DRA.edits[e.target.dataset.dh] = DRA.edits[e.target.dataset.dh] || {}).hidden = e.target.checked;
});
$("pgBody").addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-dra]"); if(!b || !DRA) return;
  if(b.dataset.dra === "save") draSave();
  else if(b.dataset.dra === "reload"){ DRA.err = ""; draFetch(); draPaint(); }
});
refreshAll();
{
  const _notFound = () => { flash("Produk tidak ditemukan."); try{ history.replaceState({}, "", urlFor(null)); }catch(_){} };
  const _sl = slugFromUrl();
  if(_sl && DRIP.url && !DB.products.some(x => x.slug === _sl)){
    dripLoad().then(() => { if(!routeFromUrl(true)) _notFound(); });
  } else {
    if(!routeFromUrl(true)) _notFound();
    dripLoad();
  }
  try{ syncPpobMenu(); if(isAdmin()){ dripBalLoad(true); dripCostLoad(); } }catch(_){}
}
/* ================= INTRO ASLI (ai-store-intro-v4) DI LOGO + TULISAN HEADER =================
   Kode & aset dari file intro: pecahan kristal, urutan waktu, cahaya putih (mask), bintang kilau, robot.
   Yang disesuaikan hanya tata letak (logo kiri, tulisan kanan, ukuran header). */
(function headerIntro(){
  const top = $("homeTop"), wrap = top && top.querySelector(".wrap");
  const bail = () => { if(top) top.classList.remove("intro-on", "hi-live"); };
  if(!wrap || !$("homeView") || $("homeView").hidden || matchMedia("(prefers-reduced-motion: reduce)").matches){ bail(); return; }
  const AS = {"e": "assets/image-f164101c.webp", "w": "assets/image-6d6ca0e8.webp", "m": "assets/image-e8a3713e.webp", "a": "assets/image-afa18336.webp", "b": "assets/image-cd3f871c.webp"};
  const stage = document.createElement("div"); stage.id = "hiStage"; stage.setAttribute("aria-hidden", "true");
  stage.innerHTML = `<canvas id="hiSh"></canvas>
    <div class="hl hemb"><img id="hiE" alt="" src="${AS.e}"></div>
    <div class="hl hword"><div class="hwrap"><img id="hiW" alt="" src="${AS.w}">
      <div class="hstar sA" style="left:17.9426%;top:20.1913%;width:11.6627%;height:15.4091%;background-image:url(${AS.a})"></div>
      <div class="hstar sB" style="left:69.3780%;top:66.9501%;width:13.4569%;height:15.4091%;background-image:url(${AS.b})"></div>
    </div></div>
    <div class="hveil" id="hiVA"></div><div class="hveil" id="hiVB"></div>
    <div id="hiBot"><svg viewBox="0 0 100 140" aria-hidden="true">
      <defs>
        <linearGradient id="hgs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f0ff"/><stop offset="1" stop-color="#a596d4"/></linearGradient>
        <linearGradient id="hgp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b86bff"/><stop offset="1" stop-color="#5a1fc2"/></linearGradient>
      </defs>
      <g class="legL"><rect x="35" y="96" width="12" height="30" rx="6" fill="url(#hgs)" stroke="#2a1055" stroke-width="2"/><rect x="30" y="120" width="22" height="13" rx="6.5" fill="url(#hgp)" stroke="#2a1055" stroke-width="2"/></g>
      <g class="legR"><rect x="53" y="96" width="12" height="30" rx="6" fill="url(#hgs)" stroke="#2a1055" stroke-width="2"/><rect x="48" y="120" width="22" height="13" rx="6.5" fill="url(#hgp)" stroke="#2a1055" stroke-width="2"/></g>
      <rect x="28" y="56" width="44" height="46" rx="12" fill="url(#hgp)" stroke="#2a1055" stroke-width="2"/>
      <circle cx="50" cy="79" r="9" fill="#12062a"/><circle cx="50" cy="79" r="5" fill="#f0c4ff"/>
      <g class="armL"><rect x="15" y="60" width="12" height="34" rx="6" fill="url(#hgs)" stroke="#2a1055" stroke-width="2"/></g>
      <g class="armR"><rect x="73" y="60" width="12" height="34" rx="6" fill="url(#hgs)" stroke="#2a1055" stroke-width="2"/></g>
      <rect x="43" y="50" width="14" height="9" rx="3" fill="#7a6bb0" stroke="#2a1055" stroke-width="2"/>
      <rect x="14" y="26" width="8" height="16" rx="4" fill="url(#hgp)" stroke="#2a1055" stroke-width="2"/>
      <rect x="78" y="26" width="8" height="16" rx="4" fill="url(#hgp)" stroke="#2a1055" stroke-width="2"/>
      <rect x="20" y="12" width="60" height="42" rx="17" fill="url(#hgs)" stroke="#2a1055" stroke-width="2"/>
      <rect x="28" y="22" width="44" height="23" rx="11" fill="#12062a"/>
      <ellipse class="eye" cx="40" cy="33.5" rx="5.2" ry="6.2" fill="#f0c4ff"/><ellipse class="eye" cx="60" cy="33.5" rx="5.2" ry="6.2" fill="#f0c4ff"/>
      <line x1="50" y1="12" x2="50" y2="5" stroke="#2a1055" stroke-width="3"/><circle cx="50" cy="4" r="4.2" fill="#ff7bff" stroke="#2a1055" stroke-width="1.5"/>
    </svg></div>`;
  wrap.appendChild(stage);
  const sh = $("hiSh"), sctx = sh.getContext("2d"), imgE = $("hiE"), imgW = $("hiW"), bot = $("hiBot");

  /* ---- timeline (detik) — sama dengan intro asli ---- */
  const T = {eStart: .15, eDur: .95, eSpread: .6, glide0: 2.05, glide1: 2.75, wStart: 2.35, wDur: .9, wSpread: .45, wHand: 3.75};
  let W = 0, H = 0, dpr = 1, t0 = 0, raf = 0, E = null, Wd = null, flags = {}, started = false, lastF = 0;
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeIO = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

  /* ---- tata letak: logo di kiri, tulisan di kanan (mengikuti posisi logo & tulisan header) ---- */
  let Se = 0, EX = 0, EY = 0, Sw = 0, WW = 0, WCX = 0, WYT = 0, X0 = 0, X1 = 0, YT = 0, YB = 0, SW_ = 0;
  const rel = el => { if(!el) return null; const s = stage.getBoundingClientRect(), b = el.getBoundingClientRect(); return {x: b.left - s.left, y: b.top - s.top, w: b.width, h: b.height}; };
  function layout(){
    const lr = rel($("logo")), br = rel($("brand") && $("brand").querySelector(".brandimg"));
    if(!lr || !br || lr.w < 8 || br.w < 8) return false;
    const sr = stage.getBoundingClientRect(); SW_ = sr.width;
    Se = lr.h * 1.15; EX = lr.x + lr.w / 2; EY = lr.y + lr.h / 2 - Se / 2;
    const boxW = br.w / .966; Sw = boxW / 1.7767; WW = 1.7767 * Sw;
    WCX = br.x + br.w / 2 - (.5028 - .5) * boxW; WYT = br.y + br.h / 2 - Sw / 2;
    X0 = lr.x - 4; X1 = br.x + br.w; YT = lr.y - 1; YB = lr.y + lr.h + 1;
    const st = stage.style;
    st.setProperty("--se", Se + "px"); st.setProperty("--ex", EX + "px"); st.setProperty("--ey", EY + "px");
    st.setProperty("--sw", Sw + "px"); st.setProperty("--wx", WCX + "px"); st.setProperty("--wy", WYT + "px");
    buildPath(); layoutVeil();
    return true;
  }
  function resize(){
    if(!layout()) return;
    dpr = Math.min(devicePixelRatio || 1, 2);
    const sr = stage.getBoundingClientRect();
    W = sh.width = Math.max(1, Math.round(sr.width * dpr)); H = sh.height = Math.max(1, Math.round(sr.height * dpr));
  }

  /* ---- robot ---- */
  let path = [], cum = [], plen = 0, lastFlip = 1, curTilt = 0, sat = false;
  function buildPath(){
    const pts = [[EX, EY + .06 * Se], [(EX + X1) / 2, YT], [X1, YT], [X1, (YT + YB) / 2], [X1, YB], [(X0 + X1) / 2, YB], [X0, YB], [X0, (YT + YB) / 2], [X0, YT], [(X0 + EX) / 2, YT]];
    const n = pts.length, P = i => pts[(i + n) % n]; path = [];
    for(let i = 0; i < n; i++) for(let j = 0; j < 24; j++){
      const u = j / 24, u2 = u * u, u3 = u2 * u, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
      const f = k => .5 * (2 * b[k] + (-a[k] + c[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u2 + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * u3);
      path.push([f(0), f(1)]);
    }
    cum = [0]; for(let i = 1; i <= path.length; i++){ const p = path[i - 1], q = path[i % path.length]; cum.push(cum[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
    plen = cum[path.length];
  }
  function ptAt(d){
    d = ((d % plen) + plen) % plen; let lo = 0, hi = path.length;
    while(hi - lo > 1){ const m = (lo + hi) >> 1; if(cum[m] <= d) lo = m; else hi = m; }
    const p = path[lo], q = path[(lo + 1) % path.length], seg = cum[lo + 1] - cum[lo] || 1, u = (d - cum[lo]) / seg;
    return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
  }
  const outBack = p => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); };
  const R0 = T.wHand + .2, POP = .6, WAVE = .9, LAP = 7;
  function robot(t){
    if(!path.length) return;
    if(t < R0){ bot.style.display = "none"; return; }
    bot.style.display = "block";
    const bw = .2 * Se, bh = bw * 1.4; bot.style.width = bw + "px"; bot.style.height = bh + "px";
    const st = path[0], u = t - R0, speed = plen / LAP;
    let x, y, sc = 1, cls = "", bob = 0, tiltT = 0;
    if(u < POP){
      const p = u / POP, e = 1 - Math.pow(1 - p, 3), y0 = EY + .2 * Se;
      x = EX; y = y0 + (st[1] - y0) * e - Math.sin(Math.PI * p) * .12 * Se; sc = Math.max(.05, .15 + .85 * outBack(p));
    }else if(u < POP + WAVE){ x = st[0]; y = st[1]; cls = "wave"; }
    else{
      const tw = u - POP - WAVE;
      if(tw >= LAP) sat = true;
      if(!sat && tw < LAP){
        const d = tw * speed, a = ptAt(d), b = ptAt(d + 6);
        x = a[0]; y = a[1]; cls = "walk";
        const dx = b[0] - a[0], dy = b[1] - a[1];
        if(Math.abs(dx) > .35) lastFlip = dx > 0 ? 1 : -1;
        tiltT = Math.max(-16, Math.min(16, dy / (Math.hypot(dx, dy) || 1) * lastFlip * 20));
        bob = Math.abs(Math.sin(u * Math.PI / .46)) * .012 * Se;
      }else{
        const k = Math.min(1, Math.max(0, (tw - LAP)) / .5), e = 1 - Math.pow(1 - k, 3);
        x = st[0]; y = st[1] + .11 * bh * e; cls = "sit";
      }
    }
    curTilt += (tiltT - curTilt) * .15;
    bot.className = cls;
    bot.style.transform = `translate(${x - bw / 2}px,${y - bob - bh}px) rotate(${curTilt}deg) scale(${lastFlip * sc},${sc})`;
  }

  /* ---- cahaya putih (veil) ---- */
  const veilA = $("hiVA"), veilB = $("hiVB");
  const V0 = T.wHand + .15, VD = 3.2, GAP = .9;
  function layoutVeil(){
    const img = `url(${AS.e}), url(${AS.m})`, size = `${Se}px ${Se}px, ${WW}px ${Sw}px`, pos = `${EX - Se / 2}px ${EY}px, ${WCX - WW / 2}px ${WYT}px`;
    for(const v of [veilA, veilB]){
      v.style.webkitMaskImage = v.style.maskImage = img;
      v.style.webkitMaskSize = v.style.maskSize = size;
      v.style.webkitMaskPosition = v.style.maskPosition = pos;
    }
  }
  function veil(t){
    if(t < V0) return;
    const u = ((t - V0) % (VD + GAP)) / VD;
    if(u > 1){ veilA.style.opacity = veilB.style.opacity = 0; return; }
    const band = .6 * Se * 1.9, from = X1 + band, to = X0 - band, sx = from - (from - to) * u, fade = Math.min(1, Math.sin(Math.PI * u) * 1.8);
    const g = a => `linear-gradient(90deg,rgba(255,255,255,0) ${sx - band}px,rgba(255,255,255,${a}) ${sx}px,rgba(255,255,255,0) ${sx + band}px)`;
    veilA.style.backgroundImage = g(.55); veilB.style.backgroundImage = g(.26);
    veilA.style.opacity = veilB.style.opacity = fade;
  }

  /* ---- pecahan segitiga dari gambar ---- */
  function buildMesh(img, cols0, keep){
    const w = img.naturalWidth, h = img.naturalHeight, c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d", {willReadFrequently: true}); x.drawImage(img, 0, 0);
    const data = x.getImageData(0, 0, w, h).data;
    const px = (X, Y) => { X = clamp(Math.round(X), 0, w - 1); Y = clamp(Math.round(Y), 0, h - 1); return data[(Y * w + X) * 4 + 3]; };
    const cols = cols0, rows = Math.max(3, Math.round(cols0 * h / w)), cw = w / cols, ch = h / rows, P = [], out = [];
    for(let r = 0; r <= rows; r++){ P[r] = []; for(let q = 0; q <= cols; q++){
      const edge = r === 0 || q === 0 || r === rows || q === cols;
      P[r][q] = [q * cw + (edge ? 0 : rnd(-.38, .38) * cw), r * ch + (edge ? 0 : rnd(-.38, .38) * ch)];
    }}
    const add = (a, b, c2) => {
      const cx = (a[0] + b[0] + c2[0]) / 3, cy = (a[1] + b[1] + c2[1]) / 3;
      const samples = [[cx, cy], a, b, c2, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [(b[0] + c2[0]) / 2, (b[1] + c2[1]) / 2]];
      if(!samples.some(s => px(s[0], s[1]) > keep)) return;
      const p = [[a[0] - cx, a[1] - cy], [b[0] - cx, b[1] - cy], [c2[0] - cx, c2[1] - cy]];
      const xs = p.map(v => v[0] * 1.05), ys = p.map(v => v[1] * 1.05);
      out.push({cx, cy, p, bx: Math.min(...xs) - 1, by: Math.min(...ys) - 1, bw: Math.max(...xs) - Math.min(...xs) + 2, bh: Math.max(...ys) - Math.min(...ys) + 2});
    };
    for(let r = 0; r < rows; r++) for(let q = 0; q < cols; q++){
      const a = P[r][q], b = P[r][q + 1], c2 = P[r + 1][q + 1], d = P[r + 1][q];
      if(Math.random() < .5){ add(a, b, c2); add(a, c2, d); } else { add(a, b, d); add(b, c2, d); }
    }
    return out;
  }
  function seed(list, mode){
    for(const s of list){
      const a = rnd(0, Math.PI * 2), dist = mode === "E" ? rnd(.35, 1.0) : rnd(.4, 1.1);
      s.sx = Math.cos(a) * dist * W * (mode === "W" ? .8 : .55);
      s.sy = Math.sin(a) * dist * H * .9;
      s.rot = rnd(-5, 5); s.s0 = rnd(.25, 1.9); s.d = Math.random();
    }
    list.sort(() => Math.random() - .5);
  }
  function drawShards(list, img, k, t, start, dur, spread, pose, additive){
    const g = pose(t), iw = img.naturalWidth, ih = img.naturalHeight;
    sctx.globalCompositeOperation = additive ? "lighter" : "source-over";
    for(const s of list){
      const p = clamp((t - start - s.d * spread) / dur, 0, 1);
      if(p <= 0) continue;
      const e = 1 - Math.pow(1 - p, 3);
      const bx = g.cx + (s.cx - iw / 2) * k * g.sc, by = g.cy + (s.cy - ih / 2) * k * g.sc;
      sctx.save();
      sctx.translate(bx + s.sx * (1 - e), by + s.sy * (1 - e));
      sctx.rotate(s.rot * (1 - e));
      const sc = g.sc * k * (s.s0 + (1 - s.s0) * e);
      sctx.scale(sc, sc);
      sctx.globalAlpha = Math.min(1, p * 4);
      sctx.beginPath();
      const f = 1.05;
      sctx.moveTo(s.p[0][0] * f, s.p[0][1] * f); sctx.lineTo(s.p[1][0] * f, s.p[1][1] * f); sctx.lineTo(s.p[2][0] * f, s.p[2][1] * f);
      sctx.closePath(); sctx.clip();
      sctx.drawImage(img, s.cx + s.bx, s.cy + s.by, s.bw, s.bh, s.bx, s.by, s.bw, s.bh);
      sctx.restore();
    }
  }
  /* logo: berkumpul di tengah header lalu meluncur ke posisinya di kiri */
  function emblemPose(t){
    const gp = easeIO(clamp((t - T.glide0) / (T.glide1 - T.glide0), 0, 1));
    const big = Math.min(1.36, .9 * Math.min(W, H) / (Se * dpr));
    return {cx: W / 2 + (EX * dpr - W / 2) * gp, cy: (EY + Se / 2) * dpr, sc: big + (1 - big) * gp};
  }
  const wordPose = () => ({cx: WCX * dpr, cy: (WYT + Sw / 2) * dpr, sc: 1});

  function frame(now){
    raf = requestAnimationFrame(frame);
    if(document.hidden || $("homeView").hidden) return;
    const t = (now - t0) / 1000;
    if(t > T.wHand + .5 && now - lastF < 33) return;      /* setelah intro selesai: ±30 fps, hemat baterai */
    lastF = now;
    sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.clearRect(0, 0, W, H);
    if(E && t < T.glide1 + .35){ drawShards(E, imgE, (Se * dpr) / imgE.naturalWidth, t, T.eStart, T.eDur, T.eSpread, emblemPose, false); }
    if(Wd && t < T.wHand + .35){ drawShards(Wd, imgW, (Sw * dpr) / imgW.naturalHeight, t, T.wStart, T.wDur, T.wSpread, wordPose, true); }
    if(!flags.eOn && t >= T.glide1){ flags.eOn = 1; stage.classList.add("eon"); }
    if(!flags.wOn && t >= T.wHand){ flags.wOn = 1; stage.classList.add("won"); }
    robot(t); veil(t);
  }

  async function play(){
    /* tunggu gambar logo & tulisan header selesai dimuat supaya ukurannya terbaca */
    const lg = $("logo") && $("logo").querySelector("img"), bi = $("brand") && $("brand").querySelector(".brandimg");
    await Promise.all([lg && lg.decode && lg.decode(), bi && bi.decode && bi.decode()].filter(Boolean)).catch(() => {});
    for(let i = 0; i < 30 && !layout(); i++) await new Promise(r => setTimeout(r, 100));
    resize();
    if(!path.length || !Se){ bail(); return; }
    await Promise.all([imgE.decode(), imgW.decode()]).catch(() => {});
    if(!imgE.naturalWidth || !imgW.naturalWidth){ bail(); return; }
    E = buildMesh(imgE, 12, 24); Wd = buildMesh(imgW, 22, 28);
    seed(E, "E"); seed(Wd, "W");
    top.classList.add("hi-live"); top.classList.remove("intro-on");   /* logo & tulisan lama disembunyikan, diganti intro */
    started = true; t0 = performance.now(); raf = requestAnimationFrame(frame);
  }
  if(window.ResizeObserver) new ResizeObserver(() => { if(started) resize(); }).observe(wrap);
  addEventListener("resize", () => { if(started) resize(); });
  setTimeout(() => { if(!started) bail(); }, 8000);
  play().catch(bail);
})();
LOAD_ON = true;
/* halaman dimuat ulang saat back/reload (mis. aplikasi terpasang membuang halaman di memori) -> kembali ke posisi scroll terakhir */
try{
  const nav = performance.getEntriesByType("navigation")[0], t = nav && nav.type;
  if((t === "back_forward" || t === "reload") && !$("homeView").hidden){
    const y = SCR[scrKey()] || 0;
    if(y > 0){ const go = () => window.scrollTo({top: y, left: 0, behavior: "instant"}); go(); setTimeout(go, 150); setTimeout(go, 500); window.addEventListener("load", go, {once:true}); }
  }
}catch(_){}


/* ---------- testimoni pembeli (hanya pembeli dengan pesanan selesai; tampil setelah disetujui admin) ---------- */
const starsTxt = n => "★".repeat(n) + "☆".repeat(5 - n);
async function loadTesti(){
  const sec = $("testiSec"); if(!sec) return;
  try{
    const sb = await cloudClient(); if(!sb) return;
    const {data, error} = await sb.from("testimonials").select("name,rating,body,product_name").eq("approved", true).order("created_at", {ascending: false}).limit(10);
    if(error || !data) return;
    if(!data.length){ $("testiRail").innerHTML = `<p class="mut" style="padding:4px 2px">Belum ada ulasan. Ulasan dari pembeli akan tampil di sini setelah pesanan selesai.</p>`; sec.hidden = false; return; }
    $("testiRail").innerHTML = data.map(t => `<article class="tcard"><div class="tst" role="img" aria-label="Rating ${t.rating} dari 5">${starsTxt(t.rating)}</div><p>${esc(t.body)}</p><small><b>${esc(t.name)}</b>${t.product_name ? " · " + esc(t.product_name) : ""}</small></article>`).join("");
    sec.hidden = false;
  }catch(_){}
}
function reviewBox(o){
  if(!cloudOn() || !o || !o.id) return "";
  return `<div class="pgcard" id="rvBox"><h3 style="margin-bottom:4px">Bagaimana pesananmu?</h3><p class="mut" style="margin-bottom:10px">Ulasan jujur membantu pembeli lain. Tampil setelah dicek admin.</p>
    <div class="rvstars" role="group" aria-label="Beri rating">${[1,2,3,4,5].map(n => `<button type="button" class="on" data-rv-star="${n}" aria-label="${n} bintang">★</button>`).join("")}</div>
    <textarea id="rvText" class="rvtext" maxlength="300" rows="3" placeholder="Tulis pengalamanmu (maks. 300 karakter)"></textarea>
    <button type="button" class="cta" data-rv-send data-rv-order="${esc(o.id)}" style="width:100%;margin-top:10px">Kirim ulasan</button></div>`;
}
let RV_STAR = 5;
document.addEventListener("click", async e => {
  const st = e.target.closest("[data-rv-star]");
  if(st){
    RV_STAR = +st.dataset.rvStar;
    document.querySelectorAll("[data-rv-star]").forEach(b => b.classList.toggle("on", +b.dataset.rvStar <= RV_STAR));
    return;
  }
  const sd = e.target.closest("[data-rv-send]"); if(!sd) return;
  const txt = (($("rvText") || {}).value || "").trim();
  if(txt.length < 3){ flash("Tulis ulasan singkat dulu ya."); return; }
  sd.disabled = true;
  try{
    const sb = await cloudClient(); if(!sb){ flash("Koneksi bermasalah, coba lagi."); return; }
    const s = await sb.auth.getSession();
    if(!s.data || !s.data.session){ flash("Masuk ke akunmu dulu untuk menulis ulasan."); return; }
    const {error} = await sb.from("testimonials").insert({order_id: sd.dataset.rvOrder, rating: RV_STAR, body: txt});
    if(error){ flash(/duplicate|unique/i.test(error.message || "") ? "Kamu sudah menulis ulasan untuk pesanan ini." : "Ulasan hanya bisa untuk pesanan selesai milik akunmu."); return; }
    const box = $("rvBox"); if(box) box.innerHTML = `<h3 style="margin-bottom:4px">Terima kasih!</h3><p class="mut">Ulasanmu sudah masuk dan akan tampil setelah dicek admin.</p>`;
  }catch(_){ flash("Gagal mengirim ulasan, coba lagi."); }
  finally{ sd.disabled = false; }
});
setTimeout(loadTesti, 1000);

/* ---------- Admin: setujui / sembunyikan / hapus ulasan pembeli ---------- */
async function renderTSA(){
  $("pgTitle").textContent = "Ulasan Pembeli";
  $("pgBody").innerHTML = `<p class="mut" style="margin:10px 0 12px">Ulasan baru tampil di beranda setelah kamu setujui.</p><div id="tsaList"><p class="empty">Memuat…</p></div>`;
  const s = await ppSession(), box = $("tsaList"); if(!box) return;
  if(!s){ box.innerHTML = `<p class="empty">Login Google sebagai admin untuk memuat data.</p>`; return; }
  const r = await s.sb.from("testimonials").select("id,name,product_name,rating,body,approved,created_at").order("approved", {ascending: true}).order("created_at", {ascending: false}).limit(100);
  if(r.error){ box.innerHTML = `<p class="empty">Gagal memuat ulasan.</p>`; return; }
  const rows = r.data || [];
  box.innerHTML = rows.length ? rows.map(t => `<div class="pgcard" data-ts-id="${esc(t.id)}" style="margin-bottom:10px">
    <div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline"><b>${esc(t.name)}${t.product_name ? " · " + esc(t.product_name) : ""}</b><small class="mut">${esc(fmtDate(t.created_at))}</small></div>
    <div style="color:#f5a524;letter-spacing:2px;margin:4px 0">${starsTxt(t.rating)}</div>
    <p style="margin:0 0 8px;font-size:14px;line-height:1.5">${esc(t.body)}</p>
    <small class="mut" style="display:block;margin-bottom:10px">${t.approved ? "Tampil di beranda" : "Menunggu persetujuan"}</small>
    <div style="display:flex;gap:8px">${t.approved ? `<button type="button" class="ghost" data-ts-act="hide" style="margin:0;flex:1">Sembunyikan</button>` : `<button type="button" class="cta" data-ts-act="ok" style="margin:0;flex:1">Setujui</button>`}<button type="button" class="ghost" data-ts-act="del" style="margin:0;flex:1">Hapus</button></div></div>`).join("")
    : `<p class="empty" style="text-align:center">Belum ada ulasan masuk.</p>`;
}
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-ts-act]"); if(!b) return;
  const card = b.closest("[data-ts-id]"), id = card && card.dataset.tsId, act = b.dataset.tsAct; if(!id) return;
  if(act === "del" && !confirm("Hapus ulasan ini secara permanen?")) return;
  b.disabled = true;
  try{
    const s = await ppSession(); if(!s){ flash("Login Google sebagai admin dulu."); b.disabled = false; return; }
    const q = s.sb.from("testimonials");
    const r = act === "del" ? await q.delete().eq("id", id).select("id") : await q.update({approved: act === "ok"}).eq("id", id).select("id");
    if(r.error || !r.data || !r.data.length){ flash("Gagal menyimpan. Pastikan login sebagai admin."); b.disabled = false; return; }
    flash(act === "ok" ? "Ulasan disetujui, tampil di beranda." : act === "hide" ? "Ulasan disembunyikan." : "Ulasan dihapus.");
    renderTSA(); loadTesti();
  }catch(_){ flash("Gagal, coba lagi."); b.disabled = false; }
});

/* ---------- jaring pengaman: kabari pengguna bila ada error tak terduga ---------- */
{ let last = 0; const warn = () => { const n = Date.now(); if(n - last < 15000) return; last = n; try{ flash("Ada kendala di halaman. Muat ulang jika ada yang tidak berfungsi."); }catch(_){} };
  window.addEventListener("error", e => { if(e && e.error) warn(); });
  window.addEventListener("unhandledrejection", () => warn()); }


/* Lightweight interface translations for common storefront labels. */
const UI_TRANSLATIONS={
 en:{"CARA PEMBELIAN":"HOW TO BUY","Produk Populer":"Popular Products","Paling banyak terjual minggu ini":"Best sellers this week","Produk Tersedia":"Available Products","Pilih produk, pesan dalam beberapa langkah":"Choose a product and order in a few steps","Cari nama produk pilihanmu...":"Search products...","Kata Pembeli":"Customer Reviews","Ulasan dari pembeli sungguhan":"Reviews from real customers","Informasi":"Information","Layanan":"Services","Cara Beli":"How to Buy","Bantuan / FAQ":"Help / FAQ","Syarat Ketentuan":"Terms & Conditions","Kebijakan Garansi":"Warranty Policy","Kebijakan Privasi":"Privacy Policy","Produk Populer":"Popular Products","Toko online · sistem aktif":"Online store · system active","Lacak Pesanan":"Track Order","Pasang Aplikasi":"Install App","Chat Admin":"Chat Admin","Riwayat Key":"Key History","Panduan Pasang":"Installation Guide","Isi Saldo":"Top Up Balance","Riwayat Order":"Order History","Panel Admin":"Admin Panel","Kembali":"Back","Pilih paket layanan":"Choose a package","Jumlah":"Quantity","Metode pembayaran":"Payment Method","Beli Sekarang":"Buy Now","Total bayar":"Total"},
 zh_tw:{"CARA PEMBELIAN":"購買方式","Produk Populer":"熱門商品","Produk Tersedia":"現有商品","Cari nama produk pilihanmu...":"搜尋商品...","Kata Pembeli":"買家評價","Informasi":"資訊","Layanan":"服務","Cara Beli":"購買方式","Bantuan / FAQ":"幫助 / 常見問題","Syarat Ketentuan":"使用條款","Kebijakan Garansi":"保固政策","Kebijakan Privasi":"隱私政策","Lacak Pesanan":"追蹤訂單","Pasang Aplikasi":"安裝應用程式","Chat Admin":"聯絡客服","Riwayat Key":"金鑰紀錄","Panduan Pasang":"安裝指南","Isi Saldo":"儲值","Riwayat Order":"訂單紀錄","Panel Admin":"管理面板","Jumlah":"數量","Metode pembayaran":"付款方式","Beli Sekarang":"立即購買","Total bayar":"總計"},
 zh_cn:{"CARA PEMBELIAN":"购买方式","Produk Populer":"热门商品","Produk Tersedia":"现有商品","Cari nama produk pilihanmu...":"搜索商品...","Kata Pembeli":"买家评价","Informasi":"信息","Layanan":"服务","Cara Beli":"购买方式","Bantuan / FAQ":"帮助 / 常见问题","Syarat Ketentuan":"条款和条件","Kebijakan Garansi":"保修政策","Kebijakan Privasi":"隐私政策","Lacak Pesanan":"追踪订单","Pasang Aplikasi":"安装应用","Chat Admin":"联系管理员","Riwayat Key":"密钥记录","Panduan Pasang":"安装指南","Isi Saldo":"充值","Riwayat Order":"订单记录","Panel Admin":"管理面板","Jumlah":"数量","Metode pembayaran":"付款方式","Beli Sekarang":"立即购买","Total bayar":"总计"},
 bn:{"CARA PEMBELIAN":"কীভাবে কিনবেন","Produk Populer":"জনপ্রিয় পণ্য","Produk Tersedia":"উপলব্ধ পণ্য","Cari nama produk pilihanmu...":"পণ্য খুঁজুন...","Kata Pembeli":"ক্রেতাদের মতামত","Informasi":"তথ্য","Layanan":"সেবা","Cara Beli":"কেনার নিয়ম","Bantuan / FAQ":"সাহায্য / FAQ","Syarat Ketentuan":"শর্তাবলী","Kebijakan Garansi":"ওয়ারেন্টি নীতি","Kebijakan Privasi":"গোপনীয়তা নীতি","Lacak Pesanan":"অর্ডার ট্র্যাক করুন","Pasang Aplikasi":"অ্যাপ ইনস্টল করুন","Chat Admin":"অ্যাডমিনের সাথে চ্যাট","Riwayat Key":"কী ইতিহাস","Panduan Pasang":"ইনস্টলেশন নির্দেশিকা","Isi Saldo":"ব্যালেন্স যোগ করুন","Riwayat Order":"অর্ডার ইতিহাস","Panel Admin":"অ্যাডমিন প্যানেল","Jumlah":"পরিমাণ","Metode pembayaran":"পেমেন্ট পদ্ধতি","Beli Sekarang":"এখনই কিনুন","Total bayar":"মোট"},
 hi:{"CARA PEMBELIAN":"खरीदने का तरीका","Produk Populer":"लोकप्रिय उत्पाद","Produk Tersedia":"उपलब्ध उत्पाद","Cari nama produk pilihanmu...":"उत्पाद खोजें...","Kata Pembeli":"ग्राहक समीक्षाएँ","Informasi":"जानकारी","Layanan":"सेवाएँ","Cara Beli":"खरीदने का तरीका","Bantuan / FAQ":"सहायता / FAQ","Syarat Ketentuan":"नियम और शर्तें","Kebijakan Garansi":"वारंटी नीति","Kebijakan Privasi":"गोपनीयता नीति","Lacak Pesanan":"ऑर्डर ट्रैक करें","Pasang Aplikasi":"ऐप इंस्टॉल करें","Chat Admin":"एडमिन से चैट करें","Riwayat Key":"की इतिहास","Panduan Pasang":"इंस्टॉलेशन गाइड","Isi Saldo":"बैलेंस जोड़ें","Riwayat Order":"ऑर्डर इतिहास","Panel Admin":"एडमिन पैनल","Jumlah":"मात्रा","Metode pembayaran":"भुगतान का तरीका","Beli Sekarang":"अभी खरीदें","Total bayar":"कुल"},
 vi:{"CARA PEMBELIAN":"CÁCH MUA HÀNG","Produk Populer":"Sản phẩm phổ biến","Produk Tersedia":"Sản phẩm có sẵn","Cari nama produk pilihanmu...":"Tìm sản phẩm...","Kata Pembeli":"Đánh giá khách hàng","Informasi":"Thông tin","Layanan":"Dịch vụ","Cara Beli":"Cách mua hàng","Bantuan / FAQ":"Trợ giúp / FAQ","Syarat Ketentuan":"Điều khoản","Kebijakan Garansi":"Chính sách bảo hành","Kebijakan Privasi":"Chính sách quyền riêng tư","Lacak Pesanan":"Theo dõi đơn hàng","Pasang Aplikasi":"Cài đặt ứng dụng","Chat Admin":"Chat quản trị viên","Riwayat Key":"Lịch sử key","Panduan Pasang":"Hướng dẫn cài đặt","Isi Saldo":"Nạp số dư","Riwayat Order":"Lịch sử đơn hàng","Panel Admin":"Bảng quản trị","Jumlah":"Số lượng","Metode pembayaran":"Phương thức thanh toán","Beli Sekarang":"Mua ngay","Total bayar":"Tổng thanh toán"},
 th:{"CARA PEMBELIAN":"วิธีการซื้อ","Produk Populer":"สินค้ายอดนิยม","Produk Tersedia":"สินค้าที่มี","Cari nama produk pilihanmu...":"ค้นหาสินค้า...","Kata Pembeli":"รีวิวจากลูกค้า","Informasi":"ข้อมูล","Layanan":"บริการ","Cara Beli":"วิธีซื้อ","Bantuan / FAQ":"ช่วยเหลือ / FAQ","Syarat Ketentuan":"ข้อกำหนดและเงื่อนไข","Kebijakan Garansi":"นโยบายการรับประกัน","Kebijakan Privasi":"นโยบายความเป็นส่วนตัว","Lacak Pesanan":"ติดตามคำสั่งซื้อ","Pasang Aplikasi":"ติดตั้งแอป","Chat Admin":"แชทผู้ดูแล","Riwayat Key":"ประวัติคีย์","Panduan Pasang":"คู่มือการติดตั้ง","Isi Saldo":"เติมเงิน","Riwayat Order":"ประวัติคำสั่งซื้อ","Panel Admin":"แผงผู้ดูแล","Jumlah":"จำนวน","Metode pembayaran":"วิธีชำระเงิน","Beli Sekarang":"ซื้อเลย","Total bayar":"ยอดชำระ"}
};
const UI_EXTRA={
 en:{"Mulai dari":"Starting at","Stok tersedia":"In stock","Stok habis":"Out of stock","Pilih paket layanan":"Choose a service package","Metode pembayaran":"Payment method","Jumlah":"Quantity","Maksimal 10 per transaksi":"Maximum 10 per order","Saldo":"Balance","Saldo tidak cukup":"Insufficient balance","Bayar pakai saldo":"Pay with balance","Saldo Drip":"Drip balance","Saldo kamu":"Your balance","Total (":"Total (","item)":" item)","Dengan membeli, kamu menyetujui":"By purchasing, you agree to","dan":"and","FAQ":"FAQ","Cari produk...":"Search products...","Nama":"Name","Nomor WhatsApp":"WhatsApp number","Pilih produk":"Choose a product","Beli":"Buy","Belum ada ulasan. Ulasan dari pembeli akan tampil di sini setelah pesanan selesai.":"No reviews yet. Customer reviews will appear here after an order is completed.","Memuat produk…":"Loading products…","Produk tidak ditemukan.":"No products found.","Maintenance":"Under maintenance","Bayar dari wallet Phantom · tanpa biaya toko":"Pay from Phantom wallet · no store fee","Dari Phantom / dompet BTC · lunas setelah 1 konfirmasi":"From Phantom / BTC wallet · complete after 1 confirmation","Ethereum Mainnet · bayar dari wallet EVM":"Ethereum Mainnet · pay from an EVM wallet","Polygon PoS · bayar dari wallet EVM":"Polygon PoS · pay from an EVM wallet"},
 zh_tw:{"Mulai dari":"起價","Stok tersedia":"有庫存","Stok habis":"缺貨","Pilih paket layanan":"選擇服務方案","Metode pembayaran":"付款方式","Jumlah":"數量","Maksimal 10 per transaksi":"每筆交易最多 10 件","Saldo":"餘額","Saldo tidak cukup":"餘額不足","Bayar pakai saldo":"使用餘額付款","Saldo Drip":"Drip 餘額","Saldo kamu":"你的餘額","Cari produk...":"搜尋商品...","Nama":"姓名","Nomor WhatsApp":"WhatsApp 號碼","Pilih produk":"選擇商品","Beli":"購買","Maintenance":"維護中","FAQ":"常見問題"},
 zh_cn:{"Mulai dari":"起价","Stok tersedia":"有库存","Stok habis":"缺货","Pilih paket layanan":"选择服务套餐","Metode pembayaran":"付款方式","Jumlah":"数量","Maksimal 10 per transaksi":"每笔交易最多 10 件","Saldo":"余额","Saldo tidak cukup":"余额不足","Bayar pakai saldo":"使用余额支付","Saldo Drip":"Drip 余额","Saldo kamu":"你的余额","Cari produk...":"搜索商品...","Nama":"姓名","Nomor WhatsApp":"WhatsApp 号码","Pilih produk":"选择商品","Beli":"购买","Maintenance":"维护中","FAQ":"常见问题"},
 bn:{"Mulai dari":"শুরু","Stok tersedia":"স্টক আছে","Stok habis":"স্টক শেষ","Pilih paket layanan":"প্যাকেজ নির্বাচন করুন","Metode pembayaran":"পেমেন্ট পদ্ধতি","Jumlah":"পরিমাণ","Maksimal 10 per transaksi":"প্রতি লেনদেনে সর্বোচ্চ ১০টি","Saldo":"ব্যালেন্স","Saldo tidak cukup":"পর্যাপ্ত ব্যালেন্স নেই","Bayar pakai saldo":"ব্যালেন্স দিয়ে পেমেন্ট","Saldo Drip":"Drip ব্যালেন্স","Saldo kamu":"আপনার ব্যালেন্স","Cari produk...":"পণ্য খুঁজুন...","Nama":"নাম","Nomor WhatsApp":"WhatsApp নম্বর","Pilih produk":"পণ্য নির্বাচন করুন","Beli":"কিনুন","Maintenance":"রক্ষণাবেক্ষণ","FAQ":"সাধারণ প্রশ্ন"},
 hi:{"Mulai dari":"शुरुआत","Stok tersedia":"स्टॉक उपलब्ध","Stok habis":"स्टॉक खत्म","Pilih paket layanan":"पैकेज चुनें","Metode pembayaran":"भुगतान का तरीका","Jumlah":"मात्रा","Maksimal 10 per transaksi":"प्रति लेनदेन अधिकतम 10","Saldo":"बैलेंस","Saldo tidak cukup":"पर्याप्त बैलेंस नहीं","Bayar pakai saldo":"बैलेंस से भुगतान करें","Saldo Drip":"Drip बैलेंस","Saldo kamu":"आपका बैलेंस","Cari produk...":"उत्पाद खोजें...","Nama":"नाम","Nomor WhatsApp":"WhatsApp नंबर","Pilih produk":"उत्पाद चुनें","Beli":"खरीदें","Maintenance":"रखरखाव","FAQ":"सामान्य प्रश्न"},
 vi:{"Mulai dari":"Giá từ","Stok tersedia":"Còn hàng","Stok habis":"Hết hàng","Pilih paket layanan":"Chọn gói dịch vụ","Metode pembayaran":"Phương thức thanh toán","Jumlah":"Số lượng","Maksimal 10 per transaksi":"Tối đa 10 mỗi giao dịch","Saldo":"Số dư","Saldo tidak cukup":"Số dư không đủ","Bayar pakai saldo":"Thanh toán bằng số dư","Saldo Drip":"Số dư Drip","Saldo kamu":"Số dư của bạn","Cari produk...":"Tìm sản phẩm...","Nama":"Tên","Nomor WhatsApp":"Số WhatsApp","Pilih produk":"Chọn sản phẩm","Beli":"Mua","Maintenance":"Đang bảo trì","FAQ":"Câu hỏi thường gặp"},
 th:{"Mulai dari":"เริ่มต้นที่","Stok tersedia":"มีสินค้า","Stok habis":"สินค้าหมด","Pilih paket layanan":"เลือกแพ็กเกจบริการ","Metode pembayaran":"วิธีชำระเงิน","Jumlah":"จำนวน","Maksimal 10 per transaksi":"สูงสุด 10 รายการต่อธุรกรรม","Saldo":"ยอด余额","Saldo tidak cukup":"ยอด余额ไม่เพียงพอ","Bayar pakai saldo":"ชำระด้วย余额","Saldo Drip":"ยอด余额 Drip","Saldo kamu":"ยอด余额ของคุณ","Cari produk...":"ค้นหาสินค้า...","Nama":"ชื่อ","Nomor WhatsApp":"หมายเลข WhatsApp","Pilih produk":"เลือกสินค้า","Beli":"ซื้อ","Maintenance":"กำลังปรับปรุง","FAQ":"คำถามที่พบบ่อย"}
};
const UI_MORE={
 en:{"Pilih paket layanan":"Choose a service package","Stok tersedia":"In stock","Stok habis":"Out of stock","Maksimal 10 per transaksi":"Maximum 10 per transaction","Saldo tidak cukup":"Insufficient balance","Saldo Drip":"Drip balance","Bayar dari wallet Phantom · tanpa biaya toko":"Pay from Phantom wallet · no store fee","Dari Phantom / dompet BTC · lunas setelah 1 konfirmasi":"From Phantom / BTC wallet · paid after 1 confirmation","Ethereum Mainnet · bayar dari wallet EVM":"Ethereum Mainnet · pay from an EVM wallet","Polygon PoS · bayar dari wallet EVM":"Polygon PoS · pay from an EVM wallet","Belum ada ulasan. Ulasan dari pembeli akan tampil di sini setelah pesanan selesai.":"No reviews yet. Reviews will appear here after an order is completed.","Pilih produk, pesan dalam beberapa langkah":"Choose a product and order in a few steps","Mulai dari":"Starting at","Cari nama produk pilihanmu...":"Search for a product...","Jumlah":"Quantity","Metode pembayaran":"Payment method","Dengan membeli, kamu menyetujui":"By purchasing, you agree to","Syarat & Ketentuan":"Terms & Conditions","Kebijakan Privasi":"Privacy Policy","Ada pertanyaan? Cek":"Questions? See","Total (1 item)":"Total (1 item)","Segera diproses":"Processed shortly","Pesanan berhasil":"Order successful","Pesanan gagal":"Order failed","Memuat...":"Loading...","Memproses...":"Processing...","Tutup":"Close","Simpan":"Save","Batal":"Cancel","Cari":"Search","Masuk":"Sign in","Keluar":"Sign out","Email":"Email","Kata sandi":"Password","Nama pengguna":"Username","Nomor WhatsApp":"WhatsApp number","Salin":"Copy","Lanjutkan":"Continue","Konfirmasi":"Confirm"},
 zh_cn:{"Pilih paket layanan":"选择服务套餐","Stok tersedia":"有货","Stok habis":"缺货","Maksimal 10 per transaksi":"每笔交易最多 10 件","Saldo tidak cukup":"余额不足","Saldo Drip":"Drip 余额","Bayar dari wallet Phantom · tanpa biaya toko":"使用 Phantom 钱包付款 · 无商店手续费","Dari Phantom / dompet BTC · lunas setelah 1 konfirmasi":"使用 Phantom / BTC 钱包付款 · 1 次确认后完成","Ethereum Mainnet · bayar dari wallet EVM":"Ethereum 主网 · 使用 EVM 钱包付款","Polygon PoS · bayar dari wallet EVM":"Polygon PoS · 使用 EVM 钱包付款","Belum ada ulasan. Ulasan dari pembeli akan tampil di sini setelah pesanan selesai.":"暂无评价。订单完成后，买家评价将显示在这里。","Pilih produk, pesan dalam beberapa langkah":"选择商品，几步即可下单","Mulai dari":"起价","Cari nama produk pilihanmu...":"搜索商品...","Jumlah":"数量","Metode pembayaran":"付款方式","Dengan membeli, kamu menyetujui":"购买即表示你同意","Syarat & Ketentuan":"条款与条件","Kebijakan Privasi":"隐私政策","Ada pertanyaan? Cek":"有疑问？请查看","Total (1 item)":"总计（1 件）","Pesanan berhasil":"订单成功","Pesanan gagal":"订单失败","Memuat...":"加载中...","Memproses...":"处理中...","Tutup":"关闭","Simpan":"保存","Batal":"取消","Cari":"搜索","Masuk":"登录","Keluar":"退出","Salin":"复制","Lanjutkan":"继续","Konfirmasi":"确认"},
 zh_tw:{"Pilih paket layanan":"選擇服務方案","Stok tersedia":"有庫存","Stok habis":"缺貨","Maksimal 10 per transaksi":"每筆交易最多 10 件","Saldo tidak cukup":"餘額不足","Saldo Drip":"Drip 餘額","Bayar dari wallet Phantom · tanpa biaya toko":"使用 Phantom 錢包付款 · 無商店手續費","Dari Phantom / dompet BTC · lunas setelah 1 konfirmasi":"使用 Phantom / BTC 錢包付款 · 1 次確認後完成","Ethereum Mainnet · bayar dari wallet EVM":"Ethereum 主網 · 使用 EVM 錢包付款","Polygon PoS · bayar dari wallet EVM":"Polygon PoS · 使用 EVM 錢包付款","Belum ada ulasan. Ulasan dari pembeli akan tampil di sini setelah pesanan selesai.":"目前尚無評價。訂單完成後，買家評價會顯示在此處。","Pilih produk, pesan dalam beberapa langkah":"選擇商品，幾個步驟即可下單","Mulai dari":"起價","Cari nama produk pilihanmu...":"搜尋商品...","Jumlah":"數量","Metode pembayaran":"付款方式","Dengan membeli, kamu menyetujui":"購買即表示你同意","Syarat & Ketentuan":"條款與細則","Kebijakan Privasi":"隱私權政策","Ada pertanyaan? Cek":"有問題嗎？請查看","Total (1 item)":"總計（1 件）","Pesanan berhasil":"訂單成功","Pesanan gagal":"訂單失敗","Memuat...":"載入中...","Memproses...":"處理中...","Tutup":"關閉","Simpan":"儲存","Batal":"取消","Cari":"搜尋","Masuk":"登入","Keluar":"登出","Salin":"複製","Lanjutkan":"繼續","Konfirmasi":"確認"},
 bn:{"Pilih paket layanan":"সার্ভিস প্যাকেজ নির্বাচন করুন","Stok tersedia":"স্টক আছে","Stok habis":"স্টক শেষ","Maksimal 10 per transaksi":"প্রতি লেনদেনে সর্বোচ্চ ১০টি","Saldo tidak cukup":"পর্যাপ্ত ব্যালেন্স নেই","Saldo Drip":"Drip ব্যালেন্স","Bayar dari wallet Phantom · tanpa biaya toko":"Phantom ওয়ালেট থেকে পেমেন্ট · কোনো স্টোর ফি নেই","Dari Phantom / dompet BTC · lunas setelah 1 konfirmasi":"Phantom / BTC ওয়ালেট থেকে · ১টি কনফার্মেশনের পর সম্পন্ন","Ethereum Mainnet · bayar dari wallet EVM":"Ethereum Mainnet · EVM ওয়ালেট দিয়ে পেমেন্ট","Polygon PoS · bayar dari wallet EVM":"Polygon PoS · EVM ওয়ালেট দিয়ে পেমেন্ট","Belum ada ulasan. Ulasan dari pembeli akan tampil di sini setelah pesanan selesai.":"এখনও কোনো রিভিউ নেই। অর্ডার সম্পন্ন হলে ক্রেতার রিভিউ এখানে দেখা যাবে।","Pilih produk, pesan dalam beberapa langkah":"পণ্য বেছে কয়েক ধাপে অর্ডার করুন","Mulai dari":"শুরু","Cari nama produk pilihanmu...":"পণ্য খুঁজুন...","Jumlah":"পরিমাণ","Metode pembayaran":"পেমেন্ট পদ্ধতি","Dengan membeli, kamu menyetujui":"কেনার মাধ্যমে আপনি সম্মত হচ্ছেন","Syarat & Ketentuan":"শর্তাবলী","Kebijakan Privasi":"গোপনীয়তা নীতি","Ada pertanyaan? Cek":"প্রশ্ন আছে? দেখুন","Pesanan berhasil":"অর্ডার সফল","Pesanan gagal":"অর্ডার ব্যর্থ","Memuat...":"লোড হচ্ছে...","Memproses...":"প্রক্রিয়াকরণ হচ্ছে...","Tutup":"বন্ধ করুন","Simpan":"সংরক্ষণ","Batal":"বাতিল","Cari":"খুঁজুন","Masuk":"লগইন","Keluar":"লগআউট","Salin":"কপি","Lanjutkan":"চালিয়ে যান","Konfirmasi":"নিশ্চিত করুন"},
 hi:{"Pilih paket layanan":"सेवा पैकेज चुनें","Stok tersedia":"स्टॉक उपलब्ध","Stok habis":"स्टॉक खत्म","Maksimal 10 per transaksi":"प्रति लेनदेन अधिकतम 10","Saldo tidak cukup":"पर्याप्त बैलेंस नहीं","Saldo Drip":"Drip बैलेंस","Bayar dari wallet Phantom · tanpa biaya toko":"Phantom वॉलेट से भुगतान · कोई स्टोर शुल्क नहीं","Dari Phantom / dompet BTC · lunas setelah 1 konfirmasi":"Phantom / BTC वॉलेट से · 1 पुष्टि के बाद पूरा","Ethereum Mainnet · bayar dari wallet EVM":"Ethereum Mainnet · EVM वॉलेट से भुगतान","Polygon PoS · bayar dari wallet EVM":"Polygon PoS · EVM वॉलेट से भुगतान","Belum ada ulasan. Ulasan dari pembeli akan tampil di sini setelah pesanan selesai.":"अभी कोई समीक्षा नहीं है। ऑर्डर पूरा होने पर ग्राहक समीक्षाएँ यहाँ दिखेंगी।","Pilih produk, pesan dalam beberapa langkah":"उत्पाद चुनें और कुछ चरणों में ऑर्डर करें","Mulai dari":"शुरुआत","Cari nama produk pilihanmu...":"उत्पाद खोजें...","Jumlah":"मात्रा","Metode pembayaran":"भुगतान का तरीका","Dengan membeli, kamu menyetujui":"खरीदने पर आप सहमत होते हैं","Syarat & Ketentuan":"नियम और शर्तें","Kebijakan Privasi":"गोपनीयता नीति","Ada pertanyaan? Cek":"कोई सवाल है? देखें","Pesanan berhasil":"ऑर्डर सफल","Pesanan gagal":"ऑर्डर विफल","Memuat...":"लोड हो रहा है...","Memproses...":"प्रोसेस हो रहा है...","Tutup":"बंद करें","Simpan":"सेव करें","Batal":"रद्द करें","Cari":"खोजें","Masuk":"लॉग इन","Keluar":"लॉग आउट","Salin":"कॉपी","Lanjutkan":"जारी रखें","Konfirmasi":"पुष्टि करें"},
 vi:{"Pilih paket layanan":"Chọn gói dịch vụ","Stok tersedia":"Còn hàng","Stok habis":"Hết hàng","Maksimal 10 per transaksi":"Tối đa 10 mỗi giao dịch","Saldo tidak cukup":"Số dư không đủ","Saldo Drip":"Số dư Drip","Bayar dari wallet Phantom · tanpa biaya toko":"Thanh toán bằng ví Phantom · không mất phí cửa hàng","Dari Phantom / dompet BTC · lunas setelah 1 konfirmasi":"Từ ví Phantom / BTC · hoàn tất sau 1 xác nhận","Ethereum Mainnet · bayar dari wallet EVM":"Ethereum Mainnet · thanh toán bằng ví EVM","Polygon PoS · bayar dari wallet EVM":"Polygon PoS · thanh toán bằng ví EVM","Belum ada ulasan. Ulasan dari pembeli akan tampil di sini setelah pesanan selesai.":"Chưa có đánh giá. Đánh giá sẽ hiển thị tại đây sau khi đơn hàng hoàn tất.","Pilih produk, pesan dalam beberapa langkah":"Chọn sản phẩm và đặt hàng qua vài bước","Mulai dari":"Giá từ","Cari nama produk pilihanmu...":"Tìm sản phẩm...","Jumlah":"Số lượng","Metode pembayaran":"Phương thức thanh toán","Dengan membeli, kamu menyetujui":"Khi mua hàng, bạn đồng ý với","Syarat & Ketentuan":"Điều khoản và điều kiện","Kebijakan Privasi":"Chính sách quyền riêng tư","Ada pertanyaan? Cek":"Có câu hỏi? Xem","Pesanan berhasil":"Đặt hàng thành công","Pesanan gagal":"Đặt hàng thất bại","Memuat...":"Đang tải...","Memproses...":"Đang xử lý...","Tutup":"Đóng","Simpan":"Lưu","Batal":"Hủy","Cari":"Tìm kiếm","Masuk":"Đăng nhập","Keluar":"Đăng xuất","Salin":"Sao chép","Lanjutkan":"Tiếp tục","Konfirmasi":"Xác nhận"},
 th:{"Pilih paket layanan":"เลือกแพ็กเกจบริการ","Stok tersedia":"มีสินค้า","Stok habis":"สินค้าหมด","Maksimal 10 per transaksi":"สูงสุด 10 รายการต่อธุรกรรม","Saldo tidak cukup":"ยอดเงินไม่เพียงพอ","Saldo Drip":"ยอดเงิน Drip","Bayar dari wallet Phantom · tanpa biaya toko":"ชำระผ่านกระเป๋า Phantom · ไม่มีค่าธรรมเนียมร้านค้า","Dari Phantom / dompet BTC · lunas setelah 1 konfirmasi":"จากกระเป๋า Phantom / BTC · เสร็จสิ้นหลังยืนยัน 1 ครั้ง","Ethereum Mainnet · bayar dari wallet EVM":"Ethereum Mainnet · ชำระผ่านกระเป๋า EVM","Polygon PoS · bayar dari wallet EVM":"Polygon PoS · ชำระผ่านกระเป๋า EVM","Belum ada ulasan. Ulasan dari pembeli akan tampil di sini setelah pesanan selesai.":"ยังไม่มีรีวิว รีวิวจากลูกค้าจะแสดงที่นี่หลังคำสั่งซื้อเสร็จสมบูรณ์","Pilih produk, pesan dalam beberapa langkah":"เลือกสินค้าและสั่งซื้อได้ในไม่กี่ขั้นตอน","Mulai dari":"เริ่มต้นที่","Cari nama produk pilihanmu...":"ค้นหาสินค้า...","Jumlah":"จำนวน","Metode pembayaran":"วิธีชำระเงิน","Dengan membeli, kamu menyetujui":"เมื่อซื้อแสดงว่าคุณยอมรับ","Syarat & Ketentuan":"ข้อกำหนดและเงื่อนไข","Kebijakan Privasi":"นโยบายความเป็นส่วนตัว","Ada pertanyaan? Cek":"มีคำถามใช่ไหม ดูที่","Pesanan berhasil":"สั่งซื้อสำเร็จ","Pesanan gagal":"สั่งซื้อไม่สำเร็จ","Memuat...":"กำลังโหลด...","Memproses...":"กำลังดำเนินการ...","Tutup":"ปิด","Simpan":"บันทึก","Batal":"ยกเลิก","Cari":"ค้นหา","Masuk":"เข้าสู่ระบบ","Keluar":"ออกจากระบบ","Salin":"คัดลอก","Lanjutkan":"ดำเนินการต่อ","Konfirmasi":"ยืนยัน"}
};

Object.keys(UI_MORE).forEach(k=>Object.assign(UI_TRANSLATIONS[k]||(UI_TRANSLATIONS[k]={}),UI_MORE[k]));
Object.keys(UI_EXTRA).forEach(k=>Object.assign(UI_TRANSLATIONS[k]||(UI_TRANSLATIONS[k]={}),UI_EXTRA[k]));

const HELP_PAGE_TRANSLATIONS={"en":{"Pusat Bantuan":"Help Center","Jawaban cepat seputar pembelian, key, garansi, dan privasi. Terakhir diperbarui":"Quick answers about purchases, keys, warranty, and privacy. Last updated","Komplain, klaim garansi, bantuan pesanan":"Complaints, warranty claims, and order support","Reset Key":"Reset Key","Bot reset (produk tertentu)":"Reset bot (selected products)","Ketuk pertanyaan untuk melihat jawabannya.":"Tap a question to view its answer.","Pembelian & pembayaran":"Purchases & payments","Bagaimana cara membeli?":"How do I buy?","Metode pembayaran apa saja yang tersedia?":"Which payment methods are available?","Sudah bayar, tapi pesanan belum masuk. Bagaimana?":"I paid, but my order has not arrived. What should I do?","Saya lupa menyimpan key / halaman tertutup.":"I forgot to save my key / the page was closed.","Apakah harus daftar akun untuk membeli?":"Do I need an account to buy?","Produk & pemakaian":"Products & usage","Key saya tidak bisa dipakai atau muncul error.":"My key does not work or shows an error.","Bagaimana cara reset key atau ganti perangkat?":"How do I reset a key or change devices?","Apakah akun game saya aman dari banned?":"Is my game account safe from being banned?","Syarat & Ketentuan":"Terms & Conditions","Kebijakan Garansi":"Warranty Policy","Kebijakan Privasi":"Privacy Policy","Risiko penggunaan":"Usage risks","Pemesanan dan pembayaran":"Orders and payments","Pengiriman key":"Key delivery","Penggunaan yang dilarang":"Prohibited use","Akun dan saldo":"Accounts and balance","Perubahan layanan":"Service changes","Ringkasnya:":"In short:","Yang dijamin":"Covered by warranty","Yang tidak termasuk garansi":"Not covered by warranty","Cara mengajukan klaim":"How to submit a claim","Data yang kami kumpulkan":"Data we collect","Untuk apa data dipakai":"How we use the data","Dibagikan ke siapa":"Who we share it with","Penyimpanan dan hak kamu":"Data storage and your rights","Masih butuh bantuan? Hubungi admin":"Still need help? Contact the admin"},"zh_cn":{"Pusat Bantuan":"帮助中心","Ketuk pertanyaan untuk melihat jawabannya.":"点击问题查看答案。","Pembelian & pembayaran":"购买与付款","Bagaimana cara membeli?":"如何购买？","Metode pembayaran apa saja yang tersedia?":"有哪些付款方式？","Sudah bayar, tapi pesanan belum masuk. Bagaimana?":"已付款但订单尚未到账怎么办？","Saya lupa menyimpan key / halaman tertutup.":"忘记保存密钥／页面已关闭。","Apakah harus daftar akun untuk membeli?":"购买需要注册账号吗？","Produk & pemakaian":"产品与使用","Key saya tidak bisa dipakai atau muncul error.":"密钥无法使用或出现错误怎么办？","Bagaimana cara reset key atau ganti perangkat?":"如何重置密钥或更换设备？","Syarat & Ketentuan":"条款和条件","Kebijakan Garansi":"保修政策","Kebijakan Privasi":"隐私政策","Risiko penggunaan":"使用风险","Pemesanan dan pembayaran":"订单与付款","Pengiriman key":"密钥交付","Penggunaan yang dilarang":"禁止的行为","Akun dan saldo":"账号与余额","Perubahan layanan":"服务变更","Ringkasnya:":"简要说明：","Yang dijamin":"保修范围","Yang tidak termasuk garansi":"不在保修范围内","Cara mengajukan klaim":"如何申请售后","Data yang kami kumpulkan":"我们收集的数据","Untuk apa data dipakai":"数据用途","Dibagikan ke siapa":"数据共享对象","Penyimpanan dan hak kamu":"数据保存与您的权利","Masih butuh bantuan? Hubungi admin":"仍需帮助？联系管理员"},"zh_tw":{"Pusat Bantuan":"幫助中心","Ketuk pertanyaan untuk melihat jawabannya.":"點選問題以查看答案。","Pembelian & pembayaran":"購買與付款","Bagaimana cara membeli?":"如何購買？","Metode pembayaran apa saja yang tersedia?":"有哪些付款方式？","Sudah bayar, tapi pesanan belum masuk. Bagaimana?":"已付款但訂單尚未收到，該怎麼辦？","Saya lupa menyimpan key / halaman tertutup.":"忘記保存金鑰／頁面已關閉。","Apakah harus daftar akun untuk membeli?":"購買需要註冊帳號嗎？","Produk & pemakaian":"產品與使用","Key saya tidak bisa dipakai atau muncul error.":"金鑰無法使用或出現錯誤怎麼辦？","Bagaimana cara reset key atau ganti perangkat?":"如何重設金鑰或更換裝置？","Syarat & Ketentuan":"條款與細則","Kebijakan Garansi":"保固政策","Kebijakan Privasi":"隱私權政策","Risiko penggunaan":"使用風險","Pemesanan dan pembayaran":"訂購與付款","Pengiriman key":"金鑰交付","Penggunaan yang dilarang":"禁止事項","Akun dan saldo":"帳號與餘額","Perubahan layanan":"服務變更","Ringkasnya:":"簡要說明：","Yang dijamin":"保固範圍","Yang tidak termasuk garansi":"不在保固範圍","Cara mengajukan klaim":"如何提出申請","Data yang kami kumpulkan":"我們收集的資料","Untuk apa data dipakai":"資料用途","Dibagikan ke siapa":"資料分享對象","Penyimpanan dan hak kamu":"資料保存與您的權利","Masih butuh bantuan? Hubungi admin":"仍需要協助？聯絡管理員"},"bn":{"Pusat Bantuan":"সহায়তা কেন্দ্র","Ketuk pertanyaan untuk melihat jawabannya.":"উত্তর দেখতে প্রশ্নে চাপ দিন।","Pembelian & pembayaran":"কেনাকাটা ও পেমেন্ট","Bagaimana cara membeli?":"কীভাবে কিনব?","Metode pembayaran apa saja yang tersedia?":"কোন কোন পেমেন্ট পদ্ধতি আছে?","Sudah bayar, tapi pesanan belum masuk. Bagaimana?":"পেমেন্ট করেছি, কিন্তু অর্ডার আসেনি। কী করব?","Saya lupa menyimpan key / halaman tertutup.":"কী সংরক্ষণ করতে ভুলেছি / পেজ বন্ধ হয়েছে।","Apakah harus daftar akun untuk membeli?":"কিনতে কি অ্যাকাউন্ট লাগবে?","Produk & pemakaian":"পণ্য ও ব্যবহার","Key saya tidak bisa dipakai atau muncul error.":"আমার কী কাজ করছে না বা ত্রুটি দেখাচ্ছে।","Bagaimana cara reset key atau ganti perangkat?":"কীভাবে কী রিসেট বা ডিভাইস পরিবর্তন করব?","Syarat & Ketentuan":"শর্তাবলী","Kebijakan Garansi":"ওয়ারেন্টি নীতি","Kebijakan Privasi":"গোপনীয়তা নীতি","Risiko penggunaan":"ব্যবহারের ঝুঁকি","Pemesanan dan pembayaran":"অর্ডার ও পেমেন্ট","Pengiriman key":"কী সরবরাহ","Penggunaan yang dilarang":"নিষিদ্ধ ব্যবহার","Akun dan saldo":"অ্যাকাউন্ট ও ব্যালেন্স","Perubahan layanan":"সেবা পরিবর্তন","Ringkasnya:":"সংক্ষেপে:","Yang dijamin":"ওয়ারেন্টির আওতায়","Yang tidak termasuk garansi":"ওয়ারেন্টির আওতায় নয়","Cara mengajukan klaim":"ক্লেইম করার পদ্ধতি","Data yang kami kumpulkan":"সংগৃহীত তথ্য","Untuk apa data dipakai":"তথ্যের ব্যবহার","Dibagikan ke siapa":"কার সঙ্গে শেয়ার করা হয়","Penyimpanan dan hak kamu":"তথ্য সংরক্ষণ ও আপনার অধিকার","Masih butuh bantuan? Hubungi admin":"আরও সাহায্য দরকার? অ্যাডমিনের সঙ্গে যোগাযোগ করুন"},"hi":{"Pusat Bantuan":"सहायता केंद्र","Ketuk pertanyaan untuk melihat jawabannya.":"उत्तर देखने के लिए प्रश्न पर टैप करें।","Pembelian & pembayaran":"खरीदारी और भुगतान","Bagaimana cara membeli?":"खरीदारी कैसे करें?","Metode pembayaran apa saja yang tersedia?":"कौन-कौन से भुगतान तरीके उपलब्ध हैं?","Sudah bayar, tapi pesanan belum masuk. Bagaimana?":"भुगतान कर दिया, लेकिन ऑर्डर नहीं आया। क्या करें?","Saya lupa menyimpan key / halaman tertutup.":"की सेव करना भूल गया / पेज बंद हो गया।","Apakah harus daftar akun untuk membeli?":"क्या खरीदने के लिए खाता बनाना जरूरी है?","Produk & pemakaian":"उत्पाद और उपयोग","Key saya tidak bisa dipakai atau muncul error.":"मेरी की काम नहीं कर रही या त्रुटि दिख रही है।","Bagaimana cara reset key atau ganti perangkat?":"की रीसेट या डिवाइस कैसे बदलें?","Syarat & Ketentuan":"नियम और शर्तें","Kebijakan Garansi":"वारंटी नीति","Kebijakan Privasi":"गोपनीयता नीति","Risiko penggunaan":"उपयोग के जोखिम","Pemesanan dan pembayaran":"ऑर्डर और भुगतान","Pengiriman key":"की डिलीवरी","Penggunaan yang dilarang":"निषिद्ध उपयोग","Akun dan saldo":"खाता और बैलेंस","Perubahan layanan":"सेवा में बदलाव","Ringkasnya:":"संक्षेप में:","Yang dijamin":"वारंटी में शामिल","Yang tidak termasuk garansi":"वारंटी में शामिल नहीं","Cara mengajukan klaim":"दावा कैसे करें","Data yang kami kumpulkan":"हम जो डेटा एकत्र करते हैं","Untuk apa data dipakai":"डेटा का उपयोग","Dibagikan ke siapa":"किसके साथ साझा किया जाता है","Penyimpanan dan hak kamu":"डेटा भंडारण और आपके अधिकार","Masih butuh bantuan? Hubungi admin":"और मदद चाहिए? एडमिन से संपर्क करें"},"vi":{"Pusat Bantuan":"Trung tâm trợ giúp","Ketuk pertanyaan untuk melihat jawabannya.":"Nhấn vào câu hỏi để xem câu trả lời.","Pembelian & pembayaran":"Mua hàng & thanh toán","Bagaimana cara membeli?":"Làm thế nào để mua hàng?","Metode pembayaran apa saja yang tersedia?":"Có những phương thức thanh toán nào?","Sudah bayar, tapi pesanan belum masuk. Bagaimana?":"Đã thanh toán nhưng chưa nhận được đơn hàng. Phải làm sao?","Saya lupa menyimpan key / halaman tertutup.":"Tôi quên lưu key / trang đã đóng.","Apakah harus daftar akun untuk membeli?":"Có cần đăng ký tài khoản để mua không?","Produk & pemakaian":"Sản phẩm & cách sử dụng","Key saya tidak bisa dipakai atau muncul error.":"Key không hoạt động hoặc báo lỗi.","Bagaimana cara reset key atau ganti perangkat?":"Làm sao đặt lại key hoặc đổi thiết bị?","Syarat & Ketentuan":"Điều khoản và điều kiện","Kebijakan Garansi":"Chính sách bảo hành","Kebijakan Privasi":"Chính sách quyền riêng tư","Risiko penggunaan":"Rủi ro khi sử dụng","Pemesanan dan pembayaran":"Đặt hàng và thanh toán","Pengiriman key":"Giao key","Penggunaan yang dilarang":"Hành vi bị cấm","Akun dan saldo":"Tài khoản và số dư","Perubahan layanan":"Thay đổi dịch vụ","Ringkasnya:":"Tóm tắt:","Yang dijamin":"Nội dung được bảo hành","Yang tidak termasuk garansi":"Không thuộc phạm vi bảo hành","Cara mengajukan klaim":"Cách gửi yêu cầu bảo hành","Data yang kami kumpulkan":"Dữ liệu chúng tôi thu thập","Untuk apa data dipakai":"Mục đích sử dụng dữ liệu","Dibagikan ke siapa":"Chia sẻ với ai","Penyimpanan dan hak kamu":"Lưu trữ dữ liệu và quyền của bạn","Masih butuh bantuan? Hubungi admin":"Cần hỗ trợ thêm? Liên hệ quản trị viên"},"th":{"Pusat Bantuan":"ศูนย์ช่วยเหลือ","Ketuk pertanyaan untuk melihat jawabannya.":"แตะคำถามเพื่อดูคำตอบ","Pembelian & pembayaran":"การซื้อและการชำระเงิน","Bagaimana cara membeli?":"ซื้อสินค้าอย่างไร?","Metode pembayaran apa saja yang tersedia?":"มีวิธีชำระเงินอะไรบ้าง?","Sudah bayar, tapi pesanan belum masuk. Bagaimana?":"ชำระเงินแล้วแต่ยังไม่ได้รับคำสั่งซื้อ ต้องทำอย่างไร?","Saya lupa menyimpan key / halaman tertutup.":"ลืมบันทึกคีย์ / หน้าถูกปิด","Apakah harus daftar akun untuk membeli?":"ต้องสมัครบัญชีก่อนซื้อหรือไม่?","Produk & pemakaian":"สินค้าและการใช้งาน","Key saya tidak bisa dipakai atau muncul error.":"คีย์ใช้งานไม่ได้หรือมีข้อผิดพลาด","Bagaimana cara reset key atau ganti perangkat?":"รีเซ็ตคีย์หรือเปลี่ยนอุปกรณ์อย่างไร?","Syarat & Ketentuan":"ข้อกำหนดและเงื่อนไข","Kebijakan Garansi":"นโยบายการรับประกัน","Kebijakan Privasi":"นโยบายความเป็นส่วนตัว","Risiko penggunaan":"ความเสี่ยงในการใช้งาน","Pemesanan dan pembayaran":"การสั่งซื้อและชำระเงิน","Pengiriman key":"การส่งคีย์","Penggunaan yang dilarang":"การใช้งานที่ห้าม","Akun dan saldo":"บัญชีและยอดเงิน","Perubahan layanan":"การเปลี่ยนแปลงบริการ","Ringkasnya:":"สรุป:","Yang dijamin":"สิ่งที่รับประกัน","Yang tidak termasuk garansi":"สิ่งที่ไม่อยู่ในการรับประกัน","Cara mengajukan klaim":"วิธีส่งคำขอเคลม","Data yang kami kumpulkan":"ข้อมูลที่เราเก็บรวบรวม","Untuk apa data dipakai":"วัตถุประสงค์การใช้ข้อมูล","Dibagikan ke siapa":"การแบ่งปันข้อมูล","Penyimpanan dan hak kamu":"การจัดเก็บข้อมูลและสิทธิ์ของคุณ","Masih butuh bantuan? Hubungi admin":"ต้องการความช่วยเหลือเพิ่มเติม? ติดต่อผู้ดูแล"}};
Object.keys(HELP_PAGE_TRANSLATIONS).forEach(k=>Object.assign(UI_TRANSLATIONS[k]||(UI_TRANSLATIONS[k]={}),HELP_PAGE_TRANSLATIONS[k]));

/* Terjemahan isi lengkap halaman bantuan: garansi dan privasi. */
const HELP_CONTENT_TRANSLATIONS={
en:{
"Garansi berlaku untuk kendala dari sisi key atau layanan kami, bukan untuk risiko penggunaan.":"Warranty covers issues caused by our key or service, not risks arising from use.",
"key yang gagal terbit atau tidak dapat diaktifkan karena kesalahan dari kami akan":"A key that fails to be issued or activated due to our error will be",
"diganti atau dikembalikan dananya": "replaced or refunded",
"bila klaim diajukan maksimal":"if the claim is submitted within",
"setelah pembelian.":"after purchase.",
"Pembayaran sudah masuk tetapi key tidak diterima.":"Payment was received, but the key was not delivered.",
"Key ditolak saat pertama kali diaktifkan padahal sudah dimasukkan dengan benar.":"The key is rejected on its first activation even though it was entered correctly.",
"Kamu bisa memilih key pengganti atau pengembalian dana.":"You can choose a replacement key or a refund.",
"Dikembalikan atau dijadikan saldo.":"Refunded or converted into store credit.",
"Akun game terkena banned, dibatasi, atau kehilangan item dan progres.":"Game account bans, restrictions, or loss of items and progress.",
"Salah memilih produk, paket, durasi, atau perangkat.":"Choosing the wrong product, package, duration, or device.",
"Key yang sudah aktif dan terpakai, atau dibagikan ke pihak lain.":"Keys that have already been activated and used, or shared with others.",
"Kendala akibat perangkat, versi aplikasi, jaringan, atau pembaruan game, selama key sendiri berfungsi.":"Issues caused by the device, app version, network, or game updates when the key itself works.",
"Penyalahgunaan yang melanggar":"Misuse that violates",
"Perubahan pikiran setelah key diterima.":"Changing your mind after receiving the key.",
"Hubungi admin lewat":"Contact the admin via",
"Sertakan":"Include",
"nama produk dan paket, bukti pembayaran, serta screenshot atau video kendala.":"the product and package name, payment proof, and a screenshot or video of the issue.",
"Admin memeriksa klaim. Jika disetujui, penggantian key atau pengembalian dana diproses setelah verifikasi.":"The admin will review the claim. If approved, a replacement key or refund will be processed after verification.",
"Klaim yang diajukan setelah jangka waktu di atas, atau tanpa data pendukung, dapat ditolak.":"Claims submitted after the period above, or without supporting evidence, may be rejected.",
"Data apa yang kami simpan dan untuk apa.":"What data we store and why.",
"Nama dan data kontak yang kamu isi saat membeli.":"Your name and contact details entered during purchase.",
"Email dan akun Google jika kamu login, beserta saldo dan riwayat transaksi.":"Your email and Google account if you sign in, along with your balance and transaction history.",
"Data pesanan: produk, jumlah, nominal, status pembayaran, dan key yang diterbitkan.":"Order data: product, quantity, amount, payment status, and issued key.",
"Data teknis dasar untuk keamanan dan pencegahan penyalahgunaan.":"Basic technical data for security and abuse prevention.",
"Memproses pesanan dan mengirim key.":"Processing orders and delivering keys.",
"Memberikan bantuan, memeriksa klaim garansi, dan mencegah penipuan.":"Providing support, reviewing warranty claims, and preventing fraud.",
"Kami tidak menjual data pribadi. Data hanya diteruskan seperlunya ke penyedia layanan yang membantu operasional (misalnya penyedia pembayaran QRIS), serta ke pihak berwenang jika diwajibkan hukum.":"We do not sell personal data. Data is shared only as needed with service providers that support operations (such as QRIS payment providers), and with authorities when legally required.",
"Data disimpan selama diperlukan untuk operasional, pembukuan, dan penanganan klaim. Kamu dapat meminta koreksi atau penghapusan data akun dengan menghubungi admin.":"Data is stored only as long as needed for operations, accounting, and claims. You may request correction or deletion of account data by contacting the admin."
},
zh_cn:{
"Garansi berlaku untuk kendala dari sisi key atau layanan kami, bukan untuk risiko penggunaan.":"保修仅适用于密钥或我们服务本身的问题，不包括使用过程中的风险。",
"key yang gagal terbit atau tidak dapat diaktifkan karena kesalahan dari kami akan":"因我方错误而未能签发或无法激活的密钥将",
"diganti atau dikembalikan dananya":"予以更换或退款",
"bila klaim diajukan maksimal":"前提是您在以下期限内提交申请：",
"setelah pembelian.":"购买后。",
"Pembayaran sudah masuk tetapi key tidak diterima.":"款项已到账，但未收到密钥。",
"Key ditolak saat pertama kali diaktifkan padahal sudah dimasukkan dengan benar.":"首次激活时密钥即被拒绝，且输入无误。",
"Kamu bisa memilih key pengganti atau pengembalian dana.":"您可以选择更换密钥或退款。",
"Dikembalikan atau dijadikan saldo.":"退款或转为账户余额。",
"Akun game terkena banned, dibatasi, atau kehilangan item dan progres.":"游戏账号被封禁、限制，或物品与进度丢失。",
"Salah memilih produk, paket, durasi, atau perangkat.":"选错产品、套餐、时长或设备。",
"Key yang sudah aktif dan terpakai, atau dibagikan ke pihak lain.":"已激活并使用，或已分享给他人的密钥。",
"Kendala akibat perangkat, versi aplikasi, jaringan, atau pembaruan game, selama key sendiri berfungsi.":"密钥本身正常，但因设备、应用版本、网络或游戏更新造成的问题。",
"Penyalahgunaan yang melanggar":"违反以下规定的滥用行为：",
"Perubahan pikiran setelah key diterima.":"收到密钥后改变主意。",
"Hubungi admin lewat":"通过以下方式联系管理员：",
"Sertakan":"请提供",
"nama produk dan paket, bukti pembayaran, serta screenshot atau video kendala.":"产品和套餐名称、付款凭证，以及问题截图或视频。",
"Admin memeriksa klaim. Jika disetujui, penggantian key atau pengembalian dana diproses setelah verifikasi.":"管理员将审核申请。审核通过后，核实完成即处理更换密钥或退款。",
"Klaim yang diajukan setelah jangka waktu di atas, atau tanpa data pendukung, dapat ditolak.":"超过上述期限或未提供证明材料的申请可能会被拒绝。",
"Data apa yang kami simpan dan untuk apa.":"我们保存哪些数据以及用途。",
"Nama dan data kontak yang kamu isi saat membeli.":"您购买时填写的姓名和联系方式。",
"Email dan akun Google jika kamu login, beserta saldo dan riwayat transaksi.":"登录时使用的电子邮件和 Google 账号，以及余额和交易记录。",
"Data pesanan: produk, jumlah, nominal, status pembayaran, dan key yang diterbitkan.":"订单数据：产品、数量、金额、付款状态及已签发的密钥。",
"Data teknis dasar untuk keamanan dan pencegahan penyalahgunaan.":"用于安全和防止滥用的基本技术数据。",
"Memproses pesanan dan mengirim key.":"处理订单并发送密钥。",
"Memberikan bantuan, memeriksa klaim garansi, dan mencegah penipuan.":"提供帮助、审核保修申请并防止欺诈。",
"Kami tidak menjual data pribadi. Data hanya diteruskan seperlunya ke penyedia layanan yang membantu operasional (misalnya penyedia pembayaran QRIS), serta ke pihak berwenang jika diwajibkan hukum.":"我们不会出售个人资料。仅在运营所需范围内向服务提供商（例如 QRIS 支付服务商）提供资料，并在法律要求时提供给主管机关。",
"Data disimpan selama diperlukan untuk operasional, pembukuan, dan penanganan klaim. Kamu dapat meminta koreksi atau penghapusan data akun dengan menghubungi admin.":"资料仅在运营、记账和处理申诉所需期间保存。您可以联系管理员申请更正或删除账号资料。"
},
zh_tw:{
"Garansi berlaku untuk kendala dari sisi key atau layanan kami, bukan untuk risiko penggunaan.":"保固僅適用於金鑰或我們服務本身的問題，不包含使用過程中的風險。",
"key yang gagal terbit atau tidak dapat diaktifkan karena kesalahan dari kami akan":"因我方錯誤而未能發行或無法啟用的金鑰將",
"diganti atau dikembalikan dananya":"予以更換或退款",
"bila klaim diajukan maksimal":"前提是您在以下期限內提出申請：",
"setelah pembelian.":"購買後。",
"Pembayaran sudah masuk tetapi key tidak diterima.":"款項已入帳，但未收到金鑰。",
"Key ditolak saat pertama kali diaktifkan padahal sudah dimasukkan dengan benar.":"首次啟用時金鑰即遭拒絕，且輸入正確。",
"Kamu bisa memilih key pengganti atau pengembalian dana.":"您可以選擇更換金鑰或退款。",
"Dikembalikan atau dijadikan saldo.":"退款或轉為帳戶餘額。",
"Akun game terkena banned, dibatasi, atau kehilangan item dan progres.":"遊戲帳號遭停權、限制，或道具與進度遺失。",
"Salah memilih produk, paket, durasi, atau perangkat.":"選錯產品、方案、期限或裝置。",
"Key yang sudah aktif dan terpakai, atau dibagikan ke pihak lain.":"已啟用並使用，或已分享給他人的金鑰。",
"Kendala akibat perangkat, versi aplikasi, jaringan, atau pembaruan game, selama key sendiri berfungsi.":"金鑰本身正常，但因裝置、應用程式版本、網路或遊戲更新造成的問題。",
"Penyalahgunaan yang melanggar":"違反以下規定的濫用行為：",
"Perubahan pikiran setelah key diterima.":"收到金鑰後改變心意。",
"Hubungi admin lewat":"透過以下方式聯絡管理員：",
"Sertakan":"請附上",
"nama produk dan paket, bukti pembayaran, serta screenshot atau video kendala.":"產品與方案名稱、付款證明，以及問題截圖或影片。",
"Admin memeriksa klaim. Jika disetujui, penggantian key atau pengembalian dana diproses setelah verifikasi.":"管理員將審核申請。核准後，完成驗證即處理更換金鑰或退款。",
"Klaim yang diajukan setelah jangka waktu di atas, atau tanpa data pendukung, dapat ditolak.":"超過上述期限或未提供佐證資料的申請可能遭拒。",
"Data apa yang kami simpan dan untuk apa.":"我們保存哪些資料及其用途。",
"Nama dan data kontak yang kamu isi saat membeli.":"您購買時填寫的姓名與聯絡資料。",
"Email dan akun Google jika kamu login, beserta saldo dan riwayat transaksi.":"登入時使用的電子郵件與 Google 帳號，以及餘額和交易紀錄。",
"Data pesanan: produk, jumlah, nominal, status pembayaran, dan key yang diterbitkan.":"訂單資料：產品、數量、金額、付款狀態及已發行的金鑰。",
"Data teknis dasar untuk keamanan dan pencegahan penyalahgunaan.":"用於安全與防止濫用的基本技術資料。",
"Memproses pesanan dan mengirim key.":"處理訂單並交付金鑰。",
"Memberikan bantuan, memeriksa klaim garansi, dan mencegah penipuan.":"提供協助、審核保固申請並防止詐騙。",
"Kami tidak menjual data pribadi. Data hanya diteruskan seperlunya ke penyedia layanan yang membantu operasional (misalnya penyedia pembayaran QRIS), serta ke pihak berwenang jika diwajibkan hukum.":"我們不會販售個人資料。僅在營運必要範圍內提供給服務供應商（例如 QRIS 付款服務商），並於法律要求時提供給主管機關。",
"Data disimpan selama diperlukan untuk operasional, pembukuan, dan penanganan klaim. Kamu dapat meminta koreksi atau penghapusan data akun dengan menghubungi admin.":"資料僅在營運、帳務及處理申訴所需期間保存。您可聯絡管理員要求更正或刪除帳戶資料。"
},
bn:{
"Garansi berlaku untuk kendala dari sisi key atau layanan kami, bukan untuk risiko penggunaan.":"ওয়ারেন্টি আমাদের কী বা পরিষেবার সমস্যার জন্য প্রযোজ্য, ব্যবহারের ঝুঁকির জন্য নয়।",
"key yang gagal terbit atau tidak dapat diaktifkan karena kesalahan dari kami akan":"আমাদের ভুলের কারণে যে কী তৈরি বা সক্রিয় করা যায় না, তা",
"diganti atau dikembalikan dananya":"পরিবর্তন করা হবে অথবা টাকা ফেরত দেওয়া হবে",
"bila klaim diajukan maksimal":"যদি দাবি জমা দেওয়া হয়",
"setelah pembelian.":"কেনার পরের মধ্যে।",
"Pembayaran sudah masuk tetapi key tidak diterima.":"পেমেন্ট সম্পন্ন হয়েছে, কিন্তু কী পাওয়া যায়নি।",
"Key ditolak saat pertama kali diaktifkan padahal sudah dimasukkan dengan benar.":"সঠিকভাবে প্রবেশ করানোর পরও প্রথমবার সক্রিয় করার সময় কী প্রত্যাখ্যাত হয়েছে।",
"Kamu bisa memilih key pengganti atau pengembalian dana.":"আপনি বিকল্প কী অথবা টাকা ফেরত বেছে নিতে পারেন।",
"Dikembalikan atau dijadikan saldo.":"ফেরত দেওয়া হবে অথবা ব্যালেন্সে যোগ করা হবে।",
"Akun game terkena banned, dibatasi, atau kehilangan item dan progres.":"গেম অ্যাকাউন্ট নিষিদ্ধ বা সীমাবদ্ধ হওয়া, অথবা আইটেম ও অগ্রগতি হারানো।",
"Salah memilih produk, paket, durasi, atau perangkat.":"ভুল পণ্য, প্যাকেজ, মেয়াদ বা ডিভাইস নির্বাচন।",
"Key yang sudah aktif dan terpakai, atau dibagikan ke pihak lain.":"ইতিমধ্যে সক্রিয় ও ব্যবহৃত, অথবা অন্যের সঙ্গে শেয়ার করা কী।",
"Kendala akibat perangkat, versi aplikasi, jaringan, atau pembaruan game, selama key sendiri berfungsi.":"কী ঠিক থাকা সত্ত্বেও ডিভাইস, অ্যাপের সংস্করণ, নেটওয়ার্ক বা গেম আপডেটের কারণে সমস্যা।",
"Penyalahgunaan yang melanggar":"নিম্নলিখিত শর্ত লঙ্ঘনকারী অপব্যবহার:",
"Perubahan pikiran setelah key diterima.":"কী পাওয়ার পর মত পরিবর্তন।",
"Hubungi admin lewat":"এ মাধ্যমে অ্যাডমিনের সঙ্গে যোগাযোগ করুন:",
"Sertakan":"যা যুক্ত করবেন",
"nama produk dan paket, bukti pembayaran, serta screenshot atau video kendala.":"পণ্য ও প্যাকেজের নাম, পেমেন্টের প্রমাণ এবং সমস্যার স্ক্রিনশট বা ভিডিও।",
"Admin memeriksa klaim. Jika disetujui, penggantian key atau pengembalian dana diproses setelah verifikasi.":"অ্যাডমিন দাবি যাচাই করবেন। অনুমোদিত হলে যাচাই শেষে কী পরিবর্তন বা টাকা ফেরত দেওয়া হবে।",
"Klaim yang diajukan setelah jangka waktu di atas, atau tanpa data pendukung, dapat ditolak.":"উল্লিখিত সময়ের পরে বা প্রমাণ ছাড়া জমা দেওয়া দাবি প্রত্যাখ্যান করা হতে পারে।",
"Data apa yang kami simpan dan untuk apa.":"আমরা কোন তথ্য সংরক্ষণ করি এবং কেন।",
"Nama dan data kontak yang kamu isi saat membeli.":"কেনার সময় দেওয়া আপনার নাম ও যোগাযোগের তথ্য।",
"Email dan akun Google jika kamu login, beserta saldo dan riwayat transaksi.":"লগইন করলে আপনার ইমেইল ও Google অ্যাকাউন্ট, ব্যালেন্স এবং লেনদেনের ইতিহাস।",
"Data pesanan: produk, jumlah, nominal, status pembayaran, dan key yang diterbitkan.":"অর্ডারের তথ্য: পণ্য, পরিমাণ, মূল্য, পেমেন্টের অবস্থা এবং ইস্যু করা কী।",
"Data teknis dasar untuk keamanan dan pencegahan penyalahgunaan.":"নিরাপত্তা ও অপব্যবহার প্রতিরোধের জন্য প্রাথমিক প্রযুক্তিগত তথ্য।",
"Memproses pesanan dan mengirim key.":"অর্ডার প্রক্রিয়া করা এবং কী পাঠানো।",
"Memberikan bantuan, memeriksa klaim garansi, dan mencegah penipuan.":"সহায়তা দেওয়া, ওয়ারেন্টি দাবি যাচাই এবং জালিয়াতি প্রতিরোধ।",
"Kami tidak menjual data pribadi. Data hanya diteruskan seperlunya ke penyedia layanan yang membantu operasional (misalnya penyedia pembayaran QRIS), serta ke pihak berwenang jika diwajibkan hukum.":"আমরা ব্যক্তিগত তথ্য বিক্রি করি না। কার্যক্রমে সহায়তাকারী সেবাদাতাদের (যেমন QRIS পেমেন্ট প্রদানকারী) কাছে প্রয়োজন অনুযায়ী তথ্য দেওয়া হয় এবং আইনগতভাবে বাধ্য হলে কর্তৃপক্ষকে দেওয়া হয়।",
"Data disimpan selama diperlukan untuk operasional, pembukuan, dan penanganan klaim. Kamu dapat meminta koreksi atau penghapusan data akun dengan menghubungi admin.":"কার্যক্রম, হিসাবরক্ষণ ও দাবি পরিচালনার জন্য যতদিন প্রয়োজন ততদিন তথ্য রাখা হয়। অ্যাডমিনের সঙ্গে যোগাযোগ করে অ্যাকাউন্টের তথ্য সংশোধন বা মুছে ফেলার অনুরোধ করতে পারেন।"
},
hi:{
"Garansi berlaku untuk kendala dari sisi key atau layanan kami, bukan untuk risiko penggunaan.":"वारंटी हमारी की या सेवा से जुड़ी समस्याओं पर लागू होती है, उपयोग के जोखिमों पर नहीं।",
"key yang gagal terbit atau tidak dapat diaktifkan karena kesalahan dari kami akan":"हमारी गलती के कारण जारी या सक्रिय न हो पाने वाली की को",
"diganti atau dikembalikan dananya":"बदला जाएगा या पैसे वापस किए जाएंगे",
"bila klaim diajukan maksimal":"यदि दावा इस समय सीमा के भीतर किया जाता है",
"setelah pembelian.":"खरीद के बाद।",
"Pembayaran sudah masuk tetapi key tidak diterima.":"भुगतान हो गया, लेकिन की प्राप्त नहीं हुई।",
"Key ditolak saat pertama kali diaktifkan padahal sudah dimasukkan dengan benar.":"सही तरीके से दर्ज करने के बावजूद पहली बार सक्रिय करते समय की अस्वीकार हो जाती है।",
"Kamu bisa memilih key pengganti atau pengembalian dana.":"आप बदली हुई की या रिफंड चुन सकते हैं।",
"Dikembalikan atau dijadikan saldo.":"रिफंड किया जाएगा या बैलेंस में जोड़ा जाएगा।",
"Akun game terkena banned, dibatasi, atau kehilangan item dan progres.":"गेम खाते पर प्रतिबंध, सीमाएं, या आइटम और प्रगति का नुकसान।",
"Salah memilih produk, paket, durasi, atau perangkat.":"गलत उत्पाद, पैकेज, अवधि या डिवाइस चुनना।",
"Key yang sudah aktif dan terpakai, atau dibagikan ke pihak lain.":"पहले से सक्रिय और उपयोग की गई, या दूसरों के साथ साझा की गई की।",
"Kendala akibat perangkat, versi aplikasi, jaringan, atau pembaruan game, selama key sendiri berfungsi.":"जब की स्वयं काम कर रही हो, तब डिवाइस, ऐप संस्करण, नेटवर्क या गेम अपडेट से होने वाली समस्या।",
"Penyalahgunaan yang melanggar":"इन शर्तों का उल्लंघन करने वाला दुरुपयोग:",
"Perubahan pikiran setelah key diterima.":"की मिलने के बाद विचार बदलना।",
"Hubungi admin lewat":"इस माध्यम से एडमिन से संपर्क करें:",
"Sertakan":"यह शामिल करें",
"nama produk dan paket, bukti pembayaran, serta screenshot atau video kendala.":"उत्पाद और पैकेज का नाम, भुगतान प्रमाण और समस्या का स्क्रीनशॉट या वीडियो।",
"Admin memeriksa klaim. Jika disetujui, penggantian key atau pengembalian dana diproses setelah verifikasi.":"एडमिन दावे की जांच करेगा। मंजूर होने पर सत्यापन के बाद की बदलने या रिफंड की प्रक्रिया होगी।",
"Klaim yang diajukan setelah jangka waktu di atas, atau tanpa data pendukung, dapat ditolak.":"ऊपर दी गई अवधि के बाद या प्रमाण के बिना किए गए दावे अस्वीकार किए जा सकते हैं।",
"Data apa yang kami simpan dan untuk apa.":"हम कौन-सा डेटा रखते हैं और क्यों।",
"Nama dan data kontak yang kamu isi saat membeli.":"खरीदते समय दिया गया आपका नाम और संपर्क विवरण।",
"Email dan akun Google jika kamu login, beserta saldo dan riwayat transaksi.":"लॉगिन करने पर आपका ईमेल और Google खाता, बैलेंस और लेन-देन का इतिहास।",
"Data pesanan: produk, jumlah, nominal, status pembayaran, dan key yang diterbitkan.":"ऑर्डर डेटा: उत्पाद, मात्रा, राशि, भुगतान स्थिति और जारी की गई की।",
"Data teknis dasar untuk keamanan dan pencegahan penyalahgunaan.":"सुरक्षा और दुरुपयोग रोकने के लिए बुनियादी तकनीकी डेटा।",
"Memproses pesanan dan mengirim key.":"ऑर्डर प्रोसेस करना और की भेजना।",
"Memberikan bantuan, memeriksa klaim garansi, dan mencegah penipuan.":"सहायता देना, वारंटी दावों की जांच करना और धोखाधड़ी रोकना।",
"Kami tidak menjual data pribadi. Data hanya diteruskan seperlunya ke penyedia layanan yang membantu operasional (misalnya penyedia pembayaran QRIS), serta ke pihak berwenang jika diwajibkan hukum.":"हम व्यक्तिगत डेटा नहीं बेचते। संचालन में मदद करने वाले सेवा प्रदाताओं (जैसे QRIS भुगतान प्रदाता) के साथ केवल आवश्यक डेटा साझा किया जाता है और कानूनन आवश्यक होने पर अधिकारियों को दिया जाता है।",
"Data disimpan selama diperlukan untuk operasional, pembukuan, dan penanganan klaim. Kamu dapat meminta koreksi atau penghapusan data akun dengan menghubungi admin.":"डेटा संचालन, लेखांकन और दावों के निपटारे के लिए आवश्यक अवधि तक रखा जाता है। एडमिन से संपर्क करके आप खाते के डेटा में सुधार या उसे हटाने का अनुरोध कर सकते हैं।"
},
vi:{
"Garansi berlaku untuk kendala dari sisi key atau layanan kami, bukan untuk risiko penggunaan.":"Bảo hành áp dụng cho sự cố từ key hoặc dịch vụ của chúng tôi, không áp dụng cho rủi ro trong quá trình sử dụng.",
"key yang gagal terbit atau tidak dapat diaktifkan karena kesalahan dari kami akan":"Key không được cấp hoặc không thể kích hoạt do lỗi từ phía chúng tôi sẽ được",
"diganti atau dikembalikan dananya":"đổi key hoặc hoàn tiền",
"bila klaim diajukan maksimal":"nếu yêu cầu được gửi trong vòng",
"setelah pembelian.":"sau khi mua.",
"Pembayaran sudah masuk tetapi key tidak diterima.":"Đã nhận được thanh toán nhưng chưa nhận được key.",
"Key ditolak saat pertama kali diaktifkan padahal sudah dimasukkan dengan benar.":"Key bị từ chối ngay lần kích hoạt đầu tiên dù đã nhập chính xác.",
"Kamu bisa memilih key pengganti atau pengembalian dana.":"Bạn có thể chọn key thay thế hoặc hoàn tiền.",
"Dikembalikan atau dijadikan saldo.":"Được hoàn lại hoặc chuyển thành số dư.",
"Akun game terkena banned, dibatasi, atau kehilangan item dan progres.":"Tài khoản game bị cấm, hạn chế hoặc mất vật phẩm và tiến trình.",
"Salah memilih produk, paket, durasi, atau perangkat.":"Chọn sai sản phẩm, gói, thời hạn hoặc thiết bị.",
"Key yang sudah aktif dan terpakai, atau dibagikan ke pihak lain.":"Key đã được kích hoạt và sử dụng, hoặc chia sẻ cho người khác.",
"Kendala akibat perangkat, versi aplikasi, jaringan, atau pembaruan game, selama key sendiri berfungsi.":"Sự cố do thiết bị, phiên bản ứng dụng, mạng hoặc bản cập nhật trò chơi khi bản thân key vẫn hoạt động.",
"Penyalahgunaan yang melanggar":"Hành vi lạm dụng vi phạm",
"Perubahan pikiran setelah key diterima.":"Thay đổi ý định sau khi đã nhận key.",
"Hubungi admin lewat":"Liên hệ quản trị viên qua",
"Sertakan":"Vui lòng gửi kèm",
"nama produk dan paket, bukti pembayaran, serta screenshot atau video kendala.":"tên sản phẩm và gói, bằng chứng thanh toán, cùng ảnh chụp màn hình hoặc video sự cố.",
"Admin memeriksa klaim. Jika disetujui, penggantian key atau pengembalian dana diproses setelah verifikasi.":"Quản trị viên sẽ kiểm tra yêu cầu. Nếu được duyệt, key thay thế hoặc khoản hoàn tiền sẽ được xử lý sau khi xác minh.",
"Klaim yang diajukan setelah jangka waktu di atas, atau tanpa data pendukung, dapat ditolak.":"Yêu cầu gửi sau thời hạn trên hoặc không có bằng chứng hỗ trợ có thể bị từ chối.",
"Data apa yang kami simpan dan untuk apa.":"Chúng tôi lưu dữ liệu gì và để làm gì.",
"Nama dan data kontak yang kamu isi saat membeli.":"Tên và thông tin liên hệ bạn cung cấp khi mua hàng.",
"Email dan akun Google jika kamu login, beserta saldo dan riwayat transaksi.":"Email và tài khoản Google khi bạn đăng nhập, cùng số dư và lịch sử giao dịch.",
"Data pesanan: produk, jumlah, nominal, status pembayaran, dan key yang diterbitkan.":"Dữ liệu đơn hàng: sản phẩm, số lượng, số tiền, trạng thái thanh toán và key đã cấp.",
"Data teknis dasar untuk keamanan dan pencegahan penyalahgunaan.":"Dữ liệu kỹ thuật cơ bản để bảo mật và ngăn chặn hành vi lạm dụng.",
"Memproses pesanan dan mengirim key.":"Xử lý đơn hàng và gửi key.",
"Memberikan bantuan, memeriksa klaim garansi, dan mencegah penipuan.":"Hỗ trợ khách hàng, kiểm tra yêu cầu bảo hành và ngăn chặn gian lận.",
"Kami tidak menjual data pribadi. Data hanya diteruskan seperlunya ke penyedia layanan yang membantu operasional (misalnya penyedia pembayaran QRIS), serta ke pihak berwenang jika diwajibkan hukum.":"Chúng tôi không bán dữ liệu cá nhân. Dữ liệu chỉ được chia sẻ khi cần thiết với nhà cung cấp hỗ trợ vận hành (ví dụ nhà cung cấp thanh toán QRIS) và cơ quan có thẩm quyền khi pháp luật yêu cầu.",
"Data disimpan selama diperlukan untuk operasional, pembukuan, dan penanganan klaim. Kamu dapat meminta koreksi atau penghapusan data akun dengan menghubungi admin.":"Dữ liệu được lưu trong thời gian cần thiết cho hoạt động, kế toán và xử lý khiếu nại. Bạn có thể liên hệ quản trị viên để yêu cầu chỉnh sửa hoặc xóa dữ liệu tài khoản."
},
th:{
"Garansi berlaku untuk kendala dari sisi key atau layanan kami, bukan untuk risiko penggunaan.":"การรับประกันครอบคลุมปัญหาจากคีย์หรือบริการของเรา ไม่ครอบคลุมความเสี่ยงจากการใช้งาน",
"key yang gagal terbit atau tidak dapat diaktifkan karena kesalahan dari kami akan":"คีย์ที่ออกไม่สำเร็จหรือเปิดใช้งานไม่ได้เนื่องจากความผิดพลาดของเราจะได้รับการ",
"diganti atau dikembalikan dananya":"เปลี่ยนคีย์หรือคืนเงิน",
"bila klaim diajukan maksimal":"หากยื่นคำร้องภายใน",
"setelah pembelian.":"หลังการซื้อ",
"Pembayaran sudah masuk tetapi key tidak diterima.":"ชำระเงินแล้วแต่ไม่ได้รับคีย์",
"Key ditolak saat pertama kali diaktifkan padahal sudah dimasukkan dengan benar.":"คีย์ถูกปฏิเสธตั้งแต่การเปิดใช้งานครั้งแรก ทั้งที่กรอกถูกต้อง",
"Kamu bisa memilih key pengganti atau pengembalian dana.":"คุณสามารถเลือกรับคีย์ใหม่หรือขอคืนเงินได้",
"Dikembalikan atau dijadikan saldo.":"คืนเงินหรือเปลี่ยนเป็นยอดคงเหลือ",
"Akun game terkena banned, dibatasi, atau kehilangan item dan progres.":"บัญชีเกมถูกแบน ถูกจำกัด หรือสูญเสียไอเทมและความคืบหน้า",
"Salah memilih produk, paket, durasi, atau perangkat.":"เลือกผลิตภัณฑ์ แพ็กเกจ ระยะเวลา หรืออุปกรณ์ผิด",
"Key yang sudah aktif dan terpakai, atau dibagikan ke pihak lain.":"คีย์ที่เปิดใช้งานและใช้งานแล้ว หรือแชร์ให้ผู้อื่น",
"Kendala akibat perangkat, versi aplikasi, jaringan, atau pembaruan game, selama key sendiri berfungsi.":"ปัญหาจากอุปกรณ์ เวอร์ชันแอป เครือข่าย หรือการอัปเดตเกม ในกรณีที่คีย์ยังทำงานได้ตามปกติ",
"Penyalahgunaan yang melanggar":"การใช้งานในทางที่ผิดซึ่งละเมิด",
"Perubahan pikiran setelah key diterima.":"เปลี่ยนใจหลังจากได้รับคีย์แล้ว",
"Hubungi admin lewat":"ติดต่อผู้ดูแลผ่าน",
"Sertakan":"โปรดแนบ",
"nama produk dan paket, bukti pembayaran, serta screenshot atau video kendala.":"ชื่อผลิตภัณฑ์และแพ็กเกจ หลักฐานการชำระเงิน และภาพหน้าจอหรือวิดีโอของปัญหา",
"Admin memeriksa klaim. Jika disetujui, penggantian key atau pengembalian dana diproses setelah verifikasi.":"ผู้ดูแลจะตรวจสอบคำร้อง หากอนุมัติ จะดำเนินการเปลี่ยนคีย์หรือคืนเงินหลังตรวจสอบแล้ว",
"Klaim yang diajukan setelah jangka waktu di atas, atau tanpa data pendukung, dapat ditolak.":"คำร้องที่ส่งหลังระยะเวลาดังกล่าวหรือไม่มีหลักฐานประกอบอาจถูกปฏิเสธ",
"Data apa yang kami simpan dan untuk apa.":"เราเก็บข้อมูลใดและเก็บไว้เพื่ออะไร",
"Nama dan data kontak yang kamu isi saat membeli.":"ชื่อและข้อมูลติดต่อที่คุณกรอกเมื่อซื้อ",
"Email dan akun Google jika kamu login, beserta saldo dan riwayat transaksi.":"อีเมลและบัญชี Google เมื่อคุณเข้าสู่ระบบ รวมถึงยอดเงินและประวัติธุรกรรม",
"Data pesanan: produk, jumlah, nominal, status pembayaran, dan key yang diterbitkan.":"ข้อมูลคำสั่งซื้อ: ผลิตภัณฑ์ จำนวน ยอดเงิน สถานะการชำระเงิน และคีย์ที่ออกให้",
"Data teknis dasar untuk keamanan dan pencegahan penyalahgunaan.":"ข้อมูลทางเทคนิคพื้นฐานเพื่อความปลอดภัยและป้องกันการใช้งานในทางที่ผิด",
"Memproses pesanan dan mengirim key.":"ดำเนินการคำสั่งซื้อและส่งคีย์",
"Memberikan bantuan, memeriksa klaim garansi, dan mencegah penipuan.":"ให้ความช่วยเหลือ ตรวจสอบการเคลมประกัน และป้องกันการฉ้อโกง",
"Kami tidak menjual data pribadi. Data hanya diteruskan seperlunya ke penyedia layanan yang membantu operasional (misalnya penyedia pembayaran QRIS), serta ke pihak berwenang jika diwajibkan hukum.":"เราไม่ขายข้อมูลส่วนบุคคล ข้อมูลจะถูกส่งต่อเท่าที่จำเป็นให้ผู้ให้บริการที่ช่วยดำเนินงาน (เช่น ผู้ให้บริการชำระเงิน QRIS) และหน่วยงานที่มีอำนาจเมื่อกฎหมายกำหนด",
"Data disimpan selama diperlukan untuk operasional, pembukuan, dan penanganan klaim. Kamu dapat meminta koreksi atau penghapusan data akun dengan menghubungi admin.":"เราจัดเก็บข้อมูลเท่าที่จำเป็นสำหรับการดำเนินงาน การบัญชี และการจัดการคำร้อง คุณสามารถติดต่อผู้ดูแลเพื่อขอแก้ไขหรือลบข้อมูลบัญชีได้"
}
};
Object.keys(HELP_CONTENT_TRANSLATIONS).forEach(k=>Object.assign(UI_TRANSLATIONS[k]||(UI_TRANSLATIONS[k]={}),HELP_CONTENT_TRANSLATIONS[k]));

function applyUiLanguage(){
 const dict=UI_TRANSLATIONS[LANG]||{};
 if(!Object.keys(dict).length) return;
 const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 let node; while((node=walk.nextNode())){const raw=node.nodeValue.trim();if(dict[raw])node.nodeValue=node.nodeValue.replace(raw,dict[raw]);}
 document.querySelectorAll("input[placeholder],textarea[placeholder],button[title],[aria-label]").forEach(el=>{
   ["placeholder","title","aria-label"].forEach(attr=>{const raw=el.getAttribute(attr);if(raw&&dict[raw])el.setAttribute(attr,dict[raw]);});
 });
 document.documentElement.lang=LOCALES[LANG].locale;
}
let uiLangQueued=false;
const uiLangObserver=new MutationObserver(()=>{if(uiLangQueued)return;uiLangQueued=true;requestAnimationFrame(()=>{uiLangQueued=false;applyUiLanguage();});});
uiLangObserver.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["placeholder","title","aria-label"]});
document.addEventListener("DOMContentLoaded",applyUiLanguage);
applyUiLanguage();


/* Reliable language and currency picker for the storefront header. */
(function(){
  function bindPicker(){
    const oldLang=document.getElementById("langBtn");
    const oldCur=document.getElementById("curBtn");
    if(!oldLang || !oldCur) return;
    const lang=oldLang.cloneNode(true), cur=oldCur.cloneNode(true);
    oldLang.replaceWith(lang); oldCur.replaceWith(cur);

    function showPicker(){
      const rows=Object.entries(LOCALES).map(([code,item]) =>
        '<button type="button" data-pick-lang="'+code+'" '+(LANG===code?'aria-current="true"':'')+
        ' style="display:flex;align-items:center;gap:12px;width:100%;padding:14px 16px;border:0;border-bottom:1px solid var(--line);background:'+(LANG===code?'var(--surface-2)':'transparent')+';color:var(--text);text-align:left;font:inherit;cursor:pointer">'+
        '<span style="font-size:24px">'+item.flag+'</span><span style="flex:1;font-weight:700">'+item.name+'</span>'+
        '<b style="font-size:13px">'+item.currency+'</b>'+(LANG===code?'<span aria-label="Dipilih">✓</span>':'')+'</button>'
      ).join("");
      try{
        openModal('<div class="hd"><h5>🌐 Bahasa &amp; Mata Uang</h5><button class="x" type="button" data-close aria-label="Tutup">×</button></div><div>'+rows+'</div>');
        const modal=document.getElementById("modal");
        modal.querySelectorAll("[data-pick-lang]").forEach(button=>{
          button.addEventListener("click",()=>setLang(button.getAttribute("data-pick-lang")));
        });
      }catch(err){
        console.error("Gagal membuka pemilih bahasa:",err);
        const modal=document.getElementById("modal"), overlay=document.getElementById("ov");
        if(modal && overlay){
          modal.innerHTML='<div style="padding:16px"><h3>Bahasa &amp; Mata Uang</h3>'+rows+'</div>';
          overlay.hidden=false; modal.hidden=false;
          modal.querySelectorAll("[data-pick-lang]").forEach(button=>button.addEventListener("click",()=>setLang(button.getAttribute("data-pick-lang"))));
        }
      }
    }
    lang.textContent=(LOCALES[LANG]||LOCALES.id).flag;
    cur.textContent=(LOCALES[LANG]||LOCALES.id).currency;
    lang.title="Pilih bahasa dan mata uang";
    cur.title="Pilih mata uang";
    lang.addEventListener("click",function(e){e.preventDefault();e.stopPropagation();showPicker();});
    cur.addEventListener("click",function(e){e.preventDefault();e.stopPropagation();showPicker();});
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",bindPicker,{once:true});
  else bindPicker();
})();
