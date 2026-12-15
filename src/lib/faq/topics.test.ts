import { describe, expect, it } from "vitest";

import en from "@/messages/en.json";
import vi from "@/messages/vi.json";

import {
  FAQ_TOPIC_KEYS,
  buildFaqTopics,
  faqAnswerPlainText,
  faqSectionId,
} from "./topics";

describe("FAQ structure", () => {
  it("builds 11 topics with 118 sequential questions in both locales", () => {
    for (const messages of [vi, en]) {
      const topics = buildFaqTopics(messages.faq.categories);

      expect(topics).toHaveLength(11);
      expect(FAQ_TOPIC_KEYS).toHaveLength(11);

      const questions = topics.flatMap((topic) => topic.questions);

      expect(questions).toHaveLength(118);
      expect(questions.map((item) => item.number)).toEqual(
        Array.from({ length: 118 }, (_, index) => index + 1),
      );
    }
  });

  it("uses locale-specific section anchors and strips markdown links for JSON-LD", () => {
    expect(faqSectionId(1, "vi")).toBe("phan-1");
    expect(faqSectionId(11, "vi")).toBe("phan-11");
    expect(faqSectionId(1, "en")).toBe("part-1");
    expect(faqSectionId(11, "en")).toBe("part-11");
    expect(
      faqAnswerPlainText(
        "Xem [căn hộ cho thuê](/rent) và [cẩm nang](/blog/guide).",
      ),
    ).toBe("Xem căn hộ cho thuê và cẩm nang.");
  });
});
