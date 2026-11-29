import { describe, expect, it } from "vitest";

import { cn } from "@/lib/utils";

describe("cn", () => {
  it("merges conflicting Tailwind classes", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
  });

  it("drops falsy conditional classes", () => {
    expect(cn("text-sm", false, "font-medium")).toBe("text-sm font-medium");
  });
});
