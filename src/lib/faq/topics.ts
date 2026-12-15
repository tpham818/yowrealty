/**
 * FAQ navigation and content structure.
 *
 * The copy lives in the `faq` namespace of the message catalogs; this file only
 * fixes the order of topics and questions so the table of contents, accordion
 * and structured data always agree.
 */
export const FAQ_TOPIC_KEYS = [
  "renting",
  "buying",
  "costs",
  "rentalTax",
  "selling",
  "pinkBook",
  "investment",
  "owners",
  "commercial",
  "process",
  "legalSupport",
] as const;

export type FaqTopicKey = (typeof FAQ_TOPIC_KEYS)[number];

/** Global question numbers (1–118) grouped by topic, matching the source FAQ. */
export const FAQ_TOPIC_QUESTIONS = {
  renting: range(1, 25),
  buying: range(26, 52),
  costs: range(53, 59),
  rentalTax: range(60, 64),
  selling: range(65, 73),
  pinkBook: range(74, 78),
  investment: range(79, 86),
  owners: range(87, 98),
  commercial: range(99, 102),
  process: range(103, 113),
  legalSupport: range(114, 118),
} as const satisfies Record<FaqTopicKey, readonly number[]>;

function range(start: number, end: number): readonly number[] {
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

export const FAQ_QUESTION_COUNT = FAQ_TOPIC_KEYS.reduce(
  (total, key) => total + FAQ_TOPIC_QUESTIONS[key].length,
  0,
);

export interface FaqCategoryMessages {
  label: string;
  shortLabel: string;
  description: string;
  questions: Record<string, { question: string; answer: string }>;
}

export interface FaqQuestion {
  key: string;
  number: number;
  question: string;
  answer: string;
}

export interface FaqTopic {
  key: FaqTopicKey;
  number: number;
  label: string;
  shortLabel: string;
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
  return FAQ_TOPIC_KEYS.map((key, topicIndex) => {
    const category = categories[key];

    return {
      key,
      number: topicIndex + 1,
      label: category.label,
      shortLabel: category.shortLabel,
      description: category.description,
      questions: FAQ_TOPIC_QUESTIONS[key].map((number) => {
        const questionKey = `q${number}`;
        const copy = category.questions[questionKey];

        if (!copy) {
          throw new Error(`Missing FAQ copy for ${key}.${questionKey}`);
        }

        return {
          key: questionKey,
          number,
          question: copy.question,
          answer: copy.answer,
        };
      }),
    };
  });
}

/** Plain-text version of an answer for FAQPage structured data. */
export function faqAnswerPlainText(answer: string): string {
  return answer.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
}

/** Localized anchor id for a topic section, e.g. `#phan-1` or `#part-1`. */
export function faqSectionId(topicNumber: number, locale: string): string {
  return `${locale === "vi" ? "phan" : "part"}-${topicNumber}`;
}
