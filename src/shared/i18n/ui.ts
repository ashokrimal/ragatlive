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
    donors: "Donors",
    whatsapp: "WhatsApp",
    bots: "Bots",
    contributors: "Contributors",
    support: "Support",
    needBlood: "Need blood",
  },
  bots: {
    eyebrow: "One bot, three channels",
    title: "Use RagatLive in the chat you already have.",
    lead: "All three bots share the same brain. A request posted on WhatsApp, Telegram or Discord appears on the same live board. Close it from any channel and the contact number disappears everywhere.",
    live: "Live",
    notConfigured: "Not configured",
    notConnected: "This channel is not connected on this deployment yet.",
    tryMessage: "Try a message",
    whatsapp: {
      name: "WhatsApp",
      tagline: "Cloud API bot",
      steps: [
        "Open the chat with the RagatLive number.",
        "Send a request in your own words, or send DONE to close one.",
        "Register as a donor with your group and district.",
      ],
      action: "Open WhatsApp",
    },
    telegram: {
      name: "Telegram",
      tagline: "RagatLive bot",
      steps: [
        "Open the bot and press Start.",
        "Send the same free-text request you would send on WhatsApp.",
        "Use /done, /status or /pause to manage your account.",
      ],
      action: "Open Telegram",
    },
    discord: {
      name: "Discord",
      tagline: "Add the bot to your server",
      steps: [
        "Add the bot to your server with the button below.",
        "Members use slash commands in any channel the bot can see.",
        "The bot asks for the minimum permissions and never reads normal chat.",
      ],
      action: "Add to your server",
    },
    worksTitle: "What works on every channel",
    works: [
      "Post a blood request and get a live link.",
      "Close a request with DONE; the contact number is hidden.",
      "Register as a donor with your blood group and district.",
      "Pause or resume alerts with PAUSE and AVAILABLE.",
      "Report a donation with DONATED and start the 90-day cooldown.",
      "Join the public donor directory with PUBLIC ON (opt-in).",
    ],
    phoneNote: "A phone number is still required to post or register, because it is the only way a family can be called. On Discord and Telegram you type it in the message or command.",
    setup: "Need the WhatsApp setup details?",
    setupLink: "Open the WhatsApp page",
  },
  home: {
    eyebrow: "Nepal emergency blood network · 77 districts",
    heroTitle: "Blood found in minutes, not hours of calls.",
    heroNepali: "रगत, मिनेटभरमै। स्टाटस, लाइभ।",
    heroBody:
      "Post a request from the web or a WhatsApp message with no account. Share one live link with your groups — the moment blood is arranged, the page flips to Fulfilled and hides the family's phone number.",
    ctaNeedBlood: "Need blood now",
    ctaBecomeDonor: "Become a donor",
    assurances: "No login or app · Phone hidden on close · Works on slow 3G",
    spotlightLabel: "Urgent dispatch",
    spotlightUnits: "{n} unit",
    spotlightUnitsPlural: "{n} units",
    spotlightView: "View request",
    heroCaption: "Kathmandu coordination desk · Live across all 77 districts",
    heroCaptionCta: "Post a request",
    statActive: "Active requests",
    statCritical: "Critical now",
    statDonors: "Ready donors",
    statFulfilled: "Fulfilled total",
    mechanismEyebrow: "Three steps, thirty seconds",
    mechanismTitle: "Built for the hospital gate",
    mechanismLead:
      "No passwords, no verification queue. Just a phone number and one live link everyone can trust.",
    mechanismImageAlt:
      "Family member coordinating an urgent blood request on a mobile phone outside a hospital entrance in Nepal",
    mechanismWhatsappLink: "See WhatsApp bot instructions",
    step1Num: "01.",
    step1Title: "Post in 30 seconds — web or WhatsApp",
    step1Body:
      "Fill four fields on the web, or forward a natural message in Nepali, Roman Nepali, or English. The parser extracts the blood group, hospital, and contact automatically.",
    step2Num: "02.",
    step2Title: "Share one self-updating link",
    step2Body:
      "Every request gets a short link that previews the blood group, hospital, and urgency in WhatsApp and updates live without refreshing.",
    step3Num: "03.",
    step3Title: "Close once, hide the phone number",
    step3Body:
      "Reply DONE on WhatsApp or tap Mark as fulfilled. Every shared link updates immediately and removes the family's phone number everywhere.",
    ctaBandEyebrow: "Emergency? Don't wait for a group reply.",
    ctaBandTitle:
      "Post the request. Share the link. Stop the calls the moment it's done.",
    ctaBandBody:
      "Designed for low-bandwidth 3G connections at the hospital gate — in English, Nepali, and Roman Nepali.",
    ctaBandPrimary: "Post a blood request",
    ctaBandSecondary: "Register as a donor",
    footerTagline:
      "Zero-login emergency blood coordination for Nepal. Built so a relative at the hospital gate can ask for help in under 30 seconds — and stop the phone calls the moment blood is found.",
    footerNepali: "रगत खोज्नुहोस्, स्टाटस अपडेट राख्नुहोस्।",
    footerUseHeading: "Use RagatLive",
    footerOpenSourceHeading: "Open source",
    footerWhatsappBot: "WhatsApp instructions",
    footerBots: "Bot channels",
    footerPrivacyNote:
      "Contact numbers are hidden automatically once a request closes.",
    footerTerms: "Terms of Service",
    footerPrivacy: "Privacy Policy",
    footerDiscord: "Discord bot",
    footerBottomLeft: "RagatLive · Nepal emergency blood network",
    footerBottomRight: "Built for low-bandwidth 3G/4G · no account needed",
    trendTitle: "Fulfilled requests · last 30 days",
    trendSubtitle: "Daily count of blood requests marked fulfilled across Nepal",
    trendTotalLabel: "{n} fulfilled in 30 days",
    trendEmptyNote: "Updates automatically as active requests are marked fulfilled.",
    trendTooltipUnit: "fulfilled",
  },
  faq: {
    eyebrow: "Questions & safety",
    title: "Common questions before you post or donate",
    lead: "Clear answers on how RagatLive protects family phone numbers, respects donor recovery, and coordinates urgent blood requests across Nepal.",
    ctaDonor: "Register as a donor",
    items: [
      {
        q: "How do I post or close a request without creating an account?",
        a: "Fill four short fields on the Request page or send a message on WhatsApp. Every request gets a live link immediately. When blood is arranged, open that link and enter the last 4 digits of the contact phone number — or reply DONE on WhatsApp — to close it.",
      },
      {
        q: "Is my family's or donor's phone number kept private?",
        a: "Yes. A family's phone number is shown only while the request is active so donors can call directly. The moment it is marked fulfilled, cancelled, or expires after 24 hours, the number is hidden everywhere. Registered donors' phone numbers are never displayed publicly on the board.",
      },
      {
        q: "How often can I donate blood, and how does the 90-day cooldown work?",
        a: "Healthy donors should wait at least 90 days (3 months) between whole-blood donations to recover safely. When you register or mark a recent donation on RagatLive, a 90-day cooldown automatically holds your profile out of urgent alerts until your recovery window passes, and you can pause alerts anytime.",
      },
      {
        q: "What safety checks happen before a transfusion?",
        a: "RagatLive coordinates communication between families and voluntary donors, including automatic blood-group compatibility matching (for example, O− can donate to any group and AB+ can receive from any group). All medical screening, blood typing, and cross-matching are performed by the hospital blood bank before donation and transfusion.",
      },
      {
        q: "How does RagatLive handle duplicate, fulfilled, or inaccurate posts?",
        a: "Every active request page includes a Report option at the bottom. If a post is a duplicate, already fulfilled, or misleading, multiple independent reports automatically cancel the listing and hide its phone number from the public board.",
      },
      {
        q: "Does RagatLive cost anything or work outside Kathmandu?",
        a: "RagatLive is 100% free, ad-free, and open source. It covers all 77 districts across Nepal and is built to load reliably over slow 3G/4G mobile connections at the hospital gate.",
      },
    ],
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
    searchPlaceholder: "Search hospital, city, district, or code…",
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
  shortcuts: {
    buttonLabel: "Shortcuts",
    title: "Keyboard shortcuts",
    subtitle: "Move through RagatLive quickly without leaving the keyboard.",
    close: "Close shortcuts",
    itemNewRequest: "Post a new blood request",
    itemSearch: "Focus live board search bar",
    itemDonor: "Register as a blood donor",
    itemHome: "Go to live board home",
    itemWhatsapp: "Open WhatsApp instructions",
    itemLanguage: "Switch English / नेपाली",
    itemHelp: "Show or hide this shortcuts guide",
    itemEscape: "Clear focus or close dialog",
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
    publicListed:
      "Show me in the public donor directory (name, blood group, district and city only)",
    alertChannelLabel: "How should we alert you?",
    alertChannelHint:
      "Email alerts are sent only for Critical & Urgent requests in your district as a low-noise alternative to WhatsApp.",
    channelWhatsapp: "WhatsApp",
    channelWhatsappHint: "Instant WhatsApp alerts",
    channelEmail: "Email only",
    channelEmailHint: "High-urgency requests only",
    channelBoth: "Both",
    channelBothHint: "WhatsApp + high-urgency email",
    emailLabel: "Email address for urgent alerts",
    emailPlaceholder: "you@example.com",
    emailOptInConsent:
      "Opt in to email alerts for Critical & Urgent blood requests in my district (one-click opt-out in every email).",
    submitting: "Saving…",
    submit: "Register as donor",
    noAccountShort: "No login required · pause alerts anytime",
    errBloodGroup: "Choose your blood group.",
    errDistrict: "Choose your district.",
    errPhone: "Enter a valid Nepali mobile number.",
    errEmail: "Enter a valid email address for urgent alerts.",
    errGeneric: "Could not save your registration.",
    errNetwork: "Network error — please try again.",
    savedTitle: "You're on the donor list",
    savedLine: "{group} donor in {city}, {district}",
    savedChannelsLabel: "Alert delivery",
    savedWhatsappOnly: "WhatsApp alerts enabled",
    savedEmailOnly: "Email alerts for Critical & Urgent requests ({email})",
    savedBothChannels:
      "WhatsApp + Critical/Urgent email alerts ({email})",
    availableTitle: "Available for alerts",
    availableBody: "You can be matched with urgent requests in your district.",
    pausedBody: "Alerts are paused. Toggle back on whenever you are ready.",
    toggleAria: "Toggle donor availability",
    cooldownNotice:
      "You marked a recent donation, so you are held out of matching for the 90-day recovery period.",
    privacy: "Your phone number and email are never shown publicly on the board.",
    seeRequests: "See live requests",
    whatsappBot: "WhatsApp bot",
    registerAnother: "Register another donor",
    manageTitle: "Already registered?",
    manageBody:
      "Pause or resume matching, or switch to email alerts for high-urgency requests using your registered mobile number.",
    pause: "Pause",
    resume: "Resume",
    manageEmailToggle: "Email alerts for high-urgency requests",
    manageEmailPlaceholder: "you@example.com",
    manageSaveEmail: "Save email alert preference",
    manageEmailOff: "Turn off email alerts",
    manageEmailSaved:
      "High-urgency email alerts enabled for {email}.",
    manageEmailDisabled: "Email alerts turned off for your profile.",
    manageSaved: "Alerts resumed — you are marked available.",
    managePaused: "Alerts paused — you will not receive matching alerts.",
    manageError: "Could not update availability.",
    manageNetwork: "Network error — please try again.",
  },
  unsubscribe: {
    eyebrow: "Donor email preferences",
    title: "Opt out of high-urgency email alerts",
    lead: "Confirm below to stop receiving RagatLive blood request emails at this address. Your donor profile and WhatsApp preferences remain unchanged.",
    confirmButton: "Confirm email opt-out",
    confirming: "Updating…",
    doneTitle: "Email alerts turned off",
    doneBody:
      "We stopped high-urgency blood request emails for {email}. You can re-enable email alerts anytime on the donor page.",
    missingToken:
      "This opt-out link is invalid or has expired. You can update your alert preferences directly on the donor page using your mobile number.",
    errorGeneric: "Could not update email preferences.",
    backToDonor: "Manage donor preferences",
    backToBoard: "View live board",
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
  toast: {
    fulfilledTitle: "Request marked as fulfilled",
    fulfilledBody:
      "Status updated to FULFILLED and the contact number is now hidden.",
    donorRegisteredTitle: "Registered as a donor",
    donorRegisteredBody:
      "{group} donor saved for {city}, {district}. Your number stays private.",
  },
  requestStatus: {
    mapEyebrow: "District orientation",
    mapTitle: "Hospital area in {district}",
    mapBadge: "Placeholder map",
    mapAreaChip: "General area · {city}",
    mapDisclaimer:
      "Indicative district map to help donors orient themselves. Call the family to confirm the exact gate or ward.",
    mapAlt:
      "Static placeholder district map showing the general area of {hospital} in {city}, {district}",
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
    donors: "रक्तदाता",
    whatsapp: "ह्वाट्सएप",
    bots: "बोटहरू",
    contributors: "योगदानकर्ता",
    support: "सहयोग",
    needBlood: "रगत चाहियो",
  },
  bots: {
    eyebrow: "एउटै बोट, तीन च्यानल",
    title: "तपाईंसँग भएको च्याटमै RagatLive प्रयोग गर्नुहोस्।",
    lead: "तीनै बोटले एउटै दिमाग साझा गर्छन्। WhatsApp, Telegram वा Discord मा पोस्ट गरिएको अनुरोध एउटै लाइभ बोर्डमा देखिन्छ। कुनै पनि च्यानलबाट बन्द गर्दा सम्पर्क नम्बर सबैतिर लुक्छ।",
    live: "सक्रिय",
    notConfigured: "सेटअप भएको छैन",
    notConnected: "यो च्यानल अहिले यो डिप्लोयमेन्टमा जोडिएको छैन।",
    tryMessage: "एउटा सन्देश प्रयास गर्नुहोस्",
    whatsapp: {
      name: "WhatsApp",
      tagline: "Cloud API बोट",
      steps: [
        "RagatLive नम्बरसँगको च्याट खोल्नुहोस्।",
        "आफ्नै शब्दमा अनुरोध पठाउनुहोस्, वा अनुरोध बन्द गर्न DONE पठाउनुहोस्।",
        "रक्त समूह र जिल्लासहित रक्तदाता दर्ता गर्नुहोस्।",
      ],
      action: "WhatsApp खोल्नुहोस्",
    },
    telegram: {
      name: "Telegram",
      tagline: "RagatLive बोट",
      steps: [
        "बोट खोलेर Start थिच्नुहोस्।",
        "WhatsApp मा पठाउने जस्तै स्वतन्त्र सन्देश पठाउनुहोस्।",
        "खाता व्यवस्थापन गर्न /done, /status वा /pause प्रयोग गर्नुहोस्।",
      ],
      action: "Telegram खोल्नुहोस्",
    },
    discord: {
      name: "Discord",
      tagline: "बोटलाई आफ्नो सर्भरमा थप्नुहोस्",
      steps: [
        "तलको बटनबाट बोटलाई सर्भरमा थप्नुहोस्।",
        "सदस्यहरूले बोटले देख्ने कुनै पनि च्यानलमा स्ल्यास कमाण्ड प्रयोग गर्न सक्छन्।",
        "बोटले न्यूनतम अनुमति माग्छ र सामान्य च्याट पढ्दैन।",
      ],
      action: "आफ्नो सर्भरमा थप्नुहोस्",
    },
    worksTitle: "हरेक च्यानलमा के काम गर्छ",
    works: [
      "रक्त अनुरोध पोस्ट गर्नुहोस् र लाइभ लिंक पाउनुहोस्।",
      "DONE ले अनुरोध बन्द गर्नुहोस्; सम्पर्क नम्बर लुक्छ।",
      "रक्त समूह र जिल्लासहित रक्तदाता दर्ता गर्नुहोस्।",
      "PAUSE र AVAILABLE ले सूचना रोक्न वा खोल्न।",
      "DONATED ले रक्तदान रेकर्ड गरी ९० दिनको कुलडाउन सुरु गर्छ।",
      "PUBLIC ON ले सार्वजनिक सूचीमा सहभागी हुन्छ (ऐच्छिक)।",
    ],
    phoneNote: "अनुरोध पोस्ट गर्न वा दर्ता गर्न फोन नम्बर चाहिन्छ, किनकि परिवारलाई फोन गर्ने एक मात्र तरिका त्यही हो। Discord र Telegram मा नम्बर सन्देश वा कमाण्डमा टाइप गर्नुहोस्।",
    setup: "WhatsApp सेटअप विवरण चाहिन्छ?",
    setupLink: "WhatsApp पृष्ठ खोल्नुहोस्",
  },
  home: {
    eyebrow: "नेपाल आपतकालीन रक्त सञ्जाल · ७७ जिल्ला",
    heroTitle: "रगत, मिनेटभरमै। घण्टौं फोन कुर्नुपर्दैन।",
    heroNepali: "एउटै लाइभ लिङ्क, ७७ वटै जिल्लामा तुरुन्त समन्वय।",
    heroBody:
      "कुनै खाता नखोली वेब वा ह्वाट्सएपबाट रगत अनुरोध राख्नुहोस्। समूहमा एउटै लाइभ लिङ्क सेयर गर्नुहोस् — रगत मिलेपछि लिङ्क आफैँ पूरा भयो देखिन्छ र परिवारको नम्बर लुक्छ।",
    ctaNeedBlood: "अहिले रगत चाहियो",
    ctaBecomeDonor: "रक्तदाता बन्नुहोस्",
    assurances: "लगइन वा एप नचाहिने · बन्द भएपछि नम्बर लुक्ने · ३जीमा पनि छिटो चल्ने",
    spotlightLabel: "अति जरुरी अनुरोध",
    spotlightUnits: "{n} युनिट",
    spotlightUnitsPlural: "{n} युनिट",
    spotlightView: "अनुरोध हेर्नुहोस्",
    heroCaption: "काठमाडौं समन्वय डेस्क · ७७ वटै जिल्लामा लाइभ",
    heroCaptionCta: "अनुरोध राख्नुहोस्",
    statActive: "सक्रिय अनुरोध",
    statCritical: "अति जरुरी",
    statDonors: "तयार रक्तदाता",
    statFulfilled: "पूरा भएका",
    mechanismEyebrow: "तीन चरण, तीस सेकेन्ड",
    mechanismTitle: "अस्पताल गेटकै लागि बनाइएको",
    mechanismLead:
      "न पासवर्ड, न लामो प्रतीक्षा। केवल फोन नम्बर र सबैले विश्वास गर्न सक्ने एउटै लाइभ लिङ्क।",
    mechanismImageAlt:
      "नेपालको अस्पताल प्रवेशद्वार बाहिर मोबाइलबाट रगत अनुरोध समन्वय गर्दै परिवारजन",
    mechanismWhatsappLink: "ह्वाट्सएप बोट प्रयोग तरिका हेर्नुहोस्",
    step1Num: "०१.",
    step1Title: "३० सेकेन्डमै पोस्ट — वेब वा ह्वाट्सएप",
    step1Body:
      "वेबमा चार विवरण भर्नुहोस् वा नेपाली, रोमन नेपाली वा अङ्ग्रेजीमा ह्वाट्सएप सन्देश पठाउनुहोस्। प्रणालीले रक्त समूह, अस्पताल र सम्पर्क आफैँ निकाल्छ।",
    step2Num: "०२.",
    step2Title: "आफैँ अपडेट हुने एउटै लिङ्क सेयर गर्नुहोस्",
    step2Body:
      "हरेक अनुरोधले ह्वाट्सएपमा रक्त समूह, अस्पताल र अवस्था देखिने छोटो लिङ्क पाउँछ र पेज रिफ्रेस नगरी लाइभ अपडेट हुन्छ।",
    step3Num: "०३.",
    step3Title: "एकपटक बन्द गर्नुहोस्, नम्बर सबैतिर लुक्छ",
    step3Body:
      "ह्वाट्सएपमा DONE लेख्नुहोस् वा पूरा भयो थिच्नुहोस्। सबै सेयर गरिएका लिङ्क तुरुन्त अपडेट हुन्छन् र परिवारको फोन नम्बर हट्छ।",
    ctaBandEyebrow: "आकस्मिक अवस्था? समूहमा जवाफ कुरेर नबस्नुहोस्।",
    ctaBandTitle:
      "अनुरोध राख्नुहोस्। लिङ्क सेयर गर्नुहोस्। रगत मिलेपछि फोन आउन रोक्नुहोस्।",
    ctaBandBody:
      "अस्पताल गेटको कमजोर ३जी नेटवर्कमा पनि अङ्ग्रेजी, नेपाली र रोमन नेपालीमा सहजै चल्ने।",
    ctaBandPrimary: "रगत अनुरोध राख्नुहोस्",
    ctaBandSecondary: "रक्तदाता दर्ता गर्नुहोस्",
    footerTagline:
      "नेपालका लागि शून्य-लगइन आपतकालीन रक्त समन्वय। अस्पताल गेटमा रहेका परिवारजनले ३० सेकेन्डमै सहयोग माग्न र रगत मिलेपछि फोन आउन रोक्न सकून् भनेर बनाइएको।",
    footerNepali: "रगत खोज्नुहोस्, स्टाटस अपडेट राख्नुहोस्।",
    footerUseHeading: "RagatLive प्रयोग",
    footerOpenSourceHeading: "खुला स्रोत",
    footerWhatsappBot: "ह्वाट्सएप निर्देशन",
    footerBots: "बोट च्यानलहरू",
    footerPrivacyNote: "अनुरोध बन्द भएपछि सम्पर्क नम्बर स्वतः लुकाइन्छ।",
    footerTerms: "सेवाका सर्तहरू",
    footerPrivacy: "गोपनीयता नीति",
    footerDiscord: "डिस्कोर्ड बोट",
    footerBottomLeft: "RagatLive · नेपाल आपतकालीन रक्त सञ्जाल",
    footerBottomRight: "कमजोर 3G/4G नेटवर्कका लागि · खाता नचाहिने",
    trendTitle: "पूरा भएका अनुरोधहरू · पछिल्लो ३० दिन",
    trendSubtitle: "नेपालभर पछिल्लो ३० दिनमा पूरा भएका दैनिक रगत अनुरोधको संख्या",
    trendTotalLabel: "३० दिनमा {n} पूरा भए",
    trendEmptyNote: "सक्रिय अनुरोध पूरा हुनासाथ ग्राफ स्वतः अपडेट हुन्छ।",
    trendTooltipUnit: "पूरा भए",
  },
  faq: {
    eyebrow: "प्रश्न र सुरक्षा",
    title: "रक्तदान र समन्वयबारे मुख्य प्रश्नहरू",
    lead: "परिवारको फोन नम्बर कसरी सुरक्षित रहन्छ, रक्तदाताको स्वास्थ्य र ९० दिनको आराम अवधि कसरी पालना हुन्छ, र RagatLive कसरी चल्छ भन्ने स्पष्ट जानकारी।",
    ctaDonor: "रक्तदाता दर्ता गर्नुहोस्",
    items: [
      {
        q: "खाता नखोली रगत अनुरोध कसरी राख्ने वा बन्द गर्ने?",
        a: "अनुरोध पेजमा चार विवरण भर्नुहोस् वा ह्वाट्सएपमा सन्देश पठाउनुहोस्। तुरुन्त लाइभ लिङ्क बन्छ। रगत मिलेपछि त्यही लिङ्क खोलेर फोन नम्बरको अन्तिम ४ अंक हाल्नुहोस् — वा ह्वाट्सएपमा DONE लेख्नुहोस् — अनुरोध तुरुन्त बन्द हुन्छ।",
      },
      {
        q: "परिवार वा रक्तदाताको फोन नम्बर सुरक्षित रहन्छ?",
        a: "हो। अनुरोध सक्रिय हुँदासम्म मात्र दाताले सिधै फोन गर्न सकून् भनेर परिवारको नम्बर देखिन्छ। पूरा भएपछि, रद्द भएपछि वा २४ घण्टापछि नम्बर सबैतिर लुकाइन्छ। दर्ता भएका रक्तदाताको मोबाइल नम्बर सार्वजनिक बोर्डमा कहिल्यै देखाइँदैन।",
      },
      {
        q: "कति समयको अन्तरमा रक्तदान गर्न सकिन्छ र ९० दिनको नियम के हो?",
        a: "सुरक्षित स्वास्थ्य पुन:प्राप्तिका लागि दुई रक्तदानबीच कम्तीमा ९० दिन (३ महिना) को अन्तर हुनुपर्छ। हालै रक्तदान गरेको जानकारी दर्ता गर्दा RagatLive ले ९० दिनसम्म तपाईंलाई जरुरी सूचना पठाउँदैन, र तपाईंले जुनसुकै बेला सूचना रोक्न वा सुरु गर्न सक्नुहुन्छ।",
      },
      {
        q: "रक्तदान अघि कस्ता स्वास्थ्य परीक्षण हुन्छन्?",
        a: "RagatLive ले परिवार र स्वयंसेवी दाताबीच छिटो सम्पर्क र मिल्दो रक्त समूह (जस्तै O− ले सबैलाई दिन सक्ने र AB+ ले सबैबाट लिन सक्ने) पहिचान गर्न मद्दत गर्छ। रक्तदान र ट्रान्सफ्युजन अघिको स्वास्थ्य जाँच र क्रस-म्याच परीक्षण अस्पतालको ब्लड बैंकमै गरिन्छ।",
      },
      {
        q: "नक्कली वा दोहोरिएको अनुरोध आएमा के हुन्छ?",
        a: "हरेक सक्रिय अनुरोध पेजको तल Report विकल्प हुन्छ। कुनै पोस्ट दोहोरिएको, पहिल्यै पूरा भइसकेको वा गलत भएमा धेरै रिपोर्ट आएपछि अनुरोध स्वतः रद्द हुन्छ र फोन नम्बर लुकिन्छ।",
      },
      {
        q: "के RagatLive निःशुल्क छ र काठमाडौं बाहिर पनि चल्छ?",
        a: "हो, RagatLive पूर्ण रूपमा निःशुल्क, विज्ञापनरहित र खुला स्रोत प्रणाली हो। यसले नेपालका ७७ वटै जिल्ला समेट्छ र अस्पताल गेटको कमजोर 3G/4G इन्टरनेटमा पनि छिटो खुल्ने गरी बनाइएको छ।",
      },
    ],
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
    searchPlaceholder: "अस्पताल, सहर, जिल्ला वा कोड खोज्नुहोस्…",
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
  shortcuts: {
    buttonLabel: "सर्टकट",
    title: "किबोर्ड सर्टकटहरू",
    subtitle: "किबोर्डबाटै RagatLive छिटो प्रयोग गर्नुहोस्।",
    close: "बन्द गर्नुहोस्",
    itemNewRequest: "नयाँ रगत अनुरोध राख्नुहोस्",
    itemSearch: "लाइभ बोर्ड खोज बक्समा जानुहोस्",
    itemDonor: "रक्तदाता दर्ता पृष्ठ खोल्नुहोस्",
    itemHome: "मुख्य लाइभ बोर्डमा फर्कनुहोस्",
    itemWhatsapp: "ह्वाट्सएप निर्देशन हेर्नुहोस्",
    itemLanguage: "भाषा बदल्नुहोस् (English / नेपाली)",
    itemHelp: "यो सर्टकट सूची खोल्नुहोस् / बन्द गर्नुहोस्",
    itemEscape: "खोज बाहिर निस्कनुहोस् वा संवाद बन्द गर्नुहोस्",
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
    publicListed:
      "सार्वजनिक रक्तदाता सूचीमा देखाउनुहोस् (नाम, रक्त समूह, जिल्ला र सहर मात्र)",
    alertChannelLabel: "सूचना कसरी प्राप्त गर्न चाहनुहुन्छ?",
    alertChannelHint:
      "ह्वाट्सएपको विकल्पका रूपमा जिल्लाका अति जरुरी (Critical र Urgent) अनुरोधका लागि मात्र इमेल पठाइन्छ।",
    channelWhatsapp: "ह्वाट्सएप",
    channelWhatsappHint: "तुरुन्त ह्वाट्सएप सूचना",
    channelEmail: "इमेल मात्र",
    channelEmailHint: "अति जरुरी अनुरोधका लागि मात्र",
    channelBoth: "दुवै",
    channelBothHint: "ह्वाट्सएप + अति जरुरी इमेल",
    emailLabel: "जरुरी सूचनाका लागि इमेल ठेगाना",
    emailPlaceholder: "you@example.com",
    emailOptInConsent:
      "मेरो जिल्लाका अति जरुरी (Critical र Urgent) रक्त अनुरोधका लागि इमेल सूचना प्राप्त गर्न सहमत छु (एक क्लिकमै रोक्न मिल्ने)।",
    submitting: "दर्ता हुँदैछ…",
    submit: "रक्तदाता दर्ता गर्नुहोस्",
    noAccountShort: "लगइन नचाहिने · जुनसुकै बेला रोक्न मिल्ने",
    errBloodGroup: "आफ्नो रक्त समूह छान्नुहोस्।",
    errDistrict: "आफ्नो जिल्ला छान्नुहोस्।",
    errPhone: "मान्य नेपाली मोबाइल नम्बर लेख्नुहोस्।",
    errEmail: "जरुरी सूचनाका लागि मान्य इमेल ठेगाना लेख्नुहोस्।",
    errGeneric: "दर्ता गर्न सकिएन।",
    errNetwork: "नेटवर्क समस्या भयो — फेरि प्रयास गर्नुहोस्।",
    savedTitle: "तपाईं रक्तदाता सूचीमा दर्ता हुनुभयो",
    savedLine: "{city}, {district} का {group} रक्तदाता",
    savedChannelsLabel: "सूचना माध्यम",
    savedWhatsappOnly: "ह्वाट्सएप सूचना सक्रिय छ",
    savedEmailOnly: "अति जरुरी अनुरोधका लागि इमेल सूचना ({email})",
    savedBothChannels:
      "ह्वाट्सएप + अति जरुरी इमेल सूचना ({email})",
    availableTitle: "सूचनाको लागि उपलब्ध",
    availableBody: "तपाईंको जिल्लामा मिल्ने जरुरी अनुरोधसँग जोडिन सक्नुहुन्छ।",
    pausedBody: "सूचना रोकिएको छ। तयार भएपछि फेरि खोल्न सक्नुहुन्छ।",
    toggleAria: "उपलब्धता परिवर्तन गर्नुहोस्",
    cooldownNotice:
      "हालै रक्तदान गरेको चिन्ह लगाउनुभएकोले ९० दिनको आराम अवधिमा राखिएको छ।",
    privacy: "तपाईंको मोबाइल नम्बर र इमेल सार्वजनिक बोर्डमा कहिल्यै देखाइँदैन।",
    seeRequests: "लाइभ अनुरोध हेर्नुहोस्",
    whatsappBot: "ह्वाट्सएप बोट",
    registerAnother: "अर्को रक्तदाता दर्ता गर्नुहोस्",
    manageTitle: "पहिले नै दर्ता भइसक्नुभयो?",
    manageBody:
      "दर्ता गरेको मोबाइल नम्बर प्रयोग गरी सूचना रोक्न/सुरु गर्न वा अति जरुरी इमेल सूचना रोज्न सक्नुहुन्छ।",
    pause: "रोक्नुहोस्",
    resume: "सुरु गर्नुहोस्",
    manageEmailToggle: "अति जरुरी अनुरोधका लागि इमेल सूचना",
    manageEmailPlaceholder: "you@example.com",
    manageSaveEmail: "इमेल सूचना सुरक्षित गर्नुहोस्",
    manageEmailOff: "इमेल सूचना बन्द गर्नुहोस्",
    manageEmailSaved:
      "{email} मा अति जरुरी इमेल सूचना सक्रिय गरियो।",
    manageEmailDisabled: "तपाईंको प्रोफाइलका लागि इमेल सूचना बन्द गरियो।",
    manageSaved: "सूचना सुरु भयो — तपाईं उपलब्ध देखिनुभएको छ।",
    managePaused: "सूचना रोकियो — अब सूचना पठाइने छैन।",
    manageError: "अवस्था परिवर्तन गर्न सकिएन।",
    manageNetwork: "नेटवर्क समस्या भयो — फेरि प्रयास गर्नुहोस्।",
  },
  unsubscribe: {
    eyebrow: "रक्तदाता इमेल प्राथमिकता",
    title: "अति जरुरी इमेल सूचना बन्द गर्नुहोस्",
    lead: "यस इमेल ठेगानामा RagatLive को रक्त अनुरोध इमेल रोक्न तल पुष्टि गर्नुहोस्। तपाईंको रक्तदाता विवरण र ह्वाट्सएप सूचना यथावत रहनेछन्।",
    confirmButton: "इमेल सूचना बन्द गर्नुहोस्",
    confirming: "अपडेट हुँदैछ…",
    doneTitle: "इमेल सूचना बन्द भयो",
    doneBody:
      "{email} का लागि अति जरुरी रक्त अनुरोध इमेल रोकिएको छ। आवश्यक परे रक्तदाता पेजबाट जुनसुकै बेला फेरि सुरु गर्न सक्नुहुन्छ।",
    missingToken:
      "यो लिङ्क मान्य छैन वा म्याद सकिएको छ। रक्तदाता पेजमा मोबाइल नम्बर हालेर आफ्नो सूचना प्राथमिकता परिवर्तन गर्न सक्नुहुन्छ।",
    errorGeneric: "इमेल प्राथमिकता अपडेट गर्न सकिएन।",
    backToDonor: "रक्तदाता प्राथमिकता मिलाउनुहोस्",
    backToBoard: "लाइभ बोर्ड हेर्नुहोस्",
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
  toast: {
    fulfilledTitle: "अनुरोध पूरा भएको चिन्ह लगाइयो",
    fulfilledBody:
      "अवस्था FULFILLED मा अपडेट भयो र सम्पर्क नम्बर लुकाइएको छ।",
    donorRegisteredTitle: "रक्तदाताको रूपमा दर्ता भयो",
    donorRegisteredBody:
      "{city}, {district} का लागि {group} रक्तदाता सुरक्षित गरियो। तपाईंको नम्बर गोप्य रहन्छ।",
  },
  requestStatus: {
    mapEyebrow: "जिल्ला स्थान झलक",
    mapTitle: "{district} जिल्लाभित्र अस्पताल क्षेत्र",
    mapBadge: "साङ्केतिक नक्सा",
    mapAreaChip: "सामान्य क्षेत्र · {city}",
    mapDisclaimer:
      "रक्तदातालाई स्थान बुझ्न सजिलो होस् भनी राखिएको साङ्केतिक जिल्ला नक्सा। सही गेट वा वार्डको लागि परिवारलाई फोन गर्नुहोस्।",
    mapAlt:
      "{city}, {district} स्थित {hospital} को सामान्य क्षेत्र देखाउने साङ्केतिक जिल्ला नक्सा",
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
  [/valid email address/i, "मान्य इमेल ठेगाना लेख्नुहोस्।"],
  [/Units must be between/i, "युनिट १ देखि १० बीचमा हुनुपर्छ।"],
  [/Please fix the highlighted fields/i, "चिन्ह लगाइएका विवरण सच्याउनुहोस्।"],
  [/already has 3 active requests/i, "यो नम्बरबाट पहिले नै ३ सक्रिय अनुरोध छन्।"],
  [
    /already posted an active .* request/i,
    "यो नम्बरबाट पहिले नै सक्रिय अनुरोध पोस्ट भइसक्यो। नयाँ पोस्ट गर्नुअघि पहिलेको अनुरोध पूरा वा रद्द गर्नुहोस्।",
  ],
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