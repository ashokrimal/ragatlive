/**
 * Two-language copy for the surfaces a person at a hospital gate actually
 * uses: the post form, the board cards, the donor form, validation errors and
 * the assistant.
 *
 * This is deliberately not an i18n framework. It is one plain object per
 * language, shipped inside the client bundle (about 6 KB gzipped for the whole
 * page), with no detector, no loader and no request — the site has to stay
 * usable on 3G. Adding a language means adding one more object here.
 */

export type Lang = "en" | "ne";

const en = {
  common: {
    optional: "(optional)",
    required: "Required",
    unit: "unit",
    units: "units",
    justNow: "just now",
    minsAgo: "{n} min ago",
    hoursAgo: "{n} hr ago",
    daysAgo: "{n} day ago",
    language: "नेपाली",
    languageLabel: "Switch to Nepali",
  },

  nav: {
    liveBoard: "Live board",
    becomeDonor: "Become a donor",
    contributors: "Contributors",
    support: "Support",
    needBlood: "Need blood",
  },

  board: {
    liveAcrossNepal: "Live across Nepal",
    title: "Requests on the board",
    stats: "{active} active · {critical} critical · {donors} donors available",
    synced: "synced {time}",
    refresh: "Refresh",
    postRequest: "Post request",
    tabActive: "Active ({n})",
    tabClosed: "Closed ({n})",
    tabAll: "All ({n})",
    filter: "Filter",
    allDistricts: "All districts",
    allGroups: "All blood groups",
    anyUrgency: "Any urgency",
    clear: "Clear",
    showing: "Showing",
    ofRequests: "of {n} request",
    ofRequestsPlural: "of {n} requests",
    withFilters: " with filters",
    autoRefresh: "Auto-refresh every 10s",
    emptyTitle: "No requests match this view",
    emptyBody:
      "Try clearing the filters, or post the request you are looking for — it takes 30 seconds.",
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
      "🚨 {urgency} — {group} रगत {city} मा चाहियो\n{hospital}, {city} ({district}) — {units}\nलाइभ स्थिति: {url}\nकृपया अगाडि पठाउनुहोस्।",
    shareClosed: "✅ {code}: {city} को {group} रक्त अनुरोध {status} भइसक्यो।",
    statusActive: "Active",
    statusFulfilled: "Fulfilled",
    statusExpired: "Expired",
    statusCancelled: "Cancelled",
    urgencyCritical: "Critical",
    urgencyUrgent: "Urgent",
    urgencyNormal: "Normal",
  },

  requestForm: {
    step1: "1 · What is needed",
    step2: "2 · Where",
    step3: "3 · Who to call",
    bloodGroup: "Blood group",
    unitsLabel: "Units needed (1 pint ≈ 1 unit)",
    unitsDecrease: "Decrease units",
    unitsIncrease: "Increase units",
    urgencyLabel: "Urgency",
    urgencyCritical: "Critical",
    urgencyCriticalHint: "Surgery / ICU — minutes matter",
    urgencyUrgent: "Urgent",
    urgencyUrgentHint: "Needed within hours",
    urgencyNormal: "Normal",
    urgencyNormalHint: "Planned / next 24 hours",
    district: "District",
    selectDistrict: "Select district",
    city: "City / town",
    cityPlaceholder: "e.g. Butwal",
    hospital: "Hospital",
    hospitalPlaceholder: "e.g. Lumbini Provincial Hospital",
    hospitalHint:
      "Type the hospital gate the family is waiting at — donors search by district.",
    phone: "Family contact (WhatsApp)",
    patient: "Patient name",
    patientPlaceholder: "Patient name, if you want it shown",
    notes: "Note for donors",
    notesPlaceholder:
      "Anything a donor should know — ward, timing, what the hospital asked for.",
    preview: "Live request preview",
    previewHospital: "Hospital name",
    previewCity: "City",
    previewDistrict: "District",
    privacyTitle: "Privacy built in",
    privacyBody:
      'The number is shown only while the request is active. After "Mark fulfilled" it is hidden everywhere.',
    submit: "Post & get live link",
    submitting: "Posting…",
    noAccount: "No account created. Ever.",
    whatsappTitle: "Prefer WhatsApp?",
    whatsappBody:
      "Send the request as a normal message — in Nepali, Roman Nepali or English — and the bot posts it for you.",
    whatsappLink: "See how the bot replies",
    errBloodGroup: "Select the blood group needed.",
    errDistrict: "Select a district.",
    errHospital: "Enter the hospital name.",
    errPhone: "Enter a valid Nepali mobile number.",
    errGeneric: "Could not post the request. Try again.",
    errNetwork: "Network error — check your connection and try again.",
  },

  requestPage: {
    pill: "Emergency request",
    title: "Find blood, fast.",
    lead: "Four fields and a phone number is all it takes. You'll get a live link to share on WhatsApp that updates the moment you mark it fulfilled.",
    chipSpeed: "Live in ~30 seconds",
    chipHidden: "Number hidden on close",
    chipNoSignup: "No sign-up",
  },

  donorForm: {
    name: "Name",
    namePlaceholder: "Name, if you want it shown",
    phone: "Mobile / WhatsApp number",
    bloodGroup: "Your blood group",
    district: "District",
    selectDistrict: "Select district",
    city: "City / town",
    cityPlaceholder: "e.g. Butwal",
    donatedRecently:
      "I donated whole blood in the last 90 days — leave me out of matching until I'm eligible again.",
    submit: "Register as a donor",
    submitting: "Saving…",
    noAccountShort: "No account. You can pause matching any time.",
    errBloodGroup: "Choose your blood group.",
    errDistrict: "Choose your district.",
    errPhone: "Enter a valid Nepali mobile number.",
    errGeneric: "Could not save your details. Try again.",
    errNetwork: "Network error — check your connection and try again.",
    savedTitle: "You're on the donor list.",
    savedLine: "{group} donor · {city}, {district}",
    availableTitle: "Available to donate",
    availableBody:
      "Your details are used to match requests in your district. Your number is never published.",
    pausedBody: "Paused — you won't be matched with new requests.",
    toggleAria: "Toggle donor availability",
    cooldownNotice:
      "You told us you donated in the last 90 days, so you'll be left out of matching until the cooldown ends. Thank you for donating.",
    privacy:
      "Your number is never shown publicly. It is only used to match you with a compatible request in your district.",
    seeRequests: "See live requests",
    whatsappBot: "WhatsApp bot",
    registerAnother: "Register another donor",
    manageTitle: "Already registered?",
    manageBody: "Pause or resume matching with the number you registered.",
    pause: "Pause",
    resume: "Resume",
    manageSaved: "Matching is back on — requests in your district can include you.",
    managePaused: "Matching paused. You can turn it back on any time.",
    manageError: "Could not update your details.",
    manageNetwork: "Network error — try again.",
  },

  donorPage: {
    pill: "Donor network",
    title: "Give blood. Be reachable when it matters.",
    lead: "Register in under a minute with just a phone number. Donor details stay private, matching uses only your blood group and district, and donors inside the 90-day cooldown are left out.",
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
      "नमस्ते — म RagatLive सहायक हुँ। अनुरोध पोस्ट गर्नुहोस् वा आफ्नै प्रश्न लेख्नुहोस्।",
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
      "O− ले जोसुकैलाई दिन सक्छ; AB+ ले जोसुकैबाट लिन सक्छ। रक्तदाता एउटै जिल्लाभित्र मिलाइन्छ।",
    expiryAnswer:
      "सक्रिय अनुरोध पोस्ट गर्दा आफ्नो जिल्ला छान्नुहोस्; रक्तदाता एउटै जिल्लाभित्र मिलाइन्छ।",
    reportAnswer:
      "हरेक अनुरोध पृष्ठमा \"५िल्ट\" रिफुरा जान्नुपर्ने जाँचिन्छ र धेरै फरक व्यक्तिले रिपोर्ट गरेपछि मात्र अनुरोध हटाइन्छ — एक जनाले मात्र हटाउन सक्दैन।",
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
    badge: "Fund the project · open source",
    eroTitle: "Keep RagatLive free for every family.",
    eroBody:
      "RagatLive is free to use and MIT licensed. Hosting, database, WhatsApp/SMS delivery and the domain are not. Your contribution keeps the board online, messages flowing and contact numbers hidden when a request closes.",
    statSupporters: "Supporters",
    statRepo: "Repo",
    statLicense: "License",
    donateCta: "Donate",
    shareCta: "Share the project",
    whereMoneyGoes: "Where the money goes",
    realCosts: "Real costs, real impact",
    costHostingTitle: "Hosting & database",
    costHostingCopy:
      "Keeps the live board, request store and donor matching online 24/7 across Nepal.",
    costMessagingTitle: "Messaging",
    costMessagingCopy:
      "Funds WhatsApp/SMS delivery of compatible-donor alerts during emergencies.",
    costDomainTitle: "Domain & upkeep",
    costDomainCopy:
      "Pays for the domain, TLS and the small fixes that keep the site fast on 3G.",
    volunteerNote:
      "RagatLive is run by volunteers. No one is paid; 100% of contributions go to keeping the service running. You can also help without money — see the",
    contributorsLink: "contributors page",
    donateSection: "Donate",
    chooseHow: "Choose how to give",
    chooseHowBody:
      "Every contribution, large or small, keeps the network alive. Pick the channel that works for you.",
    recommended: "Recommended",
    afterDonating:
      "After donating, email the project maintainer or open a GitHub issue to be listed as a supporter below. Listing is opt-in — your name appears only if you choose.",
    shareSection: "Share",
    spreadWort: "Spread the word",
    spreadBody:
      "Sharing is the most powerful support. One post can put RagatLive in front of a family that needs it tomorrow.",
    supportersSection: "Supporters",
    peopleFunding: "People funding RagatLive",
    optInOne: "Opt-in only · 1 supporter",
    optInMany: "Opt-in only · {n} supporters",
    beFirst: "Be the first supporter",
    beFirstBody:
      "Your name can appear here if you choose to be listed when you donate.",
    wantNameHere: "Want your name here? Donate, then opt in to be listed.",
    becomeSupporter: "Become a supporter",
  },
};

type DeepStrings<T> = {
  [K in keyof T]: T[K] extends string ? string : DeepStrings<[[K]];
};

const ne: DeepStrings<typeof en> = {
  common: {
    optional: "(ocptional)",
    required: "अवश्यक",
    unit: "युनिट",
    units: "युनिट",
    justNow: "भर्खरॆ",
    minsAgo: "{n} ૹिनेझ अघि",
    oursAgo: "{n} घण्टा अघि",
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
    shareTitle: "क्हाट्सएपमा सेयर गर्नुहोस्",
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
    sub