import { LanguageCode } from '../types';

export interface PortalTranslations {
  portalTitle: string;
  portalSubtitle: string;
  welcome: string;
  syntheticNote: string;
  languageLabel: string;
  tabs: {
    overview: string;
    intake: string;
    consent: string;
    memories: string;
    reports: string;
    adherence: string;
  };
  upcomingAppointments: string;
  confirmAppointment: string;
  confirmed: string;
  noAppointments: string;
  careInstructionsTitle: string;
  careApprovedBadge: string;
  carePendingBadge: string;
  approvedByLabel: string;
  remindersTitle: string;
  confirmReminder: string;
  reminderConfirmed: string;
  awaitingDoctor: string;
  reminderConsentOff: string;
  voiceIntakeTitle: string;
  voiceIntakeDesc: string;
  voiceCapturing: string;
  voiceReady: string;
  startVoiceSim: string;
  stopVoiceSim: string;
  chiefComplaint: string;
  symptoms: string;
  duration: string;
  feeling: string;
  submitIntake: string;
  intakeHistoryTitle: string;
  noIntakeYet: string;
  consentTitle: string;
  consentDesc: string;
  consentUpdated: string;
  consentOn: string;
  consentOff: string;
  consentItems: {
    recording: string;
    recordingDesc: string;
    summary: string;
    summaryDesc: string;
    reminders: string;
    remindersDesc: string;
    safety: string;
    safetyDesc: string;
  };
  memoriesTitle: string;
  memoriesSearch: string;
  noMemories: string;
  uploadTitle: string;
  uploadDesc: string;
  uploadButton: string;
  uploadDemoSample: string;
  yourDocuments: string;
  adherenceTitle: string;
  adherenceDesc: string;
  markTaken: string;
  takenLabel: string;
  todayProgress: string;
  viewTracker: string;
}

export const PORTAL_I18N: Record<LanguageCode, PortalTranslations> = {
  en: {
    portalTitle: 'Patient Care Portal',
    portalSubtitle: 'Your verified health memories, consents, care plan & reminders',
    welcome: 'Welcome back',
    syntheticNote: 'Demo Mode — Fictional Patient Data',
    languageLabel: 'Interface Language',
    tabs: {
      overview: 'Overview & Care Plan',
      intake: 'Voice Intake',
      consent: 'Consent Controls',
      memories: 'Health Memories',
      reports: 'Upload Reports',
      adherence: 'Medicine Tracker',
    },
    upcomingAppointments: 'Upcoming Appointments',
    confirmAppointment: 'Confirm Attendance',
    confirmed: 'Confirmed',
    noAppointments: 'No upcoming appointments scheduled.',
    careInstructionsTitle: 'Doctor-Approved Care Instructions',
    careApprovedBadge: 'Doctor Approved',
    carePendingBadge: 'Awaiting Doctor Approval',
    approvedByLabel: 'Reviewed by',
    remindersTitle: 'Follow-Up Reminders',
    confirmReminder: 'Confirm Reminder',
    reminderConfirmed: 'Patient Confirmed',
    awaitingDoctor: 'Awaiting Doctor Sign-Off',
    reminderConsentOff: 'Reminder notifications paused — enable in Consent Controls',
    voiceIntakeTitle: 'Voice-Based Pre-Visit Intake (Simulated)',
    voiceIntakeDesc: 'Speak or type your symptoms before meeting your physician. Uses a simulated voice capture—no real microphone required.',
    voiceCapturing: 'Capturing simulated voice snippet...',
    voiceReady: 'Ready for simulated voice capture',
    startVoiceSim: 'Start Simulated Voice Capture',
    stopVoiceSim: 'Stop & Fill Transcript',
    chiefComplaint: 'Chief Complaint',
    symptoms: 'Additional Symptoms',
    duration: 'Duration',
    feeling: 'How are you feeling overall?',
    submitIntake: 'Save Intake to Record',
    intakeHistoryTitle: 'Submitted Intake History',
    noIntakeYet: 'No intake entries submitted yet.',
    consentTitle: 'Granular Consent Management',
    consentDesc: 'You control how TraceCare processes your simulated consultation data. Changes sync immediately with the clinic console and audit logs.',
    consentUpdated: 'Last updated',
    consentOn: 'Enabled',
    consentOff: 'Paused',
    consentItems: {
      recording: 'Consultation Recording & Transcription',
      recordingDesc: 'Required before starting simulated consultation memory recording.',
      summary: 'AI Clinical Summary Synthesis',
      summaryDesc: 'Allows generating cited draft summaries for doctor review only.',
      reminders: 'Follow-Up Reminder Notifications',
      remindersDesc: 'Enables simulated SMS/In-App reminders after doctor approval and your confirmation.',
      safety: 'Cross-Document Medication Safety Check',
      safetyDesc: 'Flags discrepancies across prescriptions and discharge documents for doctor verification.',
    },
    memoriesTitle: 'Searchable Health Memories',
    memoriesSearch: 'Search visits, labs, medications, or notes...',
    noMemories: 'No health memories match your search.',
    uploadTitle: 'Upload Medical Reports',
    uploadDesc: 'Add lab reports, prescriptions, or discharge summaries directly to your chronological record.',
    uploadButton: 'Choose File to Upload',
    uploadDemoSample: 'Add Sample Lab Report (Demo)',
    yourDocuments: 'Your Documents',
    adherenceTitle: 'Daily Medicine Adherence Tracking',
    adherenceDesc: 'Mark each scheduled dose taken today. Updates your doctor’s Health Progress chart live.',
    markTaken: 'Mark Taken',
    takenLabel: 'Taken',
    todayProgress: "Today's Adherence",
    viewTracker: 'Open Medicine Tracker',
  },
  hi: {
    portalTitle: 'रोगी देखभाल पोर्टल',
    portalSubtitle: 'आपकी सत्यापित स्वास्थ्य स्मृतियाँ, सहमतियाँ, देखभाल योजना और रिमाइंडर',
    welcome: 'स्वागत है',
    syntheticNote: 'डेमो मोड — काल्पनिक रोगी डेटा',
    languageLabel: 'इंटरफ़ेस भाषा',
    tabs: {
      overview: 'सारांश और देखभाल योजना',
      intake: 'वॉइस इनटेक',
      consent: 'सहमति नियंत्रण',
      memories: 'स्वास्थ्य स्मृतियाँ',
      reports: 'रिपोर्ट अपलोड',
      adherence: 'दवा ट्रैकर',
    },
    upcomingAppointments: 'आगामी अपॉइंटमेंट',
    confirmAppointment: 'उपस्थिति की पुष्टि करें',
    confirmed: 'पुष्टि हो गई',
    noAppointments: 'कोई आगामी अपॉइंटमेंट निर्धारित नहीं है।',
    careInstructionsTitle: 'डॉक्टर द्वारा स्वीकृत देखभाल निर्देश',
    careApprovedBadge: 'डॉक्टर द्वारा स्वीकृत',
    carePendingBadge: 'डॉक्टर की मंजूरी प्रतीक्षित',
    approvedByLabel: 'समीक्षाकर्ता',
    remindersTitle: 'फॉलो-अप रिमाइंडर',
    confirmReminder: 'रिमाइंडर की पुष्टि करें',
    reminderConfirmed: 'रोगी द्वारा पुष्ट',
    awaitingDoctor: 'डॉक्टर की मंजूरी बाकी',
    reminderConsentOff: 'रिमाइंडर सूचनाएँ रोकी गई हैं — सहमति नियंत्रण में सक्षम करें',
    voiceIntakeTitle: 'वॉइस-आधारित प्री-विज़िट इनटेक (सिम्युलेटेड)',
    voiceIntakeDesc: 'डॉक्टर से मिलने से पहले अपने लक्षण बोलें या लिखें। यह सिम्युलेटेड वॉइस कैप्चर है—वास्तविक माइक्रोफ़ोन की आवश्यकता नहीं है।',
    voiceCapturing: 'सिम्युलेटेड वॉइस कैप्चर चालू है...',
    voiceReady: 'सिम्युलेटेड वॉइस कैप्चर के लिए तैयार',
    startVoiceSim: 'सिम्युलेटेड वॉइस रिकॉर्डिंग शुरू करें',
    stopVoiceSim: 'रोकें और विवरण भरें',
    chiefComplaint: 'मुख्य शिकायत',
    symptoms: 'अतिरिक्त लक्षण',
    duration: 'अवधि',
    feeling: 'आप कुल मिलाकर कैसा महसूस कर रहे हैं?',
    submitIntake: 'इनटेक रिकॉर्ड में सहेजें',
    intakeHistoryTitle: 'प्रस्तुत इनटेक इतिहास',
    noIntakeYet: 'अभी तक कोई इनटेक दर्ज नहीं किया गया है।',
    consentTitle: 'सहमति प्रबंधन',
    consentDesc: 'आप नियंत्रित करते हैं कि TraceCare आपके सिम्युलेटेड परामर्श डेटा का उपयोग कैसे करता है। बदलाव तुरंत ऑडिट लॉग में सिंक होते हैं।',
    consentUpdated: 'अंतिम अद्यतन',
    consentOn: 'सक्रिय',
    consentOff: 'रोका गया',
    consentItems: {
      recording: 'परामर्श रिकॉर्डिंग और ट्रांसक्रिप्शन',
      recordingDesc: 'सिम्युलेटेड परामर्श मेमोरी रिकॉर्डिंग शुरू करने से पहले आवश्यक।',
      summary: 'AI क्लिनिकल सारांश निर्माण',
      summaryDesc: 'केवल डॉक्टर की समीक्षा हेतु स्रोत-युक्त ड्राफ्ट सारांश बनाने की अनुमति देता है।',
      reminders: 'फॉलो-अप रिमाइंडर सूचनाएँ',
      remindersDesc: 'डॉक्टर की मंजूरी और आपकी पुष्टि के बाद सिम्युलेटेड रिमाइंडर सक्षम करता है।',
      safety: 'क्रॉस-डॉक्यूमेंट दवा सुरक्षा जांच',
      safetyDesc: 'डॉक्टर के सत्यापन हेतु दस्तावेज़ों में दवा के अंतर को चिह्नित करता है।',
    },
    memoriesTitle: 'खोजने योग्य स्वास्थ्य स्मृतियाँ',
    memoriesSearch: 'विज़िट, लैब, दवाइयाँ या नोट्स खोजें...',
    noMemories: 'आपकी खोज से मेल खाने वाली कोई स्वास्थ्य स्मृति नहीं मिली।',
    uploadTitle: 'मेडिकल रिपोर्ट अपलोड करें',
    uploadDesc: 'लैब रिपोर्ट, प्रिस्क्रिप्शन या डिस्चार्ज समरी सीधे अपनी स्वास्थ्य समयरेखा में जोड़ें।',
    uploadButton: 'अपलोड करने हेतु फ़ाइल चुनें',
    uploadDemoSample: 'सैंपल लैब रिपोर्ट जोड़ें (डेमो)',
    yourDocuments: 'आपके दस्तावेज़',
    adherenceTitle: 'दैनिक दवा पालन ट्रैकिंग',
    adherenceDesc: 'आज ली गई प्रत्येक खुराक को चिह्नित करें। यह डॉक्टर के हेल्थ प्रोग्रेस चार्ट को तुरंत अपडेट करता है।',
    markTaken: 'ली गई चिह्नित करें',
    takenLabel: 'ली गई',
    todayProgress: 'आज का पालन',
    viewTracker: 'दवा ट्रैकर खोलें',
  },
  mr: {
    portalTitle: 'रुग्ण काळजी पोर्टल',
    portalSubtitle: 'तुमच्या सत्यापित आरोग्य स्मृती, संमती, काळजी योजना आणि रिमाइंडर्स',
    welcome: 'स्वागत आहे',
    syntheticNote: 'डेमो मोड — काल्पनिक रुग्ण डेटा',
    languageLabel: 'इंटरफेस भाषा',
    tabs: {
      overview: 'सारांश व काळजी योजना',
      intake: 'व्हॉइस इनटेक',
      consent: 'संमती नियंत्रण',
      memories: 'आरोग्य स्मृती',
      reports: 'रिपोर्ट अपलोड',
      adherence: 'औषध ट्रॅकर',
    },
    upcomingAppointments: 'आगामी भेटी',
    confirmAppointment: 'उपस्थिती निश्चित करा',
    confirmed: 'निश्चित झाले',
    noAppointments: 'सध्या कोणतीही आगामी भेट नियोजित नाही.',
    careInstructionsTitle: 'डॉक्टरांनी मंजूर केलेल्या काळजी सूचना',
    careApprovedBadge: 'डॉक्टर मंजूर',
    carePendingBadge: 'डॉक्टरांची मंजुरी प्रतीक्षित',
    approvedByLabel: 'पुनरावलोकन',
    remindersTitle: 'फॉलो-अप रिमाइंडर्स',
    confirmReminder: 'रिमाइंडर निश्चित करा',
    reminderConfirmed: 'रुग्णाकडून पुष्टी',
    awaitingDoctor: 'डॉक्टरांची मंजुरी बाकी',
    reminderConsentOff: 'रिमाइंडर सूचना बंद आहेत — संमती नियंत्रणमध्ये सुरू करा',
    voiceIntakeTitle: 'व्हॉइस-आधारित पूर्व-तपासणी नोंद (सिम्युलेटेड)',
    voiceIntakeDesc: 'डॉक्टरांना भेटण्यापूर्वी तुमची लक्षणे बोला किंवा लिहा. हे सिम्युलेटेड व्हॉइस कॅप्चर आहे—प्रत्यक्ष मायक्रोफोनची गरज नाही.',
    voiceCapturing: 'सिम्युलेटेड व्हॉइस कॅप्चर सुरू आहे...',
    voiceReady: 'सिम्युलेटेड व्हॉइस कॅप्चरसाठी तयार',
    startVoiceSim: 'सिम्युलेटेड व्हॉइस कॅप्चर सुरू करा',
    stopVoiceSim: 'थांबवा व तपशील भरा',
    chiefComplaint: 'मुख्य तक्रार',
    symptoms: 'इतर लक्षणे',
    duration: 'कालावधी',
    feeling: 'तुम्हाला एकूण कसे वाटत आहे?',
    submitIntake: 'नोंद रेकॉर्डमध्ये जतन करा',
    intakeHistoryTitle: 'सादर केलेला इनटेक इतिहास',
    noIntakeYet: 'अद्याप कोणतीही इनटेक नोंद नाही.',
    consentTitle: 'तपशीलवार संमती व्यवस्थापन',
    consentDesc: 'TraceCare तुमचा सिम्युलेटेड सल्लामसलत डेटा कसा वापरतो यावर तुमचे नियंत्रण आहे. बदल लगेच ऑडिट लॉगमध्ये नोंदवले जातात.',
    consentUpdated: 'अंतिम अद्यतन',
    consentOn: 'सक्रिय',
    consentOff: 'बंद',
    consentItems: {
      recording: 'सल्लामसलत रेकॉर्डिंग व ट्रान्सक्रिप्शन',
      recordingDesc: 'सिम्युलेटेड सल्लामसलत मेमरी रेकॉर्डिंग सुरू करण्यापूर्वी आवश्यक.',
      summary: 'AI क्लिनिकल सारांश निर्मिती',
      summaryDesc: 'फक्त डॉक्टरांच्या पुनरावलोकनासाठी पुराव्यासह मसुदा सारांश तयार करण्यास परवानगी देते.',
      reminders: 'फॉलो-अप रिमाइंडर सूचना',
      remindersDesc: 'डॉक्टरांची मंजुरी व तुमच्या पुष्टीनंतर सिम्युलेटेड रिमाइंडर्स सक्षम करते.',
      safety: 'कागदपत्रांमधील औषध सुरक्षा तपासणी',
      safetyDesc: 'डॉक्टरांच्या पडताळणीसाठी प्रिस्क्रिप्शन आणि डिस्चार्ज पेपरमधील फरक दर्शवते.',
    },
    memoriesTitle: 'शोधण्यायोग्य आरोग्य स्मृती',
    memoriesSearch: 'भेटी, लॅब, औषधे किंवा नोट्स शोधा...',
    noMemories: 'तुमच्या शोधाशी जुळणाऱ्या आरोग्य स्मृती सापडल्या नाहीत.',
    uploadTitle: 'वैद्यकीय अहवाल अपलोड करा',
    uploadDesc: 'लॅब अहवाल, प्रिस्क्रिप्शन किंवा डिस्चार्ज समरी थेट तुमच्या आरोग्य टाइमलाइनमध्ये जोडा.',
    uploadButton: 'अपलोड करण्यासाठी फाइल निवडा',
    uploadDemoSample: 'नमुना लॅब अहवाल जोडा (डेमो)',
    yourDocuments: 'तुमची कागदपत्रे',
    adherenceTitle: 'दैनिक औषध पालन ट्रॅकिंग',
    adherenceDesc: 'आज घेतलेला प्रत्येक डोस चिन्हांकित करा. यामुळे डॉक्टरांचा हेल्थ प्रोग्रेस चार्ट लगेच अपडेट होतो.',
    markTaken: 'घेतले म्हणून चिन्हांकित करा',
    takenLabel: 'घेतले',
    todayProgress: 'आजचे पालन',
    viewTracker: 'औषध ट्रॅकर उघडा',
  },
};
