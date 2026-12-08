import type { Locale } from "@/i18n/routing";
import type { LocalizedText } from "@/types/blog";

import type { BlogCategory } from "./blog-categories";

/**
 * Seed fixtures for Blog & Insights.
 *
 * Public pages read published posts from Postgres. This file only populates a
 * fresh database (`npm run db:seed`); after that, staff edit posts in
 * `/admin/blog`. Cover source images live under `scripts/fixtures/blog` and are
 * imported into the R2 `blog/` folder by `npm run media:import-blog`.
 *
 * Draft fixtures carry the planned content plan but no cover image or publish
 * date yet. `tickets/blog-content-plan.md` contains the prompts used to write
 * the full bilingual articles and generate their cover/interleaved images.
 */
export interface BlogFixture {
  slug: string;
  /** ISO date (`YYYY-MM-DD`), required for published fixtures. */
  date?: string;
  category: BlogCategory;
  /** Defaults to `published` when omitted. */
  status?: "draft" | "published";
  image?: {
    /** Public R2 key, e.g. `blog/<hash>-1200.avif`. */
    src: string;
    /** Local source imported by `scripts/import-blog-media.ts`. */
    source: string;
    alt: LocalizedText;
  };
  title: LocalizedText;
  excerpt: LocalizedText;
  body: Record<Locale, readonly string[]>;
}

/**
 * Draft posts from the content plan. They deliberately have no cover image or
 * date: staff finish the copy and generate the imagery before publishing.
 */
function draft(post: {
  slug: string;
  category: BlogCategory;
  title: LocalizedText;
  excerpt: LocalizedText;
}): BlogFixture {
  return {
    ...post,
    status: "draft",
    body: {
      vi: [
        `Bài viết “${post.title.vi}” đang được hoàn thiện. Nội dung sẽ cung cấp thông tin thực tế, cập nhật cho người nước ngoài, cư dân và nhà đầu tư quan tâm đến Đà Nẵng.`,
      ],
      en: [
        `The article “${post.title.en}” is in preparation. It will provide practical, up-to-date guidance for expats, foreign residents and investors interested in Da Nang.`,
      ],
    },
  };
}

export const BLOG_FIXTURES: readonly BlogFixture[] = [
  {
    slug: "top-things-to-do-in-da-nang",
    date: "2026-12-08",
    category: "travel",
    image: {
      src: "blog/324ae0cba9e98e62-1200.avif",
      source: "scripts/fixtures/blog/da-nang-beaches.webp",
      alt: {
        vi: "Bãi biển Đà Nẵng với cát trắng và sóng nhẹ lúc hoàng hôn",
        en: "Da Nang beach with white sand and gentle waves at sunset",
      },
    },
    title: {
      vi: "Những trải nghiệm không thể bỏ lỡ tại Đà Nẵng",
      en: "Top Things to Do in Da Nang",
    },
    excerpt: {
      vi: "Từ những bãi biển ngập nắng đến Ngũ Hành Sơn, khám phá những trải nghiệm làm nên sức hút của Đà Nẵng.",
      en: "From sunlit beaches to the Marble Mountains, discover the experiences that make Da Nang unforgettable.",
    },
    body: {
      vi: [
        "Đà Nẵng dành tặng những ai biết chậm lại. Hãy bắt đầu ngày mới bằng vòng dạo bộ dọc biển Mỹ Khê, rồi đi về phía nam tới Ngũ Hành Sơn để thăm chùa trong hang và ngắm toàn cảnh thành phố. Cầu Rồng phun lửa vào tối cuối tuần, còn đường dạo ven sông đẹp nhất sau khi trời tối.",
        "Ẩm thực cũng là một phần của hành trình: mì Quảng, bánh xèo và hải sản tươi ngon nhất khi thưởng thức tại những quán gia đình, tránh xa khu du lịch chính. Bạn nên dành ít nhất ba ngày để cảm nhận thành phố mà không vội vã, và giữ một buổi chiều cho cung đường đèo Hải Vân.",
      ],
      en: [
        "Da Nang rewards visitors who slow down. Start with a sunrise walk along My Khe Beach, then head south to the Marble Mountains for cave temples and city views. The Dragon Bridge breathes fire on weekend evenings, and the riverside promenade is at its best after dark.",
        "Food is part of the itinerary: mi quang, banh xeo and fresh seafood are best enjoyed at family-run spots away from the main tourist strip. Allow at least three days to see the city without rushing, and keep one afternoon free for the drive over Hai Van Pass.",
      ],
    },
  },
  {
    slug: "da-nang-real-estate-market-2026",
    date: "2026-12-05",
    category: "market",
    image: {
      src: "blog/23059f854519ee6a-1200.avif",
      source: "scripts/fixtures/blog/real-estate-market.webp",
      alt: {
        vi: "Các ban công của một tòa căn hộ cao tầng",
        en: "Balconies on a high-rise apartment building",
      },
    },
    title: {
      vi: "Thị trường bất động sản Đà Nẵng năm 2026",
      en: "Da Nang Real Estate Market in 2026",
    },
    excerpt: {
      vi: "Những xu hướng chính, dự án mới và cơ hội đầu tư đang định hình thị trường thành phố trong năm nay.",
      en: "Key trends, new projects and investment opportunities shaping the city this year.",
    },
    body: {
      vi: [
        "Thị trường bất động sản Đà Nẵng bước vào năm 2026 với nhu cầu tăng trở lại tại các khu ven biển và ven sông. Giá căn hộ ở Sơn Trà và Ngũ Hành Sơn giữ ổn định, trong khi biệt thự hoàn thiện gần biển tiếp tục thu hút cả người mua địa phương lẫn Việt kiều.",
        "Sôi động nhất là phân khúc căn hộ tầm trung trong khoảng cách đi bộ tới biển, nơi nhu cầu thuê từ người nước ngoài và khách du lịch giúp lợi suất ổn định. Người mua nên kiểm tra uy tín chủ đầu tư, tiến độ bàn giao và pháp lý dự án trước khi quyết định. Đội ngũ YOW Realty có thể chia sẻ bản đồ giá và các giao dịch so sánh mới nhất.",
      ],
      en: [
        "Da Nang's property market entered 2026 with renewed demand in the coastal and riverside districts. Apartment prices in Son Tra and Ngu Hanh Son have held firm, while finished villas near the beach continue to attract both local buyers and overseas Vietnamese.",
        "The strongest activity is in mid-range apartments within walking distance of the beach, where rental demand from expats and tourists supports steady yields. Buyers should verify the developer's track record, the project's completion schedule and the title before committing. Our team can share a current price map and comparable transactions.",
      ],
    },
  },
  {
    slug: "da-nang-master-plan-2021-2030",
    date: "2026-11-28",
    category: "urban",
    image: {
      src: "blog/cdf5fe8fc58fbf55-1200.avif",
      source: "scripts/fixtures/blog/master-plan.webp",
      alt: {
        vi: "Đường chân trời thành phố với các tòa nhà cao tầng lúc hoàng hôn",
        en: "City skyline with high-rise buildings at sunset",
      },
    },
    title: {
      vi: "Quy hoạch Đà Nẵng 2021–2030: Điều người mua cần biết",
      en: "Da Nang Master Plan 2021–2030: What It Means for Property Buyers",
    },
    excerpt: {
      vi: "Các dự án hạ tầng và phát triển đô thị lớn đang định hình tương lai của thành phố.",
      en: "Major infrastructure and urban development shaping the city's future.",
    },
    body: {
      vi: [
        "Quy hoạch giai đoạn 2021–2030 định hình hướng phát triển của Đà Nẵng trong thập kỷ tới: trung tâm ven sông dày đặc hơn, các khu dân cư phía đông mới và liên kết chặt hơn giữa sân bay, cảng và đường ven biển. Nhiều dự án nâng cấp đường và cầu đã thay đổi đáng kể thời gian di chuyển trong thành phố.",
        "Với người mua, quy hoạch quan trọng nhất ở những khu vực chưa chốt mục đích sử dụng đất. Đất gần hành lang giao thông dự kiến có thể tăng giá nhanh, nhưng cũng có nguy cơ bị điều chỉnh quy hoạch. Hãy kiểm tra bản đồ quy hoạch mới nhất, kế hoạch sử dụng đất đã phê duyệt và lối tiếp cận thực tế trước khi xem một con đường tương lai là chắc chắn.",
      ],
      en: [
        "The 2021–2030 master plan sets the direction for Da Nang's next decade: a denser riverside core, new eastern residential areas and stronger links between the airport, port and coastal road. Several road and bridge upgrades are already changing how quickly residents can cross the city.",
        "For buyers, the plan matters most where zoning is still flexible. Land near planned transport corridors can appreciate quickly, but it can also be reclassified. We recommend checking the latest zoning map, the approved land-use plan and the site's access before treating a future road as a certainty.",
      ],
    },
  },
  {
    slug: "best-beaches-in-da-nang",
    date: "2026-11-20",
    category: "travel",
    image: {
      src: "blog/d25809116cc5c675-1200.avif",
      source: "scripts/fixtures/blog/best-beaches.webp",
      alt: {
        vi: "Bờ biển nhiệt đới với hàng dừa và thuyền buồm",
        en: "Tropical shoreline lined with palm trees and a sailboat",
      },
    },
    title: {
      vi: "Những bãi biển đẹp nhất Đà Nẵng",
      en: "Best Beaches in Da Nang",
    },
    excerpt: {
      vi: "Khám phá những bãi biển đẹp nhất thành phố cho chuyến đi tiếp theo hoặc ngôi nhà mới của bạn.",
      en: "Explore the city's most beautiful beaches for your next trip or new home.",
    },
    body: {
      vi: [
        "Mỹ Khê là bãi biển thuận tiện nhất thành phố: dài, rộng và có nhiều quán cà phê, rất dễ kết hợp bơi buổi sáng với bữa sáng. Xa hơn về phía bắc, biển Nguyễn Tất Thành yên tĩnh hơn và được các gia đình địa phương yêu thích vào cuối chiều.",
        "Về phía nam, các bãi biển quanh Hội An và An Bàng mang nhịp sống chậm hơn với bờ cát mềm. Non Nước là lựa chọn cân bằng nếu bạn muốn ở gần Ngũ Hành Sơn. Dù chọn nơi nào, hãy bơi vào buổi sáng trước khi gió nổi và luôn quan sát cờ cảnh báo của nhân viên cứu hộ.",
      ],
      en: [
        "My Khe is the city's most convenient beach: long, wide and lined with cafes, making it easy to combine a morning swim with breakfast. Further north, Nguyen Tat Thanh beach is quieter and popular with local families in the late afternoon.",
        "South of the city, the beaches around Hoi An and An Bang offer a slower pace and a softer shoreline. Non Nuoc is a good middle ground if you want the Marble Mountains nearby. Wherever you choose, swim in the morning before the wind picks up and respect the flags set by lifeguards.",
      ],
    },
  },
  {
    slug: "living-in-da-nang-foreigners",
    date: "2026-11-15",
    category: "living",
    image: {
      src: "blog/af574e56a60c7fd6-1200.avif",
      source: "scripts/fixtures/blog/living-in-da-nang.webp",
      alt: {
        vi: "Ngôi nhà phố hiện đại sơn trắng với khu vườn",
        en: "Modern white townhouse with a garden",
      },
    },
    title: {
      vi: "Sống tại Đà Nẵng: Cẩm nang cho người nước ngoài",
      en: "Living in Da Nang: A Guide for Foreign Residents",
    },
    excerpt: {
      vi: "Chi phí sinh hoạt, cộng đồng người nước ngoài và những lời khuyên để bắt đầu cuộc sống mới.",
      en: "Cost of living, expat community and lifestyle tips for starting a new life here.",
    },
    body: {
      vi: [
        "Đà Nẵng là một trong những thành phố ven biển dễ sống nhất Đông Nam Á với người nước ngoài. Chi phí sinh hoạt thấp hơn Thành phố Hồ Chí Minh hay Hà Nội, sân bay gần trung tâm, và cộng đồng người làm việc từ xa, giáo viên cùng các gia đình ngày càng đông giúp thành phố có nhiều lựa chọn trường quốc tế, phòng khám và quán cà phê.",
        "Phần lớn người mới đến bắt đầu với căn hộ dịch vụ ở Sơn Trà hoặc Mỹ An, rồi chuyển sang thuê dài hạn khi đã quen các khu phố. Hãy chuẩn bị visa hợp lệ, chứng minh thu nhập khi thuê nhà và kiên nhẫn với thủ tục giấy tờ. Biết một chút tiếng Việt sẽ giúp bạn rất nhiều khi làm việc với chủ nhà và các dịch vụ địa phương.",
      ],
      en: [
        "Da Nang is one of Southeast Asia's easiest coastal cities for foreign residents. Daily costs are lower than in Ho Chi Minh City or Hanoi, the airport is close to the centre, and a growing community of remote workers, teachers and families supports a wide choice of international schools, clinics and cafes.",
        "Most newcomers start with a serviced apartment in Son Tra or My An, then move to a long-term rental once they know the neighbourhoods. Bring a valid visa, proof of income for a rental application and patience for paperwork. Learning a little Vietnamese goes a long way with landlords and local services.",
      ],
    },
  },
  {
    slug: "foreign-ownership-guide-vietnam",
    date: "2026-11-08",
    category: "legal",
    image: {
      src: "blog/274b09b62b2c2e04-1200.avif",
      source: "scripts/fixtures/blog/foreign-ownership.webp",
      alt: {
        vi: "Mô hình nhà và chìa khóa trên bàn gỗ",
        en: "Model house and keys on a wooden desk",
      },
    },
    title: {
      vi: "Người nước ngoài sở hữu nhà tại Việt Nam: Những điều cần biết",
      en: "Foreign Ownership of Property in Vietnam: What to Know",
    },
    excerpt: {
      vi: "Tỷ lệ sở hữu, thời hạn và các bước pháp lý cần kiểm tra trước khi mua căn hộ.",
      en: "Ownership quotas, lease terms and the legal checks to complete before buying an apartment.",
    },
    body: {
      vi: [
        "Người nước ngoài được sở hữu căn hộ tại Việt Nam nhưng quy định rất cụ thể. Số lượng căn hộ được sở hữu bị giới hạn theo tỷ lệ trong mỗi tòa nhà, đất vẫn thuộc hình thức thuê, và quyền sở hữu gắn với thời hạn của công trình. Cá nhân nước ngoài không được sở hữu đất lâu dài.",
        "Trước khi ký hợp đồng, hãy xác nhận dự án đủ điều kiện bán cho người nước ngoài, kiểm tra số căn đã được phân bổ cho khách nước ngoài và nhờ luật sư có chuyên môn rà soát hợp đồng mua bán. Thủ tục thường mất nhiều thời gian hơn giao dịch trong nước, vì vậy hãy tính toán thời gian và lưu giữ đầy đủ các văn bản phê duyệt.",
      ],
      en: [
        "Foreign buyers can own apartments in Vietnam, but the rules are specific. Ownership is limited to a set percentage of units in a building, the land remains leasehold, and the title is tied to the building's lifespan. Freehold ownership of land is not available to foreign individuals.",
        "Before signing, confirm the project is eligible for foreign ownership, check the developer's allocation of foreign-owned units and review the sale contract with a qualified lawyer. The process usually takes longer than a domestic purchase, so build time into your plan and keep copies of every approval.",
      ],
    },
  },

  // 1. Travel & Lifestyle (remaining titles)
  draft({
    slug: "ba-na-hills-golden-bridge",
    category: "travel",
    title: {
      vi: "Khám phá Bà Nà Hills và Cầu Vàng",
      en: "Discover Ba Na Hills and the Golden Bridge",
    },
    excerpt: {
      vi: "Lên kế hoạch một ngày tại Bà Nà Hills và Cầu Vàng với mẹo về thời điểm, vé và cách di chuyển từ Đà Nẵng.",
      en: "Plan a day at Ba Na Hills and the Golden Bridge, with practical tips on timing, tickets and getting there from Da Nang.",
    },
  }),
  draft({
    slug: "da-nang-to-hoi-an-travel-guide",
    category: "travel",
    title: {
      vi: "Từ Đà Nẵng đến Hội An: Cẩm nang di chuyển",
      en: "Da Nang to Hoi An: Travel Guide",
    },
    excerpt: {
      vi: "Cẩm nang di chuyển từ Đà Nẵng đến Hội An, gồm các lựa chọn phương tiện, thời gian và điểm dừng chân trên đường.",
      en: "A practical guide to travelling from Da Nang to Hoi An, including transport options, journey times and what to see along the way.",
    },
  }),
  draft({
    slug: "best-restaurants-cafes-da-nang",
    category: "travel",
    title: {
      vi: "Nhà hàng và quán cà phê đẹp nhất Đà Nẵng",
      en: "Best Restaurants and Cafes in Da Nang",
    },
    excerpt: {
      vi: "Ăn uống ở Đà Nẵng: từ quán ăn đường phố, nhà hàng gia đình đến quán cà phê có view đẹp.",
      en: "Where to eat and drink in Da Nang, from local street food and family-run restaurants to cafes with a view.",
    },
  }),
  draft({
    slug: "son-tra-peninsula-guide",
    category: "travel",
    title: {
      vi: "Khám phá bán đảo Sơn Trà",
      en: "Exploring Son Tra Peninsula",
    },
    excerpt: {
      vi: "Khám phá bán đảo Sơn Trà với biển, chùa và đường rừng, cùng lưu ý để ghé thăm một cách có trách nhiệm.",
      en: "Explore Son Tra Peninsula, its beaches, pagodas and forest roads, and learn how to visit responsibly.",
    },
  }),
  draft({
    slug: "weekend-getaways-from-da-nang",
    category: "travel",
    title: {
      vi: "Những chuyến đi cuối tuần lý tưởng từ Đà Nẵng",
      en: "Best Weekend Getaways from Da Nang",
    },
    excerpt: {
      vi: "Những gợi ý cho chuyến đi ngắn từ Đà Nẵng, từ Hội An, đèo Hải Vân đến vùng núi và các đảo gần đó.",
      en: "Ideas for short trips from Da Nang, from Hoi An and the Hai Van Pass to the mountains and nearby islands.",
    },
  }),
  draft({
    slug: "da-nang-nightlife-guide",
    category: "travel",
    title: {
      vi: "Về đêm ở Đà Nẵng: Đi đâu và làm gì",
      en: "Da Nang Nightlife: Where to Go",
    },
    excerpt: {
      vi: "Hướng dẫn khám phá Đà Nẵng về đêm, gồm quán bar ven sông, chợ đêm, nhạc sống và màn phun lửa Cầu Rồng.",
      en: "A guide to Da Nang after dark, including riverside bars, night markets, live music and the Dragon Bridge show.",
    },
  }),
  draft({
    slug: "local-markets-shopping-da-nang",
    category: "travel",
    title: {
      vi: "Chợ địa phương và mua sắm tại Đà Nẵng",
      en: "Local Markets and Shopping in Da Nang",
    },
    excerpt: {
      vi: "Hướng dẫn chợ địa phương và khu mua sắm tại Đà Nẵng, cùng mẹo mua đồ và trả giá một cách lịch sự.",
      en: "A guide to Da Nang's local markets and shopping areas, with tips on what to buy and how to bargain respectfully.",
    },
  }),
  draft({
    slug: "festivals-cultural-events-central-vietnam",
    category: "travel",
    title: {
      vi: "Lễ hội và sự kiện văn hóa ở miền Trung Việt Nam",
      en: "Festivals and Cultural Events in Central Vietnam",
    },
    excerpt: {
      vi: "Lịch lễ hội và sự kiện văn hóa tại Đà Nẵng và miền Trung, cùng cách sắp xếp chuyến đi phù hợp.",
      en: "A calendar of festivals and cultural events across Da Nang and central Vietnam, and how to plan your visit around them.",
    },
  }),

  // 2. Real Estate Market (remaining titles)
  draft({
    slug: "da-nang-real-estate-market-overview-2027",
    category: "market",
    title: {
      vi: "Tổng quan thị trường bất động sản Đà Nẵng 2027",
      en: "Da Nang Real Estate Market Overview 2027",
    },
    excerpt: {
      vi: "Bức tranh thị trường bất động sản Đà Nẵng năm 2027: giá, nguồn cung, nhu cầu thuê và những yếu tố cần theo dõi.",
      en: "The 2027 Da Nang property outlook: prices, supply, rental demand and the factors buyers should watch.",
    },
  }),
  draft({
    slug: "da-nang-property-prices-buying-rental-guide",
    category: "market",
    title: {
      vi: "Giá bất động sản Đà Nẵng: Hướng dẫn mua và thuê",
      en: "Da Nang Property Prices: Buying and Rental Guide",
    },
    excerpt: {
      vi: "Hướng dẫn thực tế về mua và thuê bất động sản tại Đà Nẵng, gồm khoảng giá, chi phí và so sánh khu vực.",
      en: "A practical guide to buying and renting property in Da Nang, with price ranges, costs and neighbourhood comparisons.",
    },
  }),
  draft({
    slug: "is-da-nang-good-real-estate-investment",
    category: "market",
    title: {
      vi: "Đà Nẵng có phải là nơi tốt để đầu tư bất động sản?",
      en: "Is Da Nang a Good Place to Invest in Real Estate?",
    },
    excerpt: {
      vi: "Cân nhắc cơ hội và rủi ro khi đầu tư bất động sản Đà Nẵng, từ nhu cầu thuê đến hạ tầng và pháp lý.",
      en: "Weigh the opportunities and risks of investing in Da Nang real estate, from rental demand to infrastructure and regulation.",
    },
  }),
  draft({
    slug: "apartment-investment-da-nang-opportunities-risks",
    category: "market",
    title: {
      vi: "Đầu tư căn hộ tại Đà Nẵng: Cơ hội và rủi ro",
      en: "Apartment Investment in Da Nang: Opportunities and Risks",
    },
    excerpt: {
      vi: "Những điều nhà đầu tư trong và ngoài nước cần biết khi mua căn hộ tại Đà Nẵng, gồm lợi suất, chi phí và rủi ro thoái vốn.",
      en: "What foreign and local investors should know about buying apartments in Da Nang, including yields, fees and exit risks.",
    },
  }),
  draft({
    slug: "rental-yield-da-nang-investors",
    category: "market",
    title: {
      vi: "Lợi suất cho thuê tại Đà Nẵng: Nhà đầu tư cần biết",
      en: "Rental Yield in Da Nang: What Investors Should Know",
    },
    excerpt: {
      vi: "Lợi suất cho thuê tại Đà Nẵng được tính thế nào, mức sinh lời thực tế ra sao và chi phí nào làm giảm lợi nhuận.",
      en: "How rental yields work in Da Nang, what realistic returns look like and which costs can erode them.",
    },
  }),
  draft({
    slug: "da-nang-vs-ho-chi-minh-property-investment",
    category: "market",
    title: {
      vi: "Đà Nẵng và TP.HCM: So sánh đầu tư bất động sản",
      en: "Da Nang vs Ho Chi Minh City: Property Investment Comparison",
    },
    excerpt: {
      vi: "So sánh đầu tư bất động sản giữa Đà Nẵng và TP.HCM về giá, nhu cầu và thanh khoản.",
      en: "A side-by-side comparison of property investment in Da Nang and Ho Chi Minh City, covering prices, demand and liquidity.",
    },
  }),
  draft({
    slug: "coastal-vs-city-apartments-da-nang",
    category: "market",
    title: {
      vi: "Căn hộ ven biển và căn hộ trung tâm tại Đà Nẵng",
      en: "Coastal Apartments vs City Apartments in Da Nang",
    },
    excerpt: {
      vi: "So sánh căn hộ ven biển và trung tâm Đà Nẵng, từ lối sống, nhu cầu thuê đến chi phí bảo trì và bán lại.",
      en: "Compare coastal and city-centre apartments in Da Nang, from lifestyle and rental demand to maintenance and resale.",
    },
  }),
  draft({
    slug: "understanding-da-nang-property-market",
    category: "market",
    title: {
      vi: "Hiểu rõ thị trường bất động sản Đà Nẵng",
      en: "Understanding the Da Nang Property Market",
    },
    excerpt: {
      vi: "Giới thiệu rõ ràng về cách thị trường bất động sản Đà Nẵng vận hành, ai mua, yếu tố nào dẫn dắt giá và cần kiểm tra gì.",
      en: "A clear introduction to how the Da Nang property market works, who buys, what drives prices and what to check.",
    },
  }),
  draft({
    slug: "best-areas-buy-property-da-nang",
    category: "market",
    title: {
      vi: "Những khu vực tốt nhất để mua bất động sản tại Đà Nẵng",
      en: "Best Areas to Buy Property in Da Nang",
    },
    excerpt: {
      vi: "Đánh giá từng khu vực để tìm nơi mua bất động sản tốt nhất tại Đà Nẵng cho an cư hoặc đầu tư.",
      en: "A neighbourhood-by-neighbourhood look at the best areas to buy property in Da Nang for living or investment.",
    },
  }),
  draft({
    slug: "real-estate-investment-trends-central-vietnam",
    category: "market",
    title: {
      vi: "Xu hướng đầu tư bất động sản tại miền Trung",
      en: "Real Estate Investment Trends in Central Vietnam",
    },
    excerpt: {
      vi: "Những xu hướng đầu tư định hình miền Trung, từ phát triển ven biển, hạ tầng đến thay đổi nhu cầu người mua.",
      en: "The investment trends shaping central Vietnam, from coastal development and infrastructure to changing buyer demand.",
    },
  }),

  // 3. Urban Planning & Development (remaining titles)
  draft({
    slug: "da-nang-urban-planning-key-development-areas",
    category: "urban",
    title: {
      vi: "Quy hoạch đô thị Đà Nẵng: Các khu vực phát triển chính",
      en: "Da Nang Urban Planning: Key Development Areas",
    },
    excerpt: {
      vi: "Tổng quan các khu vực phát triển chính của Đà Nẵng và ý nghĩa quy hoạch đô thị với cư dân, người mua nhà.",
      en: "An overview of Da Nang's key development areas and what the city's urban plan means for residents and buyers.",
    },
  }),
  draft({
    slug: "major-infrastructure-projects-da-nang",
    category: "urban",
    title: {
      vi: "Những dự án hạ tầng lớn đang định hình Đà Nẵng",
      en: "Major Infrastructure Projects Shaping Da Nang",
    },
    excerpt: {
      vi: "Điểm qua các dự án hạ tầng lớn đang thay đổi Đà Nẵng, từ đường, cầu đến cảng và không gian công cộng.",
      en: "A look at the major infrastructure projects changing Da Nang, from roads and bridges to ports and public spaces.",
    },
  }),
  draft({
    slug: "future-da-nang-coastal-development",
    category: "urban",
    title: {
      vi: "Tương lai phát triển ven biển của Đà Nẵng",
      en: "The Future of Da Nang's Coastal Development",
    },
    excerpt: {
      vi: "Đường bờ biển Đà Nẵng có thể phát triển thế nào trong thập kỷ tới và tác động đến bất động sản, đời sống.",
      en: "How Da Nang's coastline may develop in the coming decade, and what that could mean for property and daily life.",
    },
  }),
  draft({
    slug: "da-nang-transportation-infrastructure",
    category: "urban",
    title: {
      vi: "Giao thông và hạ tầng Đà Nẵng",
      en: "Da Nang Transportation and Infrastructure Development",
    },
    excerpt: {
      vi: "Hướng dẫn về mạng lưới giao thông và kế hoạch hạ tầng Đà Nẵng, gồm sân bay, cảng, đường và cầu.",
      en: "A guide to Da Nang's transport network and infrastructure plans, including airports, ports, roads and bridges.",
    },
  }),
  draft({
    slug: "lien-chieu-port-impact-da-nang-real-estate",
    category: "urban",
    title: {
      vi: "Cảng Liên Chiểu: Tác động đến bất động sản Đà Nẵng",
      en: "Lien Chieu Port: Potential Impact on Da Nang Real Estate",
    },
    excerpt: {
      vi: "Dự án cảng Liên Chiểu có thể tác động thế nào đến kinh tế, giao thông và thị trường bất động sản Đà Nẵng.",
      en: "What the Lien Chieu Port project could mean for Da Nang's economy, traffic and property market.",
    },
  }),
  draft({
    slug: "da-nang-airport-expansion-urban-growth",
    category: "urban",
    title: {
      vi: "Mở rộng sân bay Đà Nẵng và tăng trưởng đô thị",
      en: "Da Nang International Airport Expansion and Urban Growth",
    },
    excerpt: {
      vi: "Việc mở rộng sân bay quốc tế Đà Nẵng có thể định hình tăng trưởng đô thị, kết nối và nhu cầu bất động sản ra sao.",
      en: "How the expansion of Da Nang International Airport may shape urban growth, connectivity and property demand.",
    },
  }),
  draft({
    slug: "new-urban-areas-residential-development-da-nang",
    category: "urban",
    title: {
      vi: "Các khu đô thị mới và phát triển nhà ở tại Đà Nẵng",
      en: "New Urban Areas and Residential Development in Da Nang",
    },
    excerpt: {
      vi: "Hướng dẫn về các khu đô thị mới và dự án nhà ở tại Đà Nẵng, cùng những điều người mua cần kiểm tra.",
      en: "A guide to Da Nang's new urban areas and residential developments, and what buyers should verify.",
    },
  }),
  draft({
    slug: "infrastructure-development-property-values",
    category: "urban",
    title: {
      vi: "Hạ tầng tác động đến giá trị bất động sản như thế nào",
      en: "How Infrastructure Development Influences Property Values",
    },
    excerpt: {
      vi: "Đường sá, cầu, cảng và đầu tư công ảnh hưởng đến giá trị bất động sản tại Đà Nẵng như thế nào.",
      en: "How roads, bridges, ports and public investment can influence property values in Da Nang.",
    },
  }),
  draft({
    slug: "da-nang-long-term-development-strategy",
    category: "urban",
    title: {
      vi: "Chiến lược phát triển dài hạn của Đà Nẵng",
      en: "Da Nang's Long-Term Development Strategy",
    },
    excerpt: {
      vi: "Tổng quan chiến lược phát triển dài hạn của Đà Nẵng và những tín hiệu quan trọng với cư dân, nhà đầu tư.",
      en: "An overview of Da Nang's long-term development strategy and the signals that matter for residents and investors.",
    },
  }),

  // 4. Living in Da Nang (remaining titles)
  draft({
    slug: "cost-of-living-da-nang-2027",
    category: "living",
    title: {
      vi: "Chi phí sinh hoạt tại Đà Nẵng năm 2027",
      en: "Cost of Living in Da Nang in 2027",
    },
    excerpt: {
      vi: "Phân tích thực tế chi phí sinh hoạt tại Đà Nẵng năm 2027, từ tiền thuê nhà, ăn uống đến đi lại và y tế.",
      en: "A realistic breakdown of the cost of living in Da Nang in 2027, from rent and food to transport and healthcare.",
    },
  }),
  draft({
    slug: "best-neighborhoods-da-nang-foreign-residents",
    category: "living",
    title: {
      vi: "Những khu phố tốt nhất cho người nước ngoài tại Đà Nẵng",
      en: "Best Neighborhoods in Da Nang for Foreign Residents",
    },
    excerpt: {
      vi: "Hướng dẫn những khu phố tốt nhất cho người nước ngoài tại Đà Nẵng, so sánh lối sống, giá thuê và tiện ích.",
      en: "A guide to the best neighbourhoods in Da Nang for foreign residents, comparing lifestyle, rent and convenience.",
    },
  }),
  draft({
    slug: "renting-apartment-da-nang-what-to-expect",
    category: "living",
    title: {
      vi: "Thuê căn hộ tại Đà Nẵng: Những điều cần biết",
      en: "Renting an Apartment in Da Nang: What to Expect",
    },
    excerpt: {
      vi: "Những điều cần biết khi thuê căn hộ tại Đà Nẵng, gồm hợp đồng, tiền cọc, tiện ích và bẫy thường gặp.",
      en: "What to expect when renting an apartment in Da Nang, including contracts, deposits, utilities and common pitfalls.",
    },
  }),
  draft({
    slug: "long-term-living-da-nang-pros-cons",
    category: "living",
    title: {
      vi: "Sống lâu dài tại Đà Nẵng: Ưu và nhược điểm",
      en: "Long-Term Living in Da Nang: Pros and Cons",
    },
    excerpt: {
      vi: "Ưu và nhược điểm khi sống lâu dài tại Đà Nẵng, từ lối sống, chi phí đến thủ tục hành chính và y tế.",
      en: "The pros and cons of living in Da Nang long term, from lifestyle and cost to bureaucracy and healthcare.",
    },
  }),
  draft({
    slug: "healthcare-international-hospitals-da-nang",
    category: "living",
    title: {
      vi: "Chăm sóc sức khỏe và bệnh viện quốc tế tại Đà Nẵng",
      en: "Healthcare and International Hospitals in Da Nang",
    },
    excerpt: {
      vi: "Hướng dẫn chăm sóc sức khỏe tại Đà Nẵng, gồm bệnh viện quốc tế, phòng khám, bảo hiểm và cấp cứu.",
      en: "A guide to healthcare in Da Nang, including international hospitals, clinics, insurance and emergency care.",
    },
  }),
  draft({
    slug: "international-schools-da-nang-families",
    category: "living",
    title: {
      vi: "Trường quốc tế tại Đà Nẵng: Hướng dẫn cho gia đình",
      en: "International Schools in Da Nang: A Guide for Families",
    },
    excerpt: {
      vi: "Những điều gia đình cần biết về trường quốc tế tại Đà Nẵng, gồm chương trình học, học phí và tuyển sinh.",
      en: "What families should know about international schools in Da Nang, including curricula, fees and admissions.",
    },
  }),
  draft({
    slug: "working-remotely-from-da-nang",
    category: "living",
    title: {
      vi: "Làm việc từ xa tại Đà Nẵng",
      en: "Working Remotely from Da Nang",
    },
    excerpt: {
      vi: "Hướng dẫn thực tế làm việc từ xa tại Đà Nẵng, gồm internet, coworking, visa và nhịp sống hằng ngày.",
      en: "A practical guide to working remotely from Da Nang, covering internet, coworking, visas and daily routines.",
    },
  }),
  draft({
    slug: "residential-areas-near-my-khe-beach",
    category: "living",
    title: {
      vi: "Những khu dân cư tốt nhất gần biển Mỹ Khê",
      en: "Best Residential Areas Near My Khe Beach",
    },
    excerpt: {
      vi: "Những khu dân cư tốt nhất gần biển Mỹ Khê cho lưu trú ngắn hạn, thuê dài hạn và cuộc sống gia đình.",
      en: "A look at the best residential areas near My Khe Beach for short stays, long-term rentals and family life.",
    },
  }),
  draft({
    slug: "moving-to-da-nang-checklist-foreigners",
    category: "living",
    title: {
      vi: "Chuyển đến Đà Nẵng: Danh sách cần chuẩn bị cho người nước ngoài",
      en: "Moving to Da Nang: A Checklist for Foreigners",
    },
    excerpt: {
      vi: "Danh sách thực tế cho người nước ngoài chuyển đến Đà Nẵng, từ visa, nhà ở đến ngân hàng và y tế.",
      en: "A practical checklist for foreigners moving to Da Nang, from visas and housing to banking and healthcare.",
    },
  }),

  // 5. Legal Guide (remaining titles)
  draft({
    slug: "buying-property-vietnam-foreigner-guide",
    category: "legal",
    title: {
      vi: "Hướng dẫn đầy đủ về mua bất động sản tại Việt Nam cho người nước ngoài",
      en: "A Complete Guide to Buying Property in Vietnam as a Foreigner",
    },
    excerpt: {
      vi: "Hướng dẫn đầy đủ về mua bất động sản tại Việt Nam cho người nước ngoài, gồm điều kiện, hợp đồng, thuế và quyền sở hữu.",
      en: "A complete guide to buying property in Vietnam as a foreigner, including eligibility, contracts, taxes and ownership.",
    },
  }),
  draft({
    slug: "vietnam-foreign-ownership-quota-30-percent",
    category: "legal",
    title: {
      vi: "Hạn mức sở hữu 30% của người nước ngoài được giải thích",
      en: "The 30% Foreign Ownership Quota Explained",
    },
    excerpt: {
      vi: "Hạn mức sở hữu 30% dành cho người nước ngoài tại chung cư Việt Nam hoạt động thế nào và cần kiểm tra gì trước khi ký.",
      en: "How Vietnam's 30% foreign ownership quota works in apartment buildings, and what buyers should check before signing.",
    },
  }),
  draft({
    slug: "freehold-vs-leasehold-vietnam",
    category: "legal",
    title: {
      vi: "Sở hữu vĩnh viễn và sở hữu có thời hạn tại Việt Nam",
      en: "Freehold vs Leasehold Property in Vietnam",
    },
    excerpt: {
      vi: "Sự khác biệt giữa sở hữu vĩnh viễn và sở hữu có thời hạn tại Việt Nam, và tác động đến người mua nước ngoài.",
      en: "The difference between freehold and leasehold property in Vietnam, and how each affects foreign buyers.",
    },
  }),
  draft({
    slug: "how-long-foreigners-own-property-vietnam",
    category: "legal",
    title: {
      vi: "Người nước ngoài được sở hữu bất động sản tại Việt Nam bao lâu?",
      en: "How Long Can Foreigners Own Property in Vietnam?",
    },
    excerpt: {
      vi: "Người nước ngoài được sở hữu bất động sản tại Việt Nam bao lâu, điều gì xảy ra khi hết hạn và gia hạn thế nào.",
      en: "How long foreigners can own property in Vietnam, what happens at the end of the term and how renewals work.",
    },
  }),
  draft({
    slug: "what-is-pink-book-vietnam",
    category: "legal",
    title: {
      vi: "Sổ hồng là gì?",
      en: "What Is a Pink Book in Vietnam?",
    },
    excerpt: {
      vi: "Sổ hồng Việt Nam là gì, vì sao quan trọng và người mua nước ngoài xác minh quyền sở hữu thế nào.",
      en: "What the Vietnamese pink book is, why it matters and how foreign buyers can verify property ownership.",
    },
  }),
  draft({
    slug: "can-foreigners-buy-land-vietnam",
    category: "legal",
    title: {
      vi: "Người nước ngoài có được mua đất tại Việt Nam không?",
      en: "Can Foreigners Buy Land in Vietnam?",
    },
    excerpt: {
      vi: "Người nước ngoài có được mua đất tại Việt Nam không? Giải thích rõ về quyền sử dụng đất, căn hộ và sở hữu có thời hạn.",
      en: "Can foreigners buy land in Vietnam? A clear explanation of land-use rights, apartments and leasehold ownership.",
    },
  }),
  draft({
    slug: "property-taxes-fees-vietnam",
    category: "legal",
    title: {
      vi: "Thuế và phí bất động sản tại Việt Nam",
      en: "Property Taxes and Fees in Vietnam",
    },
    excerpt: {
      vi: "Hướng dẫn thuế và phí bất động sản tại Việt Nam, gồm thuế chuyển nhượng, đăng bộ, công chứng và phí bảo trì.",
      en: "A guide to property taxes and fees in Vietnam, including transfer tax, registration, notary and maintenance costs.",
    },
  }),
  draft({
    slug: "transfer-property-ownership-vietnam",
    category: "legal",
    title: {
      vi: "Cách chuyển nhượng quyền sở hữu bất động sản tại Việt Nam",
      en: "How to Transfer Property Ownership in Vietnam",
    },
    excerpt: {
      vi: "Các bước chuyển nhượng quyền sở hữu bất động sản tại Việt Nam, giấy tờ cần thiết và chậm trễ thường gặp.",
      en: "The steps to transfer property ownership in Vietnam, the documents required and common delays to expect.",
    },
  }),
  draft({
    slug: "legal-documents-foreign-property-buyers",
    category: "legal",
    title: {
      vi: "Giấy tờ pháp lý cần thiết cho người nước ngoài mua bất động sản",
      en: "Legal Documents Required for Foreign Property Buyers",
    },
    excerpt: {
      vi: "Danh sách giấy tờ pháp lý người nước ngoài cần khi mua bất động sản tại Việt Nam, từ hộ chiếu, visa đến hợp đồng và sổ hồng.",
      en: "A checklist of legal documents foreign property buyers need in Vietnam, from passport and visa to contract and title.",
    },
  }),

  // 6. News & Updates
  draft({
    slug: "da-nang-real-estate-news-december-2026",
    category: "news",
    title: {
      vi: "Tin bất động sản Đà Nẵng – Tháng 12/2026",
      en: "Da Nang Real Estate News – December 2026",
    },
    excerpt: {
      vi: "Tổng hợp tin bất động sản Đà Nẵng tháng 12/2026, gồm dữ liệu thị trường, thay đổi chính sách và cập nhật dự án.",
      en: "A monthly roundup of Da Nang real estate news for December 2026, with market data, policy changes and project updates.",
    },
  }),
  draft({
    slug: "latest-property-market-updates-da-nang",
    category: "news",
    title: {
      vi: "Cập nhật mới nhất về thị trường bất động sản Đà Nẵng",
      en: "Latest Property Market Updates in Da Nang",
    },
    excerpt: {
      vi: "Cập nhật mới nhất về thị trường bất động sản Đà Nẵng, gồm giá, nhu cầu, dự án mới và tin hạ tầng.",
      en: "The latest property market updates in Da Nang, including prices, demand, new launches and infrastructure news.",
    },
  }),
  draft({
    slug: "new-infrastructure-projects-da-nang",
    category: "news",
    title: {
      vi: "Các dự án hạ tầng mới được công bố tại Đà Nẵng",
      en: "New Infrastructure Projects Announced in Da Nang",
    },
    excerpt: {
      vi: "Tổng hợp các dự án hạ tầng mới được công bố tại Đà Nẵng và tác động tiềm năng đến cư dân, bất động sản.",
      en: "A roundup of newly announced infrastructure projects in Da Nang and what they could mean for residents and property.",
    },
  }),
  draft({
    slug: "vietnam-real-estate-policy-updates",
    category: "news",
    title: {
      vi: "Cập nhật chính sách bất động sản Việt Nam",
      en: "Vietnam Real Estate Policy Updates",
    },
    excerpt: {
      vi: "Những thay đổi gần đây về chính sách bất động sản Việt Nam, gồm quy định sở hữu, thuế và quản lý thị trường.",
      en: "Recent changes to Vietnam's real estate policies, including ownership rules, taxes and market regulations.",
    },
  }),
  draft({
    slug: "new-residential-projects-da-nang",
    category: "news",
    title: {
      vi: "Các dự án nhà ở mới tại Đà Nẵng",
      en: "New Residential Projects in Da Nang",
    },
    excerpt: {
      vi: "Các dự án nhà ở mới tại Đà Nẵng, gồm vị trí, chủ đầu tư, loại căn hộ và thời điểm mở bán.",
      en: "New residential projects in Da Nang, with details on locations, developers, unit types and launch timing.",
    },
  }),
  draft({
    slug: "da-nang-economic-tourism-development-updates",
    category: "news",
    title: {
      vi: "Cập nhật phát triển kinh tế và du lịch Đà Nẵng",
      en: "Da Nang Economic and Tourism Development Updates",
    },
    excerpt: {
      vi: "Cập nhật kinh tế và du lịch Đà Nẵng, cùng tác động của lượng khách và đầu tư đến thị trường bất động sản.",
      en: "Updates on Da Nang's economy and tourism, and how visitor numbers and investment affect the property market.",
    },
  }),
  draft({
    slug: "foreign-property-ownership-regulation-changes",
    category: "news",
    title: {
      vi: "Những thay đổi quan trọng về quy định sở hữu bất động sản của người nước ngoài",
      en: "Important Changes in Foreign Property Ownership Regulations",
    },
    excerpt: {
      vi: "Những thay đổi quan trọng về quy định sở hữu bất động sản của người nước ngoài tại Việt Nam, dành cho người mua và nhà đầu tư.",
      en: "Important changes to foreign property ownership regulations in Vietnam, explained for buyers and investors.",
    },
  }),
  draft({
    slug: "central-vietnam-investment-development-news",
    category: "news",
    title: {
      vi: "Tin tức đầu tư và phát triển miền Trung Việt Nam",
      en: "Central Vietnam Investment and Development News",
    },
    excerpt: {
      vi: "Tin tức đầu tư và phát triển miền Trung Việt Nam, gồm Đà Nẵng, Hội An, Huế và Quảng Nam.",
      en: "Investment and development news from central Vietnam, including Da Nang, Hoi An, Hue and Quang Nam.",
    },
  }),

  // 7. Project Reviews
  draft({
    slug: "best-luxury-apartment-projects-da-nang",
    category: "projects",
    title: {
      vi: "Những dự án căn hộ cao cấp tốt nhất tại Đà Nẵng",
      en: "Best Luxury Apartment Projects in Da Nang",
    },
    excerpt: {
      vi: "Đánh giá những dự án căn hộ cao cấp tốt nhất Đà Nẵng, so sánh vị trí, tiện ích, quản lý và tiềm năng đầu tư.",
      en: "A review of the best luxury apartment projects in Da Nang, comparing location, amenities, management and investment potential.",
    },
  }),
  draft({
    slug: "sun-ponte-residence-project-overview",
    category: "projects",
    title: {
      vi: "Sun Ponte Residence: Tổng quan dự án và góc nhìn đầu tư",
      en: "Sun Ponte Residence: Project Overview and Investment Insights",
    },
    excerpt: {
      vi: "Tổng quan Sun Ponte Residence, vị trí ven sông, cơ cấu căn hộ, tiện ích và yếu tố đầu tư.",
      en: "An overview of Sun Ponte Residence, its riverside location, unit mix, amenities and investment considerations.",
    },
  }),
  draft({
    slug: "masteri-rivera-da-nang-overview",
    category: "projects",
    title: {
      vi: "Masteri Rivera Đà Nẵng: Vị trí, tiện ích và tổng quan bất động sản",
      en: "Masteri Rivera Da Nang: Location, Facilities and Property Overview",
    },
    excerpt: {
      vi: "Tổng quan bất động sản Masteri Rivera Đà Nẵng, gồm vị trí, tiện ích, loại căn hộ và khu vực xung quanh.",
      en: "A property overview of Masteri Rivera Da Nang, covering location, facilities, unit types and the surrounding area.",
    },
  }),
  draft({
    slug: "wyndham-soleil-da-nang-overview",
    category: "projects",
    title: {
      vi: "Wyndham Soleil Đà Nẵng: Tổng quan dự án",
      en: "Wyndham Soleil Da Nang: A Project Overview",
    },
    excerpt: {
      vi: "Tổng quan dự án Wyndham Soleil Đà Nẵng, gồm vị trí ven biển, tiện ích và sản phẩm nhà ở.",
      en: "A project overview of Wyndham Soleil Da Nang, including its beachfront position, facilities and residential offer.",
    },
  }),
  draft({
    slug: "altara-suites-da-nang-overview",
    category: "projects",
    title: {
      vi: "Altara Suites Đà Nẵng: Tổng quan bất động sản nhà ở",
      en: "Altara Suites Da Nang: Residential Property Overview",
    },
    excerpt: {
      vi: "Tổng quan Altara Suites Đà Nẵng, vị trí, mô hình căn hộ dịch vụ và mức độ phù hợp với cư dân, nhà đầu tư.",
      en: "An overview of Altara Suites Da Nang, its location, serviced-apartment model and suitability for residents and investors.",
    },
  }),
  draft({
    slug: "hiyori-garden-tower-city-center",
    category: "projects",
    title: {
      vi: "Hiyori Garden Tower: Sống giữa trung tâm thành phố",
      en: "Hiyori Garden Tower: Living in the City Center",
    },
    excerpt: {
      vi: "Đánh giá Hiyori Garden Tower, vị trí trung tâm, tiện ích và cuộc sống hằng ngày tại đây.",
      en: "A look at Hiyori Garden Tower, its city-centre location, amenities and what daily life is like there.",
    },
  }),
  draft({
    slug: "comparing-coastal-apartments-da-nang",
    category: "projects",
    title: {
      vi: "So sánh các căn hộ ven biển tại Đà Nẵng",
      en: "Comparing Coastal Apartments in Da Nang",
    },
    excerpt: {
      vi: "So sánh các dự án căn hộ ven biển Đà Nẵng, từ tòa nhà sát biển đến khu vực yên tĩnh hơn.",
      en: "A comparison of coastal apartment projects in Da Nang, from beachfront towers to quieter seaside neighbourhoods.",
    },
  }),
  draft({
    slug: "best-river-view-apartments-da-nang",
    category: "projects",
    title: {
      vi: "Những căn hộ view sông đẹp nhất Đà Nẵng",
      en: "Best River-View Apartments in Da Nang",
    },
    excerpt: {
      vi: "Những căn hộ view sông đẹp nhất Đà Nẵng, so sánh tầm nhìn, vị trí, tiện ích và giá trị.",
      en: "The best river-view apartments in Da Nang, comparing outlook, location, amenities and value.",
    },
  }),
  draft({
    slug: "new-residential-projects-to-watch-da-nang",
    category: "projects",
    title: {
      vi: "Những dự án nhà ở mới đáng chú ý tại Đà Nẵng",
      en: "New Residential Projects to Watch in Da Nang",
    },
    excerpt: {
      vi: "Những dự án nhà ở mới đáng chú ý tại Đà Nẵng, gồm chủ đầu tư, vị trí và thời gian hoàn thành dự kiến.",
      en: "New residential projects to watch in Da Nang, with details on developers, locations and expected completion.",
    },
  }),
  draft({
    slug: "choose-right-apartment-project-da-nang",
    category: "projects",
    title: {
      vi: "Cách chọn dự án căn hộ phù hợp tại Đà Nẵng",
      en: "How to Choose the Right Apartment Project in Da Nang",
    },
    excerpt: {
      vi: "Khung tiêu chí thực tế để chọn dự án căn hộ phù hợp tại Đà Nẵng, từ vị trí, chủ đầu tư đến phí và khả năng bán lại.",
      en: "A practical framework for choosing the right apartment project in Da Nang, from location and developer to fees and resale.",
    },
  }),
];
