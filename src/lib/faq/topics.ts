/**
 * FAQ navigation and content structure.
 *
 * The copy lives in the `faq` namespace of the message catalogs; this file only
 * fixes the order of topics and questions so the sidebar, accordion and
 * structured data always agree.
 */
export const FAQ_TOPIC_KEYS = [
  "buying",
  "renting",
  "legal",
  "investment",
  "living",
] as const;

export type FaqTopicKey = (typeof FAQ_TOPIC_KEYS)[number];

export const FAQ_QUESTION_KEYS = {
  buying: ["start", "foreignBuyers", "costs", "timeline", "remote"],
  renting: ["requirements", "deposit", "utilities", "leaseTerm", "repairs"],
  legal: ["land", "quota", "pinkBook", "duration", "bank"],
  investment: ["market", "yields", "finance", "risks", "tax"],
  living: [
    "costOfLiving",
    "neighbourhoods",
    "language",
    "utilities",
    "schools",
  ],
} as const;

export interface FaqCategoryMessages {
  label: string;
  description: string;
  questions: Record<string, { question: string; answer: string }>;
}

export interface FaqQuestion {
  key: string;
  question: string;
  answer: string;
}

export interface FaqTopic {
  key: FaqTopicKey;
  label: string;
  description: string;
  questions: FaqQuestion[];
}

/**
 * Reads the localized FAQ copy in the fixed display order. Kept outside the
 * components so the page and its structured data share one source.
 */
export function buildFaqTopics(
  categories: Record<FaqTopicKey, FaqCategoryMessages>,
): FaqTopic[] {
  return FAQ_TOPIC_KEYS.map((key) => {
    const category = categories[key];

    return {
      key,
      label: category.label,
      description: category.description,
      questions: FAQ_QUESTION_KEYS[key].map((questionKey) => {
        const copy = category.questions[questionKey];

        if (!copy) {
          throw new Error(`Missing FAQ copy for ${key}.${questionKey}`);
        }

        return {
          key: questionKey,
          question: copy.question,
          answer: copy.answer,
        };
      }),
    };
  });
}
