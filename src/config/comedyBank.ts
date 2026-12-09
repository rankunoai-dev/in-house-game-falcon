import { LanguageMode } from '../types/game';

/**
 * All in-game dialogue. Office-safe only: jokes are about meetings, deadlines,
 * emails and appraisals — never about anyone's body, religion, ethnicity,
 * gender, disability or other personal characteristics.
 */
export interface DialogueSet {
  intro: [string, string][];
  hit: string[];
  headHit: string[];
  miss: string[];
  missStreak: string[];
  combo: string[];
  dodge: string[];
  idle: string[];
  argument: [string, string][];
  interference: [string, string];
  deadline: string;
  golden: string;
  lastThrow: string;
  stickyPhrases: string[];
  paperTasks: string[];
}

export const FALCON_DIALOGUES: Record<LanguageMode, DialogueSet> = {
  hinglish: {
    intro: [
      ['Falconrise mein aapka swagat hai!', 'TOMATOES READY HAI!!'],
      ['Pull back, aim, release. Simple.', 'Aur zor se!! ZOR SE!!'],
    ],
    hit: [
      'Monday meeting ka badla!',
      'Boss, kya timing hai!',
      'HR approved? Probably not!',
      'Deadline se bhi tez!',
      'One more tomato, please!',
      'Seedha appraisal pe!',
    ],
    headHit: ['Ye toh personal ho gaya!', 'Bullseye! Calendar invite accepted!', 'Arre, face reveal ho gaya!'],
    miss: [
      'Arre bhai, aim toh kar!',
      'WiFi lag tha kya?',
      'Client ke upar se nikal gaya!',
      'Target ne PTO le liya!',
      'Close! Bas thoda sa aur!',
    ],
    missStreak: ['Teen baar? Ye toh KPI miss hai!', 'Aim ka bhi ek follow-up bhejun?'],
    combo: ['Falconrise mein aapka swagat hai!', 'Aag laga di, boss!', 'Manager bhi taali bajayega!'],
    dodge: ['Bhai ne Matrix dekh li!', 'Friday 5 PM wala reflex!', 'Missed by 2 pixels!'],
    idle: ['Chalo, Monday ka gussa nikalo!', 'Targets are sweating already...', 'Pull back aur fire!'],
    argument: [
      ['Pure skill. Trajectory dekhi?', 'Lucky shot tha, bhai!'],
      ['Next one pakka lagega.', 'Bet? Ek samosa?'],
      ['Ye champion hai.', 'Ye intern hai!'],
    ],
    interference: ['OOPS. Wing slip ho gaya.', 'Bhai tune ye kya kiya?!'],
    deadline: 'DEADLINE MODE! Last 3 throws!',
    golden: 'GOLDEN TOMATO UNLOCKED!',
    lastThrow: 'Last throw. No pressure. (Full pressure.)',
    stickyPhrases: ['ASAP', 'FOLLOW UP', 'QUICK CALL', 'URGENT', 'PLEASE CHECK', 'EOD?'],
    paperTasks: ['TASK: Update the deck (v47)', 'TASK: Quick sync at 6:58 PM', 'TASK: Reply-all to everyone'],
  },
  english: {
    intro: [
      ['Welcome to Falconrise.', 'TOMATOES ARE READY!!'],
      ['Pull back, aim, release.', 'HARDER!! HARDER!!'],
    ],
    hit: [
      'As per my last email: SPLAT!',
      'Your stress has left the chat!',
      'Meeting could have been a tomato!',
      'Target successfully notified!',
      'Deadline extension denied!',
    ],
    headHit: ['Emotional damage: cartoon edition!', 'Bullseye! Calendar invite accepted!'],
    miss: ['Out of office! Try again!', 'That went straight to spam!', 'So close, yet so Monday!'],
    missStreak: ['Three misses. Shall we circle back?', 'Let us take this offline.'],
    combo: ['Work-life balance restored!', 'Monday has been defeated!', 'Certified Stress Buster!'],
    dodge: ['Dodged like a 4:59 PM invite!', 'Matrix mode activated!'],
    idle: ['Drag back to launch!', 'Pick your stress-busting prop!'],
    argument: [
      ['Pure skill!', 'Pure luck!'],
      ['They will hit the next one.', 'Want to bet lunch on it?'],
    ],
    interference: ['Oops. Butterfingers. Butterwings.', 'You had ONE job!'],
    deadline: 'DEADLINE MODE! Final 3 throws!',
    golden: 'GOLDEN TOMATO UNLOCKED!',
    lastThrow: 'Final throw. No pressure.',
    stickyPhrases: ['ASAP', 'FOLLOW UP', 'QUICK CALL', 'URGENT', 'PLEASE CHECK'],
    paperTasks: ['TASK: Update the deck (v47)', 'TASK: Quick sync at 6:58 PM', 'TASK: Reply-all to everyone'],
  },
  hindi: {
    intro: [
      ['फाल्कनराइज़ में आपका स्वागत है!', 'टमाटर तैयार हैं!!'],
      ['खींचो, निशाना लगाओ, छोड़ो।', 'और ज़ोर से!!'],
    ],
    hit: ['सोमवार की मीटिंग का बदला!', 'क्या निशाना लगाया है बॉस!', 'डेडलाइन से भी तेज़!'],
    headHit: ['ये तो सीधा निशाने पर!', 'बुल्सआई!'],
    miss: ['अरे भाई, निशाना तो लगाओ!', 'टारगेट छुट्टी पर चला गया!', 'बस थोड़ा सा चूक गए!'],
    missStreak: ['तीन बार चूके? कोई बात नहीं!'],
    combo: ['फाल्कनराइज़ में आपका स्वागत है!', 'कमाल कर दिया गुरु!'],
    dodge: ['भाई ने मैट्रिक्स देख ली!', 'बाल-बाल बच गया!'],
    idle: ['खींचो और मारो!', 'आज सारा तनाव ख़त्म!'],
    argument: [['देखा मेरा कमाल?', 'तुक्का था भाई!']],
    interference: ['ओह! पंख फिसल गया।', 'ये तूने क्या किया?!'],
    deadline: 'डेडलाइन मोड! आख़िरी 3 थ्रो!',
    golden: 'गोल्डन टमाटर अनलॉक!',
    lastThrow: 'आख़िरी थ्रो। कोई दबाव नहीं।',
    stickyPhrases: ['तुरंत', 'फॉलो अप', 'जल्दी कॉल', 'ज़रूरी', 'चेक करें'],
    paperTasks: ['काम: डेक अपडेट करो (v47)', 'काम: 6:58 PM पर क्विक कॉल'],
  },
};

export const TARGET_TAUNTS: Record<LanguageMode, string[]> = {
  hinglish: [
    'Is that your best shot?',
    'Client feedback was faster!',
    'Arre, concentration!',
    'Better luck next appraisal!',
    'Main toh bach gaya!',
  ],
  english: ['Is that your best shot?', 'Client feedback was faster!', 'Nice try. Needs a follow-up.', 'I am on Do Not Disturb!'],
  hindi: ['बस इतना ही दम है?', 'मैं तो बच गया!', 'अगले अप्रेज़ल में आना!'],
};

export const OFFICE_CAPTIONS = [
  'JUST ONE QUICK CALL.',
  'AS PER MY LAST EMAIL...',
  'FOLLOW-UP NUMBER 47.',
  'YOUR STRESS HAS LEFT THE CHAT.',
  'MONDAY HAS BEEN DEFEATED.',
  'URGENT TASK SUCCESSFULLY DEFLECTED.',
  'MEETING COULD HAVE BEEN AN EMAIL.',
  'TARGET SUCCESSFULLY NOTIFIED.',
  'DEADLINE EXTENSION DENIED.',
  'EMOTIONAL DAMAGE: CARTOON EDITION.',
  'WORK-LIFE BALANCE RESTORED.',
];

/** Contextual captions: chosen by what just happened, not at random from one big list. */
export const CONTEXT_CAPTIONS = {
  miss: ['FOLLOW-UP NUMBER 47.', 'JUST ONE QUICK CALL.', 'AS PER MY LAST EMAIL...'],
  short: ['MEETING COULD HAVE BEEN AN EMAIL.', 'THAT ONE NEEDS A FOLLOW-UP.'],
  over: ['THAT WENT STRAIGHT TO SPAM.', 'OUT OF OFFICE. OUT OF THE PARK.'],
  blocked: ['BLOCKED BY THE COUNTER. CLASSIC MIDDLE MANAGEMENT.'],
  dodge: ['URGENT TASK SUCCESSFULLY DEFLECTED.'],
  combo: ['MONDAY HAS BEEN DEFEATED.', 'WORK-LIFE BALANCE RESTORED.'],
  head: ['EMOTIONAL DAMAGE: CARTOON EDITION.', 'TARGET SUCCESSFULLY NOTIFIED.'],
  stressZero: ['YOUR STRESS HAS LEFT THE CHAT.'],
};

export const MEETING_ALERT = {
  title: 'MEETING ALERT',
  body: '"Quick sync" in 1 min (est. 2 hrs)',
  targetLine: 'MEETING IN 1 MIN?! HIDE!',
};

export function pick<T>(arr: readonly T[], rng: () => number = Math.random): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}
