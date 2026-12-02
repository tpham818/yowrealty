import { buildRobotsText } from "@/lib/seo/robots";

export function GET() {
  return new Response(buildRobotsText(), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}
