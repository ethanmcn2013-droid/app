// Proof-folder copy (committed 3 December 2026 by WP-RECORDS). Only the absolute file URL import was
// rewritten, as a relative path to the App's source without the .ts extension, so the App's typecheck,
// which includes every .ts file, can resolve it. Invented sponsor only. No saved output; DESIGN.md
// decision 5 cites it.
import { parseManifest } from "../../../../../src/lib/venue-issuance/protocol";
const base = (sponsorId: string, reference: string) => ({
  version: 1, issuanceId: "vi-" + "a".repeat(32), sponsorId, sponsorSlug: "glenmara-house", sponsorName: "Glenmara House",
  environment: "internal_test", issuedAt: 2_000, eligibility: { kind: "pilot", reference, startsAt: 1_000, endsAt: 3_000 },
  tier: "wedding", durationDays: 548, codes: [{ licenseCodeId: "vlc-" + "b".repeat(32), codeFingerprint: "c".repeat(64) }],
});
for (const sponsor of ["org_0123456789abcdef01234567", "glenmara_house", "org-" + "d".repeat(32)]) {
  const reference = "venue-console:v1:" + sponsor + ":r1";
  try { parseManifest(base(sponsor, reference)); console.log("accepted", reference); }
  catch (e) { console.log("refused", reference, (e as Error).message); }
}
