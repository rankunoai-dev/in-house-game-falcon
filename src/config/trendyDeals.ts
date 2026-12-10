/**
 * ============================================================================
 *  TRENDY DEALS: each person's catchphrase when they get hit.
 *  Edit freely. This file is plain data and has no game logic in it.
 *
 *  - `name`  is shown exactly as written.
 *  - `lines` are the comments that pop up when that person is hit. Add as many
 *    as you like: one is picked at random on each hit.
 *  - `characterId` links an entry to one of the five default targets
 *    (saurav, prakhar, paramdeep, rajat, anubhav). Leave it out for everyone
 *    else: they get a cartoon look generated automatically.
 *  - `look` (optional) overrides the generated cartoon look.
 *  - `facePhoto` (optional) shows their photo as the face, in the list and in the game.
 *
 *  Keep everything office-safe, and check that the people named are happy to
 *  be in the game.
 * ============================================================================
 */
import type { HairStyle } from '../types/game';

export interface TrendyDeal {
  name: string;
  lines: string[];
  characterId?: 'saurav' | 'prakhar' | 'paramdeep' | 'rajat' | 'anubhav';
  /** Optional round face photo in public/faces/ (only with the person's OK). */
  facePhoto?: string;
  look?: {
    outfit?: 'jacket' | 'hoodie';
    jacketColor?: string;
    skinTone?: string;
    hairColor?: string;
    hairStyle?: HairStyle;
  };
}

export const TRENDY_DEALS: TrendyDeal[] = [
  // ---- The five defaults -----------------------------------------------------
  { characterId: 'saurav', name: 'Saurav', lines: ['Miracle Miracle'] },
  { characterId: 'prakhar', name: 'Prakhar', lines: ['Chal Foose Ball Ka nasha Krk aate hai'] },
  { characterId: 'paramdeep', name: 'Paramdeep', lines: ['Balle Balle'] },
  { characterId: 'rajat', name: 'Rajat', lines: ["I'll eat your job"] },
  { characterId: 'anubhav', name: 'Gandhi', lines: ['Aaram haram hai'] },

  // ---- Everyone else -----------------------------------------------------------
  { name: 'Prithviraj', lines: ['Tu March mein Mil'], facePhoto: 'faces/prithviraj.png' },
  { name: 'Gaurav Doshi', lines: ['Andha Paisa hai apne paas'] },
  { name: 'Naeem Gari', lines: ['You can find me on CLAUDE'] },
  { name: 'Parth', lines: ['Tu mil Bahar'] },
  { name: 'Prashant', lines: ['SemRush ka credit khatm ho gya'], facePhoto: 'faces/prashant.png' },
  { name: 'Abdul', lines: ['YE DHAI KILO KA HAATH DEKHA HAI'] },
  { name: 'Anurag Joshi', lines: ['Chale Sutta Pine'], facePhoto: 'faces/anurag-joshi.png' },
  { name: 'Sayali', lines: ['It was Nice having you at RU BYE BYE'] },
  { name: 'Meenal', lines: ['It was Nice having you at RU BYE BYE'] },
  { name: 'Renuka', lines: ['Baigan ki baataan nakko karo'] },
  { name: 'Pinaka', lines: ['Ye LCG ne Paka Rakha hai'] },
  { name: 'Chatan', lines: ['Aaj Blue hai paani paani'] },
  { name: 'Anubhav Aggarwal', lines: ['Ye Prakhar Kahan hai'], facePhoto: 'faces/anubhav-aggarwal.png' },
  { name: 'Vinod Ji', lines: ['Vaah Modiji Vaah'] },
  { name: 'Rutuj', lines: ['Meenamma Tumne shi nhi kiya mere saath'] },
  { name: 'Bharati', lines: ['JoJo Khush hua'] },
  { name: 'Alok', lines: ['Aaj Mera Vrat hai'] },
  { name: 'Harket', lines: ['Rukk tekko Viral krta Hun'], facePhoto: 'faces/harket.png' },
  { name: 'Animesh', lines: ['Meowww....aage smjh jaao'], facePhoto: 'faces/animesh.png' },
];

/** Shown when a customer presses EXIT. */
export const EXIT_SCREEN = {
  headline: 'Jaao Khud ki bhi Marketing Kr lo Hmaara to ho gya',
};

/** Added to the disclaimers (How to Play and the title screen). */
export const DISCLAIMER_EXTRA = 'Ye Copy nhi ho paayega try mat krna';

/** Disclaimer at the bottom of the Exit screen. */
export const EXIT_DISCLAIMER = 'Ab Copy kr skte ho toh kr lo';
