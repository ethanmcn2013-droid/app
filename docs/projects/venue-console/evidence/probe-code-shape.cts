// Read-only probe: does generateCompCode("VENUE") always satisfy parseIssuanceCommand?
// Proof-folder copy (committed 3 December 2026 by WP-RECORDS), unchanged but for this note. Invented values only;
// prove-critic-followups.md sections 8 and 11 report its output.
// Run from the App checkout: node --import tsx <this file>
import { generateCompCode } from "@/lib/comp-code";
import { parseIssuanceCommand, venueCodeFingerprint } from "@/lib/venue-issuance/protocol";
import { redactSensitiveUrl } from "@/lib/sentry-scrub";
const now = Date.parse("2026-09-04T16:00:00.000Z");
let ok = 0;
for (let batch = 0; batch < 200; batch++) {
  const codes = Array.from({ length: 25 }, (_, i) => ({
    licenseCodeId: "vlc-" + String(batch * 25 + i + 1).padStart(32, "0"),
    code: generateCompCode("VENUE"),
  }));
  const manifest = {
    version: 1, issuanceId: "vi-" + batch.toString(16).padStart(32, "0"), sponsorId: "s-test", sponsorSlug: "test-venue",
    sponsorName: "Synthetic venue", environment: "internal_test", issuedAt: now,
    eligibility: { kind: "standard", reference: "event-synthetic", startsAt: now - 86400000, endsAt: now + 86400000 },
    tier: "wedding", durationDays: 548,
    codes: codes.map((row) => ({ licenseCodeId: row.licenseCodeId, codeFingerprint: venueCodeFingerprint(row.code) })),
  };
  parseIssuanceCommand({ operation: "issue", manifest, codes });
  ok += codes.length;
}
console.log("codes accepted by parseIssuanceCommand:", ok);
for (const url of [
  "https://app.example.invalid/invite/SECRETSECRET",
  "https://app.example.invalid/invite/venue/SECRETSECRET",
  "https://app.example.invalid/venue-invite/SECRETSECRET",
  "https://app.example.invalid/redeem/VENUE-AAAAA-BBBBB",
  "https://app.example.invalid/sign-up?redirect_url=%2Fredeem%2FVENUE-AAAAA-BBBBB",
  "https://app.example.invalid/sign-in?redirect_url=%2Finvite%2FSECRETSECRET",
]) console.log(url, "->", redactSensitiveUrl(url));
