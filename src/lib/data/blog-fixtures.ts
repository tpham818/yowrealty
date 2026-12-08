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
 */
export interface BlogFixture {
  slug: string;
  /** ISO date (`YYYY-MM-DD`), formatted for display with `formatDate`. */
  date: string;
  category: BlogCategory;
  image: {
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
];
