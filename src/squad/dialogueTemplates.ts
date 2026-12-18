import type {
  EmotionCategory,
  LanguageVibe,
  PatternTrigger,
  SquadVibe,
} from '@/types';

export interface DialogueTemplate {
  id: string;
  vibe: Exclude<SquadVibe, 'silent_presence'>;
  language: LanguageVibe;
  emotion?: EmotionCategory;
  sceneTag?: string;
  pattern?: PatternTrigger;
  text: string;
}

export const DIALOGUE_TEMPLATES: DialogueTemplate[] = [
  // === HYPE SQUAD (Soft English) ===
  {
    id: 'hs-en-01',
    vibe: 'hype_squad',
    language: 'soft_english',
    emotion: 'excited_proud',
    text: 'Look at you showing up today. Genuinely proud of this moment.',
  },
  {
    id: 'hs-en-02',
    vibe: 'hype_squad',
    language: 'soft_english',
    emotion: 'excited_proud',
    text: 'Tiny wins count as big wins in this notebook.',
  },
  {
    id: 'hs-en-03',
    vibe: 'hype_squad',
    language: 'soft_english',
    emotion: 'peaceful',
    text: 'Such calm, main-character energy right here.',
  },
  {
    id: 'hs-en-04',
    vibe: 'hype_squad',
    language: 'soft_english',
    sceneTag: 'coffee',
    text: 'Top-tier beverage choice. Fueling up like a pro.',
  },
  {
    id: 'hs-en-05',
    vibe: 'hype_squad',
    language: 'soft_english',
    sceneTag: 'food',
    text: 'That looks genuinely delicious. You deserve a good meal.',
  },
  {
    id: 'hs-en-06',
    vibe: 'hype_squad',
    language: 'soft_english',
    sceneTag: 'selfie',
    text: 'Wait, the vibe in this frame is effortless. Love seeing you here.',
  },
  {
    id: 'hs-en-07',
    vibe: 'hype_squad',
    language: 'soft_english',
    sceneTag: 'desk',
    text: 'Locked in and getting things done. Cheering from the margins.',
  },
  {
    id: 'hs-en-08',
    vibe: 'hype_squad',
    language: 'soft_english',
    text: 'Love that you saved this little snapshot of today.',
  },
  {
    id: 'hs-en-09',
    vibe: 'hype_squad',
    language: 'soft_english',
    text: 'Adding this page straight to the hall of fame.',
  },
  {
    id: 'hs-en-10',
    vibe: 'hype_squad',
    language: 'soft_english',
    pattern: 'topic_era',
    text: 'Officially your {topic} era and honestly we fully support it.',
  },
  {
    id: 'hs-en-11',
    vibe: 'hype_squad',
    language: 'soft_english',
    pattern: 'welcome_back',
    text: 'Missed seeing your pages! So glad you popped back in today.',
  },

  // === HYPE SQUAD (Taglish) ===
  {
    id: 'hs-tg-01',
    vibe: 'hype_squad',
    language: 'taglish',
    emotion: 'excited_proud',
    text: 'Dasurv!! Ang galing mo today, proud kami sa small win na yan.',
  },
  {
    id: 'hs-tg-02',
    vibe: 'hype_squad',
    language: 'taglish',
    sceneTag: 'coffee',
    text: "Kape muna! Deserve mo 'yan after everything today.",
  },
  {
    id: 'hs-tg-03',
    vibe: 'hype_squad',
    language: 'taglish',
    sceneTag: 'food',
    text: 'Sarap naman niyan! Kain nang mabuti today.',
  },
  {
    id: 'hs-tg-04',
    vibe: 'hype_squad',
    language: 'taglish',
    text: 'Solid ng vibe mo today, keep going lang.',
  },
  {
    id: 'hs-tg-05',
    vibe: 'hype_squad',
    language: 'taglish',
    pattern: 'welcome_back',
    text: 'Uy welcome back!! Good to see a fresh page from you today.',
  },
  {
    id: 'hs-tg-06',
    vibe: 'hype_squad',
    language: 'taglish',
    pattern: 'topic_era',
    text: 'Full-on {topic} era ka na talaga and we are cheering for it.',
  },
  {
    id: 'hs-tg-07',
    vibe: 'hype_squad',
    language: 'taglish',
    emotion: 'peaceful',
    text: 'Ang peaceful ng aura mo today, love this for you.',
  },

  // === QUIET COMFORT (Soft English) ===
  {
    id: 'qc-en-01',
    vibe: 'quiet_comfort',
    language: 'soft_english',
    emotion: 'tired_burnt_out',
    text: 'You carried a lot today. You are allowed to just rest now.',
  },
  {
    id: 'qc-en-02',
    vibe: 'quiet_comfort',
    language: 'soft_english',
    emotion: 'anxious_venting',
    text: 'No advice, no fixing. Just sitting quietly right beside you.',
  },
  {
    id: 'qc-en-03',
    vibe: 'quiet_comfort',
    language: 'soft_english',
    emotion: 'heavy_sad',
    text: 'Thank you for letting that out onto the page. Take it one breath at a time.',
  },
  {
    id: 'qc-en-04',
    vibe: 'quiet_comfort',
    language: 'soft_english',
    emotion: 'peaceful',
    text: 'What a soft, quiet moment to hold onto.',
  },
  {
    id: 'qc-en-05',
    vibe: 'quiet_comfort',
    language: 'soft_english',
    pattern: 'comfort_streak_support',
    text: 'The last few days felt heavy. Be extra gentle with yourself tonight.',
  },
  {
    id: 'qc-en-06',
    vibe: 'quiet_comfort',
    language: 'soft_english',
    pattern: 'late_night_soften',
    text: 'Still awake? Drink a little water and rest whenever you feel ready.',
  },
  {
    id: 'qc-en-07',
    vibe: 'quiet_comfort',
    language: 'soft_english',
    pattern: 'welcome_back',
    text: 'Good to see you here again. No pressure, always your pace.',
  },
  {
    id: 'qc-en-08',
    vibe: 'quiet_comfort',
    language: 'soft_english',
    sceneTag: 'rain',
    text: 'Rainy days were made for slowing down and staying cozy.',
  },
  {
    id: 'qc-en-09',
    vibe: 'quiet_comfort',
    language: 'soft_english',
    sceneTag: 'sunset',
    text: 'Glad you paused to look at the sky today.',
  },
  {
    id: 'qc-en-10',
    vibe: 'quiet_comfort',
    language: 'soft_english',
    text: 'Saw this, heard you, keeping this quiet corner warm for you.',
  },
  {
    id: 'qc-en-11',
    vibe: 'quiet_comfort',
    language: 'soft_english',
    text: 'You never have to perform here. Glad you shared this moment.',
  },

  // === QUIET COMFORT (Taglish) ===
  {
    id: 'qc-tg-01',
    vibe: 'quiet_comfort',
    language: 'taglish',
    emotion: 'tired_burnt_out',
    text: 'Pahinga ka muna ha. Okay lang mag-slow down tonight.',
  },
  {
    id: 'qc-tg-02',
    vibe: 'quiet_comfort',
    language: 'taglish',
    emotion: 'heavy_sad',
    text: 'Andito lang kami sa margins. Breathe easy, one step at a time.',
  },
  {
    id: 'qc-tg-03',
    vibe: 'quiet_comfort',
    language: 'taglish',
    pattern: 'late_night_soften',
    text: 'Gising ka pa? Inom tubig and pahinga na soon.',
  },
  {
    id: 'qc-tg-04',
    vibe: 'quiet_comfort',
    language: 'taglish',
    text: 'Safe space mo ito palagi. Salamat sa pag-share.',
  },
  {
    id: 'qc-tg-05',
    vibe: 'quiet_comfort',
    language: 'taglish',
    emotion: 'anxious_venting',
    text: 'Walang pressure, hinga lang muna. Nandito lang kami sa tabi mo.',
  },
  {
    id: 'qc-tg-06',
    vibe: 'quiet_comfort',
    language: 'taglish',
    pattern: 'comfort_streak_support',
    text: 'Ang bigat ng mga nakaraang araw. Maging extra gentle ka sa sarili mo tonight.',
  },
  {
    id: 'qc-tg-07',
    vibe: 'quiet_comfort',
    language: 'taglish',
    pattern: 'welcome_back',
    text: 'Good to see you back. Walang rush, sarili mong pace palagi.',
  },
  {
    id: 'qc-tg-08',
    vibe: 'quiet_comfort',
    language: 'taglish',
    text: 'Narinig ka namin, kahit tahimik lang today.',
  },

  // === PLAYFUL BESTIES (Soft English) ===
  {
    id: 'pb-en-01',
    vibe: 'playful_besties',
    language: 'soft_english',
    sceneTag: 'coffee',
    text: 'Another iced beverage spotted. Respect the commitment honestly.',
  },
  {
    id: 'pb-en-02',
    vibe: 'playful_besties',
    language: 'soft_english',
    sceneTag: 'food',
    text: 'Save me a bite next time, this looks unfairly good.',
  },
  {
    id: 'pb-en-03',
    vibe: 'playful_besties',
    language: 'soft_english',
    sceneTag: 'cat',
    text: 'Immediate 10/10 page strictly because of the cat.',
  },
  {
    id: 'pb-en-04',
    vibe: 'playful_besties',
    language: 'soft_english',
    sceneTag: 'dog',
    text: 'Tell that dog they are doing an amazing job today.',
  },
  {
    id: 'pb-en-05',
    vibe: 'playful_besties',
    language: 'soft_english',
    emotion: 'silly',
    text: 'Peak chaotic notebook entry, no notes.',
  },
  {
    id: 'pb-en-06',
    vibe: 'playful_besties',
    language: 'soft_english',
    pattern: 'topic_era',
    text: 'That is at least 3 {topic} posts this week. Iconic behavior.',
  },
  {
    id: 'pb-en-07',
    vibe: 'playful_besties',
    language: 'soft_english',
    pattern: 'late_night_soften',
    text: 'The 2 AM thoughts committee has officially assembled.',
  },
  {
    id: 'pb-en-08',
    vibe: 'playful_besties',
    language: 'soft_english',
    text: 'Noted in the official bestie archives. Carry on.',
  },
  {
    id: 'pb-en-09',
    vibe: 'playful_besties',
    language: 'soft_english',
    text: 'Honestly? Valid. 100% backing this plot twist.',
  },

  // === PLAYFUL BESTIES (Taglish) ===
  {
    id: 'pb-tg-01',
    vibe: 'playful_besties',
    language: 'taglish',
    sceneTag: 'coffee',
    text: 'Kape era na naman?? Support pa rin syempre.',
  },
  {
    id: 'pb-tg-02',
    vibe: 'playful_besties',
    language: 'taglish',
    text: 'Hahaha valid! Lagay natin yan sa core memory folder.',
  },
  {
    id: 'pb-tg-03',
    vibe: 'playful_besties',
    language: 'taglish',
    text: 'Pahingi naman ng energy na yan.',
  },
  {
    id: 'pb-tg-04',
    vibe: 'playful_besties',
    language: 'taglish',
    pattern: 'topic_era',
    text: 'Ilang {topic} entries na to this week?? Iconic behavior honestly.',
  },
  {
    id: 'pb-tg-05',
    vibe: 'playful_besties',
    language: 'taglish',
    sceneTag: 'food',
    text: 'Hoy ang sarap tingnan niyan, pahingi naman ng kagat.',
  },

  // === MINIMALIST (Works across all non-silent vibes) ===
  {
    id: 'min-01',
    vibe: 'quiet_comfort',
    language: 'minimalist',
    emotion: 'tired_burnt_out',
    text: 'rest easy tonight.',
  },
  {
    id: 'min-02',
    vibe: 'quiet_comfort',
    language: 'minimalist',
    emotion: 'heavy_sad',
    text: 'here with you.',
  },
  {
    id: 'min-03',
    vibe: 'quiet_comfort',
    language: 'minimalist',
    pattern: 'late_night_soften',
    text: 'gentle night.',
  },
  {
    id: 'min-04',
    vibe: 'quiet_comfort',
    language: 'minimalist',
    text: 'noted softly.',
  },
  {
    id: 'min-05',
    vibe: 'hype_squad',
    language: 'minimalist',
    text: 'proud of you.',
  },
  {
    id: 'min-06',
    vibe: 'hype_squad',
    language: 'minimalist',
    text: 'good energy.',
  },
  {
    id: 'min-07',
    vibe: 'playful_besties',
    language: 'minimalist',
    text: 'iconic.',
  },
  {
    id: 'min-08',
    vibe: 'playful_besties',
    language: 'minimalist',
    text: '10/10 vibe.',
  },
  {
    id: 'min-09',
    vibe: 'quiet_comfort',
    language: 'minimalist',
    emotion: 'anxious_venting',
    text: 'breathe easy.',
  },
  {
    id: 'min-10',
    vibe: 'quiet_comfort',
    language: 'minimalist',
    pattern: 'comfort_streak_support',
    text: 'be gentle tonight.',
  },
  {
    id: 'min-11',
    vibe: 'quiet_comfort',
    language: 'minimalist',
    text: 'warm corner kept.',
  },
  {
    id: 'min-12',
    vibe: 'hype_squad',
    language: 'minimalist',
    emotion: 'excited_proud',
    text: 'well earned.',
  },
  {
    id: 'min-13',
    vibe: 'playful_besties',
    language: 'minimalist',
    text: 'valid.',
  },
];

export const PROMPT_BOX_REPLIES: Record<Exclude<SquadVibe, 'silent_presence'>, string[]> = {
  hype_squad: [
    'You are doing better than you think today.',
    'Keep going. Future you is smiling at this page.',
    'One small step still moves the whole story forward!',
  ],
  quiet_comfort: [
    'You do not have to earn rest. Breathe easy.',
    'Quiet days count just as much as loud ones.',
    'Sitting calmly in the margins with you.',
  ],
  playful_besties: [
    'Drink water, stretch your shoulders, treat yourself later.',
    'Plot twist: today still has good energy left in it.',
    'Approved by the notebook council.',
  ],
};
