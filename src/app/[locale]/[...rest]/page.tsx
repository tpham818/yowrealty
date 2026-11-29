import { notFound } from "next/navigation";

// This route always blocks on the 404 response; skip instant-navigation
// validation (Next 16 Cache Components) for it.
export const instant = false;

export default function CatchAllPage() {
  notFound();
}
