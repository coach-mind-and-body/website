/** What's Really Behind Your Belly? — quiz content, scoring, and report copy. */

export const BELLY_QUIZ_PATH = "/belly-quiz";
export const BELLY_QUIZ_SEQUENCE_ID = "belly_quiz_nurture";
export const BELLY_QUIZ_SEGMENT = "leadgen_belly_quiz";

export const BELLY_TYPE_TAGS = [
  "belly-hormone",
  "belly-cortisol",
  "belly-gut",
  "belly-foodnoise",
  "belly-perfectstorm",
] as const;

export type BellyTypeTag = (typeof BELLY_TYPE_TAGS)[number];
export type BellyAnswerLetter = "H" | "C" | "G" | "F";

export const BELLY_LETTER_TO_TAG: Record<BellyAnswerLetter, BellyTypeTag> = {
  H: "belly-hormone",
  C: "belly-cortisol",
  G: "belly-gut",
  F: "belly-foodnoise",
};

export type BellyQuizOption = {
  letter: BellyAnswerLetter;
  text: string;
};

export type BellyQuizQuestion = {
  id: number;
  prompt: string;
  options: BellyQuizOption[];
};

export const BELLY_QUIZ_QUESTIONS: BellyQuizQuestion[] = [
  {
    id: 1,
    prompt: "It's 3pm. What's happening?",
    options: [
      { letter: "H", text: "My energy fell off a cliff." },
      { letter: "C", text: "I'm wired, stressed, and reaching for coffee." },
      { letter: "G", text: "My waistband is digging in and I feel puffy." },
      { letter: "F", text: "I'm checking the pantry for the third time." },
    ],
  },
  {
    id: 2,
    prompt: "How does your belly change during the day?",
    options: [
      { letter: "H", text: "It's been there a while, no matter what I do." },
      { letter: "C", text: "It's worse during stressful weeks." },
      { letter: "G", text: "Flat-ish in the morning, 6 months pregnant by dinner." },
      { letter: "F", text: "It depends on whether I \"behaved.\"" },
    ],
  },
  {
    id: 3,
    prompt: "How's your sleep?",
    options: [
      { letter: "H", text: "Night sweats or hot flashes wake me up." },
      { letter: "C", text: "I'm up at 2–3am with my brain doing laps." },
      { letter: "G", text: "I wake up bloated or uncomfortable." },
      { letter: "F", text: "Fine, unless I snack late." },
    ],
  },
  {
    id: 4,
    prompt: "Pick the sentence you've said this month:",
    options: [
      { letter: "H", text: "\"I don't recognize my body anymore.\"" },
      { letter: "C", text: "\"I'm so stressed I can't think straight.\"" },
      { letter: "G", text: "\"Something I ate didn't agree with me.\"" },
      { letter: "F", text: "\"I'll start again Monday.\"" },
    ],
  },
  {
    id: 5,
    prompt: "What do you crave most?",
    options: [
      { letter: "H", text: "Sugar and carbs, out of nowhere." },
      { letter: "C", text: "Salty, crunchy, or a 5pm glass of wine." },
      { letter: "G", text: "Not much — my digestion is all over the place." },
      { letter: "F", text: "Everything, all day. I think about food constantly." },
    ],
  },
  {
    id: 6,
    prompt: "Your cycle (or lack of one) lately:",
    options: [
      { letter: "H", text: "Irregular, heavier, or gone." },
      { letter: "C", text: "Symptoms get worse when life is crazy." },
      { letter: "G", text: "Bloating is worse around certain times." },
      { letter: "F", text: "I eat my feelings around my period." },
    ],
  },
  {
    id: 7,
    prompt: "When you've tried to lose weight before:",
    options: [
      { letter: "H", text: "What used to work stopped working." },
      { letter: "C", text: "Working out harder made me more tired." },
      { letter: "G", text: "Some \"healthy\" foods made me feel worse." },
      { letter: "F", text: "I do great until I don't, then I blow it." },
    ],
  },
  {
    id: 8,
    prompt: "If your belly could talk, it would say:",
    options: [
      { letter: "H", text: "\"The rules changed and nobody told you.\"" },
      { letter: "C", text: "\"Please, for the love of all things, calm down.\"" },
      { letter: "G", text: "\"I'm inflamed and I'm not okay.\"" },
      { letter: "F", text: "\"You keep feeding me when you're not hungry.\"" },
    ],
  },
];

export type BellyQuizScores = Record<BellyAnswerLetter, number>;

export type BellyQuizScoreResult = {
  scores: BellyQuizScores;
  topScore: number;
  winners: BellyAnswerLetter[];
  tag: BellyTypeTag;
  isPerfectStorm: boolean;
};

export function isBellyAnswerLetter(value: string): value is BellyAnswerLetter {
  return value === "H" || value === "C" || value === "G" || value === "F";
}

export function isBellyTypeTag(value: string): value is BellyTypeTag {
  return (BELLY_TYPE_TAGS as readonly string[]).includes(value);
}

export function emptyBellyScores(): BellyQuizScores {
  return { H: 0, C: 0, G: 0, F: 0 };
}

/**
 * Highest count wins. If the top score is 3 or less, or two or more types tie,
 * the result is The Perfect Storm Belly.
 */
export function scoreBellyQuiz(answers: readonly string[]): BellyQuizScoreResult {
  if (answers.length !== BELLY_QUIZ_QUESTIONS.length) {
    throw new Error("Belly quiz needs all 8 answers.");
  }

  const scores = emptyBellyScores();
  answers.forEach((answer, index) => {
    if (!isBellyAnswerLetter(answer)) {
      throw new Error(`Question ${index + 1} has an invalid answer.`);
    }
    const expected = BELLY_QUIZ_QUESTIONS[index]?.options.some((option) => option.letter === answer);
    if (!expected) {
      throw new Error(`Question ${index + 1} has an invalid answer.`);
    }
    scores[answer] += 1;
  });

  const topScore = Math.max(scores.H, scores.C, scores.G, scores.F);
  const winners = (["H", "C", "G", "F"] as const).filter((letter) => scores[letter] === topScore);
  const isPerfectStorm = topScore <= 3 || winners.length >= 2;
  const tag = isPerfectStorm ? "belly-perfectstorm" : BELLY_LETTER_TO_TAG[winners[0]!];

  return { scores, topScore, winners: [...winners], tag, isPerfectStorm };
}

export type BellyTypeProfile = {
  tag: BellyTypeTag;
  name: string;
  shortName: string;
  emojiPair: string;
  headline: string;
  description: string;
  firstSteps: [string, string, string];
};

export const BELLY_TYPE_PROFILES: Record<BellyTypeTag, BellyTypeProfile> = {
  "belly-hormone": {
    tag: "belly-hormone",
    name: "Hormone Shift Belly",
    shortName: "Hormone Shift",
    emojiPair: "🌙🔥",
    headline: "Your belly is responding to a hormone shift.",
    description:
      "The old rules — eat less, work out more, start again Monday — were written for a younger body. After 40, estrogen, progesterone, and insulin start changing the conversation. That can look like a belly that arrived and stayed, sugar cravings that come out of nowhere, and sleep that no longer restores you. This is a message, not a moral failing.",
    firstSteps: [
      "Build breakfast around 30 grams of protein so the 3pm crash has less to grab onto.",
      "Add a 10-minute walk after your largest meal to help your body handle blood sugar more calmly.",
      "Protect a wind-down hour: dim lights, no late sugar, and a cooler room if night sweats are in the mix.",
    ],
  },
  "belly-cortisol": {
    tag: "belly-cortisol",
    name: "Wired & Tired Belly",
    shortName: "Wired & Tired",
    emojiPair: "⚡☕",
    headline: "Your belly is waving a stress flag.",
    description:
      "When cortisol stays high, your body holds on — especially around the middle. You can feel exhausted and wired at the same time: coffee to get going, a second wind at night, and a 2–3am brain that will not clock out. Pushing harder in the gym often makes this belly louder, not quieter.",
    firstSteps: [
      "Take three slow exhales before coffee, meals, and the afternoon slump — a tiny signal that you are safe.",
      "Move the last coffee earlier, and trade one stressful workout for a walk or gentle strength session.",
      "Give your 2–3am brain a landing pad: write tomorrow's list before bed so it does not have to rehearse it.",
    ],
  },
  "belly-gut": {
    tag: "belly-gut",
    name: "Bloat Boss Belly",
    shortName: "Bloat Boss",
    emojiPair: "🎈🌿",
    headline: "Your belly is asking for a calmer gut.",
    description:
      "A waistband that is fine at breakfast and tight by dinner is often inflammation, fermentation, or a gut that is working overtime. Some foods labeled healthy can still leave you puffy. Your belly is not being dramatic. It is asking for steadier meals, slower eating, and fiber your digestion can actually use.",
    firstSteps: [
      "Sit down, chew, and stop at comfortably satisfied — speed-eating is a common bloat trigger.",
      "Add fiber gently: cooked vegetables, oats, berries, or chia, plus a glass of water with each meal.",
      "Notice the 2–3 foods that reliably puff you up this week, without labeling yourself or the food as bad.",
    ],
  },
  "belly-foodnoise": {
    tag: "belly-foodnoise",
    name: "Food Noise Belly",
    shortName: "Food Noise",
    emojiPair: "🍪🧠",
    headline: "Your belly is caught in a food-noise loop.",
    description:
      "Food noise is the constant mental chatter: pantry checks, \"I'll start Monday,\" and eating when you are not actually hungry. After 40 this often rides along with blood sugar swings, skipped protein, and a brain that uses food for comfort. Willpower is a thin tool for a loud loop. Structure and enough food at meals work better.",
    firstSteps: [
      "Eat a real meal with protein and fiber before the pantry starts calling — under-eating is fuel for food noise.",
      "Use a 10-minute pause: drink water, step outside, then decide if you are hungry or just looking for a break.",
      "Plan one satisfying evening snack on purpose so the 9pm rummage is a choice, not a surprise.",
    ],
  },
  "belly-perfectstorm": {
    tag: "belly-perfectstorm",
    name: "The Perfect Storm Belly",
    shortName: "Perfect Storm",
    emojiPair: "🌪️💛",
    headline: "Your belly is sending more than one message.",
    description:
      "Your answers did not land cleanly in one camp — and that is the most common midlife pattern. Hormones, stress, gut irritation, and food noise often show up together. Fixing only one piece is why so many smart, capable women feel like they are starting over again. The Perfect Storm Belly needs a both-and plan, not another single-trick diet.",
    firstSteps: [
      "Start the day with protein and fiber so blood sugar, cravings, and bloat all get a steadier floor.",
      "Pick one calm-down cue you can repeat: a short walk, a longer exhale, or lights down after dinner.",
      "Track three daily anchors — protein at breakfast, a pause before seconds, and a bedtime — instead of chasing a perfect food day.",
    ],
  },
};

export const BELLY_QUIZ_BRIDGE =
  "almost no woman is just one type... In the Mind and Body Reset 6-week program, we work on all four together with Lee Anne Chapman and Sara Graham, live, in a small group. With or without GLP-1s.";

export const BELLY_QUIZ_DISCLAIMER =
  "This quiz is for education, not medical advice. Talk with your doctor about symptoms.";

export const OLD_VS_NEW_RULES = [
  { oldRule: "Eat less and move more.", newRule: "Listen to the message your belly is sending." },
  { oldRule: "If it isn't working, try harder.", newRule: "Match the plan to hormones, stress, gut, and food noise." },
  { oldRule: "A stubborn belly is a willpower problem.", newRule: "A midlife belly is information from a changing body." },
  { oldRule: "Cut the foods you love and start Monday.", newRule: "Build protein, fiber, calm, and rhythm you can repeat." },
] as const;

export const FULL_PLATE = {
  title: "The Full Plate",
  intro:
    "A Full Plate is how we eat without turning dinner into a math test. Fill half the plate with plants, a quarter with protein, a quarter with smart carbs, plus a fat that helps you feel satisfied.",
  portions: [
    { label: "½ plate plants", detail: "Vegetables or salad, cooked or raw, in colors you actually like." },
    { label: "¼ plate protein", detail: "About 30 grams: eggs, Greek yogurt, fish, chicken, tofu, or cottage cheese." },
    { label: "¼ plate smart carbs", detail: "Potatoes, rice, oats, fruit, beans, or whole-grain toast." },
    { label: "A thumb of fat", detail: "Olive oil, avocado, nuts, seeds, or cheese so the meal lasts." },
  ],
} as const;

export const BELLY_BREAKFASTS = [
  {
    name: "Greek yogurt berry bowl",
    detail: "1¼ cups plain Greek yogurt, ½ cup berries, 1 tbsp chia, cinnamon. About 30g protein and 10g fiber.",
  },
  {
    name: "Egg and veggie scramble + beans",
    detail: "3 eggs, spinach, peppers, ½ cup black beans, salsa. About 30g protein and 10g fiber.",
  },
  {
    name: "Cottage cheese peach plate",
    detail: "1 cup cottage cheese, 1 peach, 2 tbsp walnuts, flax. About 30g protein and 10g fiber.",
  },
  {
    name: "Tofu veggie breakfast hash",
    detail: "6 oz firm tofu, leftover roasted vegetables, ½ avocado, salsa. About 30g protein and 10g fiber.",
  },
  {
    name: "Smoked salmon oat plate",
    detail: "3 oz smoked salmon, ½ cup cooked oats, cucumber, tomato, dill yogurt. About 30g protein and 10g fiber.",
  },
] as const;

export const BELLY_RECIPES = [
  {
    name: "Lemony white-bean skillet",
    servings: "Serves 2",
    ingredients: [
      "1 tbsp olive oil",
      "1 small onion, diced",
      "2 cups chopped zucchini and cherry tomatoes",
      "1 can white beans, rinsed",
      "2 cups spinach",
      "Zest and juice of ½ lemon, salt, pepper, red pepper flakes",
    ],
    steps: [
      "Warm the oil and soften the onion for 4 minutes.",
      "Add zucchini and tomatoes; cook until they slump.",
      "Stir in beans, spinach, lemon, salt, and pepper. Simmer 3 minutes.",
      "Serve over greens or with a slice of toast. Fiber lands near 12g per bowl.",
    ],
  },
  {
    name: "Sheet-pan salmon, potatoes, and broccoli",
    servings: "Serves 2",
    ingredients: [
      "2 salmon fillets",
      "2 cups baby potatoes, halved",
      "3 cups broccoli florets",
      "1 tbsp olive oil",
      "Garlic, paprika, salt, lemon wedges",
    ],
    steps: [
      "Heat the oven to 425°F. Toss potatoes and broccoli with oil, garlic, paprika, and salt.",
      "Roast 15 minutes, then add salmon to the pan.",
      "Roast 10–12 minutes more, until the fish flakes.",
      "Finish with lemon. This plate covers protein, plants, and fiber in one pan.",
    ],
  },
] as const;

export const DAILY_3_TRACKER_DAYS = [1, 2, 3, 4, 5] as const;

export const DAILY_3_HABITS = [
  "Protein at breakfast",
  "A pause before seconds or the pantry",
  "A calm bedtime cue",
] as const;

export function bellyResetHref(tag: BellyTypeTag): string {
  return `/belly-reset?belly_type=${encodeURIComponent(tag)}`;
}

export function bellyReportHref(token: string): string {
  return `/belly-quiz/report?token=${encodeURIComponent(token)}`;
}
