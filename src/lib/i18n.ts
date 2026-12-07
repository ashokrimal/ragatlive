import type { Lang } from "./lang";

export type { Lang };

const en = {
  common: {
    language: "नेपाली",
    languageLabel: "नेपालीमा हेर्नुहोस्",
    required: "Required",
    optional: "(optional)",
    unit: "unit",
    units: "units",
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
    title: "Blood requests right now",
    stats: "{active} active · {critical} critical · {donors} donors ready",
    synced: "synced {time}",
    refresh: "Refresh",
    postRequest: "Post request",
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
    withFilters: " matching filters",
    autoRefresh: "Auto-updates every 10s",
    emptyTitle: "No matching blood requests",
    emptyBody:
      "There are no requests matching your current filters. Post a new request or clear the filters to see more.",
    clearFilters: "Clear filters",
    postARequest: "Post a request",
    loading: "Loading…",
    loadMore: "Load {n} more",
  },
  card: {
    statusActive: "Active",
    statusFulfilled: "Fulfilled",
    statusExpired: "Expired",
    statusCancelled: "Cancelled",
    urgencyCritical: "Critical",
    urgencyUrgent: "Urgent",
    urgencyNormal: "Normal",
    whatsapp: "WhatsApp",
    web: "Web",
    unitsNeeded: "{n} unit needed",
    unitsNeededPlural: "{n} units needed",
    patient: "Patient: {name}",
    callFamily: "Call family",
    share: "Share",
    shareTitle: "Share on WhatsApp",
    copied: "Copied!",
    copyLink: "Copy live link",
    viewStatus: "View status",
    contactHidden: "Contact hidden",
    shareActive:
      "🚨 {urgency} — {group} blood needed at {hospital}, {city} ({district}). {units} needed.\nLive status & contact: {url}",
    shareClosed:
      "✅ {code} — {group} blood request in {city} is now {status}.",
  },
  requestPage: {
    pill: "Takes 30 seconds",
    title: "Post a blood request",
    lead: "No account, no app. Fill in the details below and share the live link with your groups. Close it the moment blood is arranged.",
    chipSpeed: "Live in seconds",
    chipHidden: "Number hidden after close",
    chipNoSignup: "No signup required",
  },
  requestForm: {
    step1: "1. Blood & urgency",
    bloodGroup: "Blood group needed",
    unitsLabel: "Units needed",
    unitsDecrease: "Decrease units",
    unitsIncrease: "Increase units",
    urgencyLabel: "Urgency",
    urgencyCritical: "Critical",
    urgencyCriticalHint: "Needed within 1–2 hours (ICU / surgery / emergency)",
    urgencyUrgent: "Urgent",
    urgencyUrgentHint: "Needed today",
    urgencyNormal: "Normal",
    urgencyNormalHint: "Scheduled / planned transfusion",
    step2: "2. Hospital & location",
    district: "District",
    selectDistrict: "Select district",
    city: "City / town",
    cityPlaceholder: "e.g. Butwal, Pokhara, Kathmandu",
    hospital: "Hospital name",
    hospitalPlaceholder: "Start typing or pick from suggestions",
    hospitalHint: "Include ward or blood bank counter in notes if helpful.",
    step3: "3. Contact & notes",
    phone: "Family contact number",
    patient: "Patient name",
    patientPlaceholder: "e.g. Ram Bahadur",
    notes: "Notes",
    notesPlaceholder: "Ward, blood bank desk, replacement donor info…",
    preview: "Live card preview",
    previewHospital: "Hospital name",
    previewCity: "City",
    previewDistrict: "District",
    privacyTitle: "Privacy built in",
    privacyBody:
      "Your phone number is shown only while this request is active. Once fulfilled or after 24 hours, it disappears.",
    submitting: "Posting…",
    submit: "Post blood request",
    noAccount: "No account needed · closes with last 4 digits",
    whatsappTitle: "Prefer WhatsApp?",
    whatsappBody:
      "Send a single message with the blood group, hospital and number to the RagatLive bot.",
    whatsappLink: "See WhatsApp instructions",
    errBloodGroup: "Choose the blood group needed.",
    errDistrict: "Choose the hospital's district.",
    errHospital: "Enter the hospital name.",
    errPhone: "Enter a valid Nepali mobile number (98XXXXXXXX).",
    errGeneric: "Could not post the request. Please check your details.",
    errNetwork: "Network error — please check your connection and try again.",
  },
  donorPage: {
    pill: "Voluntary donor network",
    title: "Become a blood donor.",
    lead: "Register once with your blood group and district. When a matching emergency happens nearby, you can be alerted — and a 90-day cooldown protects your health.",
    statDonors: "Registered",
    statAvailable: "Ready now",
    statDistricts: "Districts",
  },
  donorForm: {
    name: "Your name",
    namePlaceholder: "Optional — e.g. Sita Gurung",
    phone: "Mobile number",
    bloodGroup: "Your blood group",
    district: "Your district",
    selectDistrict: "Select district",
    city: "City / municipality",
    cityPlaceholder: "e.g. Patan, Biratnagar",
    donatedRecently:
      "I donated blood within the last 90 days (keep me on cooldown for now)",
    submitting: "Saving…",
    submit: "Register as donor",
    noAccountShort: "No login required · pause alerts anytime",
    errBloodGroup: "Choose your blood group.",
    errDistrict: "Choose your district.",
    errPhone: "Enter a valid Nepali mobile number.",
    errGeneric: "Could not save your registration.",
    errNetwork: "Network error — please try again.",
    savedTitle: "You're on the donor list",
    savedLine: "{group} donor in {city}, {district}",
    availableTitle: "Available for alerts",
    availableBody: "You can be matched with urgent requests in your district.",
    pausedBody: "Alerts are paused. Toggle back on whenever you are ready.",
    toggleAria: "Toggle donor availability",
    cooldownNotice:
      "You marked a recent donation, so you are held out of matching for the 90-day recovery period.",
    privacy: "Your phone number is never shown publicly on the board.",
    seeRequests: "See live requests",
    whatsappBot: "WhatsApp bot",
    registerAnother: "Register another donor",
    manageTitle: "Already registered?",
    manageBody:
      "Pause or resume donor alerts anytime using the mobile number you registered with.",
    pause: "Pause",
    resume: "Resume",
    manageSaved: "Alerts resumed — you are marked available.",
    managePaused: "Alerts paused — you will not receive matching alerts.",
    manageError: "Could not update availability.",
    manageNetwork: "Network error — please try again.",
  },
  support: {
    badge: "Free & open source",
    heroTitle: "Help keep RagatLive running.",
    heroBody:
      "RagatLive has no ads, no paywalls, and no logins. Community support pays directly for hosting, WhatsApp/SMS messaging, and the domain.",
    statSupporters: "Supporters",
    statRepo: "Repo",
    statLicense: "License",
    donateCta: "Sponsor the project",
    shareCta: "Share RagatLive",
    whereMoneyGoes: "Where support goes",
    realCosts: "Real infrastructure costs",
    costHostingTitle: "Servers & database",
    costHostingCopy:
      "Keeps the live board, SSE updates, and PostgreSQL store fast even on slow 3G connections.",
    costMessagingTitle: "WhatsApp & alerts",
    costMessagingCopy:
      "Covers Meta Business template messaging and delivery retries for donor alerts.",
    costDomainTitle: "Domain & SSL",
    costDomainCopy:
      "Maintains the public domain, certificates, and monitoring probes.",
    volunteerNote: "Built and maintained by volunteers.",
    contributorsLink: "Meet the contributors",
    donateSection: "Contribute",
    chooseHow: "Choose how to support",
    chooseHowBody:
      "Every contribution helps keep emergency blood coordination free for families across Nepal.",
    recommended: "Recommended",
    afterDonating:
      "Want your name listed below? Mention it in your sponsorship note or open an issue on GitHub.",
    shareSection: "Spread the word",
    spreadWord: "Share with your community",
    spreadBody:
      "Even sharing RagatLive in one local group helps more donors and families find it before an emergency.",
    supportersSection: "Community",
    peopleFunding: "People funding RagatLive",
    optInOne: "1 opt-in supporter listed",
    optInMany: "{n} opt-in supporters listed",
    beFirst: "Be the first listed supporter",
    beFirstBody: "Opt in after sponsoring to appear here.",
    wantNameHere: "Want to help fund servers and WhatsApp alerts?",
    becomeSupporter: "Become a supporter",
  },
  chat: {
    title: "RagatLive Help",
    open: "Open help assistant",
    close: "Close help assistant",
    greeting:
      "Namaste! Ask me how to post a blood request, register as a donor, or close a request once blood is found.",
    askPlaceholder: "Ask a question…",
    send: "Send",
    linkPost: "Post a request",
    linkDonor: "Become a donor",
    linkBoard: "Live board",
    linkContributors: "Contributors",
    quickNow: "Need blood now",
    quickDonor: "Become a donor",
    quickClose: "How to close?",
    quickPhone: "Is my number safe?",
    quickGroups: "Blood compatibility",
    quickExpiry: "How long does it stay?",
    needNow:
      "You can post an emergency blood request in 30 seconds without logging in, or check active requests on the live board.",
    donorAnswer:
      "Register in under a minute with your blood group, district, and phone number. Your number stays private and a 90-day cooldown protects your health.",
    closeAnswer:
      "Open your request's live link and click 'Mark as fulfilled' using the last 4 digits of your phone number, or reply DONE in WhatsApp.",
    phoneAnswer:
      "Family phone numbers are only visible while a request is active. As soon as it is fulfilled or expires after 24 hours, the number is hidden.",
    groupsAnswer:
      "O− donors can give to anyone, while AB+ recipients can receive from any group. Register as a donor and matching checks compatibility automatically.",
    expiryAnswer:
      "Requests stay active for 24 hours to keep the board fresh. If blood is still needed after 24 hours, you can post a new request.",
    reportAnswer:
      "Every active request has a Report button at the bottom of its status page to flag fake or duplicate posts.",
    howAnswer:
      "Post a request → share the live link in your groups → close it with your last 4 phone digits the moment blood is arranged.",
    districtAnswer:
      "RagatLive covers all 77 districts across Nepal, matching donors within the same district.",
    contributorsAnswer:
      "RagatLive is open source and MIT-licensed. Check the Contributors page to see who built it and how to contribute.",
    fallback:
      "I can help with posting a blood request, registering as a donor, privacy, or closing a request. Pick a link below to get started:",
  },
};

export type Dict = typeof en;

const ne: Dict = {
  common: {
    language: "English",
    languageLabel: "Switch to English",
    required: "अनिवार्य",
    optional: "(ऐच्छिक)",
    unit: "युनिट",
    units: "युनिट",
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
    title: "अहिलेका रगत अनुरोधहरू",
    stats: "{active} सक्रिय · {critical} अति जरुरी · {donors} रक्तदाता तयार",
    synced: "अपडेट {time}",
    refresh: "रिफ्रेस",
    postRequest: "अनुरोध राख्नुहोस्",
    tabActive: "सक्रिय ({n})",
    tabClosed: "बन्द ({n})",
    tabAll: "सबै ({n})",
    filter: "छान्नुहोस्",
    allDistricts: "सबै जिल्ला",
    allGroups: "सबै समूह",
    anyUrgency: "सबै अवस्था",
    clear: "हटाउनुहोस्",
    showing: "देखाइएको:",
    ofRequests: "कुल {n} अनुरोधमध्ये",
    ofRequestsPlural: "कुल {n} अनुरोधमध्ये",
    withFilters: " (छानिएका)",
    autoRefresh: "प्रत्येक १० सेकेन्डमा अपडेट",
    emptyTitle: "मिल्दो रगत अनुरोध भेटिएन",
    emptyBody:
      "तपाईंले छान्नुभएको विवरण अनुसार अनुरोध छैन। नयाँ अनुरोध राख्नुहोस् वा फिल्टर हटाउनुहोस्।",
    clearFilters: "फिल्टर हटाउनुहोस्",
    postARequest: "अनुरोध राख्नुहोस्",
    loading: "लोड हुँदैछ…",
    loadMore: "थप {n} हेर्नुहोस्",
  },
  card: {
    statusActive: "सक्रिय",
    statusFulfilled: "पूरा भयो",
    statusExpired: "म्याद सकियो",
    statusCancelled: "रद्द",
    urgencyCritical: "अति जरुरी",
    urgencyUrgent: "जरुरी",
    urgencyNormal: "सामान्य",
    whatsapp: "ह्वाट्सएप",
    web: "वेब",
    unitsNeeded: "{n} युनिट आवश्यक",
    unitsNeededPlural: "{n} युनिट आवश्यक",
    patient: "बिरामी: {name}",
    callFamily: "परिवारलाई फोन",
    share: "सेयर",
    shareTitle: "ह्वाट्सएपमा सेयर गर्नुहोस्",
    copied: "कपी भयो!",
    copyLink: "लाइभ लिङ्क कपी",
    viewStatus: "अवस्था हेर्नुहोस्",
    contactHidden: "नम्बर लुकाइएको",
    shareActive:
      "🚨 {urgency} — {city} ({district}) को {hospital} मा {group} रगत ({units}) चाहियो।\nलाइभ लिङ्क र सम्पर्क: {url}",
    shareClosed:
      "✅ {code} — {city} को {group} रगत अनुरोध {status} भएको छ।",
  },
  requestPage: {
    pill: "३० सेकेन्डमै",
    title: "रगत अनुरोध राख्नुहोस्",
    lead: "कुनै खाता वा एप चाहिँदैन। तल विवरण भरेर लाइभ लिङ्क सेयर गर्नुहोस्। रगत मिलेपछि तुरुन्त बन्द गर्नुहोस्।",
    chipSpeed: "क्षणभरमै लाइभ",
    chipHidden: "बन्द भएपछि नम्बर लुक्छ",
    chipNoSignup: "लगइन नचाहिने",
  },
  requestForm: {
    step1: "१. रक्त समूह र अवस्था",
    bloodGroup: "चाहिने रक्त समूह",
    unitsLabel: "कति युनिट चाहिन्छ",
    unitsDecrease: "युनिट घटाउनुहोस्",
    unitsIncrease: "युनिट बढाउनुहोस्",
    urgencyLabel: "जरुरी अवस्था",
    urgencyCritical: "अति जरुरी",
    urgencyCriticalHint: "१–२ घण्टाभित्र चाहिने (ICU / अपरेशन / आकस्मिक)",
    urgencyUrgent: "जरुरी",
    urgencyUrgentHint: "आजै चाहिने",
    urgencyNormal: "सामान्य",
    urgencyNormalHint: "नियमित वा पूर्वनिर्धारित",
    step2: "२. अस्पताल र स्थान",
    district: "जिल्ला",
    selectDistrict: "जिल्ला छान्नुहोस्",
    city: "सहर / स्थान",
    cityPlaceholder: "जस्तै: बुटवल, पोखरा, काठमाडौं",
    hospital: "अस्पतालको नाम",
    hospitalPlaceholder: "टाइप गर्नुहोस् वा सूचीबाट छान्नुहोस्",
    hospitalHint: "वार्ड वा ब्लड बैंक काउन्टर नोटमा लेख्न सक्नुहुन्छ।",
    step3: "३. सम्पर्क र विवरण",
    phone: "परिवारको मोबाइल नम्बर",
    patient: "बिरामीको नाम",
    patientPlaceholder: "जस्तै: राम बहादुर",
    notes: "थप विवरण",
    notesPlaceholder: "वार्ड, ब्लड बैंक डेस्क वा अन्य जानकारी…",
    preview: "लाइभ कार्ड झलक",
    previewHospital: "अस्पतालको नाम",
    previewCity: "सहर",
    previewDistrict: "जिल्ला",
    privacyTitle: "गोपनीयता सुरक्षित",
    privacyBody:
      "अनुरोध सक्रिय रहुन्जेल मात्र मोबाइल नम्बर देखिन्छ। पूरा भएपछि वा २४ घण्टापछि नम्बर आफैँ हट्छ।",
    submitting: "पठाइँदैछ…",
    submit: "अनुरोध पोस्ट गर्नुहोस्",
    noAccount: "लगइन नचाहिने · नम्बरको अन्तिम ४ अंकले बन्द हुने",
    whatsappTitle: "ह्वाट्सएपबाट पठाउनुहुन्छ?",
    whatsappBody:
      "रक्त समूह, अस्पताल र नम्बर लेखेर RagatLive ह्वाट्सएप बोटमा सन्देश पठाउनुहोस्।",
    whatsappLink: "ह्वाट्सएप तरिका हेर्नुहोस्",
    errBloodGroup: "चाहिने रक्त समूह छान्नुहोस्।",
    errDistrict: "अस्पताल रहेको जिल्ला छान्नुहोस्।",
    errHospital: "अस्पतालको नाम लेख्नुहोस्।",
    errPhone: "मान्य नेपाली मोबाइल नम्बर (98XXXXXXXX) लेख्नुहोस्।",
    errGeneric: "अनुरोध राख्न सकिएन। विवरण जाँच गर्नुहोस्।",
    errNetwork: "नेटवर्क समस्या भयो — फेरि प्रयास गर्नुहोस्।",
  },
  donorPage: {
    pill: "स्वयंसेवी रक्तदाता सञ्जाल",
    title: "रक्तदाता बन्नुहोस्।",
    lead: "आफ्नो रक्त समूह र जिल्ला एकपटक दर्ता गर्नुहोस्। नजिकै आकस्मिक अनुरोध आउँदा खबर पाउन सकिन्छ — र ९० दिनको आराम अवधि सुरक्षित रहन्छ।",
    statDonors: "दर्ता भएका",
    statAvailable: "अहिले तयार",
    statDistricts: "जिल्लाहरू",
  },
  donorForm: {
    name: "तपाईंको नाम",
    namePlaceholder: "ऐच्छिक — जस्तै: सीता गुरुङ",
    phone: "मोबाइल नम्बर",
    bloodGroup: "तपाईंको रक्त समूह",
    district: "तपाईंको जिल्ला",
    selectDistrict: "जिल्ला छान्नुहोस्",
    city: "सहर / नगरपालिका",
    cityPlaceholder: "जस्तै: पाटन, विराटनगर",
    donatedRecently:
      "मैले पछिल्लो ९० दिनभित्र रक्तदान गरेको छु (अहिलेको लागि आराम अवधिमा राख्नुहोस्)",
    submitting: "दर्ता हुँदैछ…",
    submit: "रक्तदाता दर्ता गर्नुहोस्",
    noAccountShort: "लगइन नचाहिने · जुनसुकै बेला रोक्न मिल्ने",
    errBloodGroup: "आफ्नो रक्त समूह छान्नुहोस्।",
    errDistrict: "आफ्नो जिल्ला छान्नुहोस्।",
    errPhone: "मान्य नेपाली मोबाइल नम्बर लेख्नुहोस्।",
    errGeneric: "दर्ता गर्न सकिएन।",
    errNetwork: "नेटवर्क समस्या भयो — फेरि प्रयास गर्नुहोस्।",
    savedTitle: "तपाईं रक्तदाता सूचीमा दर्ता हुनुभयो",
    savedLine: "{city}, {district} का {group} रक्तदाता",
    availableTitle: "सूचनाको लागि उपलब्ध",
    availableBody: "तपाईंको जिल्लामा मिल्ने जरुरी अनुरोधसँग जोडिन सक्नुहुन्छ।",
    pausedBody: "सूचना रोकिएको छ। तयार भएपछि फेरि खोल्न सक्नुहुन्छ।",
    toggleAria: "उपलब्धता परिवर्तन गर्नुहोस्",
    cooldownNotice:
      "हालै रक्तदान गरेको चिन्ह लगाउनुभएकोले ९० दिनको आराम अवधिमा राखिएको छ।",
    privacy: "तपाईंको मोबाइल नम्बर सार्वजनिक बोर्डमा कहिल्यै देखाइँदैन।",
    seeRequests: "लाइभ अनुरोध हेर्नुहोस्",
    whatsappBot: "ह्वाट्सएप बोट",
    registerAnother: "अर्को रक्तदाता दर्ता गर्नुहोस्",
    manageTitle: "पहिले नै दर्ता भइसक्नुभयो?",
    manageBody:
      "दर्ता गरेको मोबाइल नम्बर प्रयोग गरी जुनसुकै बेला सूचना रोक्न वा सुरु गर्न सक्नुहुन्छ।",
    pause: "रोक्नुहोस्",
    resume: "सुरु गर्नुहोस्",
    manageSaved: "सूचना सुरु भयो — तपाईं उपलब्ध देखिनुभएको छ।",
    managePaused: "सूचना रोकियो — अब सूचना पठाइने छैन।",
    manageError: "अवस्था परिवर्तन गर्न सकिएन।",
    manageNetwork: "नेटवर्क समस्या भयो — फेरि प्रयास गर्नुहोस्।",
  },
  support: {
    badge: "निःशुल्क र खुला स्रोत",
    heroTitle: "RagatLive चलाइरहन सहयोग गर्नुहोस्।",
    heroBody:
      "RagatLive मा विज्ञापन छैन र लगइन पनि पर्दैन। समुदायको सहयोग सिधै सर्भर, ह्वाट्सएप/एसएमएस र डोमेन खर्चमा प्रयोग हुन्छ।",
    statSupporters: "सहयोगीहरू",
    statRepo: "रिपोजिटरी",
    statLicense: "लाइसेन्स",
    donateCta: "प्रोजेक्टलाई सहयोग",
    shareCta: "RagatLive सेयर",
    whereMoneyGoes: "सहयोग कहाँ जान्छ",
    realCosts: "वास्तविक सञ्चालन खर्च",
    costHostingTitle: "सर्भर र डाटाबेस",
    costHostingCopy:
      "ढिलो 3G इन्टरनेटमा पनि लाइभ बोर्ड र डाटा छिटो चल्न मद्दत गर्छ।",
    costMessagingTitle: "ह्वाट्सएप र सूचना",
    costMessagingCopy:
      "रक्तदाताहरूलाई पठाइने आधिकारिक ह्वाट्सएप सूचनाको खर्च धान्छ।",
    costDomainTitle: "डोमेन र सुरक्षा",
    costDomainCopy: "सार्वजनिक डोमेन र SSL प्रमाणपत्र नवीकरण गर्छ।",
    volunteerNote: "यो स्वयंसेवकहरूले निर्माण गरेको प्रोजेक्ट हो।",
    contributorsLink: "योगदानकर्ताहरू हेर्नुहोस्",
    donateSection: "योगदान",
    chooseHow: "सहयोग गर्ने माध्यम छान्नुहोस्",
    chooseHowBody:
      "हरेक सानो सहयोगले नेपालभरिका परिवारका लागि यो सेवा निःशुल्क राख्न मद्दत गर्छ।",
    recommended: "सिफारिस गरिएको",
    afterDonating:
      "तल आफ्नो नाम राख्न चाहनुहुन्छ भने सहयोग सन्देशमा उल्लेख गर्नुहोस् वा GitHub मा जानकारी दिनुहोस्।",
    shareSection: "अरूलाई जानकारी दिनुहोस्",
    spreadWord: "समुदायमा सेयर गर्नुहोस्",
    spreadBody:
      "स्थानीय समूहमा RagatLive सेयर गर्दा आकस्मिक समयमा धेरैले छिटो मद्दत पाउन सक्छन्।",
    supportersSection: "समुदाय",
    peopleFunding: "RagatLive लाई सहयोग गर्नेहरू",
    optInOne: "१ सहयोगी सूचीबद्ध",
    optInMany: "{n} सहयोगीहरू सूचीबद्ध",
    beFirst: "पहिलो सूचीबद्ध सहयोगी बन्नुहोस्",
    beFirstBody: "सहयोग गरेपछि यहाँ नाम राख्न अनुरोध गर्न सक्नुहुन्छ।",
    wantNameHere: "सर्भर र ह्वाट्सएप सूचना धान्न मद्दत गर्न चाहनुहुन्छ?",
    becomeSupporter: "सहयोगी बन्नुहोस्",
  },
  chat: {
    title: "RagatLive सहायता",
    open: "सहायता खोल्नुहोस्",
    close: "सहायता बन्द गर्नुहोस्",
    greeting:
      "नमस्ते! रगत अनुरोध राख्ने, रक्तदाता दर्ता गर्ने, वा रगत मिलेपछि अनुरोध बन्द गर्ने तरिकाबारे सोध्नुहोस्।",
    askPlaceholder: "प्रश्न सोध्नुहोस्…",
    send: "पठाउनुहोस्",
    linkPost: "अनुरोध राख्नुहोस्",
    linkDonor: "रक्तदाता बन्नुहोस्",
    linkBoard: "लाइभ बोर्ड",
    linkContributors: "योगदानकर्ता",
    quickNow: "अहिले रगत चाहियो",
    quickDonor: "रक्तदाता बन्नुहोस्",
    quickClose: "कसरी बन्द गर्ने?",
    quickPhone: "नम्बर सुरक्षित छ?",
    quickGroups: "कुन रक्त समूह मिल्छ?",
    quickExpiry: "कति समय रहन्छ?",
    needNow:
      "लगइन नगरी ३० सेकेन्डमै आकस्मिक रगत अनुरोध राख्न सक्नुहुन्छ, वा लाइभ बोर्डमा सक्रिय अनुरोध हेर्न सक्नुहुन्छ।",
    donorAnswer:
      "रक्त समूह, जिल्ला र मोबाइल नम्बर राखेर दर्ता गर्नुहोस्। तपाईंको नम्बर गोप्य रहन्छ र ९० दिनको आराम अवधि लागू हुन्छ।",
    closeAnswer:
      "आफ्नो अनुरोधको लाइभ लिङ्क खोलेर फोन नम्बरको अन्तिम ४ अंक हालेर 'Fulfilled' चिन्ह लगाउनुहोस्, वा ह्वाट्सएपमा DONE पठाउनुहोस्।",
    phoneAnswer:
      "अनुरोध सक्रिय हुँदासम्म मात्र फोन नम्बर देखिन्छ। पूरा भएपछि वा २४ घण्टापछि नम्बर आफैँ लुक्छ।",
    groupsAnswer:
      "O− रक्तदाताले सबैलाई रगत दिन सक्छन् भने AB+ ले सबैबाट लिन सक्छन्। दर्ता गर्दा मिल्ने समूह आफैँ जाँच हुन्छ।",
    expiryAnswer:
      "अनुरोधहरू २४ घण्टासम्म सक्रिय रहन्छन्। अझै रगत चाहिएमा नयाँ अनुरोध राख्न सकिन्छ।",
    reportAnswer:
      "झुटो वा दोहोरिएको अनुरोध भएमा लिङ्कको तल रहेको Report बटन थिच्न सक्नुहुन्छ।",
    howAnswer:
      "अनुरोध राख्नुहोस् → समूहमा लिङ्क सेयर गर्नुहोस् → रगत मिलेपछि अन्तिम ४ अंकले बन्द गर्नुहोस्।",
    districtAnswer:
      "RagatLive ले नेपालका ७७ वटै जिल्लामा स्थानीय रक्तदाता र अनुरोध जोड्दछ।",
    contributorsAnswer:
      "RagatLive खुला स्रोत (MIT) प्रोजेक्ट हो। योगदानकर्ता पेजमा थप जानकारी हेर्न सक्नुहुन्छ।",
    fallback:
      "म अनुरोध राख्न, रक्तदाता दर्ता गर्न वा गोपनीयताबारे मद्दत गर्न सक्छु। सुरु गर्न तलको लिङ्क छान्नुहोस्:",
  },
};

export const dictionaries: Record<Lang, Dict> = { en, ne };

export function fill(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in vars ? String(vars[key]) : `{${key}}`,
  );
}

export function relativeTime(
  lang: Lang,
  iso: string,
  now: number,
  _dict?: Dict,
): string {
  const diff = Math.max(0, now - new Date(iso).getTime());
  const mins = Math.floor(diff / 60_000);
  if (lang === "ne") {
    if (mins < 1) return "भर्खरै";
    if (mins < 60) return `${mins} मिनेट अघि`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} घण्टा अघि`;
    const days = Math.floor(hours / 24);
    return `${days} दिन अघि`;
  }
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min${mins === 1 ? "" : "s"} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

const SERVER_TRANSLATIONS_NE: Array<[RegExp, string]> = [
  [/Choose a valid blood group/i, "मान्य रक्त समूह छान्नुहोस्।"],
  [/Choose your blood group/i, "आफ्नो रक्त समूह छान्नुहोस्।"],
  [/Hospital name is required/i, "अस्पतालको नाम आवश्यक छ।"],
  [/Choose a district|Choose your district/i, "जिल्ला छान्नुहोस्।"],
  [/valid Nepali mobile number/i, "मान्य नेपाली मोबाइल नम्बर लेख्नुहोस्।"],
  [/Units must be between/i, "युनिट १ देखि १० बीचमा हुनुपर्छ।"],
  [/Please fix the highlighted fields/i, "चिन्ह लगाइएका विवरण सच्याउनुहोस्।"],
  [/already has 3 active requests/i, "यो नम्बरबाट पहिले नै ३ सक्रिय अनुरोध छन्।"],
  [/Too many requests|Too many registrations/i, "धेरै प्रयास भयो — कृपया केही समयपछि फेरि प्रयास गर्नुहोस्।"],
  [/No donor found with that number/i, "यो नम्बरबाट दर्ता भएको रक्तदाता भेटिएन।"],
  [/Enter the number you registered with/i, "दर्ता गर्दा प्रयोग गरेको नम्बर लेख्नुहोस्।"],
];

export function translateServerMessage(lang: Lang, message: string): string {
  if (lang !== "ne") return message;
  for (const [pattern, translation] of SERVER_TRANSLATIONS_NE) {
    if (pattern.test(message)) return translation;
  }
  return message;
}