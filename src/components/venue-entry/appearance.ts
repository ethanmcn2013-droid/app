import { signalAuthPageAppearance, signalClerkAppearance } from "@/components/auth/clerk-appearance";

/**
 * Clerk's form inside the venue console's own frame. It builds on the one
 * appearance the app has (`clerk-appearance.ts` says why there is only one)
 * and changes the names it takes its colours from, since the console has its
 * own light and dark. Longhands only, and never `--accent`, as that file says.
 */
const base = signalClerkAppearance.elements as Record<string, object>;
const text = { color: "var(--fg)" }, quiet = { color: "var(--fg2)" };
const ring = { outline: "2px solid var(--fg)", outlineOffset: "3px" };

export const venueClerkAppearance: typeof signalClerkAppearance = {
  ...signalAuthPageAppearance,
  elements: {
    ...(signalAuthPageAppearance.elements as object),
    rootBox: { width: "100%", maxWidth: "400px", marginTop: "28px" },
    socialButtonsBlockButton: { ...base.socialButtonsBlockButton, minHeight: "48px", borderRadius: "8px", border: "1px solid var(--rule)", backgroundColor: "var(--wash)", ...text, "&:hover": { backgroundColor: "var(--wash2)" }, "&:focus": ring },
    socialButtonsBlockButtonText: { ...text, fontSize: "15px", fontWeight: 600 },
    dividerLine: { backgroundColor: "var(--rule)" },
    dividerText: { color: "var(--fg3)", fontSize: "13px" },
    formFieldLabel: { ...text, fontSize: "15px", fontWeight: 600 },
    formFieldInput: { ...base.formFieldInput, minHeight: "48px", borderRadius: "8px", border: "1px solid var(--rule2)", backgroundColor: "var(--raise)", ...text, "&:hover": { borderColor: "var(--fg3)" }, "&:focus": { ...ring, borderColor: "var(--fg)", boxShadow: "none" } },
    formButtonPrimary: { ...base.formButtonPrimary, borderRadius: "8px", backgroundColor: "var(--fg)", color: "var(--chrome)", fontWeight: 600, "&:hover": { backgroundColor: "color-mix(in srgb, var(--fg) 88%, var(--chrome))" }, "&:focus": ring },
    formFieldAction: quiet,
    formFieldInputShowPasswordButton: quiet,
    identityPreviewText: text,
    identityPreviewEditButton: { color: "var(--link)" },
    formFieldErrorText: { color: "var(--red)", fontSize: "13px" },
    formFieldSuccessText: quiet,
    alert: { backgroundColor: "var(--wash)", border: "1px solid var(--rule)" },
    alertText: text,
    formResendCodeLink: { color: "var(--link)" },
    otpCodeFieldInput: { border: "1px solid var(--rule2)", ...text },
    footerActionText: quiet,
    footerActionLink: { color: "var(--link)" },
    alternativeMethodsBlockButton: { ...text, border: "1px solid var(--rule)", backgroundColor: "var(--wash)" },
    backLink: { color: "var(--link)" },
  },
};
