/**
 * Best-effort alert for a blocked/failed scraper run (YOW-0026).
 *
 * Uses Resend when configured; otherwise logs an obvious error. A login wall
 * must never look like a quiet day.
 */
export async function sendScraperAlert(
  subject: string,
  message: string,
): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.CONTACT_FROM_EMAIL?.trim();
  const to = process.env.CONTACT_TO_EMAIL?.trim();

  console.error(`[scraper] ALERT: ${subject}\n${message}`);

  if (!apiKey || !from || !to) return;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from,
        to,
        subject: `[YOW scraper] ${subject}`,
        text: message,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      console.error(
        `[scraper] alert email failed (${response.status}): ${await response.text()}`,
      );
    }
  } catch (error) {
    console.error("[scraper] alert email failed", error);
  }
}
