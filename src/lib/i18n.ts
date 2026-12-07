import type { Lang } from "./lang";

export type Lang = "en" | "ne";

/** Deeply require every string leaf of T to be present. */
type DeepStrings<T> = {
  [K in keyof T]: T[K] extends string ? string : DeepStrings<T[K]>;
};

const en = {
  common: {
    optional: "(optional)",
    required: "required",
    unit: "unit",
    units: "units",
    justNow: "just now",
    minsAgo: "{n} min ago",
    hoursAgo: "{n} h ago",
    daysAgo: "{n} d ago",
    language: "नेपाली",
    languageLabel: "नेपालीमा हेर्नुहोस्",
  },
  nav: {
    liveBoard: "Live board",
    becomeDonor: "Become donor",
    contributors: "Contributors",
    support: "Support",
    needBlood: "I need blood",
  },
  board: {
    liveAcrossNepal: "Live across Nepal",
    title: "Requests on the board",
    stats: "{active} active · {critical} critical · {donors} donors ready",
    synced: "synced {time}",
    refresh: "Refresh",
    postRequest: "Post a request",
    tabActive: "Active ({n})",
    tabClosed: "Closed ({n})",
    tabAll: "All ({n})",
    filter: "Filter",
    allDistricts: "All districts",
    allGroups: "All groups",
    anyUrgency: "Any urgency",
    clear: "Clear",
    showing: "Showing",
    ofRequests: "of {n} request",
    ofRequestsPlural: "of {n} requests",
    withFilters: " (filtered)",
    autoRefresh: "Auto-refreshing every 10s",
    emptyTitle: "No requests in this view",
    emptyBody:
      "Try clearing the filters, or post the request you're looking for — it takes 30 seconds.",
    clearFilters: "Clear filters",
    postARequest: "Post a request",
    loadMore: "Load more ({n} left)",
    loading: "Loading…",
  },
  card: {
    web: "Web",
    whatsapp: "WhatsApp",
    unitsNeeded: "{n} unit needed",
    unitsNeededPlural: "{n} units needed",
    patient: "Patient: {name}",
    callFamily: "Call family",
    share: "Share",
    shareTitle: "Share on WhatsApp",
    copyLink: "Copy live link",
    copied: "Link copied",
    viewStatus: "View status",
    contactHidden: "Contact hidden — thank you, donors",
    shareActive:
      "🚨 {urgency} — {group} blood needed in {city}\n{hospital}, {city} ({district}) — {units}\nLive status: {url}\nPlease forward.",
    shareClosed: "✅ {code}: {group} blood request in {city} is {status}.",
    statusActive: "active",
    statusFulfilled: "fulfilled",
    statusExpired: "expired",
    statusCancelled: "cancelled",
    urgencyCritical: "CRITICAL",
    urgencyUrgent: "URGENT",
    urgencyNormal: "NORMAL",
  },
  requestForm: {
    step1: "1 · What's needed",
    step2: "2 · Where",
    step3: "3 · Who to call",
    bloodGroup: "Blood group",
    unitsLabel: "How many units (1 pint ≈ 1 unit)",
    unitsDecrease: "Decrease units",
    unitsIncrease: "Increase units",
    urgencyLabel: "How urgent",
    urgencyCritical: "Critical",
    urgencyCriticalHint: "Surgery / ICU — minutes matter",
    urgencyUrgent: "Urgent",
    urgencyUrgentHint: "Needed within hours",
    urgencyNormal: "Normal",
    urgencyNormalHint: "Planned / next 24 h",
    district: "District",
    selectDistrict: "Select district",
    city: "City / town",
    cityPlaceholder: "e.g. Butwal",
    hospital: "Hospital",
    hospitalPlaceholder: "e.g. Lumbini Provincial Hospital",
    hospitalHint:
      "Name the hospital gate where the family is waiting — donors search by district.",
    phone: "Family contact (WhatsApp)",
    patient: "Patient name",
    patientPlaceholder: "Patient name if you'd like to show it",
    notes: "Message to donors",
    notesPlaceholder:
      "Anything donors should know — ward, time, what the hospital said.",
    preview: "Live preview",
    previewHospital: "Hospital name",
    previewCity: "City",
    previewDistrict: "District",
    privacyTitle: "Privacy protected",
    privacyBody:
      "Number visible only while the request is active. Hidden everywhere once you mark it fulfilled.",
    submit: "Post request & get live link",
    submitting: "Posting…",
    noAccount: "No account created. Ever.",
    whatsappTitle: "Prefer WhatsApp?",
    whatsappBody:
      "Send a plain message in Nepali, Roman Nepali, or English — the bot posts it for you.",
    whatsappLink: "See how the bot replies",
    errBloodGroup: "Choose the blood group you need.",
    errDistrict: "Choose a district.",
    errHospital: "Enter the hospital name.",
    errPhone: "Enter a valid Nepali mobile number.",
    errGeneric: "Could not post the request. Try again.",
    errNetwork: "Network problem — check your connection and try again.",
  },
  requestPage: {
    pill: "Emergency request",
    title: "Find blood fast.",
    lead: "Four fields and one phone number. You get a live link you can share on WhatsApp that updates the moment it's fulfilled.",
    chipSpeed: "~30s to go live",
    chipHidden: "Number hidden when closed",
    chipNoSignup: "No sign-up needed",
  },
  donorForm: {
    name: "Name",
    namePlaceholder: "Name if you'd like to show it",
    phone: "Mobile / WhatsApp number",
    bloodGroup: "Your blood group",
    district: "District",
    selectDistrict: "Select district",
    city: "City / town",
    cityPlaceholder: "e.g. Butwal",
    donatedRecently:
      "I've donated in the last 90 days — keep me out of matching until I'm eligible again.",
    submit: "Register as a donor",
    submitting: "Saving…",
    noAccountShort: "No account needed. You can pause matching any time.",
    errBloodGroup: "Choose your blood group.",
    errDistrict: "Choose your district.",
    errPhone: "Enter a valid Nepali mobile number.",
    errGeneric: "Could not save your details. Try again.",
    errNetwork: "Network problem — check your connection and try again.",
    savedTitle: "You're on the donor list.",
    savedLine: "{group} donor · {city}, {district}",
    availableTitle: "Available to donate",
    availableBody:
      "Your details are used to match requests in your district. Your number is never published.",
    pausedBody: "Paused — not matched to new requests.",
    toggleAria: "Toggle donor availability",
    cooldownNotice:
      "You said you donated in the last 90 days, so you won't be matched until your cooldown ends. Thank you for donating.",
    privacy:
      "Your number is never shown publicly. It's used only to connect you to matching requests in your district.",
    seeRequests: "See live requests",
    whatsappBot: "WhatsApp bot",
    registerAnother: "Register another donor",
    manageTitle: "Already registered?",
    manageBody: "Pause or resume matching with the number you registered with.",
    pause: "Pause",
    resume: "Resume",
    manageSaved:
      "Matching resumed — you may be matched to requests in your district.",
    managePaused: "Matching paused. You can resume any time.",
    manageError: "Could not update your details.",
    manageNetwork: "Network problem — try again.",
  },
  donorPage: {
    pill: "Donor network",
    title: "Donate blood. Reach people when it matters.",
    lead: "Under a minute, just a phone number. Donor details stay private, matching is by blood group and district only, and donors within a 90-day cooldown are excluded.",
    statDonors: "Donors",
    statAvailable: "Available now",
    statDistricts: "Districts",
  },
  chat: {
    open: "Open assistant",
    close: "Close assistant",
    title: "RagatLive assistant",
    askPlaceholder: "Ask a question…",
    send: "Send",
    greeting:
      "Hi — I'm the RagatLive assistant. I can help you post a request, register as a donor, or learn how the board works. Pick a question below or type your own.",
    linkPost: "Post a request",
    linkDonor: "Become a donor",
    linkBoard: "Live board",
    linkContributors: "Contributors",
    quickNow: "I need blood right now",
    quickDonor: "How do I register as a donor?",
    quickClose: "How does a request close?",
    quickPhone: "Is my number safe?",
    quickGroups: "Which groups can donate to whom?",
    quickExpiry: "How long does a request stay live?",
    needNow:
      "Fill in four fields — blood group, units, hospital, city/district — and your phone. You get a short live link to share in WhatsApp groups. Mark \"fulfilled\" the moment blood is arranged and the number disappears.",
    donorAnswer:
      "Register with name, blood group, district, and phone. You'll only be notified for matching groups in your district — at most once per request, and only after your 90-day cooldown.",
    closeAnswer:
      "Send DONE on WhatsApp, or enter the last 4 digits of the contact number on the request page and tap \"Mark fulfilled\". The board shows FULFILLED and the number is hidden everywhere.",
    phoneAnswer:
      "Your contact number is visible only while the request is ACTIVE. Once fulfilled, cancelled, or expired, it's hidden from the board and share links. RagatLive never asks for a password or account.",
    groupsAnswer:
      "O− can donate to anyone; AB+ can receive from anyone. Donors must be in the same district and a compatible group. Matching checks compatibility exactly when alerting.",
    expiryAnswer:
      "Active requests expire automatically after 24 hours. You can close one earlier the moment blood is arranged.",
    reportAnswer:
      "Each request page has a \"Report\" button. Reports are reviewed and a request is only removed after several distinct people report it — one person can't take it down.",
    howAnswer:
      "Three steps: post a request in 30 seconds, share one live link, close it when blood is arranged. No login, no app install. Works on 3G.",
    districtAnswer:
      "RagatLive covers all 77 districts of Nepal. Pick your district when posting; donors are matched within the same district.",
    contributorsAnswer:
      "RagatLive is open source under the MIT license. Contributors and code are on GitHub.",
    fallback:
      "I don't know that yet. Pick one of the quick questions below, or post a request / register as a donor directly.",
  },
  support: {
    badge: "Project support · Open source",
    heroTitle: "Keep RagatLive free for every family.",
    heroBody:
      "RagatLive is free to use and MIT-licensed. But hosting, database, WhatsApp/SMS delivery, and the domain aren't free. Your support keeps the board online, messages flowing, and contact numbers hidden when a request closes.",
    statSupporters: "Supporters",
    statRepo: "Repo",
    statLicense: "License",
    donateCta: "Support the project",
    shareCta: "Share the project",
    whereMoneyGoes: "Where the money goes",
    realCosts: "Real costs, real impact",
    costHostingTitle: "Hosting & database",
    costHostingCopy:
      "Keeps the live board, request store, and donor matching online 24/7 across Nepal.",
    costMessagingTitle: "Messaging",
    costMessagingCopy:
      "Pays for WhatsApp/SMS alerts to matching donors in an emergency.",
    costDomainTitle: "Domain & maintenance",
    costDomainCopy:
      "Domain, TLS, and small fixes that keep it fast on 3G.",
    volunteerNote:
      "RagatLive is run by volunteers. No one takes a salary; 100% of funds go to keeping the service running. You can help without money too — see",
    contributorsLink: "the contributors page",
    donateSection: "Support",
    chooseHow: "Choose how to give",
    chooseHowBody:
      "Any amount, big or small, keeps the network alive. Pick the channel that works for you.",
    recommended: "Recommended",
    afterDonating:
      "After donating, email the project maintainer or open a GitHub issue so we can list you as a supporter below. Listing is optional — only if you want your name shown.",
    shareSection: "Share",
    spreadWord: "Spread the word",
    spreadBody:
      "Sharing is the most powerful support. One post can put RagatLive in front of a family that needs blood tomorrow.",
    supportersSection: "Supporters",
    peopleFunding: "People funding RagatLive",
    optInOne: "Opt-in only · 1 supporter",
    optInMany: "Opt-in only · {n} supporters",
    beFirst: "Be the first supporter",
    beFirstBody:
      "Your name can appear here if you donate and opt in to be listed.",
    wantNameHere: "Want your name here? Donate, then opt in to be listed.",
    becomeSupporter: "Become a supporter",
  },
};

const ne = {
  common: {
    optional: "(वैकल्पिक)",
    required: "आवश्यक",
    unit: "युनिट",
    units: "युनिट",
    justNow: "भर्खरै",
    minsAgo: "{n} मिनेट अघि",
    hoursAgo: "{n} घण्टा अघि",
    daysAgo: "{n} दिन अघि",
    language: "English",
    languageLabel: "अंग्रेजीमा हेर्नुहोस्",
  },
  nav: {
    liveBoard: "लाइभ बोर्ड",
    becomeDonor: "रक्तदाता बन्नुहोस्",
    contributors: "योगदानकर्ता",
    support: "सहयोग",
    needBlood: "रगत चाहियो",
  },
  board: {
    liveAcrossNepal: "नेपालभर लाइभ",
    title: "बोर्डका अनुरोध",
    stats: "{active} सक्रिय · {critical} गम्भीर · {donors} रक्तदाता तयार",
    synced: "{time} मा अद्यावधिक",
    refresh: "रिफ्रेस",
    postRequest: "अनुरोध पोस्ट",
    tabActive: "सक्रिय ({n})",
    tabClosed: "बन्द ({n})",
    tabAll: "सबै ({n})",
    filter: "फिल्टर",
    allDistricts: "सबै जिल्ला",
    allGroups: "सबै रक्त समूह",
    anyUrgency: "जुनसुकै",
    clear: "हटाउनुहोस्",
    showing: "देखाइएको",
    ofRequests: "{n} अनुरोधमध्ये",
    ofRequestsPlural: "{n} अनुरोधमध्ये",
    withFilters: " (फिल्टरसहित)",
    autoRefresh: "हरेक १० सेकेन्डमा स्वतः अद्यावधिक",
    emptyTitle: "यो दृश्यमा कुनै अनुरोध छैन",
    emptyBody:
      "फिल्टर हटाएर हेर्नुहोस्, वा तपाईंले खोजेको अनुरोध पोस्ट गर्नुहोस् — ३० सेकेन्ड लाग्छ।",
    clearFilters: "फिल्टर हटाउनुहोस्",
    postARequest: "अनुरोध पोस्ट गर्नुहोस्",
    loadMore: "थप हेर्नुहोस् ({n} बाँकी)",
    loading: "लोड हुँदै…",
  },
  card: {
    web: "वेब",
    whatsapp: "व्हाट्सएप",
    unitsNeeded: "{n} युनिट चाहियो",
    unitsNeededPlural: "{n} युनिट चाहियो",
    patient: "बिरामी: {name}",
    callFamily: "परिवारलाई फोन",
    share: "सेयर",
    shareTitle: "व्हाट्सएपमा सेयर गर्नुहोस्",
    copyLink: "लाइभ लिंक कपी गर्नुहोस्",
    copied: "लिंक कपी भयो",
    viewStatus: "स्थिति हेर्नुहोस्",
    contactHidden: "सम्पर्क लुकाइयो — धन्यवाद, रक्तदाताहरू",
    shareActive:
      "🚨 {urgency} — {group} रगत {city} मा चाहियो\n{hospital}, {city} ({district}) — {units}\nलाइभ स्थिति: {url}\nकृपया अगाडि पठाउनुहोस्।",
    shareClosed: "✅ {code}: {city} को {group} रक्त अनुरोध {status} भइसक्यो।",
    statusActive: "सक्रिय",
    statusFulfilled: "पूरा भयो",
    statusExpired: "म्याद सकियो",
    statusCancelled: "रद्द",
    urgencyCritical: "गम्भीर",
    urgencyUrgent: "छिटो",
    urgencyNormal: "सामान्य",
  },
  requestForm: {
    step1: "१ · के चाहिन्छ",
    step2: "२ · कहाँ",
    step3: "३ · कसलाई फोन गर्ने",
    bloodGroup: "रक्त समूह",
    unitsLabel: "कति युनिट (१ पिन्ट ≈ १ युनिट)",
    unitsDecrease: "युनिट घटाउनुहोस्",
    unitsIncrease: "युनिट बढाउनुहोस्",
    urgencyLabel: "कत्तिको जरुरी",
    urgencyCritical: "गम्भीर",
    urgencyCriticalHint: "अपरेशन / आईसीयू — मिनेट महत्त्वपूर्ण",
    urgencyUrgent: "छिटो",
    urgencyUrgentHint: "केही घण्टाभित्र चाहिन्छ",
    urgencyNormal: "सामान्य",
    urgencyNormalHint: "योजना / आउँदो २४ घण्टा",
    district: "जिल्ला",
    selectDistrict: "जिल्ला छान्नुहोस्",
    city: "शहर / गाउँ",
    cityPlaceholder: "जस्तै: बुटवल",
    hospital: "अस्पताल",
    hospitalPlaceholder: "जस्तै: लुम्बिनी प्रादेशिक अस्पताल",
    hospitalHint:
      "परिवार बसेको अस्पतालको गेट लेख्नुहोस् — रक्तदाताले जिल्लाबाट खोज्छन्।",
    phone: "परिवारको सम्पर्क (व्हाट्सएप)",
    patient: "बिरामीको नाम",
    patientPlaceholder: "देखाउन चाहनुहुन्छ भने बिरामीको नाम",
    notes: "रक्तदातालाई सन्देश",
    notesPlaceholder:
      "रक्तदाताले जान्नुपर्ने कुरा — वार्ड, समय, अस्पतालले के भन्यो।",
    preview: "लाइभ पूर्वावलोकन",
    previewHospital: "अस्पतालको नाम",
    previewCity: "शहर",
    previewDistrict: "जिल्ला",
    privacyTitle: "गोपनीयता सुरक्षित",
    privacyBody:
      "अनुरोध सक्रिय रहुँदासम्म मात्र नम्बर देखिन्छ। \"पूरा भयो\" भनेपछि सबैतिरबाट लुकाइन्छ।",
    submit: "पोस्ट गरी लाइभ लिंक लिनुहोस्",
    submitting: "पोस्ट हुँदै…",
    noAccount: "खाता बनाइँदैन। कहिल्यै पनि।",
    whatsappTitle: "व्हाट्सएपमै चाहनुहुन्छ?",
    whatsappBody:
      "नेपाली, रोमन नेपाली वा अंग्रेजीमा सामान्य सन्देश पठाउनुहोस् — बोटले तपाईंका लागि पोस्ट गर्छ।",
    whatsappLink: "बोटले कसरी जवाफ दिन्छ हेर्नुहोस्",
    errBloodGroup: "चाहिने रक्त समूह छान्नुहोस्।",
    errDistrict: "जिल्ला छान्नुहोस्।",
    errHospital: "अस्पतालको नाम लेख्नुहोस्।",
    errPhone: "सही नेपाली मोबाइल नम्बर लेख्नुहोस्।",
    errGeneric: "अनुरोध पोस्ट गर्न सकिएन। फेरि प्रयास गर्नुहोस्।",
    errNetwork: "नेटवर्क समस्या — इन्टरनेट जाँचेर फेरि प्रयास गर्नुहोस्।",
  },
  requestPage: {
    pill: "आपतकालीन अनुरोध",
    title: "छिटो रगत खोज्नुहोस्।",
    lead: "चार क्षेत्र र एउटा फोन नम्बर मात्र। व्हाट्सएपमा सेयर गर्न मिल्ने लाइभ लिंक पाउनुहुनेछ, जुन पूरा भएपछि तुरुन्तै अद्यावधिक हुन्छ।",
    chipSpeed: "~३० सेकेन्डमा लाइभ",
    chipHidden: "बन्द गरेपछि नम्बर लुक्छ",
    chipNoSignup: "साइन-अप चाहिँदैन",
  },
  donorForm: {
    name: "नाम",
    namePlaceholder: "देखाउन चाहनुहुन्छ भने नाम",
    phone: "मोबाइल / व्हाट्सएप नम्बर",
    bloodGroup: "तपाईंको रक्त समूह",
    district: "जिल्ला",
    selectDistrict: "जिल्ला छान्नुहोस्",
    city: "शहर / गाउँ",
    cityPlaceholder: "जस्तै: बुटवल",
    donatedRecently:
      "पछिल्लो ९० दिनमा रगत दिएको छु — फेरि योग्य नहुँदासम्म मिलानमा नराख्नुहोस्।",
    submit: "रक्तदाता दर्ता गर्नुहोस्",
    submitting: "सुरक्षित हुँदै…",
    noAccountShort: "खाता चाहिँदैन। मिलान कुनै पनि बेला रोक्न सक्नुहुन्छ।",
    errBloodGroup: "आफ्नो रक्त समूह छान्नुहोस्।",
    errDistrict: "आफ्नो जिल्ला छान्नुहोस्।",
    errPhone: "सही नेपाली मोबाइल नम्बर लेख्नुहोस्।",
    errGeneric: "विवरण सुरक्षित गर्न सकिएन। फेरि प्रयास गर्नुहोस्।",
    errNetwork: "नेटवर्क समस्या — इन्टरनेट जाँचेर फेरि प्रयास गर्नुहोस्।",
    savedTitle: "तपाईं रक्तदाता सूचीमा हुनुहुन्छ।",
    savedLine: "{group} रक्तदाता · {city}, {district}",
    availableTitle: "रगत दिन तयार",
    availableBody:
      "तपाईंको जिल्लाका अनुरोध मिलाउन तपाईंको विवरण प्रयोग हुन्छ। नम्बर कहिल्यै प्रकाशित हुँदैन।",
    pausedBody: "रोकिएको — नयाँ अनुरोधसँग मिलाइँदैन।",
    toggleAria: "रक्तदाता उपलब्धता बदल्नुहोस्",
    cooldownNotice:
      "तपाईंले पछिल्लो ९० दिनमा रगत दिनुभएको भन्नुभयो, त्यसैले कुलडाउन सकिएसम्म मिलानमा पर्नुहुन्न। रगत दिनुभएकोमा धन्यवाद।",
    privacy:
      "तपाईंको नम्बर कहिल्यै सार्वजनिक देखिँदैन। यो तपाईंलाई जिल्लाको मिल्ने अनुरोधसँग जोड्न मात्र प्रयोग हुन्छ।",
    seeRequests: "लाइभ अनुरोध हेर्नुहोस्",
    whatsappBot: "व्हाट्सएप बोट",
    registerAnother: "अर्को रक्तदाता दर्ता गर्नुहोस्",
    manageTitle: "पहिले नै दर्ता हुनुहुन्छ?",
    manageBody: "दर्ता गरेको नम्बरले मिलान रोक्न वा सुरु गर्न सक्नुहुन्छ।",
    pause: "रोक्नुहोस्",
    resume: "सुरु गर्नुहोस्",
    manageSaved:
      "मिलान फेरि सुरु भयो — तपाईंको जिल्लाका अनुरोधमा पर्न सक्नुहुनेछ।",
    managePaused: "मिलान रोकियो। कुनै पनि बेला फेरि सुरु गर्न सक्नुहुन्छ।",
    manageError: "विवरण अद्यावधिक गर्न सकिएन।",
    manageNetwork: "नेटवर्क समस्या — फेरि प्रयास गर्नुहोस्।",
  },
  donorPage: {
    pill: "रक्तदाता सञ्जाल",
    title: "रगत दिनुहोस्। जरुरी पर्दा पुग्नुहोस्।",
    lead: "एक मिनेटभन्दा कममा, फोन नम्बर मात्र। रक्तदाताका विवरण गोप्य रहन्छन्, मिलान रक्त समूह र जिल्लाबाट मात्र हुन्छ, र ९० दिनको कुलडाउनभित्रका रक्तदाता छुटाइन्छन्।",
    statDonors: "रक्तदाता",
    statAvailable: "अहिले तयार",
    statDistricts: "जिल्ला",
  },
  chat: {
    open: "सहायक खोल्नुहोस्",
    close: "सहायक बन्द गर्नुहोस्",
    title: "RagatLive सहायक",
    askPlaceholder: "प्रश्न सोध्नुहोस्…",
    send: "पठाउनुहोस्",
    greeting:
      "नमस्ते — म RagatLive सहायक हुँ। अनुरोध पोस्ट गर्न, रक्तदाता दर्ता गर्न वा बोर्डले कसरी काम गर्छ भन्ने जान्न मद्दत गर्न सक्छु। तल एउटा प्रश्न छान्नुहोस् वा आफ्नै प्रश्न लेख्नुहोस्।",
    linkPost: "अनुरोध पोस्ट गर्नुहोस्",
    linkDonor: "रक्तदाता बन्नुहोस्",
    linkBoard: "लाइभ बोर्ड",
    linkContributors: "योगदानकर्ता",
    quickNow: "मलाई अहिले रगत चाहियो",
    quickDonor: "रक्तदाता कसरी दर्ता गर्ने?",
    quickClose: "अनुरोध कसरी बन्द हुन्छ?",
    quickPhone: "मेरो नम्बर सुरक्षित छ?",
    quickGroups: "कुन समूहले कसलाई दिन सक्छ?",
    quickExpiry: "अनुरोध कति बेर लाइभ रहन्छ?",
    needNow:
      "चार क्षेत्र भर्नुहोस् — रक्त समूह, युनिट, अस्पताल, शहर/जिल्ला — र आफ्नो फोन। एउटा छोटो लाइभ लिंक पाउनुहुनेछ, व्हाट्सएप समूहमा सेयर गर्न। रगत मिल्नेबित्तिकै \"पूरा भयो\" भन्नुहोस्, नम्बर हराउँछ।",
    donorAnswer:
      "नाम, रक्त समूह, जिल्ला र फोनसहित दर्ता गर्नुहोस्। तपाईंको जिल्लाको मिल्ने समूहका लागि मात्र खबर पाउनुहुनेछ — हरेक अनुरोधमा बढीमा एक पटक, र पछिल्लो रगत दिएको ९० दिनपछि मात्र।",
    closeAnswer:
      "व्हाट्सएपमा DONE लेख्नुहोस् वा अनुरोध पृष्ठमा सम्पर्क नम्बरको अन्तिम चार अंक हालेर \"पूरा भयो\" थिच्नुहोस्। बोर्डमा FULFILLED देखिन्छ र नम्बर सबैतिरबाट लुकाइन्छ।",
    phoneAnswer:
      "तपाईंको सम्पर्क नम्बर अनुरोध सक्रिय (ACTIVE) रहुँदासम्म मात्र देखिन्छ। पूरा भएपछि, रद्द भएपछि वा म्याद सकिएपछि बोर्ड र सेयर लिंकबाट लुकाइन्छ। RagatLive ले कहिल्यै पासवर्ड वा खाता माग्दैन।",
    groupsAnswer:
      "O− ले जोसुकैलाई दिन सक्छ; AB+ ले जोसुकैबाट लिन सक्छ। रक्तदाता एउटै जिल्लाको र मिल्ने समूहको हुनुपर्छ। खबर पठाउँदा ठ्याक्कै मिलान जाँचिन्छ।",
    expiryAnswer:
      "सक्रिय अनुरोध २४ घण्टापछि स्वतः म्याद सकिन्छ। रगत मिल्नेबित्तिकै चाहिँ अगाडि नै बन्द गर्न सक्नुहुन्छ।",
    reportAnswer:
      "हरेक अनुरोध पृष्ठमा \"रिपोर्ट\" बटन छ। रिपोर्ट जाँचिन्छ र धेरै फरक व्यक्तिले रिपोर्ट गरेपछि मात्र अनुरोध हटाइन्छ — एक जनाले मात्र हटाउन सक्दैन।",
    howAnswer:
      "तीन चरण: ३० सेकेन्डमा अनुरोध पोस्ट गर्नुहोस्, एउटा लाइभ लिंक सेयर गर्नुहोस्, रगत मिलेपछि बन्द गर्नुहोस्। लगइन चाहिँदैन, एप इन्स्टल चाहिँदैन। ३G मा पनि चल्छ।",
    districtAnswer:
      "RagatLive ले नेपालका सबै ७७ जिल्ला समेट्छ। पोस्ट गर्दा आफ्नो जिल्ला छान्नुहोस्; रक्तदाता एउटै जिल्लाभित्र मिलाइन्छ।",
    contributorsAnswer:
      "RagatLive MIT इजाजतपत्रमा खुला स्रोत हो। योगदानकर्ता र कोड GitHub मा हेर्न सक्नुहुन्छ।",
    fallback:
      "त्यो कुरा अझै थाहा छैन। तलका छिटो प्रश्नमध्ये एउटा छान्नुहोस्, वा सिधै अनुरोध पोस्ट गर्नुहोस् / रक्तदाता दर्ता गर्नुहोस्।",
  },
  support: {
    badge: "परियोजना सहयोग · खुला स्रोत",
    heroTitle: "RagatLive लाई हरेक परिवारका लागि निःशुल्क राख्नुहोस्।",
    heroBody:
      "RagatLive प्रयोग गर्न निःशुल्क र MIT इजाजतपत्रमा छ। तर होस्टिङ, डाटाबेस, व्हाट्सएप/एसएमएस डेलिभरी र डोमेन निःशुल्क हुँदैन। तपाईंको सहयोगले बोर्ड अनलाइन रहन्छ, सन्देश प्रवाह हुन्छ र अनुरोध बन्द हुँदा सम्पर्क नम्बर लुकाइन्छ।",
    statSupporters: "सहयोगी",
    statRepo: "रिपो",
    statLicense: "इजाजत",
    donateCta: "सहयोग गर्नुहोस्",
    shareCta: "परियोजना सेयर गर्नुहोस्",
    whereMoneyGoes: "पैसा कहाँ जान्छ",
    realCosts: "वास्तविक खर्च, वास्तविक असर",
    costHostingTitle: "होस्टिङ र डाटाबेस",
    costHostingCopy:
      "नेपालभर लाइभ बोर्ड, अनुरोध भण्डार र रक्तदाता मिलान २४/७ अनलाइन राख्छ।",
    costMessagingTitle: "सन्देश",
    costMessagingCopy:
      "आपतकालमा मिल्ने रक्तदातालाई व्हाट्सएप/एसएमएस सूचना पठाउन खर्च।",
    costDomainTitle: "डोमेन र मर्मत",
    costDomainCopy:
      "डोमेन, TLS र 3G मा पनि छिटो चल्ने साना मर्मतका लागि।",
    volunteerNote:
      "RagatLive स्वयंसेवकले चलाउँछन्। कोही पनि तलब लिँदैन; १००% रकम सेवा चालु राख्न जान्छ। पैसा बिना पनि मद्दत गर्न सक्नुहुन्छ — हेर्नुहोस्",
    contributorsLink: "योगदानकर्ता पृष्ठ",
    donateSection: "सहयोग",
    chooseHow: "कसरी दिने छान्नुहोस्",
    chooseHowBody:
      "सानो वा ठूलो, हरेक सहयोगले सञ्जाल जीवित राख्छ। तपाईंलाई मिल्ने माध्यम छान्नुहोस्।",
    recommended: "सिफारिस",
    afterDonating:
      "सहयोग गरेपछि परियोजना सञ्चालकलाई इमेल गर्नुहोस् वा GitHub issue खोल्नुहोस् ताकि तपाईंलाई तल सहयोगीका रूपमा सूचीबद्ध गर्न सकियोस्। सूची वैकल्पिक हो — तपाईंले चाहेमा मात्र नाम देखिन्छ।",
    shareSection: "सेयर",
    spreadWord: "शब्द फैलाउनुहोस्",
    spreadBody:
      "सेयर गर्नु सबैभन्दा शक्तिशाली सहयोग हो। एउटा पोस्टले RagatLive भोलि रगत चाहिने परिवारसम्म पुर्‍याउन सक्छ।",
    supportersSection: "सहयोगी",
    peopleFunding: "RagatLive लाई रकम दिने मानिसहरू",
    optInOne: "वैकल्पिक मात्र · १ सहयोगी",
    optInMany: "वैकल्पिक मात्र · {n} सहयोगी",
    beFirst: "पहिलो सहयोगी बन्नुहोस्",
    beFirstBody:
      "तपाईंले सहयोग गर्दा सूचीबद्ध हुन चाहेमा तपाईंको नाम यहाँ देखिन सक्छ।",
    wantNameHere: "तपाईंको नाम यहाँ चाहिन्छ? सहयोग गर्नुहोस्, त्यसपछि सूचीमा नाम राख्न अनुमति दिनुहोस्।",
    becomeSupporter: "सहयोगी बन्नुहोस्",
  },
};

/**
 * Messages the API returns, keyed by the exact English text. The forms validate
 * the same fields before sending, so these only appear when the server rejects
 * something the browser let through (rate limits, a race, an older client).
 * Anything unknown is shown as the server sent it rather than swallowed.
 */
const serverMessages: Record<string, string> = {
  "Invalid JSON body.": "अनुरोध पढ्न सकिएन। फेरि प्रयास गर्नुहोस्।",
  "Choose a valid blood group.": "सही रक्त समूह छान्नुहोस्।",
  "Choose your blood group.": "आफ्नो रक्त समूह छान्नुहोस्।",
  "Hospital name is required.": "अस्पतालको नाम लेख्नुहोस्।",
  "Choose a district.": "जिल्ला छान्नुहोस्।",
  "Choose your district.": "आफ्नो जिल्ला छान्नुहोस्।",
  "Enter a valid Nepali mobile number.": "सही नेपाली मोबाइल नम्बर लेख्नुहोस्।",
  "Enter a valid Nepali mobile number (98XXXXXXXX).":
    "सही नेपाली मोबाइल नम्बर लेख्नुहोस् (९८XXXXXXXX)।",
  "Units must be between 1 and 10.": "युनिट १ देखि १० सम्म हुनुपर्छ।",
  "Please fix the highlighted fields.": "चिन्ह लगाएका क्षेत्र सच्याउनुहोस्।",
  "Too many requests from this number. Please wait a few minutes and try again.":
    "यो नम्बरबाट धेरै अनुरोध भए। केही मिनेट पर्खेर फेरि प्रयास गर्नुहोस्।",
  "Too many requests from this connection. Please wait a few minutes and try again.":
    "यो कनेक्सनबाट धेरै अनुरोध भए। केही मिनेट पर्खेर फेरि प्रयास गर्नुहोस्।",
  "This number already has 3 active requests. Close one before posting another.":
    "यो नम्बरबाट ३ वटा अनुरोध सक्रिय छन्। अर्को पोस्ट गर्नुअघि एउटा बन्द गर्नुहोस्।",
  "Too many registrations from this number. Please try again shortly.":
    "यो नम्बरबाट धेरै दर्ता भए। केही बेरमा फेरि प्रयास गर्नुहोस्।",
  "Too many registrations from this connection. Please try again shortly.":
    "यो कनेक्सनबाट धेरै दर्ता भए। केही बेरमा फेरि प्रयास गर्नुहोस्।",
  "Enter the number you registered with.": "दर्ता गर्नुभएको नम्बर लेख्नुहोस्।",
  "No donor found with that number. Register below first.":
    "यो नम्बरमा कुनै रक्तदाता भेटिएन। तल पहिले दर्ता गर्नुहोस्।",
};

/** Translate a server message; unknown text is returned unchanged (English). */
export function translateServerMessage(lang: Lang, message: string): string {
  if (lang === "en") return message;
  return serverMessages[message] ?? message;
}

export const dictionaries: Record<Lang, DeepStrings<typeof en>> = { en, ne };

export type Dict = DeepStrings<typeof en>;

/** Replace {name} placeholders, leaving anything unknown untouched. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

/** "3 min ago" / "३ मिनेट अघि" without pulling in a date library. */
export function relativeTime(
  lang: Lang,
  iso: string,
  now = Date.now(),
  dict: Dict = dictionaries[lang],
): string {
  const diff = Math.max(0, now - new Date(iso).getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return dict.common.justNow;
  if (mins < 60) return fill(dict.common.minsAgo, { n: mins });
  const hours = Math.floor(mins / 60);
  if (hours < 24) return fill(dict.common.hoursAgo, { n: hours });
  return fill(dict.common.daysAgo, { n: Math.floor(hours / 24) });
}
