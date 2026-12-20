import { TranscriptLine } from '../types';

export const SIMULATED_CONSULTATION_TRANSCRIPT: TranscriptLine[] = [
  {
    id: 'tr-1',
    timestamp: '00:12',
    speaker: 'Doctor',
    speakerName: 'Dr. Ananya Deshmukh',
    text: {
      en: 'Good morning, Mr. Mehta. Before we begin, thank you for confirming your consent to use our simulated consultation memory assistant. How have you been feeling since your October visit and the urgent care visit in November?',
      hi: 'सुप्रभात श्री मेहता। शुरू करने से पहले, हमारे सिम्युलेटेड परामर्श मेमोरी सहायक के उपयोग की सहमति देने के लिए धन्यवाद। अक्टूबर की जांच और नवंबर की आपातकालीन विजिट के बाद आप कैसा महसूस कर रहे हैं?',
      mr: 'शुभ सकाळ श्री मेहता. सुरुवात करण्यापूर्वी, आमच्या सिम्युलेटेड सल्लामसलत मेमरी सहाय्यकाच्या वापरासाठी संमती दिल्याबद्दल धन्यवाद. ऑक्टोबरच्या तपासणी आणि नोव्हेंबरच्या तातडीच्या भेटीनंतर तुम्हाला कसे वाटत आहे?',
    },
    tag: 'Symptom',
  },
  {
    id: 'tr-2',
    timestamp: '00:42',
    speaker: 'Patient',
    speakerName: 'Aarav Mehta',
    text: {
      en: 'Overall much better than early November, Doctor. I had mild dizziness and dry mouth when I was dehydrated last month, so City Care gave me IV fluids. This week I notice occasional morning fatigue and mild tingling in my toes at night.',
      hi: 'कुल मिलाकर नवंबर की शुरुआत से काफी बेहतर हूँ, डॉक्टर। पिछले महीने डिहाइड्रेशन के दौरान मुझे हल्के चक्कर और मुँह सूखने की शिकायत थी, इसलिए सिटी केयर में IV फ्लूइड दिए गए। इस हफ्ते सुबह हल्की थकान और रात में पैर की उंगलियों में हल्की झुनझुनी महसूस होती है।',
      mr: 'एकूणच नोव्हेंबरच्या सुरुवातीपेक्षा बरे वाटत आहे, डॉक्टर. गेल्या महिन्यात डिहायड्रेशनमुळे हलकी चक्कर आणि तोंड कोरडे पडत होते, म्हणून सिटी केअरमध्ये IV फ्लुइड दिले होते. या आठवड्यात सकाळी थोडा थकवा आणि रात्री पायाच्या बोटांमध्ये सौम्य मुंग्या येतात.',
    },
    tag: 'Symptom',
    bookmarked: true,
  },
  {
    id: 'tr-3',
    timestamp: '01:18',
    speaker: 'Doctor',
    speakerName: 'Dr. Ananya Deshmukh',
    text: {
      en: 'Thank you for sharing the tingling — we will note that for a closer foot exam. Can you walk me through which diabetes tablets you are currently taking at home?',
      hi: 'झुनझुनी के बारे में बताने के लिए धन्यवाद — हम पैर की विस्तृत जांच के लिए इसे नोट करेंगे। क्या आप बता सकते हैं कि आप अभी घर पर मधुमेह की कौन सी गोलियाँ ले रहे हैं?',
      mr: 'मुंग्यांबद्दल सांगितल्याबद्दल धन्यवाद — आपण पायांच्या सविस्तर तपासणीसाठी त्याची नोंद करू. तुम्ही सध्या घरी मधुमेहाच्या कोणत्या गोळ्या घेत आहात ते सांगू शकाल का?',
    },
    tag: 'Medication',
  },
  {
    id: 'tr-4',
    timestamp: '01:49',
    speaker: 'Patient',
    speakerName: 'Aarav Mehta',
    text: {
      en: 'After my City Care discharge, my wife noticed the discharge paper listed Metformin 1000 mg twice daily. Wait — my old clinic prescription from October says 500 mg twice daily, so I got confused and continued taking 500 mg twice daily until today.',
      hi: 'सिटी केयर से डिस्चार्ज के बाद मेरी पत्नी ने देखा कि डिस्चार्ज पेपर में मेटफॉर्मिन 1000 मिलीग्राम दिन में दो बार लिखा है। लेकिन अक्टूबर के पुराने क्लिनिक प्रिस्क्रिप्शन में 500 मिलीग्राम दिन में दो बार था, इसलिए मैं भ्रमित हो गया और आज तक 500 मिलीग्राम दिन में दो बार ही लेता रहा।',
      mr: 'सिटी केअरच्या डिस्चार्जनंतर माझ्या पत्नीने पाहिले की डिस्चार्ज पेपरवर मेटफॉर्मिन 1000 मिग्रॅ दिवसातून दोनदा लिहिले आहे. पण ऑक्टोबरच्या जुन्या क्लिनिक प्रिस्क्रिप्शनमध्ये 500 मिग्रॅ दिवसातून दोनदा होते, त्यामुळे माझा गोंधळ झाला आणि मी आजपर्यंत 500 मिग्रॅ दिवसातून दोनदाच घेत राहिलो.',
    },
    tag: 'Safety',
    bookmarked: true,
  },
  {
    id: 'tr-5',
    timestamp: '02:15',
    speaker: 'Doctor',
    speakerName: 'Dr. Ananya Deshmukh',
    text: {
      en: 'That is a very important catch. Our system also flagged that exact discrepancy between your October prescription and November discharge summary. I will review both documents directly before making any medication decision. Have you had any stomach upset or missed doses of Telmisartan or Atorvastatin?',
      hi: 'यह बहुत महत्वपूर्ण बात है। हमारे सिस्टम ने भी अक्टूबर के प्रिस्क्रिप्शन और नवंबर की डिस्चार्ज समरी के बीच ठीक यही अंतर चिह्नित किया है। दवा पर कोई भी निर्णय लेने से पहले मैं दोनों दस्तावेज़ों की सीधे समीक्षा करूँगी। क्या आपको पेट खराब होने की समस्या हुई या टेल्मिसार्टन या एटोरवास्टेटिन की कोई खुराक छूटी?',
      mr: 'ही अत्यंत महत्त्वाची बाब आहे. आमच्या सिस्टीमनेही ऑक्टोबरचे प्रिस्क्रिप्शन आणि नोव्हेंबरच्या डिस्चार्ज समरीमधील नेमका हाच फरक दर्शवला आहे. औषधाबद्दल कोणताही निर्णय घेण्यापूर्वी मी दोन्ही कागदपत्रे स्वतः तपासेन. तुम्हाला पोटाचा त्रास झाला का किंवा टेल्मिसार्टन किंवा अ‍ॅटोर्वास्टॅटिनचा डोस चुकला का?',
    },
    tag: 'Safety',
    bookmarked: true,
  },
  {
    id: 'tr-6',
    timestamp: '02:51',
    speaker: 'Patient',
    speakerName: 'Aarav Mehta',
    text: {
      en: 'No stomach upset at all. I took Telmisartan 40 mg every morning without missing, and Atorvastatin 10 mg at night — maybe missed one night while travelling last week. Also, just to re-confirm, I remain allergic to Penicillin and Sulfa drugs.',
      hi: 'पेट खराब बिल्कुल नहीं हुआ। मैंने हर सुबह बिना चूके टेल्मिसार्टन 40 मिलीग्राम ली, और रात में एटोरवास्टेटिन 10 मिलीग्राम — शायद पिछले हफ्ते यात्रा के दौरान एक रात छूट गई। साथ ही, दोबारा पुष्टि के लिए, मुझे पेनिसिलिन और सल्फा दवाओं से एलर्जी है।',
      mr: 'पोटाचा अजिबात त्रास नाही. मी दररोज सकाळी न चुकता टेल्मिसार्टन 40 मिग्रॅ घेतले आणि रात्री अ‍ॅटोर्वास्टॅटिन 10 मिग्रॅ — कदाचित गेल्या आठवड्यात प्रवासात एक रात्र चुकली असेल. तसेच पुन्हा खात्रीसाठी, मला पेनिसिलिन आणि सल्फा औषधांची अ‍ॅलर्जी आहे.',
    },
    tag: 'Allergy',
  },
  {
    id: 'tr-7',
    timestamp: '03:24',
    speaker: 'Doctor',
    speakerName: 'Dr. Ananya Deshmukh',
    text: {
      en: 'Good, your December 2nd HbA1c improved from 8.1% down to 7.4%, and blood pressure today is 134 over 84 mmHg. We will verify the Metformin entry, check monofilament sensation in your feet, order a follow-up urine microalbumin and repeat HbA1c in 3 months, and continue 30-minute daily walks.',
      hi: 'अच्छा, आपकी 2 दिसंबर की HbA1c 8.1% से सुधरकर 7.4% हो गई है, और आज रक्तचाप 134/84 mmHg है। हम मेटफॉर्मिन की प्रविष्टि सत्यापित करेंगे, पैरों की सेंसेशन जांच करेंगे, फॉलो-अप यूरिन माइक्रोएल्ब्यूमिन और 3 महीने में दोबारा HbA1c का आदेश देंगे, और रोज 30 मिनट टहलना जारी रखें।',
      mr: 'छान, तुमची 2 डिसेंबरची HbA1c 8.1% वरून सुधारून 7.4% झाली आहे, आणि आज रक्तदाब 134/84 mmHg आहे. आपण मेटफॉर्मिनच्या नोंदीची पडताळणी करू, पायांची संवेदनशीलता तपासू, फॉलो-अप युरिन मायक्रोअल्ब्युमिन आणि 3 महिन्यांनी पुन्हा HbA1c तपासणी सांगू, आणि दररोज 30 मिनिटे चालणे सुरू ठेवा.',
    },
    tag: 'Plan',
  },
  {
    id: 'tr-8',
    timestamp: '03:58',
    speaker: 'Patient',
    speakerName: 'Aarav Mehta',
    text: {
      en: 'Sounds very clear, Doctor. Please send the reminders to my portal once you approve the plan so my family can keep track of the lab test and next visit.',
      hi: 'बिल्कुल स्पष्ट है, डॉक्टर। योजना को मंजूरी देने के बाद कृपया मेरे पोर्टल पर रिमाइंडर भेज दें ताकि मेरा परिवार लैब टेस्ट और अगली विजिट पर ध्यान रख सके।',
      mr: 'अगदी स्पष्ट आहे, डॉक्टर. तुम्ही योजनेला मंजुरी दिल्यावर कृपया माझ्या पोर्टलवर रिमाइंडर पाठवा जेणेकरून माझे कुटुंब लॅब टेस्ट आणि पुढच्या भेटीची नोंद ठेवू शकेल.',
    },
    tag: 'Plan',
  },
];
