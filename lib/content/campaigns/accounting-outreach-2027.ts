/**
 * The 2027 accounting outreach campaign page (`/2027-accounting-outreach/`): its
 * copy and images, word for word from the owner's approved design (2026-11-29),
 * including the customer count, the customer logos and the quotes. Nothing here
 * is to be reworded without the owner. Images live in
 * public/campaigns/2027-accounting-outreach/.
 */
const IMAGES = "/campaigns/2027-accounting-outreach";
const image = (file: string) => `${IMAGES}/${file}`;

export interface ClientLogo {
  file: string;
  alt: string;
}
export interface ClientStory {
  /** The customer's logo, or `initial` where there is none. */
  logo?: string;
  initial?: string;
  quote: string;
  author: string;
  company: string;
}
export interface Visit {
  videoId: string;
  /** The stretch of the interview that plays in the summary, in seconds. */
  start: number;
  end: number;
  label: string;
  thumb: string;
  name: string;
  length: string;
}

/** The two rows of the logo wall, in the design's order. */
const lanes: ClientLogo[][] = [
  [
    { file: "customers/refd.webp", alt: "رفد" },
    { file: "customers/mieyar.webp", alt: "معيار" },
    { file: "customers/lucy.webp", alt: "Lucy" },
    { file: "customers/world-gate.webp", alt: "بوابة العالم" },
    { file: "customers/sorour.webp", alt: "Sorour Entertainment" },
    { file: "customers/poem.webp", alt: "POEM" },
    { file: "customers/shawarma-and-sauce.webp", alt: "شاورما وصوص" },
    { file: "customers/sikka-8.webp", alt: "سكّة ٨" },
    { file: "customers/al-suraihi.webp", alt: "خالد السريحي محامون ومستشارون" },
    { file: "customers/ganat-alshawerma.webp", alt: "جنة الشاورما" },
    { file: "customers/framboise-olive.webp", alt: "Framboise & Olive" },
    { file: "customers/bytc.webp", alt: "بيتك الحديث" },
    { file: "customers/uvas.webp", alt: "UVAS" },
    { file: "customers/nawafeth.webp", alt: "نوافذ" },
    { file: "customers/mada-hr.webp", alt: "مدى الموارد البشرية" },
    { file: "customers/okawa.webp", alt: "OKAWA" },
    { file: "customers/move-it.webp", alt: "MOVE-IT" },
    { file: "customers/green-fork.webp", alt: "قرين فورك" },
    { file: "customers/time-entertainment.webp", alt: "Time Entertainment" },
    { file: "customers/midway.webp", alt: "midway" },
    { file: "customers/wahed-kofta.webp", alt: "واحد كفتة" },
    { file: "customers/atmosphere.webp", alt: "Atmosphère" },
    { file: "customers/sette.webp", alt: "Sette" },
    { file: "customers/meatful.webp", alt: "Meatful" },
  ],
  [
    { file: "customers/laof.webp", alt: "LAOF" },
    { file: "customers/khat-altashyeed.webp", alt: "خط التشييد للمقاولات" },
    { file: "customers/body-soul-mind.webp", alt: "Body Soul Mind" },
    { file: "customers/the-stage.webp", alt: "ذا ستيج" },
    { file: "customers/al-sucre.webp", alt: "Al Sucré Pâtisserie" },
    { file: "customers/l-monogram.webp", alt: "شعار عميل بحرف L" },
    { file: "customers/shawarma-shuaib.webp", alt: "شاورما شعيب" },
    { file: "customers/khubza-shawarma.webp", alt: "خبزة وشاورما" },
    { file: "customers/arkan-al-tasmeem.webp", alt: "أركان التصميم للاستشارات الهندسية" },
    { file: "customers/thalay.webp", alt: "ثلاي" },
    { file: "customers/ozzy-cafe.webp", alt: "Ozzy Cafe" },
    { file: "customers/musk-sea.webp", alt: "بحر المسك" },
    { file: "customers/usool-alruz.webp", alt: "أصول الرز" },
    { file: "customers/uncle-khalil.webp", alt: "العم خليل" },
    { file: "customers/order.webp", alt: "أوردر" },
    { file: "customers/music-house.webp", alt: "بيت الموسيقى" },
    { file: "customers/koy.webp", alt: "KOY & Bakery House" },
    { file: "customers/cazzela.webp", alt: "كازيلا" },
    { file: "customers/hala-padel.webp", alt: "Hala Padel" },
    { file: "customers/wakad-aljazeera.webp", alt: "وكاد الجزيرة للمقاولات العامة" },
    { file: "customers/66-cups.webp", alt: "66 Cups" },
    { file: "customers/abajur.webp", alt: "Abajur" },
    { file: "customers/rubys.webp", alt: "Ruby's Pastry & Chocolate" },
    { file: "customers/falafel-hand.webp", alt: "شعار عميل: يد تمسك قرص فلافل" },
  ],
];

const stories: ClientStory[] = [
  { logo: "customers/refd.webp", quote: "«قبل ڤوم، التقارير الشهرية كانت تاخذ منا أسبوع إلى أسبوع ونص، والحين أقدر أشوف أرقامي وتحليلاتي بأي وقت»", author: "أ. فاطمة", company: "شركة رفد الانسانية للخدمات التجارية" },
  { logo: "customers/time-events.webp", quote: "«شركة ڤوم تقدم خدمة متميزة وتجاوبهم سريع، مناسب للشركات الصغيرة والناشئة»", author: "أ. عبادة", company: "شركة الوقت للفعاليات الترفيهية" },
  { logo: "customers/daisy-day-care.webp", quote: "«كنت أحتاج برنامج محاسبي يفهمني، مو أنا أفهمه، ومع ڤوم صار كل شيء واضح، وسهّل عليّ الشغل والتقارير بشكل كبير»", author: "أ. ناديه", company: "مؤسسة الأقحوان لرياض الأطفال" },
  { logo: "customers/uncle-khalil.webp", quote: "«بشكل عام البرنامج ممتاز وسهل الاستخدام»", author: "أ. إسلام", company: "مطعم العم خليل - شركة الأعضاء السبعة" },
  { logo: "customers/abdullah-alshibl.webp", quote: "«تجربتي مع ڤوم امانة رتبت لي الشغل رغم قلة خبرتي بالأمور المحاسبية، وصار شغلي أكثر احترافية ووضوح، وأي معلومة أحتاج أرجع لها ألقاها مسجلة. واللي يميزهم الصراحة الدعم، ما واجهت أي مشكلة إلا وحلوها لي واقترحوا علي حلول بديلة. بعد 3 سنوات أقدر أقول إن تجربتي معهم ناجحة بامتياز، ممتن للعاملين في ڤوم»", author: "أ. عبدالله الشبل", company: "في قطاع التأثير" },
  { logo: "customers/tamheed.webp", quote: "«أهم شيء في ڤوم سهولة الشاشات والدعم الفني، أنجزنا اللي نحتاجه في وقت أقل، ومع التطوير المستمر صار البرنامج يواكب احتياجاتنا»", author: "أ. محمد", company: "شركة تمهيد للخدمات التجارية" },
  { initial: "ر", quote: "«من أول يوم، فريق رواد الجودة لخدمات الأعمال تعامل مع ڤوم بكل سهولة وبدون أي تعقيد، واكتشفوا أن القيمة اللي يقدمها ڤوم تستحق تكلفته»", author: "أ. محمود", company: "شركة رواد الجودة لخدمات الأعمال" },
  { logo: "customers/abdulaziz-bin-fahd-v2.webp", quote: "«فخور بوجود برنامج سعودي بهذه الكفاءة العالية»", author: "أ. عبدالعزيز بن فهد", company: "في قطاع التأثير" },
];

const visits: Visit[] = [
  { videoId: "pu0GKdZ5ABo", start: 76, end: 91, label: "شاهد زيارة كوالتيزر", thumb: "visit-qualityzer.webp", name: "كوالتيزر", length: "2:36" },
  { videoId: "WXVLADaTFNA", start: 79, end: 94, label: "شاهد زيارة رفد الإنسانية", thumb: "visit-refd.webp", name: "رفد الإنسانية", length: "3:25" },
  { videoId: "N0Mio_RHGm8", start: 94, end: 107, label: "شاهد زيارة تمهيد", thumb: "visit-tamheed.webp", name: "تمهيد", length: "3:46" },
];

const features = [
  { number: "01", title: "من عرض السعر إلى الفاتورة الإلكترونية", body: "حوّل عرض السعر إلى فاتورة ضريبية أو مبسطة برمز QR، وتابع إرسال الفاتورة للهيئة ضمن المرحلة الثانية." },
  { number: "02", title: "حصّل قيمة فاتورتك برابط ڤوم باي", body: "أرسل لعميلك رابط دفع مع الفاتورة. عند السداد بمدى أو البطاقة أو Apple Pay، يُنشئ ڤوم سند القبض وقيده تلقائيًا." },
  { number: "03", title: "17 تقريرًا ماليًا محدّثًا", body: "قارن المبيعات والمصروفات بين الفترات، وشارك التقارير مع محاسبك بصلاحية قراءة أو صدّرها إلى Excel وPDF." },
];

const faqs = [
  { question: "هل ڤوم متوافق مع متطلبات زاتكا؟", answer: "نعم، يوضح موقع ڤوم أن البرنامج جاهز للمرحلة الثانية من الفوترة الإلكترونية ويصدر فواتير ضريبية برمز QR." },
  { question: "هل أحتاج بطاقة ائتمان للتجربة؟", answer: "لا. موقع ڤوم يوضح أن التجربة المجانية لا تحتاج إلى تسجيل بطاقة ائتمان." },
  { question: "هل يمكن ربط ڤوم مع الأنظمة الموجودة عندي؟", answer: "يوفر ڤوم ربطًا مع أنظمة متعددة، ومن التكاملات المعروضة على موقعه فودكس وزد ومرن. اسأل الفريق عن نظامك بالتحديد." },
  { question: "هل يناسب ڤوم نوع نشاطي؟", answer: "يخدم ڤوم قطاعات متنوعة تشمل المتاجر الإلكترونية والمطاعم والخدمات والعقارات. العرض التوضيحي يساعدك تتأكد من ملاءمته لاحتياجك." },
];

export const accountingOutreach2027 = {
  path: "/2027-accounting-outreach/",
  /** The page's name in analytics events. */
  campaign: "2027-accounting-outreach",
  seoTitle: "ڤوم | المحاسبة تصير أوضح وأسهل",
  description: "برنامج ڤوم المحاسبي للمنشآت في السعودية. فواتير إلكترونية متوافقة مع زاتكا وتقارير مالية وربط مع أنظمتك. اطلب عرضًا توضيحيًا.",
  themeColor: "#0f302f",
  /** The site's general share image: the design has none of its own. */
  ogImage: "/og/features-ar.png",
  termsUrl: "https://getvom.com/terms-and-conditions/",
  siteUrl: "https://getvom.com/",
  signature: image("vom-signature-white.webp"),

  header: {
    brand: "ڤوم",
    menu: "القائمة",
    navLabel: "أقسام الصفحة",
    nav: [
      { href: "#why", label: "المميزات" },
      { href: "#customers", label: "العملاء" },
      { href: "#video", label: "شاهد ڤوم" },
    ],
    cta: "اطلب عرضًا توضيحيًا",
  },

  hero: {
    photo: { src: image("merchant.webp"), alt: "صاحب منشأة سعودية يتابع أعماله من متجره", width: 1280, height: 1020 },
    eyebrow: "برنامج محاسبة سحابي للمنشآت في السعودية",
    heading: ["خلي حساباتك", "أوضح وأسهل"],
    sub: "من الفاتورة الإلكترونية إلى التقارير المالية، ڤوم يجمع تفاصيل عملك في مكان واحد ويساعدك تاخذ قرارك بثقة.",
    zatca: { src: image("zatca.svg"), alt: "هيئة الزكاة والضريبة والجمارك", width: 300, height: 66 },
    benefits: ["متوافق مع المرحلة الثانية من زاتكا", "بدون بطاقة ائتمان", "مناسب لقطاعات مختلفة"],
    cta: "اطلب عرضًا توضيحيًا",
    more: "اكتشف المزيد ↓",
  },

  form: {
    heading: "ابدأ من هنا",
    intro: "اترك بياناتك وفريقنا يتواصل معك لعرض توضيحي مناسب لنشاطك.",
    name: "الاسم بالكامل",
    namePlaceholder: "اكتب اسمك",
    phone: "رقم الجوال",
    phonePlaceholder: "05xxxxxxxx أو +966...",
    activity: "نوع النشاط",
    activityChoose: "اختر نشاطك",
    company: "اسم المنشأة",
    optional: "(اختياري)",
    companyPlaceholder: "اسم منشأتك",
    email: "البريد الإلكتروني",
    emailPlaceholder: "name@company.com",
    consent: "أوافق على الشروط والأحكام وعلى تواصل فريق ڤوم معي بخصوص طلبي.",
    terms: "قراءة الشروط والأحكام",
    submit: "اطلب عرضًا توضيحيًا",
    sending: "جارٍ الإرسال...",
    errors: {
      fields: "تأكد من الاسم ورقم الجوال السعودي والنشاط.",
      email: "تحقق من البريد الإلكتروني، أو اتركه فارغًا.",
      consent: "موافقتك على الشروط والأحكام والتواصل مطلوبة لإرسال الطلب.",
      failed: "تعذر إرسال الطلب. حاول مرة أخرى.",
    },
    success: {
      heading: "وصلنا طلبك!",
      body: "شكرًا لك. فريق ڤوم يتواصل معك قريبًا لترتيب العرض التوضيحي.",
      another: "إرسال طلب آخر",
    },
  },

  clients: {
    heading: "أعمال سعودية اختارت ڤوم",
    lede: "من مختلف القطاعات، لأعمال يومية أوضح وإدارة مالية أسهل.",
    count: "5,000+",
    countLabel: "منشأة تعمل على ڤوم في السعودية",
    wallLabel: "شعارات عملاء ڤوم",
    pause: "إيقاف حركة الشعارات",
    play: "تشغيل حركة الشعارات",
    lanes: lanes.map((lane) => lane.map((logo) => ({ ...logo, src: image(logo.file) }))),
    storiesLabel: "من آراء عملاء ڤوم",
    stories: stories.map((story) => ({ ...story, logo: story.logo && image(story.logo) })),
    dotsLabel: "تصفّح الآراء الصغيرة",
    next: "الآراء التالية",
    previous: "الآراء السابقة",
    /** Spoken and labelled text of the stories browser; the author's name follows each. */
    browseFrom: "تصفّح الآراء بدءًا من ",
    showFull: ["عرض رأي ", " كاملًا في البطاقة الرئيسية"],
    nowShown: "الآراء المعروضة للاختيار: ",
    nowFeatured: "الرأي الرئيسي الآن: ",
  },

  video: {
    heading: "ڤوم في يوم عملهم",
    lede: "زرنا كوالتيزر ورفد الإنسانية وتمهيد. اسمع من فرقهم كيف يستخدمون ڤوم في شغلهم اليومي.",
    cta: "احجز عرضًا يناسب نشاطك",
    cover: { src: image("visit-qualityzer.webp"), width: 960, height: 540 },
    coverLabel: "شغّل ملخص زيارات العملاء، 43 ثانية",
    coverCaption: "ملخص الزيارات · 43 ثانية",
    frameTitle: "ملخص زيارات عملاء ڤوم",
    full: "المقابلات الكاملة",
    visits: visits.map((visit) => ({ ...visit, thumb: image(visit.thumb) })),
    finished: "انتهى الملخص. تقدر تشاهد المقابلات كاملة أدناه.",
    unavailable: "تعذّر تشغيل الملخص هنا. اختر إحدى المقابلات أدناه لمشاهدتها على يوتيوب.",
  },

  features: {
    heading: ["المحاسبة اللي تواكب", "سرعة شغلك"],
    intro: "بدل التنقل بين ملفات وأنظمة كثيرة، خلّ الصورة المالية قدامك واضحة من أول فاتورة لآخر تقرير.",
    photo: { src: image("business.webp"), alt: "صاحبة منشأة تراجع حساباتها في المتجر", width: 1200, height: 1200 },
    items: features,
    cta: "خلّينا نوريك ڤوم عمليًا",
  },

  meeting: {
    heading: "احجز اجتماعًا مع فريق ڤوم",
    body: "اختر موعدًا يناسبك، وخلّنا نوريك كيف تدير فواتيرك وتحصيلاتك وتقاريرك على ڤوم. وخذ وقتك في طرح الأسئلة الخاصة بنشاطك.",
    cta: "اختر موعد الاجتماع",
    photo: { src: image("meeting-vom-calendly.webp"), alt: "صاحب منشأة يختار موعد اجتماع من التقويم على حاسوبه", width: 1200, height: 800 },
  },

  faq: {
    heading: ["كل اللي تحتاج تعرفه", "قبل ما تبدأ"],
    lede: "وإذا عندك سؤال خاص بنشاطك، فريقنا يجاوبك في العرض.",
    items: faqs,
  },

  closing: {
    heading: ["خلّ قرارك مبني على", "صورة مالية واضحة"],
    body: "اطلب عرضًا توضيحيًا لڤوم وشوف كيف يناسب أعمالك.",
    cta: "اطلب عرضك الآن",
  },

  footer: {
    site: "الموقع الرسمي",
    terms: "الشروط والأحكام",
    copyright: "© 2026 ڤوم",
  },
} as const;
