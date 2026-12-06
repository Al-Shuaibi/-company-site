/*
  الموظف الرقمي التجريبي: بيانات الأنشطة الوهمية ومحرك محادثة بسيط يعمل داخل المتصفح بلا أي مفاتيح.
  يستخدمه الموقع (window.NuzmAgent) ودالة الذكاء الاصطناعي الاختيارية في api/agent.js.
  الأنشطة والأسعار هنا وهمية للتجربة فقط.
*/
(function (root) {
  "use strict";

  // ---------- Text helpers ----------
  var AR_DIGITS = "٠١٢٣٤٥٦٧٨٩", FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
  function norm(s) {
    return String(s || "").toLowerCase()
      .replace(/[ً-ْٰـ]/g, "")
      .replace(/[إأآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
      .replace(/[٠-٩]/g, function (d) { return AR_DIGITS.indexOf(d); })
      .replace(/[۰-۹]/g, function (d) { return FA_DIGITS.indexOf(d); })
      .replace(/[،؛؟?!,"“”«»()]/g, " ")
      .replace(/\.(?!\d)/g, " ")
      .replace(/\s+/g, " ").trim();
  }
  // Spoken or written number words become digits ("لخمسة" -> "ل5", "تسعه" -> "9")
  var NUM_WORDS = {
    "واحد": 1, "وحده": 1, "واحده": 1, "اثنين": 2, "اثنان": 2, "ثنين": 2, "اثنتين": 2, "ثلاث": 3, "ثلاثه": 3, "اربع": 4, "اربعه": 4,
    "خمس": 5, "خمسه": 5, "ست": 6, "سته": 6, "سبع": 7, "سبعه": 7, "ثمان": 8, "ثمانيه": 8, "ثمنيه": 8, "تسع": 9, "تسعه": 9,
    "عشر": 10, "عشره": 10, "احدعش": 11, "حدعش": 11, "اطنعش": 12, "اثنعش": 12, "طنعش": 12,
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10, "eleven": 11, "twelve": 12,
    "صفر": 0, "zero": 0
  };
  function numberWords(t) {
    return t.split(" ").map(function (tok) {
      if (/^ال/.test(tok)) return tok;                       // "الاثنين" is Monday, not two
      var pre = "", w = tok;
      if (NUM_WORDS[w] == null && /^[لبو]/.test(w) && NUM_WORDS[w.slice(1)] != null) { pre = w[0]; w = w.slice(1); }
      return NUM_WORDS[w] != null ? pre + NUM_WORDS[w] : tok;
    }).join(" ");
  }
  function has(t, list) { for (var i = 0; i < list.length; i++) if (t.indexOf(list[i]) !== -1) return true; return false; }
  function tokens(t) { return " " + t + " "; }
  function word(t, list) { var s = tokens(t); for (var i = 0; i < list.length; i++) if (s.indexOf(" " + list[i] + " ") !== -1) return true; return false; }
  function L(o, lang) { return o == null ? "" : (typeof o === "string" ? o : (o[lang] != null ? o[lang] : o.ar)); }
  function fill(tpl, vals) { return String(tpl).replace(/\{(\w+)\}/g, function (m, k) { return vals[k] != null ? vals[k] : ""; }); }
  var QUESTION = ["كم", "وش", "ايش", "متى", "هل", "كيف", "وين", "فيه", "عندكم", "how", "what", "when", "do you", "is there", "are you", "can i"];

  // ---------- Slot extractors ----------
  var DAYS = [
    { k: ["بعد بكره", "بعد بكرا", "day after tomorrow"], v: { ar: "بعد بكرة", en: "the day after tomorrow" } },
    { k: ["اليوم", "الليله", "today", "tonight"], v: { ar: "اليوم", en: "today" } },
    { k: ["بكره", "بكرا", "غدا", "باكر", "tomorrow"], v: { ar: "بكرة", en: "tomorrow" } },
    { k: ["السبت", "saturday"], v: { ar: "يوم السبت", en: "Saturday" } },
    { k: ["الاحد", "sunday"], v: { ar: "يوم الأحد", en: "Sunday" } },
    { k: ["الاثنين", "الاتنين", "monday"], v: { ar: "يوم الاثنين", en: "Monday" } },
    { k: ["الثلاثاء", "الثلاثا", "tuesday"], v: { ar: "يوم الثلاثاء", en: "Tuesday" } },
    { k: ["الاربعاء", "الاربعا", "wednesday"], v: { ar: "يوم الأربعاء", en: "Wednesday" } },
    { k: ["الخميس", "thursday"], v: { ar: "يوم الخميس", en: "Thursday" } },
    { k: ["الجمعه", "friday"], v: { ar: "يوم الجمعة", en: "Friday" } }
  ];
  function getDay(t, lang) {
    for (var i = 0; i < DAYS.length; i++) if (has(t, DAYS[i].k)) return L(DAYS[i].v, lang);
    return null;
  }
  var PM_W = ["م", "مساء", "مساءا", "بالمساء", "بالليل", "الليل", "ليل", "العصر", "عصر", "العشاء", "المغرب", "الظهر", "pm", "evening", "night", "afternoon"];
  var AM_W = ["ص", "صباحا", "صباح", "الصبح", "الصباح", "صبح", "الفجر", "am", "morning"];
  function period(t) {
    if (/\d\s*(?:pm|م)(?:\s|$)/.test(t) || word(t, PM_W)) return "pm";
    if (/\d\s*(?:am|ص)(?:\s|$)/.test(t) || word(t, AM_W)) return "am";
    return null;
  }
  function getTime(t, lang, p, asked, hint) {
    var m = t.match(/(?:الساعه|ساعه|at|@)\s*(\d{1,2})(?:[:٫.](\d{2}))?/) ||
      t.match(/(?:^|\s)(\d{1,2})(?:[:٫.](\d{2}))?\s*(?:م|ص|pm|am)?(?:\s|$)(?=.*(?:^|\s)(?:مساء|مساءا|بالمساء|صباحا|صباح|الصبح|الصباح|بالليل|الليل|العصر|الظهر|العشاء|المغرب|pm|am|evening|morning|night)(?:\s|$))/) ||
      t.match(/(?:^|\s)(\d{1,2})\s*(?:م|ص|pm|am)(?:\s|$)/) ||
      t.match(/(?:^|\s)(\d{1,2})[:٫](\d{2})(?:\s|$)/) ||
      (asked ? t.match(/(?:^|\s)(\d{1,2})(?:\s|$)/) : null);
    if (!m) return null;
    var h = +m[1], min = m[2] ? m[2] : "00";
    if (h > 23 || +min > 59) return null;
    if (min === "00") {
      if (word(t, ["ونص", "النص", "نص", "half", "thirty"])) min = "30";
      else if (word(t, ["وربع", "quarter"])) min = "15";
    }
    var per = period(t) || hint || null, pm;
    if (h > 12) { pm = true; h -= 12; }
    else if (per) pm = per === "pm";
    else {
      // No am/pm given: pick the one that falls inside the business's opening hours
      var hrs = p.hours || [9, 21], h24 = h === 12 ? 12 : h + 12;
      pm = h === 12 ? true : (h24 >= hrs[0] && h24 <= hrs[1]) && !(h >= hrs[0] && h <= hrs[1] && h >= 7);
    }
    if (h === 0) h = 12;
    return lang === "en" ? h + ":" + min + (pm ? " PM" : " AM") : h + ":" + min + (pm ? " م" : " ص");
  }
  function getPhone(t) {
    var s = t.replace(/(\d)[\s-]+(?=\d)/g, "$1");
    var m = s.match(/(?:\+?966|00966|0)?5\d{8}/);
    if (!m) return null;
    return "05" + m[0].replace(/^(?:\+?966|00966|0)?5/, "");
  }
  function getPeople(t, asked) {
    if (/شخصين|نفرين|for two/.test(t)) return 2;
    var m = t.match(/(\d{1,2})\s*(?:اشخاص|شخص|نفر|انفار|افراد|people|persons|guests|pax)/) || t.match(/(?:^|\s)ل(\d{1,2})(?:\s|$)/) || t.match(/for (\d{1,2})(?:\s|$)/);
    if (!m && asked) m = t.match(/(?:^|\s)(\d{1,2})(?:\s|$)/);
    return m && +m[1] > 0 && +m[1] <= 40 ? +m[1] : null;
  }
  var NAME_STOP = ["اسمي", "انا", "باسم", "على", "اسم", "الاسم", "سجل", "سجله", "يا", "my", "name", "is", "i'm", "im", "i", "am", "this", "the", "under", "it's", "its"];
  var NOT_NAME = ["شكرا", "مشكور", "تمام", "اوكي", "طيب", "نعم", "ايه", "لا", "ok", "okay", "yes", "no", "thanks", "thank", "sure", "hello", "hi", "مرحبا", "هلا"];
  function getName(raw, t, asked) {
    var m = raw.match(/(?:اسمي|my name is)\s+([^\d\s،,.]+(?:\s+[^\d\s،,.]+)?)/i);
    if (m) return m[1];
    if (!asked) return null;
    if (has(norm(raw), NOT_NAME) && norm(raw).split(" ").length <= 2) return null;
    var words = raw.replace(/[0-9٠-٩+]/g, " ").split(/[\s،,.]+/).filter(function (w) { return w && NAME_STOP.indexOf(norm(w)) === -1; });
    if (!words.length || words.length > 4) return null;
    return words.slice(0, 3).join(" ");
  }
  function getEnum(t, list, lang) {
    for (var i = 0; i < list.length; i++) if (has(t, list[i].k)) return L(list[i].v, lang);
    return null;
  }
  function getBudget(t, lang) {
    var m = t.match(/(\d+(?:[.,]\d+)?)\s*(الف|الاف|k|thousand|مليون|million|m)(?:\s|$)/);
    if (m) {
      var big = /مليون|million|^m$/.test(m[2]);
      return lang === "en" ? "SAR " + m[1] + (big ? " million" : "K") : m[1] + (big ? " مليون" : " ألف") + " ر.س";
    }
    m = t.match(/(\d{5,8})/);
    if (m) return lang === "en" ? "SAR " + (+m[1]).toLocaleString("en-US") : (+m[1]).toLocaleString("en-US") + " ر.س";
    return null;
  }
  function getOrder(t) {
    var s = t.replace(/(\d)[\s-]+(?=\d)/g, "$1");
    if (getPhone(t)) s = s.replace(/(?:\+?966|00966|0)?5\d{8}/, " ");
    var m = s.match(/#?\s*(\d{4,6})(?!\d)/);
    return m ? m[1] : null;
  }
  function getDistrict(t, raw, lang, list) {
    for (var i = 0; i < list.length; i++) if (has(t, list[i].k)) return L(list[i].v, lang);
    var m = raw.match(/(?:حي|district of|in)\s+([^\s،,.]+(?:\s[^\s،,.]+)?)/i);
    return m ? (lang === "en" ? m[1] : "حي " + m[1].replace(/^حي\s+/, "")) : null;
  }

  var DISTRICTS = [
    ["النرجس", "narjis", "النرجس", "Al Narjis"], ["الملقا", "malqa", "الملقا", "Al Malqa"], ["حطين", "hittin", "حطين", "Hittin"], ["الياسمين", "yasmin", "الياسمين", "Al Yasmin"],
    ["قرطبه", "qurtubah", "قرطبة", "Qurtubah"], ["العليا", "olaya", "العليا", "Olaya"], ["الربوه", "rabwa", "الربوة", "Al Rabwa"], ["الصحافه", "sahafa", "الصحافة", "Al Sahafa"],
    ["النخيل", "nakheel", "النخيل", "Al Nakheel"], ["الروضه", "rawdah", "الروضة", "Al Rawdah"], ["الملز", "malaz", "الملز", "Al Malaz"], ["السليمانيه", "sulaimaniyah", "السليمانية", "Al Sulaimaniyah"],
    ["العقيق", "aqiq", "العقيق", "Al Aqiq"], ["الغدير", "ghadir", "الغدير", "Al Ghadir"], ["المروج", "muruj", "المروج", "Al Muruj"], ["اليرموك", "yarmouk", "اليرموك", "Al Yarmouk"],
    ["العارض", "arid", "العارض", "Al Arid"], ["القيروان", "qairawan", "القيروان", "Al Qairawan"], ["الرمال", "rimal", "الرمال", "Al Rimal"], ["الندي", "nada", "الندى", "Al Nada"]
  ].map(function (d) { return { k: [d[0], d[1]], v: { ar: "حي " + d[2], en: d[3] } }; });

  // ---------- The four sample businesses ----------
  var P = {
    restaurant: {
      icon: "food", hours: [13, 25],
      name: { ar: "مطعم سُفرة", en: "Sufra Restaurant" }, kind: { ar: "مطعم", en: "Restaurant" }, agent: { ar: "سلمان", en: "Salman" },
      blurb: { ar: "حجز الطاولات، والمنيو، وطلبات التوصيل", en: "Table bookings, the menu and delivery orders" },
      greet: { ar: "هلا والله! معك سلمان من مطعم سُفرة. تبي تحجز طاولة، أو تطلب توصيل، أو عندك سؤال عن المنيو؟", en: "Hi there! This is Salman from Sufra Restaurant. Would you like to book a table, order delivery, or ask about the menu?" },
      chips: { ar: ["وش عندكم من أطباق؟", "أبي أحجز طاولة لخمسة بكرة الساعة 9", "كم رسوم التوصيل لحي النرجس؟", "أبي أطلب كبسة لحم ومتبل"], en: ["What's on the menu?", "Book a table for five tomorrow at 9", "How much is delivery to Al Narjis?", "I'd like to order lamb kabsa and mutabal"] },
      examples: { ar: ["حجز طاولة", "طلب توصيل", "سؤال عن المنيو"], en: ["Book a table", "Order delivery", "Ask about the menu"] },
      menu: [
        { k: ["كبسه", "kabsa"], v: { ar: "كبسة لحم", en: "Lamb kabsa" }, price: 65 },
        { k: ["مندي", "mandi"], v: { ar: "مندي دجاج", en: "Chicken mandi" }, price: 45 },
        { k: ["مشويات", "مشوي", "grill"], v: { ar: "مشويات مشكّلة", en: "Mixed grill" }, price: 85 },
        { k: ["متبل", "mutabal"], v: { ar: "متبل", en: "Mutabal" }, price: 18 },
        { k: ["سلطه", "salad"], v: { ar: "سلطة", en: "Salad" }, price: 15 }
      ],
      facts: { ar: "المنيو: كبسة لحم 65 ر.س، مندي دجاج 45، مشويات مشكّلة 85، متبل 18، سلطة 15. التوصيل 15 ر.س لأغلب أحياء الرياض، والحد الأدنى للطلب 50 ر.س. الدوام يوميًا من 1 الظهر إلى 1 بعد منتصف الليل. الجلسات: داخلية، وخارجية، وقسم للعوائل.", en: "Menu: lamb kabsa SAR 65, chicken mandi 45, mixed grill 85, mutabal 18, salad 15. Delivery SAR 15 to most Riyadh districts; minimum order SAR 50. Open daily from 1 PM to 1 AM. Seating: indoor, outdoor and a family section." },
      info: [
        { k: ["رسوم", "كم التوصيل", "سعر التوصيل", "تكلفه التوصيل", "delivery fee", "fee", "charge", "how much is delivery", "delivery cost", "how much for delivery", "cost of delivery"], a: { ar: "التوصيل 15 ر.س لأغلب أحياء الرياض{district_note}، والحد الأدنى للطلب 50 ر.س. تبي تطلب الحين؟", en: "Delivery is SAR 15 to most Riyadh districts{district_note}, with a SAR 50 minimum order. Would you like to order now?" } },
        { k: ["منيو", "اطباق", "اكلات", "وش عندكم", "ايش عندكم", "وش تقدمون", "menu", "dishes", "what do you have", "food"], a: { ar: "عندنا كبسة لحم بـ65 ر.س، ومندي دجاج بـ45، ومشويات مشكّلة بـ85، ومتبل بـ18، وسلطة بـ15. تبي تطلب توصيل أو تحجز طاولة؟", en: "We have lamb kabsa (SAR 65), chicken mandi (45), mixed grill (85), mutabal (18) and salad (15). Would you like delivery or a table?" } },
        { k: ["دوام", "تفتحون", "تسكرون", "ساعات", "متي", "hours", "open", "close"], a: { ar: "نفتح يوميًا من 1 الظهر إلى 1 بعد منتصف الليل. تبي أحجز لك؟", en: "We're open daily from 1 PM to 1 AM. Shall I book you a table?" } }
      ],
      intents: {
        booking: {
          k: ["حجز", "احجز", "طاوله", "طاولات", "table", "book", "reserve", "reservation"],
          title: { ar: "حجز طاولة", en: "Table booking" },
          slots: ["people", "day", "time", "seating", "name", "phone"],
          done: { ar: "تم يا {name}! حجزت لك طاولة لـ{people} {day} الساعة {time}، {seating}. وصلك تأكيد على واتساب على الرقم {phone}.", en: "All set, {name}! A table for {people}, {day} at {time}, {seating}. A WhatsApp confirmation is on its way to {phone}." }
        },
        delivery: {
          k: ["توصيل", "اطلب", "ابي طلب", "ابغي طلب", "delivery", "deliver", "order", "i would like", "i'd like", "i want to order"],
          title: { ar: "طلب توصيل", en: "Delivery order" },
          slots: ["items", "district", "name", "phone"],
          done: { ar: "تم يا {name}! طلبك ({items}) بإجمالي {total} شامل التوصيل، ويوصلك على {district} خلال 45 دقيقة تقريبًا. أرسلنا التفاصيل على واتساب {phone}.", en: "Done, {name}! Your order ({items}) comes to {total} including delivery, and will reach {district} in about 45 minutes. Details are on WhatsApp at {phone}." }
        }
      }
    },

    clinic: {
      icon: "tooth", hours: [16, 23],
      name: { ar: "عيادات لُجين للأسنان", en: "Lujain Dental Clinics" }, kind: { ar: "عيادة", en: "Clinic" }, agent: { ar: "نورة", en: "Noura" },
      blurb: { ar: "حجز المواعيد، والأسعار، والتأمين", en: "Appointments, prices and insurance" },
      greet: { ar: "أهلًا وسهلًا، معك نورة من عيادات لُجين للأسنان. تبي تحجز موعد، أو عندك سؤال عن الأسعار أو التأمين؟", en: "Welcome to Lujain Dental Clinics, this is Noura. Would you like to book an appointment, or ask about prices or insurance?" },
      chips: { ar: ["أبي موعد تنظيف أسنان يوم الخميس", "كم سعر التبييض؟", "تقبلون التأمين؟", "عندي ألم في ضرسي"], en: ["I'd like a cleaning on Thursday", "How much is whitening?", "Do you accept insurance?", "I have a toothache"] },
      examples: { ar: ["حجز موعد", "سؤال عن الأسعار", "سؤال عن التأمين"], en: ["Book an appointment", "Ask about prices", "Ask about insurance"] },
      services: [
        { k: ["تنظيف", "cleaning", "clean"], v: { ar: "تنظيف أسنان", en: "Dental cleaning" } },
        { k: ["تبييض", "whitening"], v: { ar: "تبييض", en: "Whitening" } },
        { k: ["حشوه", "حشو", "filling"], v: { ar: "حشوة", en: "Filling" } },
        { k: ["تقويم", "braces", "orthodont"], v: { ar: "استشارة تقويم", en: "Braces consultation" } },
        { k: ["خلع", "extraction"], v: { ar: "خلع", en: "Extraction" } },
        { k: ["الم", "وجع", "يوجعني", "pain", "toothache", "ache"], v: { ar: "كشف عاجل لألم", en: "Urgent check for pain" } },
        { k: ["كشف", "checkup", "check up", "check-up"], v: { ar: "كشف", en: "Check-up" } }
      ],
      facts: { ar: "الأسعار: كشف 150 ر.س، تنظيف 200، حشوة 300، خلع 250، تبييض 900، واستشارة التقويم مجانية. الدوام من السبت إلى الخميس، 4 العصر إلى 11 الليل. نقبل أغلب شركات التأمين، والتغطية حسب الوثيقة.", en: "Prices: check-up SAR 150, cleaning 200, filling 300, extraction 250, whitening 900; braces consultation is free. Open Saturday to Thursday, 4 PM to 11 PM. Most insurance providers are accepted; coverage depends on the policy." },
      info: [
        { k: ["سعر", "اسعار", "بكم", "كم يكلف", "تكلفه", "price", "cost", "how much"], a: { ar: "الكشف 150 ر.س، والتنظيف 200، والحشوة 300، والخلع 250، والتبييض 900، واستشارة التقويم مجانية. تبي أحجز لك موعد؟", en: "A check-up is SAR 150, cleaning 200, a filling 300, extraction 250 and whitening 900; the braces consultation is free. Shall I book you in?" } },
        { k: ["تامين", "insurance"], a: { ar: "نعم، نقبل أغلب شركات التأمين، والتغطية تعتمد على وثيقتك. أحضر بطاقة التأمين عند الحضور ونتأكد لك. تبي أحجز لك موعد؟", en: "Yes, we accept most insurance providers; coverage depends on your policy. Bring your card and we'll check it. Would you like an appointment?" } },
        { k: ["دوام", "تفتحون", "ساعات", "متي", "hours", "open"], a: { ar: "دوامنا من السبت إلى الخميس، من 4 العصر إلى 11 الليل.", en: "We're open Saturday to Thursday, 4 PM to 11 PM." } },
        { k: ["وين", "موقع", "location", "where", "address"], a: { ar: "العيادة في حي الياسمين بالرياض، والمواقف متوفرة.", en: "We're in Al Yasmin, Riyadh, with parking available." } }
      ],
      intents: {
        appointment: {
          k: ["موعد", "احجز", "حجز", "ابي اجي", "الم", "وجع", "يوجعني", "تنظيف", "تبييض", "حشوه", "تقويم", "خلع", "كشف", "appointment", "book", "schedule", "pain", "toothache", "cleaning", "whitening", "filling", "braces", "extraction", "checkup", "check-up"],
          title: { ar: "موعد في العيادة", en: "Clinic appointment" },
          slots: ["service", "day", "time", "name", "phone"],
          done: { ar: "تم يا {name}! موعدك ({service}) {day} الساعة {time}. أرسلنا التأكيد على واتساب {phone}، ونذكّرك قبل الموعد بساعتين.", en: "Done, {name}! Your appointment ({service}) is {day} at {time}. A confirmation is on WhatsApp at {phone}, and we'll remind you two hours before." }
        }
      }
    },

    realestate: {
      icon: "building", hours: [9, 21],
      name: { ar: "دار المساكن العقارية", en: "Dar Al-Masakin Real Estate" }, kind: { ar: "عقارات", en: "Real estate" }, agent: { ar: "خالد", en: "Khaled" },
      blurb: { ar: "تأهيل العملاء وحجز المعاينات", en: "Qualifying buyers and booking viewings" },
      greet: { ar: "يا هلا، معك خالد من دار المساكن العقارية. تدوّر على شقة أو فيلا، للشراء ولا للإيجار؟", en: "Hello, this is Khaled from Dar Al-Masakin Real Estate. Are you looking for an apartment or a villa, to buy or to rent?" },
      chips: { ar: ["أدوّر شقة للإيجار في النرجس", "أبي فيلا للبيع في حطين", "وش المتوفر عندكم؟", "أبي أحجز معاينة بكرة العصر"], en: ["I want an apartment to rent in Al Narjis", "I'm looking for a villa to buy in Hittin", "What do you have available?", "Book a viewing tomorrow afternoon"] },
      examples: { ar: ["البحث عن عقار", "حجز معاينة", "سؤال عن المتوفر"], en: ["Find a property", "Book a viewing", "Ask what's available"] },
      purposes: [{ k: ["شراء", "اشتري", "للبيع", "تمليك", "buy", "purchase", "sale"], v: { ar: "للشراء", en: "to buy" } }, { k: ["ايجار", "استاجر", "للايجار", "اجار", "rent", "lease"], v: { ar: "للإيجار", en: "to rent" } }],
      types: [{ k: ["شقه", "شقق", "apartment", "flat"], v: { ar: "شقة", en: "Apartment" } }, { k: ["فيلا", "فله", "فلل", "villa"], v: { ar: "فيلا", en: "Villa" } }, { k: ["دور", "floor"], v: { ar: "دور", en: "Floor" } }, { k: ["ارض", "land", "plot"], v: { ar: "أرض", en: "Land" } }],
      facts: { ar: "المتوفر: شقق للإيجار في النرجس والملقا من 55 ألف ر.س سنويًا، فلل للبيع في حطين والياسمين من 2.4 مليون ر.س، وأدوار للإيجار في قرطبة من 48 ألف ر.س سنويًا. المعاينات يوميًا من 9 الصباح إلى 9 المساء.", en: "Available: apartments to rent in Al Narjis and Al Malqa from SAR 55K a year, villas for sale in Hittin and Al Yasmin from SAR 2.4 million, and floors to rent in Qurtubah from SAR 48K a year. Viewings daily, 9 AM to 9 PM." },
      info: [
        { k: ["وش المتوفر", "ايش المتوفر", "وش عندكم", "المتاح", "available", "listings", "what do you have"], a: { ar: "عندنا شقق للإيجار في النرجس والملقا من 55 ألف سنويًا، وفلل للبيع في حطين والياسمين من 2.4 مليون، وأدوار للإيجار في قرطبة من 48 ألف. وش اللي يناسبك؟", en: "We have apartments to rent in Al Narjis and Al Malqa from SAR 55K a year, villas for sale in Hittin and Al Yasmin from SAR 2.4M, and floors to rent in Qurtubah from SAR 48K. What suits you?" } }
      ],
      intents: {
        viewing: {
          k: ["معاينه", "اشوف", "زياره", "viewing", "visit", "see the"],
          title: { ar: "حجز معاينة", en: "Viewing booking" },
          slots: ["day", "time", "name", "phone"],
          done: { ar: "تم يا {name}! معاينتك {day} الساعة {time}، ويتواصل معك المستشار على واتساب {phone} بالموقع والتفاصيل.", en: "Done, {name}! Your viewing is {day} at {time}. Our advisor will send the location and details on WhatsApp to {phone}." }
        },
        lead: {
          k: ["شقه", "فيلا", "فله", "دور", "ارض", "ادور", "ابحث", "ابي بيت", "سكن", "apartment", "villa", "flat", "house", "looking for", "rent", "buy"],
          title: { ar: "عميل محتمل", en: "New lead" },
          slots: ["purpose", "ptype", "district", "budget", "name", "phone"],
          done: { ar: "ممتاز يا {name}! سجّلت طلبك: {ptype} {purpose} في {district}، والميزانية {budget}. عندنا خيارات تناسبك، ومستشارنا يتواصل معك على واتساب {phone} خلال ساعة لترتيب المعاينة.", en: "Great, {name}! I've logged your request: {ptype} {purpose} in {district}, budget {budget}. We have options that fit, and an advisor will message you on WhatsApp at {phone} within the hour to arrange a viewing." }
        }
      }
    },

    store: {
      icon: "bag", hours: [9, 23],
      name: { ar: "متجر ورد وعود", en: "Ward & Oud Store" }, kind: { ar: "متجر إلكتروني", en: "Online store" }, agent: { ar: "لمى", en: "Lama" },
      blurb: { ar: "تتبع الطلبات، والاسترجاع، وأسئلة المنتجات", en: "Order tracking, returns and product questions" },
      greet: { ar: "هلا وغلا! معك لمى من متجر ورد وعود. تبي تتابع طلبك، أو تسترجع منتج، أو عندك سؤال؟", en: "Hi! This is Lama from Ward & Oud. Would you like to track an order, return an item, or ask a question?" },
      chips: { ar: ["وين طلبي رقم 4821؟", "أبي أرجّع عطر", "كم مدة الشحن؟", "عندكم عطور عود؟"], en: ["Where is my order 4821?", "I want to return a perfume", "How long does shipping take?", "Do you have oud perfumes?"] },
      examples: { ar: ["تتبع طلب", "استرجاع منتج", "سؤال عن الشحن"], en: ["Track an order", "Return an item", "Ask about shipping"] },
      facts: { ar: "الشحن داخل الرياض خلال يوم، ولباقي المناطق 2 إلى 3 أيام، ومجاني للطلبات فوق 200 ر.س. الاسترجاع خلال 7 أيام للمنتجات غير المفتوحة. عندنا عطور عود وورد وبخور ومعطرات منزل.", en: "Shipping within Riyadh takes a day and 2 to 3 days elsewhere; free over SAR 200. Unopened items can be returned within 7 days. We sell oud and rose perfumes, incense and home fragrances." },
      info: [
        { k: ["شحن", "توصيل", "shipping", "delivery", "how long"], a: { ar: "الشحن داخل الرياض خلال يوم، ولباقي المناطق من 2 إلى 3 أيام، ومجاني للطلبات فوق 200 ر.س.", en: "Shipping within Riyadh takes one day, and 2 to 3 days elsewhere. It's free on orders over SAR 200." } },
        { k: ["عود", "عطور", "بخور", "منتج", "perfume", "oud", "incense", "products"], a: { ar: "أكيد! عندنا عطور عود وورد، وبخور، ومعطرات منزل. أكثر شي مطلوب عطر «ليالي العود» بـ240 ر.س.", en: "Of course! We have oud and rose perfumes, incense and home fragrances. Our best seller is “Layali Al-Oud” at SAR 240." } },
        { k: ["سياسه الاسترجاع", "كم يوم الاسترجاع", "return policy"], a: { ar: "تقدر ترجع المنتج غير المفتوح خلال 7 أيام من الاستلام.", en: "Unopened items can be returned within 7 days of delivery." } }
      ],
      intents: {
        track: {
          k: ["وين طلبي", "تتبع", "طلبي", "الطلب رقم", "track", "where is my order", "my order", "order status"],
          title: { ar: "تتبع طلب", en: "Order tracking" },
          slots: ["order"],
          done: { ar: "طلبك رقم {order} {status}. وأرسلت لك رابط التتبع على واتساب.", en: "Order {order} {status}. I've also sent you the tracking link on WhatsApp." }
        },
        ret: {
          k: ["ارجع", "استرجاع", "ارجاع", "استبدال", "return", "refund", "exchange"],
          title: { ar: "طلب استرجاع", en: "Return request" },
          slots: ["order", "reason", "name", "phone"],
          done: { ar: "تم يا {name}! سجّلت طلب الاسترجاع للطلب {order} (السبب: {reason}). المندوب يتواصل معك على واتساب {phone} لترتيب الاستلام.", en: "Done, {name}! The return for order {order} is logged (reason: {reason}). A courier will contact you on WhatsApp at {phone} to arrange pickup." }
        }
      }
    }
  };

  var SEATING = [{ k: ["عائل", "عوائل", "family"], v: { ar: "في قسم العوائل", en: "in the family section" } }, { k: ["خارج", "outdoor", "outside"], v: { ar: "جلسة خارجية", en: "outdoor seating" } }, { k: ["داخل", "indoor", "inside"], v: { ar: "جلسة داخلية", en: "indoor seating" } }];

  var ASK = {
    people: { ar: "كم عدد الأشخاص؟", en: "How many people?" },
    day: { ar: "أي يوم يناسبك؟", en: "Which day suits you?" },
    time: { ar: "كم الساعة تقريبًا؟", en: "What time roughly?" },
    seating: { ar: "تفضّلون جلسة داخلية، أو خارجية، أو قسم العوائل؟", en: "Indoor, outdoor, or the family section?" },
    name: { ar: "على أي اسم أسجّله؟", en: "What name should I put it under?" },
    phone: { ar: "وش رقم جوالك؟ عشان أرسل لك التأكيد على واتساب.", en: "What's your mobile number? I'll send the confirmation on WhatsApp." },
    items: { ar: "وش تحب تطلب؟ عندنا كبسة، ومندي، ومشويات، ومتبل، وسلطة.", en: "What would you like? We have kabsa, mandi, mixed grill, mutabal and salad." },
    district: { ar: "لأي حي التوصيل؟", en: "Which district should we deliver to?" },
    service: { ar: "وش نوع الموعد؟ كشف، أو تنظيف، أو حشوة، أو تبييض، أو استشارة تقويم؟", en: "What is the visit for: a check-up, cleaning, filling, whitening or a braces consultation?" },
    purpose: { ar: "للشراء ولا للإيجار؟", en: "To buy or to rent?" },
    ptype: { ar: "شقة، أو فيلا، أو دور؟", en: "An apartment, a villa or a floor?" },
    budget: { ar: "كم الميزانية تقريبًا؟", en: "Roughly what's your budget?" },
    order: { ar: "عطني رقم الطلب لو سمحت.", en: "Could you give me the order number, please?" },
    reason: { ar: "وش سبب الاسترجاع؟", en: "What's the reason for the return?" }
  };
  var LABEL = {
    people: { ar: "الأشخاص", en: "Guests" }, day: { ar: "اليوم", en: "Day" }, time: { ar: "الوقت", en: "Time" }, seating: { ar: "الجلسة", en: "Seating" },
    name: { ar: "الاسم", en: "Name" }, phone: { ar: "الجوال", en: "Mobile" }, items: { ar: "الطلب", en: "Items" }, district: { ar: "الحي", en: "District" },
    service: { ar: "الخدمة", en: "Service" }, purpose: { ar: "الغرض", en: "Purpose" }, ptype: { ar: "نوع العقار", en: "Property" }, budget: { ar: "الميزانية", en: "Budget" },
    order: { ar: "رقم الطلب", en: "Order no." }, reason: { ar: "السبب", en: "Reason" }, status: { ar: "الحالة", en: "Status" }, total: { ar: "الإجمالي", en: "Total" }
  };
  var SAY = {
    notUnderstood: { ar: "عذرًا، ما فهمت عليك تمامًا. أقدر أساعدك في: {examples}.", en: "Sorry, I didn't quite get that. I can help you with: {examples}." },
    retry: { ar: "عفوًا، ما وضح لي. {ask}", en: "Sorry, that wasn't clear. {ask}" },
    hello: { ar: "وعليكم السلام، حيّاك الله! كيف أقدر أخدمك؟", en: "Hello, welcome! How can I help?" },
    hi: { ar: "هلا والله! كيف أقدر أخدمك؟", en: "Hi! How can I help?" },
    thanks: { ar: "العفو، في الخدمة دائمًا! تحتاج شي ثاني؟", en: "You're welcome! Anything else?" },
    human: { ar: "أبشر، حوّلتك لأحد زملائي ومعه المحادثة كاملة، بيتواصل معك خلال دقائق.", en: "Of course. I've passed you to a colleague with the full conversation; they'll be with you in a few minutes." },
    again: { ar: "تحتاج شي ثاني؟", en: "Anything else I can help with?" },
    remembered: { ar: "سجّلته باسم {name}.", en: "I've used the name {name}." },
    gotPhone: { ar: "تمام، وصلني رقمك.", en: "Got your number." }
  };

  // ---------- Session ----------
  function Session(biz, lang) {
    this.biz = biz; this.p = P[biz]; this.lang = lang === "en" ? "en" : "ar";
    this.intent = null; this.slots = {}; this.lastAsked = null; this.records = []; this.cur = null; this.misses = 0;
    this.known = {}; // name / phone remembered across requests
    this.hint = null; // "pm" or "am" said earlier ("بكرة العصر")
  }
  Session.prototype.t = function (o) { return L(o, this.lang); };
  Session.prototype.greet = function () { return { reply: this.t(this.p.greet), chips: this.t(this.p.chips) }; };

  Session.prototype.extract = function (raw, t, slots, asked) {
    var self = this, p = this.p, lang = this.lang, out = {};
    slots.forEach(function (s) {
      var v = null, isAsked = asked === s;
      if (s === "people") v = getPeople(t, isAsked);
      else if (s === "day") v = getDay(t, lang);
      else if (s === "time") v = getTime(t, lang, p, isAsked, self.hint);
      else if (s === "seating") v = getEnum(t, SEATING, lang);
      else if (s === "name") v = getName(raw, t, isAsked);
      else if (s === "phone") v = getPhone(t);
      else if (s === "district") v = getDistrict(t, raw, lang, DISTRICTS);
      else if (s === "service") v = getEnum(t, p.services, lang);
      else if (s === "purpose") v = getEnum(t, p.purposes, lang);
      else if (s === "ptype") v = getEnum(t, p.types, lang);
      else if (s === "budget") v = getBudget(t, lang);
      else if (s === "order") v = getOrder(t);
      else if (s === "reason") v = isAsked && raw.trim().length > 1 ? raw.trim().slice(0, 60) : null;
      else if (s === "items") {
        var found = [];
        (p.menu || []).forEach(function (m) {
          if (has(t, m.k)) {
            var q = 1, rx = new RegExp("(\\d{1,2})\\s*(?:" + m.k.join("|") + ")");
            var mm = t.match(rx); if (mm) q = +mm[1];
            found.push({ m: m, q: q });
          }
        });
        if (found.length) v = found;
      }
      if (v != null) out[s] = v;
    });
    return out;
  };

  Session.prototype.fmt = function (s, v) {
    var lang = this.lang;
    if (s === "people") return lang === "en" ? v + (v === 1 ? " person" : " people") : (v === 1 ? "شخص واحد" : v === 2 ? "شخصين" : v + (v <= 10 ? " أشخاص" : " شخصًا"));
    if (s === "items") return v.map(function (x) { return (x.q > 1 ? x.q + "× " : "") + L(x.m.v, lang); }).join(lang === "en" ? ", " : "، ");
    return String(v);
  };

  Session.prototype.record = function () {
    var self = this, it = this.p.intents[this.intent];
    if (!this.cur) {
      this.cur = { id: "r" + (this.records.length + 1), intent: this.intent, title: this.t(it.title), status: "open", fields: [] };
      this.records.unshift(this.cur);
    }
    this.cur.fields = it.slots.map(function (s) { return [self.t(LABEL[s]), self.slots[s] != null ? self.fmt(s, self.slots[s]) : ""]; });
    if (this.slots._status) this.cur.fields.push([this.t(LABEL.status), this.slots._status]);
    if (this.slots._total) this.cur.fields.push([this.t(LABEL.total), this.slots._total]);
    return this.cur;
  };

  Session.prototype.finish = function () {
    var self = this, it = this.p.intents[this.intent], vals = {};
    if (this.intent === "track") {
      var even = (+String(this.slots.order).slice(-1)) % 2 === 0;
      this.slots._status = this.lang === "en" ? (even ? "is out for delivery and arrives today before 9 PM" : "is being prepared and ships tomorrow morning") : (even ? "خرج للتوصيل ويوصلك اليوم قبل 9 مساءً" : "قيد التجهيز ويُشحن بكرة الصبح");
    }
    if (this.intent === "delivery") {
      var sum = this.slots.items.reduce(function (a, x) { return a + x.m.price * x.q; }, 0) + 15;
      this.slots._total = this.lang === "en" ? "SAR " + sum : sum + " ر.س";
    }
    it.slots.forEach(function (s) { vals[s] = self.fmt(s, self.slots[s]); });
    vals.status = this.slots._status || ""; vals.total = this.slots._total || "";
    var rec = this.record(); rec.status = "done";
    if (this.slots.name) this.known.name = this.slots.name;
    if (this.slots.phone) this.known.phone = this.slots.phone;
    var reply = fill(this.t(it.done), vals) + " " + this.t(SAY.again);
    this.intent = null; this.slots = {}; this.lastAsked = null; this.cur = null;
    return { reply: reply, record: rec, done: true };
  };

  // Returns { reply, chips?, events: [...] }
  Session.prototype.reply = function (raw) {
    var self = this, p = this.p, lang = this.lang;
    var t = numberWords(norm(raw)), events = [{ type: "received" }];
    var per = period(t); if (per) this.hint = per;
    var isQuestion = has(tokens(t), QUESTION.map(function (q) { return " " + q + " "; })) || /[؟?]/.test(raw);

    // Small talk and hand-off
    if (!this.intent) {
      if (/^(السلام|سلام|هلا|مرحبا|اهلا|حياك|hi|hello|hey)(\s|$)/.test(t) && t.split(" ").length <= 4) return { reply: this.t(/^(السلام|سلام)/.test(t) ? SAY.hello : SAY.hi), chips: this.t(p.chips), events: events };
      if (/^(شكرا|مشكور|يعطيك العافيه|thanks|thank you)/.test(t)) return { reply: this.t(SAY.thanks), events: events };
    }
    if (has(t, ["موظف", "شخص حقيقي", "اكلم احد", "خدمه العملاء", "human", "real person", "agent please", "staff"])) {
      events.push({ type: "understood" });
      var h = { id: "r" + (this.records.length + 1), intent: "handoff", title: lang === "en" ? "Hand-off to staff" : "تحويل لموظف", status: "done", fields: [[lang === "en" ? "Reason" : "السبب", lang === "en" ? "Customer asked for a person" : "طلب العميل التحدث مع موظف"]] };
      this.records.unshift(h); events.push({ type: "record", record: h }, { type: "confirmed", record: h });
      return { reply: this.t(SAY.human), events: events };
    }

    // Which request is this?
    var matchIntent = null;
    Object.keys(p.intents).forEach(function (k) { if (!matchIntent && has(t, p.intents[k].k)) matchIntent = k; });
    // Naming a dish is enough to start a delivery order
    if (!matchIntent && !this.intent && p.menu && has(t, [].concat.apply([], p.menu.map(function (m) { return m.k; })))) matchIntent = "delivery";
    var matchInfo = null;
    p.info.forEach(function (i) { if (!matchInfo && has(t, i.k)) matchInfo = i; });

    // Questions get answered first, unless they carry the details of a request
    if (matchInfo && (!matchIntent || isQuestion) && !(this.intent && this.lastAsked && Object.keys(this.extract(raw, t, [this.lastAsked], this.lastAsked)).length)) {
      events.push({ type: "understood" });
      var d = getDistrict(t, raw, lang, DISTRICTS);
      var note = d ? (lang === "en" ? ", including " + d : "، ومنها " + d) : "";
      if (d) this.known.district = d;
      var ans = fill(this.t(matchInfo.a), { district_note: note });
      if (this.intent && this.lastAsked) ans += " " + this.t(ASK[this.lastAsked]);
      return { reply: ans, events: events };
    }

    if (matchIntent && matchIntent !== this.intent && (!this.intent || !this.lastAsked || !Object.keys(this.extract(raw, t, [this.lastAsked], this.lastAsked)).length)) {
      this.intent = matchIntent; this.slots = {}; this.lastAsked = null; this.cur = null;
      if (this.known.district && p.intents[matchIntent].slots.indexOf("district") !== -1) this.slots.district = this.known.district;
    }
    if (!this.intent) {
      this.misses++;
      return { reply: fill(this.t(SAY.notUnderstood), { examples: this.t(p.examples).join(lang === "en" ? ", " : "، ") }), chips: this.t(p.chips), events: events };
    }

    events.push({ type: "understood" });
    var it = p.intents[this.intent];
    var got = this.extract(raw, t, it.slots, this.lastAsked);
    Object.keys(got).forEach(function (k) { if (self.slots[k] == null || k === self.lastAsked) self.slots[k] = got[k]; });
    // Name and number given earlier in the chat are reused
    if (this.slots.name == null && this.known.name && it.slots.indexOf("name") !== -1) this.slots.name = this.known.name;
    if (this.slots.phone == null && this.known.phone && it.slots.indexOf("phone") !== -1) this.slots.phone = this.known.phone;

    var missing = it.slots.filter(function (s) { return self.slots[s] == null; });
    var asked = this.lastAsked;
    events.push({ type: "record", record: this.record() });

    if (!missing.length) {
      var f = this.finish();
      events.push({ type: "record", record: f.record }, { type: "confirmed", record: f.record });
      return { reply: f.reply, events: events };
    }
    var next = missing[0];
    var reply = this.t(ASK[next]);
    if (asked && asked === next && !got[next]) reply = fill(this.t(SAY.retry), { ask: reply });
    this.lastAsked = next;
    return { reply: reply, events: events };
  };

  // Results from the optional AI endpoint are merged into the same record flow
  Session.prototype.applyAI = function (res) {
    var self = this, events = [{ type: "received" }];
    if (res.intent && this.p.intents[res.intent]) {
      if (res.intent !== this.intent) { this.intent = res.intent; this.slots = {}; this.cur = null; }
      events.push({ type: "understood" });
      var it = this.p.intents[this.intent];
      Object.keys(res.slots || {}).forEach(function (k) { if (it.slots.indexOf(k) !== -1 && res.slots[k]) self.slots[k] = String(res.slots[k]).slice(0, 60); });
      var rec = this.record();
      events.push({ type: "record", record: rec });
      if (res.done) {
        rec.status = "done";
        if (this.slots.name) this.known.name = this.slots.name;
        if (this.slots.phone) this.known.phone = this.slots.phone;
        events.push({ type: "confirmed", record: rec });
        this.intent = null; this.slots = {}; this.cur = null;
      }
    } else if (res.understood) events.push({ type: "understood" });
    return { reply: String(res.reply || ""), events: events };
  };

  // Keywords are written naturally above; match them in the same normalized form as the messages
  function prepK(o) {
    if (!o || typeof o !== "object") return;
    if (Array.isArray(o)) { o.forEach(prepK); return; }
    Object.keys(o).forEach(function (k) {
      if (k === "k" && Array.isArray(o.k)) o.k = o.k.map(function (x) { return norm(x); });
      else prepK(o[k]);
    });
  }
  prepK(P); prepK(DAYS); prepK(SEATING); prepK(DISTRICTS);
  PM_W = PM_W.map(norm); AM_W = AM_W.map(norm); NOT_NAME = NOT_NAME.map(norm);

  var API = { profiles: P, Session: Session, labels: LABEL, ask: ASK, norm: norm, numberWords: numberWords, order: ["restaurant", "clinic", "realestate", "store"] };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else root.NuzmAgent = API;
})(typeof window !== "undefined" ? window : this);
