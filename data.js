// بيانات المطعم: الاسم، اللوجو، الألوان، الترابيزات، المنيو.
// كل صنف ليه صورة في فولدر photos/، والصور من Pexels (مجانية للاستخدام التجاري)
// ومكتوب اسم المصور في آخر شاشة في المنيو.

window.RESTAURANT = {
  slug: "om-samir",                       // معرف ثابت للمطعم (بيتخزن بيه السلة في المتصفح)

  name: "مطعم عمو سمير",
  tagline: "مشويات وكشري على أصوله — الإسكندرية",
  hours: "من ١٢ الضهر لـ ٢ الصبح",
  address: "١٢ شارع سعد زغلول، محرم بك، الإسكندرية",

  // كود الربط: نفس الكود بيتحط في صفحة العميل وصفحة المطبخ، وبيه بتوصل الطلبات
  linkCode: "SAMIR-2026",

  // اللوجو: SVG بسيط مرسوم بالكود (مفيش صور ولا ملفات خارجية)
  logo: '<svg viewBox="0 0 64 64" aria-hidden="true">' +
        '<circle cx="32" cy="32" r="14" fill="none" stroke="currentColor" stroke-width="2.2" opacity=".85"/>' +
        '<circle cx="32" cy="32" r="7" fill="currentColor" opacity=".28"/>' +
        '<path d="M9 17v7a3.5 3.5 0 0 0 7 0v-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M12.5 24v23" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M53 17c3 2.5 3 8.5 0 11V47" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="32" r="30" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".3"/>' +
        '</svg>',

  colors: {
    primary: "#14513c",
    primaryDark: "#08130f",
    accent: "#d8b45e",
    ink: "#f4efe3"
  },

  currency: "جنيه",
  delivery: { fee: 10, minOrder: 50, freeOver: 200 },

  payments: {
    cash: true,
    vodafone: "0100 000 0000",            // رقم فودافون كاش (بيتغير من هنا)
    instapay: "omsamir@instapay"          // عنوان انستا باي (بيتغير من هنا)
  },

  // نوع الخدمة: "dinein" (طلب على الترابيزة) أو "delivery" (توصيل للعنوان)
  service: "dinein",

  // الترابيزات: كل ترابيزة ليها توكن خاص بيها، والتوكن ده هو اللي بيتحول لباركود.
  // عايز ترابيزة زيادة؟ زوّد سطر جديد وخلاص. غيّر التوكنات لأي كلام عشوائي طويل.
  tables: [
    { id: "t1", number: 1, token: "T1-K7QM-4D" },
    { id: "t2", number: 2, token: "T2-P3XA-8L" },
    { id: "t3", number: 3, token: "T3-D9RB-2N" },
    { id: "t4", number: 4, token: "T4-W5NC-6S" }
  ],

  // قفل المكان (اختياري، مقفول افتراضيًا).
  // لو شغّلته: الموقع بيطلب إذن اللوكيشن، ولو الشخص بعيد عن المكان بيمنعه.
  // ملاحظة مهمة: لو المتصفح رفض الإذن، المنيو بيفتح عادي — القفل مش بيقفل الباب في وش حد.
  locationLock: {
    enabled: false,
    lat: 31.19950,          // إحداثيات المطعم
    lng: 29.91870,
    radiusMeters: 250,
    maxAccuracyMeters: 400
  },

  categories: [
    { id: "grill",    name: "المشاوي" },
    { id: "koshary",  name: "الكشري والطواجن" },
    { id: "sandwich", name: "السندوتشات" },
    { id: "mezze",    name: "المقبلات" },
    { id: "drinks",   name: "المشروبات" }
  ],

  // المنيو: الأصناف اللي ليها صورة حقيقية بتشبهها. أي صنف مالوش صورة صادقة اتشال
  // من الديمو بدل ما نعرض أكل تاني مكانه.
  // photo: مسار الصورة، credit: اسم المصور على Pexels.
  menu: [

    {
      id: "chicken-quarter", cat: "grill", name: "ربع فرخة مشوية", price: 95,
      photo: "photos/quarter-chicken.jpg", credit: "Umar Saudagar", pos: "50% 58%",
      desc: "ربع فرخة متبلة بالتوابل البلدية ومشوية على الفحم، ومعاها عيش بلدي وسلطة.",
      tag: "الأكثر طلبًا",
      options: [
        { id: "extras", label: "إضافات", type: "multi", choices: [
          { id: "bread",  label: "عيش بلدي إضافي", price: 5 },
          { id: "tahina", label: "طحينة",          price: 10 },
          { id: "salad",  label: "سلطة بلدي",      price: 12 },
          { id: "rice",   label: "أرز",            price: 18 }
        ]}
      ]
    },
    {
      id: "chicken-half", cat: "grill", name: "نص فرخة مشوية", price: 150,
      photo: "photos/half-chicken.jpg", credit: "Mithul Varshan",
      desc: "نص فرخة على الفحم، تتقدم مع عيش وسلطة وطحينة.",
      options: [
        { id: "extras", label: "إضافات", type: "multi", choices: [
          { id: "bread",  label: "عيش بلدي إضافي", price: 5 },
          { id: "tahina", label: "طحينة",          price: 10 },
          { id: "rice",   label: "أرز",            price: 18 }
        ]}
      ]
    },
    {
      id: "kebab-kofta", cat: "grill", name: "كباب وكفتة", price: 220,
      photo: "photos/kebab-kofta.jpg", credit: "Mohamed Olwy",
      desc: "سيخ كباب وسيخين كفتة على الفحم، مع أرز أو عيش بلدي.",
      options: [
        { id: "side", label: "مع الطلب", type: "single", required: true, choices: [
          { id: "rice",  label: "أرز",        price: 0 },
          { id: "bread", label: "عيش بلدي",   price: 0 }
        ]},
        { id: "extras", label: "إضافات", type: "multi", choices: [
          { id: "tahina", label: "طحينة", price: 10 },
          { id: "salad",  label: "سلطة",  price: 12 }
        ]}
      ]
    },
    {
      id: "shish", cat: "grill", name: "شيش طاووق", price: 165,
      photo: "photos/shish-tawook.jpg", credit: "Deane Bayas",
      desc: "سيخين شيش طاووق متبلين ومشويين، مع عيش بلدي.",
      options: [
        { id: "extras", label: "إضافات", type: "multi", choices: [
          { id: "tahina", label: "طحينة", price: 10 },
          { id: "rice",   label: "أرز",   price: 18 }
        ]}
      ]
    },

    {
      id: "koshary", cat: "koshary", name: "كشري", price: 40,
      photo: "photos/koshary.jpg", credit: "MADEINEGYPT.CA",
      desc: "كشري بالدقة والشطة والحمص، على أصوله.",
      tag: "الأشهر عندنا",
      options: [
        { id: "size", label: "الحجم", type: "single", required: true, choices: [
          { id: "m", label: "وسط",  price: 0 },
          { id: "l", label: "كبير", price: 10 },
          { id: "xl", label: "جبار", price: 20 }
        ]},
        { id: "extras", label: "إضافات", type: "multi", choices: [
          { id: "hot",   label: "شطة زيادة", price: 0 },
          { id: "daqqa", label: "دقة زيادة", price: 5 },
          { id: "hummus", label: "حمص زيادة", price: 7 }
        ]}
      ]
    },
    {
      id: "tagin-potato", cat: "koshary", name: "طاجن بطاطس باللحمة", price: 135,
      photo: "photos/tagine-potato.jpg", credit: "Taryn Elliott",
      desc: "طاجن بطاطس وقطع لحمة في الفرن، بيتقدم مع عيش.",
      options: [
        { id: "extras", label: "إضافات", type: "multi", choices: [
          { id: "bread", label: "عيش بلدي إضافي", price: 5 },
          { id: "salad", label: "سلطة", price: 12 }
        ]}
      ]
    },
    {
      id: "tagin-pasta", cat: "koshary", name: "طاجن مكرونة بالبشاميل", price: 110,
      photo: "photos/tagine-pasta.jpg", credit: "Ongkek Ebuen",
      desc: "مكرونة بالبشاميل مع لحمة مفرومة، متغطية بجبنة ومحمرة في الفرن.",
      options: []
    },

    {
      id: "shawarma-beef", cat: "sandwich", name: "ساندوتش شاورما لحمة", price: 75,
      photo: "photos/shawarma-beef.jpg", credit: "Otitoju Olumide",
      desc: "شاورما لحمة مع طحينة ومخلل وبطاطس.",
      options: [
        { id: "bread", label: "نوع العيش", type: "single", required: true, choices: [
          { id: "baladi", label: "عيش بلدي", price: 0 },
          { id: "saj",    label: "عيش صاج",  price: 5 }
        ]},
        { id: "extras", label: "إضافات", type: "multi", choices: [
          { id: "cheese", label: "جبنة", price: 7 },
          { id: "fries",  label: "بطاطس", price: 10 }
        ]}
      ]
    },
    {
      id: "shawarma-chicken", cat: "sandwich", name: "ساندوتش شاورما فراخ", price: 65,
      photo: "photos/shawarma-chicken.jpg", credit: "Valeria Boltneva",
      desc: "شاورما فراخ مع تومية وبطاطس ومخلل.",
      options: [
        { id: "bread", label: "نوع العيش", type: "single", required: true, choices: [
          { id: "baladi", label: "عيش بلدي", price: 0 },
          { id: "saj",    label: "عيش صاج",  price: 5 }
        ]},
        { id: "extras", label: "إضافات", type: "multi", choices: [
          { id: "cheese", label: "جبنة", price: 7 },
          { id: "fries",  label: "بطاطس", price: 10 }
        ]}
      ]
    },
    {
      id: "falafel", cat: "sandwich", name: "ساندوتش فلافل", price: 25,
      photo: "photos/falafel.jpg", credit: "Alesia Kozik",
      desc: "فلافل طازة مع طحينة وسلطة خضراء.",
      options: [
        { id: "extras", label: "إضافات", type: "multi", choices: [
          { id: "cheese", label: "جبنة", price: 7 },
          { id: "fries",  label: "بطاطس", price: 10 }
        ]}
      ]
    },

    {
      id: "salad", cat: "mezze", name: "سلطة بلدي", price: 20,
      photo: "photos/salad.jpg", credit: "Golboo Maghooli",
      desc: "طماطم وخيار وبصل وبقدونس بالليمون.",
      options: []
    },
    {
      id: "baba", cat: "mezze", name: "بابا غنوج", price: 25,
      photo: "photos/baba-ghanoush.jpg", credit: "Anthony Rahayel",
      desc: "باذنجان مشوي بالطحينة والليمون.",
      options: []
    },
    {
      id: "fries", cat: "mezze", name: "بطاطس محمرة", price: 30,
      photo: "photos/fries.jpg", credit: "Chen Te",
      desc: "بطاطس محمرة مقرمشة، بالملح والكمون.",
      options: [
        { id: "size", label: "الحجم", type: "single", required: true, choices: [
          { id: "s", label: "صغير", price: 0 },
          { id: "l", label: "كبير", price: 10 }
        ]}
      ]
    },

    {
      id: "tea", cat: "drinks", name: "شاي", price: 10,
      photo: "photos/tea.jpg", credit: "Ebahir",
      desc: "شاي كشري ثقيل.",
      options: []
    },
    {
      id: "coffee", cat: "drinks", name: "قهوة تركي", price: 20,
      photo: "photos/coffee.jpg", credit: "المتوسمون",
      desc: "قهوة تركي على الرملة.",
      options: []
    },
    {
      id: "water", cat: "drinks", name: "مياه معدنية", price: 7,
      photo: "photos/water.jpg", credit: "Snapwire",
      desc: "زجاجة ٦٠٠ مل.",
      options: []
    },
    {
      id: "mango", cat: "drinks", name: "عصير مانجا", price: 35,
      photo: "photos/mango.jpg", credit: "Wil Carranza",
      desc: "عصير مانجا طبيعي، حسب الموسم.",
      options: [
        { id: "size", label: "الحجم", type: "single", required: true, choices: [
          { id: "m", label: "وسط",  price: 0 },
          { id: "l", label: "كبير", price: 10 }
        ]}
      ]
    }
  ]
};
