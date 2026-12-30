/**
 * Visible 6 Habits join-view copy, taken from the /reclaim sales page,
 * the program's six weekly session titles, and the existing hub lines.
 * Do not add features, numbers, testimonials, or guarantees that are not already on the site.
 */
export const SIX_HABITS_JOIN_COPY = {
  title: "6 Habits in 6 Weeks",
  intro: "Six weeks of one-on-one coaching to build the habits you want to keep.",
  coaches:
    "Private coaching with Lee Anne Chapman and Sara Graham. Lee Anne specializes in women 40+ navigating hormonal shifts.",
  habitsHeading: "The 6 habits (and the work underneath)",
  habits: [
    { word: "Restore", desc: "Take back ownership of your body and your story." },
    { word: "Empower", desc: "Build the mindset tools that make lasting change possible." },
    { word: "Connect", desc: "Reconnect with your body's signals and your own wisdom." },
    { word: "Live", desc: "Stop surviving and start truly living in your body." },
    { word: "Align", desc: "Align your habits with your values, not diet culture." },
    { word: "Integrate", desc: "Integrate sustainable practices that fit your real life." },
    { word: "Maintain", desc: "Build the foundation to maintain your results forever." },
  ],
  weeksHeading: "What the six weeks cover",
  weeks: [
    { week: 1, title: "Discovery & Reset Foundation" },
    { week: 2, title: "Food Noise & Mindset Mapping" },
    { week: 3, title: "Hormones, Hunger & Habits" },
    { week: 4, title: "Movement & Energy Reset" },
    { week: 5, title: "Emotional Eating & Identity" },
    { week: 6, title: "Integration & Your Life Forward" },
  ],
  includedHeading: "What 1:1 coaching includes",
  included: [
    "6 private 50-minute coaching sessions with Lee Anne",
    "Personalized action plan after each session",
    "Thought work and mindset tools you keep forever",
    "Hormonal health education tailored to your stage",
    "Mindful eating strategies — no meal plans, no counting",
    "Email support between sessions",
    "Post-program follow-up and resources",
  ],
  forYouHeading: "Who it's for",
  forYou: [
    "Women 40+ who are tired of starting over with diets, navigating hormonal shifts like perimenopause, and ready for sustainable change with a certified health and life coach.",
    "That's exactly who this program is designed for. If you've done the diets, the challenges, and the programs and still feel stuck, it's not because you lack willpower. It's because those approaches don't address the root cause. We do.",
    "Understanding how your hormones affect your hunger, cravings, and mood is a core part of the program.",
  ],
  faqHeading: "A few straight answers",
  faq: [
    {
      q: "Is this a diet program?",
      a: "No. 6 Habits in 6 Weeks is a coaching program focused on the mind-body connection. We don't give you a meal plan or tell you what to eat. Instead, we work on the thoughts, beliefs, and patterns that are keeping you stuck — which is what actually creates lasting change.",
    },
    {
      q: "How are the sessions conducted?",
      a: "All sessions are conducted via Google Meet — a video call you can join from your computer, tablet, or phone. Sessions are 50 minutes and scheduled at a time that works for you.",
    },
    {
      q: "How quickly will I see results?",
      a: "Most clients notice a shift in their relationship with food and their body within the first 2–3 sessions. Lasting physical changes depend on consistency, but the mental shifts — which drive everything else — happen quickly.",
    },
    {
      q: "Is this right for me if I'm in perimenopause or menopause?",
      a: "Absolutely. Lee Anne specializes in women 40+ navigating hormonal shifts. Understanding how your hormones affect your hunger, cravings, and mood is a core part of the program.",
    },
  ],
} as const;

export function sixHabitsJoinVisibleText(): string {
  const copy = SIX_HABITS_JOIN_COPY;
  return [
    copy.title,
    copy.intro,
    copy.coaches,
    copy.habitsHeading,
    ...copy.habits.map((item) => `${item.word} ${item.desc}`),
    copy.weeksHeading,
    ...copy.weeks.map((item) => `Week ${item.week}: ${item.title}`),
    copy.includedHeading,
    ...copy.included,
    copy.forYouHeading,
    ...copy.forYou,
    copy.faqHeading,
    ...copy.faq.flatMap((item) => [item.q, item.a]),
  ].join("\n");
}
