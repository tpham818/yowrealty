# Blog Content Plan — Generation Ticket

- **Status:** Ready for content generation
- **Source brief:** [Blog for YOW (Google Doc)](https://docs.google.com/document/d/1HNH3tgYkGqVpNk4kTZ8sQhIx_1xRzix24ZgBiwWM0Os/edit?usp=sharing)
- **Scope:** 68 articles across 7 categories (Travel & Lifestyle, Real Estate Market, Urban Planning & Development, Living in Da Nang, Legal Guide, News & Updates, Project Reviews)
- **Languages:** Vietnamese and English for every article
- **Output:** Markdown article bodies, SEO-ready titles/excerpts, a cover-image prompt, and 2–3 inline-image prompts per article
- **Seed state:** 5 of the 68 plan titles are already published (T01, T02, U01, L01, G01); the other 63 are seeded as drafts in `src/lib/data/blog-fixtures.ts`. One additional 2026 market post is also published but is not one of the 68 plan titles.

---

## 0. How to use this ticket

1. Pick **one** article block from [Section 6](#6-article-manifest). Do not write all 68 in one pass; one article per run gives the best quality.
2. Copy the prompt template in [Section 5](#5-copy-paste-article-prompt-template) and fill in the values from that article's block.
3. Ask the model to return the JSON contract in [Section 4](#4-output-contract-json).
4. Review the article against [Section 9](#9-markdown-formatting-rules) and the [QA checklist](#13-qa--definition-of-done).
5. Generate the cover and inline images from the supplied prompts.
6. Replace the `{{IMAGE_n}}` placeholders with the uploaded image URLs, then save the post in `/admin/blog` (or add it to the seed fixtures) as a **draft**. Publish only after editorial and, where relevant, legal review.

> **Important:** These articles are written for **expats, foreign residents, and foreigners buying or investing in Da Nang property**. They are not written for local Vietnamese readers as the primary audience. Explain Vietnamese terms, assume no local knowledge, and keep the tone practical and honest.

---

## 1. Audience and editorial stance

**Primary audience**

- Expats already living in Da Nang.
- Foreigners planning to move to Da Nang.
- Foreign property buyers and investors considering Da Nang or central Vietnam.
- Families relocating for work, school, or retirement.

**Secondary audience**

- Overseas Vietnamese researching a move or investment.
- Local readers who want an English-language overview.

**Editorial rules**

- Write in the second person ("you") and explain local terms the first time they appear.
- Be practical: include costs, steps, timelines, trade-offs, and what to verify.
- Be honest: name the downsides, risks, and situations where the reader should walk away.
- Do **not** invent prices, statistics, policies, project details, or timelines. Use verifiable sources and date every market claim ("as of November 2026").
- For legal, tax, and financial topics: provide general information, not advice. Add a short disclaimer and recommend an independent lawyer or accountant.
- Avoid promotional language for YOW Realty. The call to action should be helpful, not salesy.
- Do not use real private individuals' names or identifying details. For projects, use public developer and project information only.
- Use Vietnamese diacritics correctly in Vietnamese copy. Keep proper nouns consistent with official Vietnamese spellings.

---

## 2. Deliverables per article

- One English title and one Vietnamese title.
- One English excerpt and one Vietnamese excerpt (the excerpt is also the meta description).
- One English Markdown body and one Vietnamese Markdown body.
- One cover-image prompt and cover alt text in both languages.
- Two or three inline-image prompts, each with placement, alt text, and an optional caption in both languages.
- Three to six credible sources with URLs and access dates.
- Review notes flagging anything that needs a human fact-check, legal review, or missing data.

---

## 3. Length and structure

- **Body length:** 900–1,200 words per language, excluding the FAQ, sources, and CTA.
- **Structure:**
  - **Intro (80–120 words):** the reader's problem and what the article covers.
  - **4–7 `##` sections.** Use `###` only when a section genuinely needs subsections.
  - **At least one list, checklist, or comparison table** where it helps the reader act.
  - **FAQ:** 3–5 questions, 40–80 words each.
  - **Key takeaways:** 3–5 bullets (recommended for long guides).
  - **Sources:** 3–6 links with publisher and access date.
  - **CTA:** 2–4 sentences inviting a conversation, linking to `/contact`, `/buy`, or `/rent`.

**Category-specific requirements**

- **Travel:** include timing, transport, costs, and responsible-tourism notes.
- **Real Estate Market:** separate facts from forecasts; explain the data and the limits of the data.
- **Urban Planning & Development:** distinguish approved plans from proposals; cite the plan or authority.
- **Living in Da Nang:** cover practicalities (visas, housing, healthcare, schools, transport, banking).
- **Legal Guide:** explain the rule, who it applies to, the documents to check, and when to get a lawyer. Add a disclaimer.
- **News & Updates:** date the update, explain what changed, and add a "What it means for you" section. Keep it current; archive or refresh stale items.
- **Project Reviews:** cover location, developer, unit mix, amenities, pricing only if sourced, pros and cons, who it suits, and what to verify. Do not write advertorials.

---

## 4. Output contract (JSON)

Return **one JSON object per article**, with no prose outside the JSON:

```json
{
  "id": "T03",
  "slug": "ba-na-hills-golden-bridge",
  "category": "travel",
  "status": "draft",
  "titleEn": "Discover Ba Na Hills and the Golden Bridge",
  "titleVi": "Khám phá Bà Nà Hills và Cầu Vàng",
  "excerptEn": "A practical day-trip guide to Ba Na Hills and the Golden Bridge, with timing, tickets, transport and crowd tips.",
  "excerptVi": "Hướng dẫn thực tế cho chuyến đi trong ngày đến Bà Nà Hills và Cầu Vàng, gồm thời điểm, vé, di chuyển và mẹo tránh đông.",
  "bodyEn": "## Why visit Ba Na Hills\n\n...",
  "bodyVi": "## Vì sao nên đến Bà Nà Hills\n\n...",
  "coverAltEn": "The Golden Bridge held by giant stone hands above the Ba Na Hills",
  "coverAltVi": "Cầu Vàng được nâng bởi đôi bàn tay đá khổng lồ trên đỉnh Bà Nà",
  "coverPrompt": "Editorial travel photograph of the Golden Bridge held by giant stone hands above the Ba Na Hills in Da Nang, Vietnam. Natural golden-hour light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.",
  "inlineImages": [
    {
      "placeholder": "{{IMAGE_1}}",
      "placement": "Getting there from Da Nang",
      "prompt": "Editorial travel photograph of the cable car station at Ba Na Hills, Da Nang, Vietnam, with visitors boarding in soft morning light, 3:2 landscape, photorealistic, no text, no logos, no watermarks.",
      "altEn": "Visitors boarding the cable car to Ba Na Hills",
      "altVi": "Du khách lên cáp treo đến Bà Nà Hills",
      "captionEn": "The cable car is the usual way up to Ba Na Hills.",
      "captionVi": "Cáp treo là cách phổ biến để lên Bà Nà Hills."
    }
  ],
  "sources": [
    {
      "title": "Official source title",
      "publisher": "Publisher",
      "url": "https://example.com/source",
      "published": "2026-11-01",
      "accessed": "2026-12-08"
    }
  ],
  "reviewNotes": [
    "Ticket prices change; confirm before publishing.",
    "Verify the current cable-car schedule."
  ]
}
```

**Field rules**

- `id`, `slug`, `category`: copy exactly from the article block. Do not change the slug.
- `titleEn` / `titleVi`: 50–60 characters where possible, maximum 70. Include the primary keyword naturally.
- `excerptEn` / `excerptVi`: 140–160 characters. This becomes the meta description.
- `bodyEn` / `bodyVi`: Markdown strings. Use `\n` escapes in JSON. No `#` H1; start at `##`.
- `coverAltEn` / `coverAltVi`: descriptive, ≤125 characters. Do not start with "Image of".
- `inlineImages`: 2–3 items. `placeholder` must be `{{IMAGE_1}}`, `{{IMAGE_2}}`, etc., and must also appear in the body at the stated placement.
- `sources`: 3–6 credible sources. Prefer official Vietnamese government, developer, hospital, school, or established news sources. Do not cite content farms.
- `reviewNotes`: list every uncertain claim, missing figure, or item that needs legal review.

---

## 5. Copy-paste article prompt template

```text
You are writing one bilingual article for YOW Realty's Blog & Insights, a website for expats, foreign residents, and foreigners buying or investing in Da Nang, Vietnam.

ARTICLE
- ID: {{id}}
- Slug: {{slug}}
- Category: {{category}}
- English title: {{titleEn}}
- Vietnamese title: {{titleVi}}
- Primary keyword: {{primaryKeyword}}
- Seed status: {{seedStatus}}
- Notes: {{notes}}

AUDIENCE
Write for expats, foreign residents, and foreign property buyers/investors. Explain Vietnamese terms and local context. Do not assume the reader speaks Vietnamese or knows the city.

REQUIREMENTS
- Write both English and Vietnamese versions.
- 900–1,200 words per language, excluding FAQ, sources, and CTA.
- Use Markdown: ## sections, ### subsections only when needed, short paragraphs, lists, bold for key terms, and GFM tables where useful. Do not use # H1.
- Include 4–7 ## sections, an FAQ with 3–5 questions, a short key-takeaways list, and a helpful CTA linking to /contact, /buy, or /rent.
- Include 2–3 inline images. Insert each as ![alt]({{IMAGE_n}}) on its own line after the relevant ## section. Provide a generation prompt, alt text, and optional caption for each.
- Provide one cover-image prompt: 3:2 landscape, photorealistic editorial style, natural light, no text, no logos, no watermarks.
- Do not invent prices, statistics, policies, project details, or dates. Cite 3–6 credible sources with URLs and access dates. Mark uncertain claims in reviewNotes.
- For legal, tax, or financial topics, include a short disclaimer and recommend an independent professional.
- Avoid promotional language for YOW Realty.

OUTPUT
Return only the JSON object described in the ticket's output contract. Do not wrap it in Markdown fences or add commentary.
```

---

## 6. Article manifest

Each block is a self-contained work item. Use the prompt template above with the block's values.

### 1. Travel & Lifestyle

#### T01 · Top 10 Things to Do in Da Nang

- **Slug:** `top-things-to-do-in-da-nang`
- **Category:** `travel`
- **Seed status:** Already published as `top-things-to-do-in-da-nang` — refresh and expand.
- **Vietnamese title:** 10 điều nên trải nghiệm nhất tại Đà Nẵng
- **Primary keyword:** things to do in Da Nang
- **Cover prompt:** Editorial travel photograph of a sunrise walk along My Khe Beach with the city skyline behind, Da Nang, Vietnam. Natural golden-hour or soft morning light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Already published as `top-things-to-do-in-da-nang`; refresh and expand rather than creating a duplicate.

#### T02 · Best Beaches in Da Nang: A Complete Guide

- **Slug:** `best-beaches-in-da-nang`
- **Category:** `travel`
- **Seed status:** Already published as `best-beaches-in-da-nang` — refresh and expand.
- **Vietnamese title:** Những bãi biển đẹp nhất Đà Nẵng: Hướng dẫn đầy đủ
- **Primary keyword:** best beaches in Da Nang
- **Cover prompt:** Editorial travel photograph of a quiet stretch of My Khe Beach with palm trees and gentle surf, Da Nang, Vietnam. Natural golden-hour or soft morning light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Already published as `best-beaches-in-da-nang`; refresh and expand rather than creating a duplicate.

#### T03 · Discover Ba Na Hills and the Golden Bridge

- **Slug:** `ba-na-hills-golden-bridge`
- **Category:** `travel`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Khám phá Bà Nà Hills và Cầu Vàng
- **Primary keyword:** Ba Na Hills Golden Bridge
- **Cover prompt:** Editorial travel photograph of the Golden Bridge held by giant stone hands above the Ba Na Hills, Da Nang, Vietnam. Natural golden-hour or soft morning light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### T04 · Da Nang to Hoi An: Travel Guide

- **Slug:** `da-nang-to-hoi-an-travel-guide`
- **Category:** `travel`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Từ Đà Nẵng đến Hội An: Cẩm nang di chuyển
- **Primary keyword:** Da Nang to Hoi An
- **Cover prompt:** Editorial travel photograph of the coastal road from the city to Hoi An passing rice fields, Da Nang, Vietnam. Natural golden-hour or soft morning light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### T05 · Best Restaurants and Cafes in Da Nang

- **Slug:** `best-restaurants-cafes-da-nang`
- **Category:** `travel`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Nhà hàng và quán cà phê đẹp nhất Đà Nẵng
- **Primary keyword:** best restaurants and cafes in Da Nang
- **Cover prompt:** Editorial travel photograph of a lantern-lit cafe table with Vietnamese coffee and local dishes, Da Nang, Vietnam. Natural golden-hour or soft morning light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### T06 · Exploring Son Tra Peninsula

- **Slug:** `son-tra-peninsula-guide`
- **Category:** `travel`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Khám phá bán đảo Sơn Trà
- **Primary keyword:** Son Tra Peninsula
- **Cover prompt:** Editorial travel photograph of the forested coastline and Linh Ung Pagoda on Son Tra Peninsula, Da Nang, Vietnam. Natural golden-hour or soft morning light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### T07 · Best Weekend Getaways from Da Nang

- **Slug:** `weekend-getaways-from-da-nang`
- **Category:** `travel`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Những chuyến đi cuối tuần lý tưởng từ Đà Nẵng
- **Primary keyword:** weekend getaways from Da Nang
- **Cover prompt:** Editorial travel photograph of a coastal road heading north toward the Hai Van Pass, Da Nang, Vietnam. Natural golden-hour or soft morning light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### T08 · Da Nang Nightlife: Where to Go

- **Slug:** `da-nang-nightlife-guide`
- **Category:** `travel`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Về đêm ở Đà Nẵng: Đi đâu và làm gì
- **Primary keyword:** Da Nang nightlife
- **Cover prompt:** Editorial travel photograph of the Dragon Bridge illuminated over the Han River at night, Da Nang, Vietnam. Natural golden-hour or soft morning light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### T09 · Local Markets and Shopping in Da Nang

- **Slug:** `local-markets-shopping-da-nang`
- **Category:** `travel`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Chợ địa phương và mua sắm tại Đà Nẵng
- **Primary keyword:** Da Nang markets and shopping
- **Cover prompt:** Editorial travel photograph of a colourful local market with fresh produce and shoppers, Da Nang, Vietnam. Natural golden-hour or soft morning light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### T10 · Festivals and Cultural Events in Central Vietnam

- **Slug:** `festivals-cultural-events-central-vietnam`
- **Category:** `travel`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Lễ hội và sự kiện văn hóa ở miền Trung Việt Nam
- **Primary keyword:** festivals in central Vietnam
- **Cover prompt:** Editorial travel photograph of a lantern festival with performers and crowds in Hoi An, Quang Nam, Vietnam. Natural golden-hour or soft morning light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

### 2. Real Estate Market

#### M01 · Da Nang Real Estate Market Overview 2027

- **Slug:** `da-nang-real-estate-market-overview-2027`
- **Category:** `market`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Tổng quan thị trường bất động sản Đà Nẵng 2027
- **Primary keyword:** Da Nang real estate market 2027
- **Cover prompt:** Editorial real-estate photograph of riverside apartment towers and the city skyline at dusk, Da Nang, Vietnam. Bright natural light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** The existing 2026 edition is published as `da-nang-real-estate-market-2026`. Decide whether to refresh that post for 2027 or publish this as a separate yearly outlook, and cross-link the two.

#### M02 · Da Nang Property Prices: Buying and Rental Guide

- **Slug:** `da-nang-property-prices-buying-rental-guide`
- **Category:** `market`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Giá bất động sản Đà Nẵng: Hướng dẫn mua và thuê
- **Primary keyword:** Da Nang property prices
- **Cover prompt:** Editorial real-estate photograph of a modern apartment interior with a balcony overlooking the city, Da Nang, Vietnam. Bright natural light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Use sourced price ranges with an explicit date; do not present one asking price as the market rate.

#### M03 · Is Da Nang a Good Place to Invest in Real Estate?

- **Slug:** `is-da-nang-good-real-estate-investment`
- **Category:** `market`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Đà Nẵng có phải là nơi tốt để đầu tư bất động sản?
- **Primary keyword:** invest in Da Nang real estate
- **Cover prompt:** Editorial real-estate photograph of an investor reviewing property plans beside a city map, Da Nang, Vietnam. Bright natural light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### M04 · Apartment Investment in Da Nang: Opportunities and Risks

- **Slug:** `apartment-investment-da-nang-opportunities-risks`
- **Category:** `market`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Đầu tư căn hộ tại Đà Nẵng: Cơ hội và rủi ro
- **Primary keyword:** Da Nang apartment investment
- **Cover prompt:** Editorial real-estate photograph of a high-rise apartment tower under construction, Da Nang, Vietnam. Bright natural light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### M05 · Rental Yield in Da Nang: What Investors Should Know

- **Slug:** `rental-yield-da-nang-investors`
- **Category:** `market`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Lợi suất cho thuê tại Đà Nẵng: Nhà đầu tư cần biết
- **Primary keyword:** Da Nang rental yield
- **Cover prompt:** Editorial real-estate photograph of a furnished apartment living room with rental-ready details, Da Nang, Vietnam. Bright natural light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Show the yield formula and state every assumption (occupancy, fees, management, vacancy). Do not promise returns.

#### M06 · Da Nang vs Ho Chi Minh City: Property Investment Comparison

- **Slug:** `da-nang-vs-ho-chi-minh-property-investment`
- **Category:** `market`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Đà Nẵng và TP.HCM: So sánh đầu tư bất động sản
- **Primary keyword:** Da Nang vs Ho Chi Minh City property
- **Cover prompt:** Editorial real-estate photograph of a coastal skyline beside a dense metropolis skyline, Vietnam. Bright natural light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### M07 · Coastal Apartments vs City Apartments in Da Nang

- **Slug:** `coastal-vs-city-apartments-da-nang`
- **Category:** `market`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Căn hộ ven biển và căn hộ trung tâm tại Đà Nẵng
- **Primary keyword:** coastal vs city apartments Da Nang
- **Cover prompt:** Editorial real-estate photograph of a coastal apartment balcony beside a city-centre apartment window, Da Nang, Vietnam. Bright natural light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### M08 · Understanding the Da Nang Property Market

- **Slug:** `understanding-da-nang-property-market`
- **Category:** `market`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Hiểu rõ thị trường bất động sản Đà Nẵng
- **Primary keyword:** Da Nang property market
- **Cover prompt:** Editorial real-estate photograph of an aerial view of the river, beach and urban districts, Da Nang, Vietnam. Bright natural light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### M09 · Best Areas to Buy Property in Da Nang

- **Slug:** `best-areas-buy-property-da-nang`
- **Category:** `market`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Những khu vực tốt nhất để mua bất động sản tại Đà Nẵng
- **Primary keyword:** best areas to buy property in Da Nang
- **Cover prompt:** Editorial real-estate photograph of a neighbourhood street with villas and apartment buildings, Da Nang, Vietnam. Bright natural light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### M10 · Real Estate Investment Trends in Central Vietnam

- **Slug:** `real-estate-investment-trends-central-vietnam`
- **Category:** `market`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Xu hướng đầu tư bất động sản tại miền Trung
- **Primary keyword:** central Vietnam real estate trends
- **Cover prompt:** Editorial real-estate photograph of a central Vietnam coastal cityscape with cranes and new development, Da Nang, Vietnam. Bright natural light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

### 3. Urban Planning & Development

#### U01 · Da Nang Master Plan 2021–2030: Vision and Development

- **Slug:** `da-nang-master-plan-2021-2030`
- **Category:** `urban`
- **Seed status:** Already published as `da-nang-master-plan-2021-2030` — refresh and expand.
- **Vietnamese title:** Quy hoạch Đà Nẵng 2021–2030: Tầm nhìn và phát triển
- **Primary keyword:** Da Nang master plan 2021–2030
- **Cover prompt:** Editorial urban-planning photograph of the city skyline and river with planned development zones, Da Nang, Vietnam. Clear daylight, wide elevated angle, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Already published as `da-nang-master-plan-2021-2030`; refresh and expand rather than creating a duplicate.

#### U02 · Da Nang Urban Planning: Key Development Areas

- **Slug:** `da-nang-urban-planning-key-development-areas`
- **Category:** `urban`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Quy hoạch đô thị Đà Nẵng: Các khu vực phát triển chính
- **Primary keyword:** Da Nang urban planning
- **Cover prompt:** Editorial urban-planning photograph of an aerial view of key development areas along the Han River, Da Nang, Vietnam. Clear daylight, wide elevated angle, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### U03 · Major Infrastructure Projects Shaping Da Nang

- **Slug:** `major-infrastructure-projects-da-nang`
- **Category:** `urban`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Những dự án hạ tầng lớn đang định hình Đà Nẵng
- **Primary keyword:** Da Nang infrastructure projects
- **Cover prompt:** Editorial urban-planning photograph of a new bridge and road interchange under construction, Da Nang, Vietnam. Clear daylight, wide elevated angle, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### U04 · The Future of Da Nang's Coastal Development

- **Slug:** `future-da-nang-coastal-development`
- **Category:** `urban`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Tương lai phát triển ven biển của Đà Nẵng
- **Primary keyword:** Da Nang coastal development
- **Cover prompt:** Editorial urban-planning photograph of the coastline with beachfront towers and open green space, Da Nang, Vietnam. Clear daylight, wide elevated angle, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### U05 · Da Nang Transportation and Infrastructure Development

- **Slug:** `da-nang-transportation-infrastructure`
- **Category:** `urban`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Giao thông và hạ tầng Đà Nẵng
- **Primary keyword:** Da Nang transportation and infrastructure
- **Cover prompt:** Editorial urban-planning photograph of a modern airport terminal and highway interchange, Da Nang, Vietnam. Clear daylight, wide elevated angle, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### U06 · Lien Chieu Port: Potential Impact on Da Nang Real Estate

- **Slug:** `lien-chieu-port-impact-da-nang-real-estate`
- **Category:** `urban`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Cảng Liên Chiểu: Tác động đến bất động sản Đà Nẵng
- **Primary keyword:** Lien Chieu Port Da Nang
- **Cover prompt:** Editorial urban-planning photograph of Lien Chieu Port with cargo ships and cranes, Da Nang, Vietnam. Clear daylight, wide elevated angle, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Verify the latest construction timeline and approved scope before publishing.

#### U07 · Da Nang International Airport Expansion and Urban Growth

- **Slug:** `da-nang-airport-expansion-urban-growth`
- **Category:** `urban`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Mở rộng sân bay Đà Nẵng và tăng trưởng đô thị
- **Primary keyword:** Da Nang airport expansion
- **Cover prompt:** Editorial urban-planning photograph of the international airport terminal with aircraft and the city beyond, Da Nang, Vietnam. Clear daylight, wide elevated angle, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Verify the current expansion plan and timeline with the airport or a current official source.

#### U08 · New Urban Areas and Residential Development in Da Nang

- **Slug:** `new-urban-areas-residential-development-da-nang`
- **Category:** `urban`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Các khu đô thị mới và phát triển nhà ở tại Đà Nẵng
- **Primary keyword:** new urban areas Da Nang
- **Cover prompt:** Editorial urban-planning photograph of a new residential urban area with wide roads and landscaping, Da Nang, Vietnam. Clear daylight, wide elevated angle, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### U09 · How Infrastructure Development Influences Property Values

- **Slug:** `infrastructure-development-property-values`
- **Category:** `urban`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Hạ tầng tác động đến giá trị bất động sản như thế nào
- **Primary keyword:** infrastructure and property values
- **Cover prompt:** Editorial urban-planning photograph of a road and bridge corridor connecting neighbourhoods, Da Nang, Vietnam. Clear daylight, wide elevated angle, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### U10 · Da Nang's Long-Term Development Strategy

- **Slug:** `da-nang-long-term-development-strategy`
- **Category:** `urban`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Chiến lược phát triển dài hạn của Đà Nẵng
- **Primary keyword:** Da Nang long-term development strategy
- **Cover prompt:** Editorial urban-planning photograph of a green coastal city with long-term transport corridors, Da Nang, Vietnam. Clear daylight, wide elevated angle, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

### 4. Living in Da Nang

#### L01 · Living in Da Nang: A Complete Guide for Expats

- **Slug:** `living-in-da-nang-foreigners`
- **Category:** `living`
- **Seed status:** Already published as `living-in-da-nang-foreigners` — refresh and expand.
- **Vietnamese title:** Sống tại Đà Nẵng: Cẩm nang đầy đủ cho người nước ngoài
- **Primary keyword:** living in Da Nang for expats
- **Cover prompt:** Lifestyle editorial photograph of a foreign resident working from a bright apartment, Da Nang, Vietnam. Warm natural light, candid but clean composition, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Already published as `living-in-da-nang-foreigners`; refresh and expand rather than creating a duplicate.

#### L02 · Cost of Living in Da Nang in 2027

- **Slug:** `cost-of-living-da-nang-2027`
- **Category:** `living`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Chi phí sinh hoạt tại Đà Nẵng năm 2027
- **Primary keyword:** cost of living in Da Nang 2027
- **Cover prompt:** Lifestyle editorial photograph of a Vietnamese coffee, lunch and grocery receipt arranged on a table, Da Nang, Vietnam. Warm natural light, candid but clean composition, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Use sourced, dated cost ranges for rent, food, transport, utilities and healthcare.

#### L03 · Best Neighborhoods in Da Nang for Foreign Residents

- **Slug:** `best-neighborhoods-da-nang-foreign-residents`
- **Category:** `living`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Những khu phố tốt nhất cho người nước ngoài tại Đà Nẵng
- **Primary keyword:** best neighborhoods in Da Nang for expats
- **Cover prompt:** Lifestyle editorial photograph of a tree-lined neighbourhood with cafes and apartment buildings, Da Nang, Vietnam. Warm natural light, candid but clean composition, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### L04 · Renting an Apartment in Da Nang: What to Expect

- **Slug:** `renting-apartment-da-nang-what-to-expect`
- **Category:** `living`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Thuê căn hộ tại Đà Nẵng: Những điều cần biết
- **Primary keyword:** renting an apartment in Da Nang
- **Cover prompt:** Lifestyle editorial photograph of a rental apartment viewing with keys on a kitchen counter, Da Nang, Vietnam. Warm natural light, candid but clean composition, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### L05 · Long-Term Living in Da Nang: Pros and Cons

- **Slug:** `long-term-living-da-nang-pros-cons`
- **Category:** `living`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Sống lâu dài tại Đà Nẵng: Ưu và nhược điểm
- **Primary keyword:** long-term living in Da Nang
- **Cover prompt:** Lifestyle editorial photograph of a relaxed expat couple walking along My Khe Beach, seen from behind, Da Nang, Vietnam. Warm natural light, candid but clean composition, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### L06 · Healthcare and International Hospitals in Da Nang

- **Slug:** `healthcare-international-hospitals-da-nang`
- **Category:** `living`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Chăm sóc sức khỏe và bệnh viện quốc tế tại Đà Nẵng
- **Primary keyword:** healthcare in Da Nang
- **Cover prompt:** Lifestyle editorial photograph of a modern international hospital reception, Da Nang, Vietnam. Warm natural light, candid but clean composition, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Verify hospital names, services and insurance acceptance with current official sources.

#### L07 · International Schools in Da Nang: A Guide for Families

- **Slug:** `international-schools-da-nang-families`
- **Category:** `living`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Trường quốc tế tại Đà Nẵng: Hướng dẫn cho gia đình
- **Primary keyword:** international schools in Da Nang
- **Cover prompt:** Lifestyle editorial photograph of children in school uniforms arriving at an international school, seen from behind, Da Nang, Vietnam. Warm natural light, candid but clean composition, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Verify curricula, fees and admissions with the schools; fees change frequently.

#### L08 · Working Remotely from Da Nang

- **Slug:** `working-remotely-from-da-nang`
- **Category:** `living`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Làm việc từ xa tại Đà Nẵng
- **Primary keyword:** working remotely from Da Nang
- **Cover prompt:** Lifestyle editorial photograph of a remote worker at a laptop in a coworking space, Da Nang, Vietnam. Warm natural light, candid but clean composition, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### L09 · Best Residential Areas Near My Khe Beach

- **Slug:** `residential-areas-near-my-khe-beach`
- **Category:** `living`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Những khu dân cư tốt nhất gần biển Mỹ Khê
- **Primary keyword:** residential areas near My Khe Beach
- **Cover prompt:** Lifestyle editorial photograph of apartment buildings and cafes near My Khe Beach, Da Nang, Vietnam. Warm natural light, candid but clean composition, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### L10 · Moving to Da Nang: A Checklist for Foreigners

- **Slug:** `moving-to-da-nang-checklist-foreigners`
- **Category:** `living`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Chuyển đến Đà Nẵng: Danh sách cần chuẩn bị cho người nước ngoài
- **Primary keyword:** moving to Da Nang checklist
- **Cover prompt:** Lifestyle editorial photograph of a suitcase and travel documents in a new apartment, Da Nang, Vietnam. Warm natural light, candid but clean composition, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

### 5. Legal Guide

#### G01 · Can Foreigners Buy Property in Vietnam?

- **Slug:** `foreign-ownership-guide-vietnam`
- **Category:** `legal`
- **Seed status:** Already published as `foreign-ownership-guide-vietnam` — refresh and expand.
- **Vietnamese title:** Người nước ngoài có thể mua bất động sản tại Việt Nam không?
- **Primary keyword:** can foreigners buy property in Vietnam
- **Cover prompt:** Clean editorial photograph of a foreign buyer and lawyer reviewing a property contract, hands and documents in focus, Da Nang, Vietnam. Soft daylight, neutral desk or office setting, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Already published as `foreign-ownership-guide-vietnam`; refresh and expand rather than creating a duplicate.

#### G02 · A Complete Guide to Buying Property in Vietnam as a Foreigner

- **Slug:** `buying-property-vietnam-foreigner-guide`
- **Category:** `legal`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Hướng dẫn đầy đủ về mua bất động sản tại Việt Nam cho người nước ngoài
- **Primary keyword:** buying property in Vietnam as a foreigner
- **Cover prompt:** Clean editorial photograph of a complete set of Vietnamese property documents and keys, Da Nang, Vietnam. Soft daylight, neutral desk or office setting, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Legal review required before publishing.

#### G03 · The 30% Foreign Ownership Quota Explained

- **Slug:** `vietnam-foreign-ownership-quota-30-percent`
- **Category:** `legal`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Hạn mức sở hữu 30% của người nước ngoài được giải thích
- **Primary keyword:** Vietnam 30% foreign ownership quota
- **Cover prompt:** Clean editorial photograph of an apartment building exterior with a subtle ownership motif, Da Nang, Vietnam. Soft daylight, neutral desk or office setting, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Explain the quota precisely and cite the current law; legal review required.

#### G04 · Freehold vs Leasehold Property in Vietnam

- **Slug:** `freehold-vs-leasehold-vietnam`
- **Category:** `legal`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Sở hữu vĩnh viễn và sở hữu có thời hạn tại Việt Nam
- **Primary keyword:** freehold vs leasehold Vietnam
- **Cover prompt:** Clean editorial photograph of two sets of keys representing freehold and leasehold property, Da Nang, Vietnam. Soft daylight, neutral desk or office setting, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### G05 · How Long Can Foreigners Own Property in Vietnam?

- **Slug:** `how-long-foreigners-own-property-vietnam`
- **Category:** `legal`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Người nước ngoài được sở hữu bất động sản tại Việt Nam bao lâu?
- **Primary keyword:** how long can foreigners own property in Vietnam
- **Cover prompt:** Clean editorial photograph of a calendar and property title document on a desk, Da Nang, Vietnam. Soft daylight, neutral desk or office setting, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### G06 · What Is a Pink Book in Vietnam?

- **Slug:** `what-is-pink-book-vietnam`
- **Category:** `legal`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Sổ hồng là gì?
- **Primary keyword:** pink book Vietnam
- **Cover prompt:** Clean editorial photograph of a Vietnamese pink book property title held in hands, Da Nang, Vietnam. Soft daylight, neutral desk or office setting, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### G07 · Can Foreigners Buy Land in Vietnam?

- **Slug:** `can-foreigners-buy-land-vietnam`
- **Category:** `legal`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Người nước ngoài có được mua đất tại Việt Nam không?
- **Primary keyword:** can foreigners buy land in Vietnam
- **Cover prompt:** Clean editorial photograph of a plot of land with a boundary marker, Da Nang, Vietnam. Soft daylight, neutral desk or office setting, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### G08 · Property Taxes and Fees in Vietnam

- **Slug:** `property-taxes-fees-vietnam`
- **Category:** `legal`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Thuế và phí bất động sản tại Việt Nam
- **Primary keyword:** property taxes and fees in Vietnam
- **Cover prompt:** Clean editorial photograph of property tax and fee documents with a calculator, Da Nang, Vietnam. Soft daylight, neutral desk or office setting, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Tax rates and fees change; cite current official sources and add a tax-review flag.

#### G09 · How to Transfer Property Ownership in Vietnam

- **Slug:** `transfer-property-ownership-vietnam`
- **Category:** `legal`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Cách chuyển nhượng quyền sở hữu bất động sản tại Việt Nam
- **Primary keyword:** transfer property ownership in Vietnam
- **Cover prompt:** Clean editorial photograph of a notary desk with property transfer documents, Da Nang, Vietnam. Soft daylight, neutral desk or office setting, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### G10 · Legal Documents Required for Foreign Property Buyers

- **Slug:** `legal-documents-foreign-property-buyers`
- **Category:** `legal`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Giấy tờ pháp lý cần thiết cho người nước ngoài mua bất động sản
- **Primary keyword:** legal documents for foreign property buyers
- **Cover prompt:** Clean editorial photograph of a checklist of legal documents for a foreign property buyer, Da Nang, Vietnam. Soft daylight, neutral desk or office setting, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Legal review required; document requirements can change.

### 6. News & Updates

#### N01 · Da Nang Real Estate News – December 2026

- **Slug:** `da-nang-real-estate-news-december-2026`
- **Category:** `news`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Tin bất động sản Đà Nẵng – Tháng 12/2026
- **Primary keyword:** Da Nang real estate news December 2026
- **Cover prompt:** Documentary editorial photograph of the city skyline in December with holiday lights, Da Nang, Vietnam. Current-day setting, natural light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Recurring monthly roundup: update the date, sources and figures at publication.

#### N02 · Latest Property Market Updates in Da Nang

- **Slug:** `latest-property-market-updates-da-nang`
- **Category:** `news`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Cập nhật mới nhất về thị trường bất động sản Đà Nẵng
- **Primary keyword:** Da Nang property market updates
- **Cover prompt:** Documentary editorial photograph of a newspaper-style desk with property reports, Da Nang, Vietnam. Current-day setting, natural light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Recurring update; keep it current or archive it when stale.

#### N03 · New Infrastructure Projects Announced in Da Nang

- **Slug:** `new-infrastructure-projects-da-nang`
- **Category:** `news`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Các dự án hạ tầng mới được công bố tại Đà Nẵng
- **Primary keyword:** new infrastructure projects Da Nang
- **Cover prompt:** Documentary editorial photograph of a new road and bridge project, Da Nang, Vietnam. Current-day setting, natural light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### N04 · Vietnam Real Estate Policy Updates

- **Slug:** `vietnam-real-estate-policy-updates`
- **Category:** `news`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Cập nhật chính sách bất động sản Việt Nam
- **Primary keyword:** Vietnam real estate policy updates
- **Cover prompt:** Documentary editorial photograph of policy documents and a government building, Da Nang, Vietnam. Current-day setting, natural light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Policy content requires legal review and an effective date.

#### N05 · New Residential Projects in Da Nang

- **Slug:** `new-residential-projects-da-nang`
- **Category:** `news`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Các dự án nhà ở mới tại Đà Nẵng
- **Primary keyword:** new residential projects Da Nang
- **Cover prompt:** Documentary editorial photograph of new residential towers rising, Da Nang, Vietnam. Current-day setting, natural light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Verify project status with the developer or official announcements.

#### N06 · Da Nang Economic and Tourism Development Updates

- **Slug:** `da-nang-economic-tourism-development-updates`
- **Category:** `news`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Cập nhật phát triển kinh tế và du lịch Đà Nẵng
- **Primary keyword:** Da Nang economy and tourism updates
- **Cover prompt:** Documentary editorial photograph of the beachfront with tourists and resort towers, Da Nang, Vietnam. Current-day setting, natural light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### N07 · Important Changes in Foreign Property Ownership Regulations

- **Slug:** `foreign-property-ownership-regulation-changes`
- **Category:** `news`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Những thay đổi quan trọng về quy định sở hữu bất động sản của người nước ngoài
- **Primary keyword:** foreign property ownership regulations Vietnam
- **Cover prompt:** Documentary editorial photograph of a foreign buyer reading updated property regulations, Da Nang, Vietnam. Current-day setting, natural light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Legal review required; state the effective date and source.

#### N08 · Central Vietnam Investment and Development News

- **Slug:** `central-vietnam-investment-development-news`
- **Category:** `news`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Tin tức đầu tư và phát triển miền Trung Việt Nam
- **Primary keyword:** central Vietnam investment news
- **Cover prompt:** Documentary editorial photograph of the central Vietnam coast with city and heritage landmarks, central Vietnam. Current-day setting, natural light, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

### 7. Project Reviews

#### P01 · Best Luxury Apartment Projects in Da Nang

- **Slug:** `best-luxury-apartment-projects-da-nang`
- **Category:** `projects`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Những dự án căn hộ cao cấp tốt nhất tại Đà Nẵng
- **Primary keyword:** best luxury apartments in Da Nang
- **Cover prompt:** Architectural photograph of a luxury apartment lobby with sea views, Da Nang, Vietnam. Blue-hour or clear daylight, wide composition, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### P02 · Sun Ponte Residence: Project Overview and Investment Insights

- **Slug:** `sun-ponte-residence-project-overview`
- **Category:** `projects`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Sun Ponte Residence: Tổng quan dự án và góc nhìn đầu tư
- **Primary keyword:** Sun Ponte Residence
- **Cover prompt:** Architectural photograph of Sun Ponte Residence's riverside towers at dusk, Da Nang, Vietnam. Blue-hour or clear daylight, wide composition, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Verify all project details and pricing with current developer materials.

#### P03 · Masteri Rivera Da Nang: Location, Facilities and Property Overview

- **Slug:** `masteri-rivera-da-nang-overview`
- **Category:** `projects`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Masteri Rivera Đà Nẵng: Vị trí, tiện ích và tổng quan bất động sản
- **Primary keyword:** Masteri Rivera Da Nang
- **Cover prompt:** Architectural photograph of Masteri Rivera's modern apartment towers and pool, Da Nang, Vietnam. Blue-hour or clear daylight, wide composition, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Verify all project details and pricing with current developer materials.

#### P04 · Wyndham Soleil Da Nang: A Project Overview

- **Slug:** `wyndham-soleil-da-nang-overview`
- **Category:** `projects`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Wyndham Soleil Đà Nẵng: Tổng quan dự án
- **Primary keyword:** Wyndham Soleil Da Nang
- **Cover prompt:** Architectural photograph of Wyndham Soleil's beachfront towers, Da Nang, Vietnam. Blue-hour or clear daylight, wide composition, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Verify all project details and pricing with current developer materials.

#### P05 · Altara Suites Da Nang: Residential Property Overview

- **Slug:** `altara-suites-da-nang-overview`
- **Category:** `projects`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Altara Suites Đà Nẵng: Tổng quan bất động sản nhà ở
- **Primary keyword:** Altara Suites Da Nang
- **Cover prompt:** Architectural photograph of Altara Suites' serviced apartment exterior, Da Nang, Vietnam. Blue-hour or clear daylight, wide composition, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Verify all project details and pricing with current developer materials.

#### P06 · Hiyori Garden Tower: Living in the City Center

- **Slug:** `hiyori-garden-tower-city-center`
- **Category:** `projects`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Hiyori Garden Tower: Sống giữa trung tâm thành phố
- **Primary keyword:** Hiyori Garden Tower
- **Cover prompt:** Architectural photograph of Hiyori Garden Tower in the city centre, Da Nang, Vietnam. Blue-hour or clear daylight, wide composition, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Verify all project details and pricing with current developer materials.

#### P07 · Comparing Coastal Apartments in Da Nang

- **Slug:** `comparing-coastal-apartments-da-nang`
- **Category:** `projects`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** So sánh các căn hộ ven biển tại Đà Nẵng
- **Primary keyword:** coastal apartments Da Nang
- **Cover prompt:** Architectural photograph of two coastal apartment towers side by side above the beach, Da Nang, Vietnam. Blue-hour or clear daylight, wide composition, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### P08 · Best River-View Apartments in Da Nang

- **Slug:** `best-river-view-apartments-da-nang`
- **Category:** `projects`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Những căn hộ view sông đẹp nhất Đà Nẵng
- **Primary keyword:** river view apartments Da Nang
- **Cover prompt:** Architectural photograph of a river-view apartment balcony overlooking the Han River, Da Nang, Vietnam. Blue-hour or clear daylight, wide composition, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

#### P09 · New Residential Projects to Watch in Da Nang

- **Slug:** `new-residential-projects-to-watch-da-nang`
- **Category:** `projects`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Những dự án nhà ở mới đáng chú ý tại Đà Nẵng
- **Primary keyword:** new residential projects Da Nang
- **Cover prompt:** Architectural photograph of a cluster of new residential towers, Da Nang, Vietnam. Blue-hour or clear daylight, wide composition, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.
- **Notes:** Verify project status with the developer or official announcements.

#### P10 · How to Choose the Right Apartment Project in Da Nang

- **Slug:** `choose-right-apartment-project-da-nang`
- **Category:** `projects`
- **Seed status:** New draft (seeded in `src/lib/data/blog-fixtures.ts`).
- **Vietnamese title:** Cách chọn dự án căn hộ phù hợp tại Đà Nẵng
- **Primary keyword:** how to choose an apartment project in Da Nang
- **Cover prompt:** Architectural photograph of a buyer and agent comparing apartment floor plans, hands and documents in focus, Da Nang, Vietnam. Blue-hour or clear daylight, wide composition, 3:2 landscape, photorealistic, high detail, no text, no logos, no watermarks.

---

## 7. Cover image prompt rules

Every cover is AI-generated from the prompt in its article block. Paste the prompt into the image generator, review the result for accuracy, then upload it through the media pipeline.

- **Aspect ratio:** 3:2 landscape (the site renders images at 1200×800).
- **Style:** photorealistic editorial photography, natural light, clean composition, high detail.
- **Do not include:** text, logos, watermarks, borders, collages, split screens, distorted signage, or identifiable private individuals.
- **Consistency:** keep the look consistent within a category so the blog index feels coherent.
- **Accuracy:** for specific projects, depict the real public architecture if you are confident; otherwise use a clearly illustrative but plausible exterior and say so in the caption.
- **File naming:** `blog/<slug>-cover.webp`.
- **Cover alt text:** describe what is visible, not the article topic.

**Category style presets**

- **Travel:** editorial travel photography, golden-hour or soft morning light.
- **Market:** editorial real-estate photography, bright natural light.
- **Urban:** editorial urban-planning photography, wide elevated angle, clear daylight.
- **Living:** lifestyle editorial photography, warm natural light, candid but clean.
- **Legal:** clean editorial photography, soft daylight, neutral desk or office setting.
- **News:** documentary editorial photography, current-day setting, natural light.
- **Projects:** architectural photography, blue-hour or clear daylight, wide composition.

---

## 8. Inline image rules

The article-generation model writes the inline-image prompts as part of its output. Use the same AI image-generation workflow as the cover, then replace each `{{IMAGE_n}}` placeholder with the uploaded image URL.

- Use **2–3 inline images per article**.
- Place each image **after a relevant `##` section**, never in the intro and never back-to-back.
- Show something specific: a place, a property, a document, a transport option, a neighbourhood, or a lifestyle scene.
- Prefer documents, desks, and cityscapes for legal and news articles; avoid close-up faces.
- Markdown format:

```markdown
![Descriptive alt text]({{IMAGE_1}})

*Optional caption in italics.*
```

- The image generator produces a 3:2 landscape image. The site crops responsively, so keep the subject centred.
- **File naming:** `blog/<slug>-inline-1.webp`, `blog/<slug>-inline-2.webp`, etc.
- Do not use an image of a specific project or business unless the article is about that project or business and the image is accurate.

---

## 9. Markdown formatting rules

The public article page renders Markdown with GitHub-flavoured Markdown (tables, task lists, strikethrough) through `react-markdown` + `remark-gfm`. The body is stored as Markdown, so formatting is preserved.

**Do**

- Start sections at `##`; use `###` for subsections.
- Leave a blank line between paragraphs, lists, headings, and images.
- Use short paragraphs (2–4 sentences).
- Use bulleted lists for tips and numbered lists for steps.
- Use **bold** for key terms and *italics* sparingly.
- Use `>` blockquotes for a single practical tip or warning.
- Use GFM tables for comparisons (maximum 4 columns).
- Use relative internal links such as `/buy`, `/rent`, `/homes`, `/contact`, and `/blog/<slug>`.
- Use absolute `https://` links for sources.
- Put each image on its own line, with alt text.
- Add a short italic caption under an image only when it adds information.

**Do not**

- Do not use `#` H1 headings; the page already renders the title as the H1.
- Do not use raw HTML, iframes, scripts, or embedded widgets.
- Do not use emojis, footnotes, or reference-style links.
- Do not use horizontal rules as decoration.
- Do not stuff keywords or repeat the title verbatim in every section.
- Do not include a "Sources" list as bare URLs; use linked titles with publisher and date.

**Body skeleton**

```markdown
## Why this matters

Two or three sentences that name the reader's situation and what the article will help them do.

![Descriptive alt text]({{IMAGE_1}})

*Optional caption that adds context.*

## What you need to know

- A concrete point with a number, place, or step.
- Another point.
- A third point.

> **Tip:** One practical warning or shortcut.

## How it works in practice

Short paragraphs, followed by a numbered list for a process:

1. First step.
2. Second step.
3. Third step.

![Descriptive alt text]({{IMAGE_2}})

## Comparison

| Option | Best for | Watch out for |
| --- | --- | --- |
| Option A | ... | ... |
| Option B | ... | ... |

## FAQ

### Is this relevant to foreign buyers?

A short, direct answer.

### What should I check before committing?

A short, direct answer.

## Key takeaways

- Takeaway one.
- Takeaway two.
- Takeaway three.

Ready to compare your options? [Talk to the YOW Realty team](/contact) about your plans.
```

---

## 10. SEO checklist

- [ ] Primary keyword appears in the title, the intro, at least one `##`, and naturally in the body.
- [ ] Title is 50–60 characters where possible and reads like a real article, not a keyword string.
- [ ] Excerpt is 140–160 characters, includes the primary keyword, and gives the reader a reason to click.
- [ ] Each `##` is descriptive and scannable.
- [ ] The article answers the search intent in the first 150 words.
- [ ] Internal links point to relevant YOW pages and at least one related article.
- [ ] External links go to authoritative, current sources.
- [ ] Image alt text is descriptive and not keyword-stuffed.
- [ ] No duplicate content from another article in this plan. Cross-link instead.
- [ ] For news, the date is visible in the title or intro and the article says when it was updated.

---

## 11. Reference leads from the brief

These are the reference links supplied in the Google Doc. Treat them as **leads, not verified sources**: the writing model must open them, check currency, and cite the authoritative source it actually uses.

**Travel & Lifestyle**

- Danang : Que Voir et Faire ? - Voyage Vietnam - Terra Indochina
- Bãi biển Mỹ Khê ở đâu? Kinh nghiệm du lịch tại bãi biển Mỹ Khê
- Đường Trần Phú (Hội An): một trong những con đường đẹp nhất hành tinh | Thời Đại

**Real Estate Market**

- 3 bedroom apartment for sale at The Legend City Da Nang
- Sun Group “trình làng” tổ hợp BĐS dòng tiền cận biển Mỹ Khê, Đà Nẵng
- Da Nang's housing market thrives thanks to a series of major infrastructure projects

**Urban Planning & Development**

- Điều chỉnh quy hoạch chung thành phố Đà Nẵng đến năm 2030, tầm nhìn đến năm 2045
- Kiểm tra cầu Quảng Đà, lãnh đạo Đà Nẵng gọi điện cho lãnh đạo thị xã Điện Bàn, tỉnh Quảng Nam
- Da Nang approves planning for airport urban zone - VnEconomy

**Living in Da Nang**

- My Khe Beach: Discover Asia’s Hidden Coastal Gem in Da Nang
- Tổng quan về khu đô thị Hòa Xuân - GĐ 1A TP Đà Nẵng
- The Point Villa Da Nang, Da Nang: Info, Photos, Reviews | Book at Hotels.com

**Legal Guide**

- Legal Considerations for Foreigners Buying Apartments in Vietnam
- TP.HCM: Khan hiếm căn hộ có sổ hồng - Tuổi Trẻ Online
- Sắp tới mua bán nhà đất có phải công chứng? - Tuổi Trẻ Online

**News & Updates**

- Giải mã sức hút đến từ căn hộ trung tâm Đà Nẵng | Báo điện tử Tiền Phong
- [Photostory] Dự án Olalani Riverside Towers đang xây dựng ở Đà Nẵng
- Đà Nẵng tiếp tục đầu tư phát triển mạnh hạ tầng giao thông

**Project Reviews**

- Sun Ponte Residence: Căn hộ ven sông Hàn đẳng cấp tại Đà Nẵng
- Masteri Rivera Đà Nẵng - Giá bán, CSBH mới nhất CĐT
- Updated progress at Wyndham Soleil Da Nang project in the 25th week

---

## 12. Existing seed posts

Six posts already exist and are published. Five map directly to plan titles; the 2026 market post is an extra edition that is not one of the 68 plan titles. Refresh or expand the five existing plan posts rather than creating duplicate slugs.

| Doc section | Existing slug | Existing title |
| --- | --- | --- |
| Travel & Lifestyle | `top-things-to-do-in-da-nang` | Top Things to Do in Da Nang |
| Travel & Lifestyle | `best-beaches-in-da-nang` | Best Beaches in Da Nang |
| Real Estate Market | `da-nang-real-estate-market-2026` | Da Nang Real Estate Market in 2026 |
| Urban Planning & Development | `da-nang-master-plan-2021-2030` | Da Nang Master Plan 2021–2030: What It Means for Property Buyers |
| Living in Da Nang | `living-in-da-nang-foreigners` | Living in Da Nang: A Guide for Foreign Residents |
| Legal Guide | `foreign-ownership-guide-vietnam` | Foreign Ownership of Property in Vietnam: What to Know |

> The 2026 market post and the planned 2027 overview (`da-nang-real-estate-market-overview-2027`) cover similar ground. Decide before publishing whether to refresh the 2026 post into a 2027 edition or keep both as separate yearly outlooks; if both stay, cross-link them and make the year difference clear in the titles.

---

## 13. QA / definition of done

Before a post is marked ready:

- [ ] Both languages are complete, natural, and consistent with each other.
- [ ] Word count is within 900–1,200 per language.
- [ ] Markdown renders correctly: headings, lists, tables, links, and images.
- [ ] No `#` H1 in the body.
- [ ] 2–3 inline images with prompts, alt text, captions, and placements.
- [ ] Cover prompt and cover alt text are present.
- [ ] Every factual claim is sourced or marked for review.
- [ ] No invented prices, statistics, policies, or project details.
- [ ] Legal/tax/financial articles include the disclaimer and "get professional advice" note.
- [ ] CTA links to a real page (`/contact`, `/buy`, or `/rent`).
- [ ] Internal links point to pages that exist.
- [ ] SEO title and excerpt meet the length targets.
- [ ] No duplicate topic or slug from another article in the plan.
- [ ] A human has reviewed names, dates, prices, and legal statements.

---

## 14. Handoff and publishing

1. Save the model output as one JSON file per article, e.g. `tickets/output/T03.json`.
2. Review it against Section 13.
3. Generate the cover and inline images from the prompts.
4. Upload the images to R2 (or the media pipeline) and replace every `{{IMAGE_n}}` placeholder in both bodies with the final URL.
5. In `/admin/blog`, create or edit the post:
   - Paste the Vietnamese and English titles, excerpts, and bodies.
   - Set the category and slug from the block.
   - Upload the cover and set both alt texts.
   - Keep the status as **draft** until review is complete.
6. Publish, then add the slug to the sitemap if the site does not generate it automatically.

**Alternative: update the seed fixtures**

The 63 new titles are already present as drafts in `src/lib/data/blog-fixtures.ts`. If you prefer to keep content in code, replace the draft's `title`, `excerpt`, and `body` with the generated copy, add the cover image fields, and run:

```bash
npm run db:migrate   # adds the news/projects categories
npm run db:seed      # inserts any missing slugs; existing rows are skipped
```

Use `npm run db:seed:reset` only in local development, and only after confirming it is safe to delete the seeded listings, districts, and blog posts.
