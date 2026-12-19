import type { Seller } from "./model";

/**
 * The seller's legal details, from one place (DECISIONS.md, 2).
 *
 * The company name, registration number, VAT number, address, IBAN and BIC
 * are never written into a template. Until the founder confirms all six, the
 * placeholders below are used and every invoice that carries one is marked
 * "Test".
 *
 * Override with SIGNAL_INVOICE_SELLER_JSON, a JSON object with any of:
 *   { "name", "addr": [..], "vat", "cro", "email", "town", "iban", "bic" }
 * Values still equal to a placeholder keep the invoice marked as a test.
 */
export const PLACEHOLDER_SELLER = {
  name: "Signal Studio Limited",
  addr: ["1 Placeholder Street", "Limerick V94 0000", "Ireland"],
  vat: "IE0000000AA",
  cro: "000000",
  email: "billing@signalstudio.ie",
  town: "Limerick",
  iban: "IE00 BANK 0000 0000 0000 00",
  bic: "BANKIE2D",
} as const;

/** The six legal values; the email and town are not legal details. */
const LEGAL_KEYS = ["name", "addr", "vat", "cro", "iban", "bic"] as const;

type Raw = Partial<{ name: string; addr: string[]; vat: string; cro: string; email: string; town: string; iban: string; bic: string }>;

export function sellerFrom(json: string | undefined | null): Seller {
  let raw: Raw = {};
  if (json && json.trim()) {
    try {
      const parsed = JSON.parse(json) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) raw = parsed as Raw;
    } catch {
      // A malformed override never prints a half-real invoice: placeholders, marked Test.
      raw = {};
    }
  }
  const str = (v: unknown, d: string) => (typeof v === "string" && v.trim() ? v.trim() : d);
  const merged = {
    name: str(raw.name, PLACEHOLDER_SELLER.name),
    addr: Array.isArray(raw.addr) && raw.addr.length && raw.addr.every((a) => typeof a === "string" && a.trim()) ? raw.addr.map((a) => a.trim()) : [...PLACEHOLDER_SELLER.addr],
    vat: str(raw.vat, PLACEHOLDER_SELLER.vat),
    cro: str(raw.cro, PLACEHOLDER_SELLER.cro),
    email: str(raw.email, PLACEHOLDER_SELLER.email),
    town: str(raw.town, PLACEHOLDER_SELLER.town),
    iban: str(raw.iban, PLACEHOLDER_SELLER.iban),
    bic: str(raw.bic, PLACEHOLDER_SELLER.bic),
  };
  // The company name is real today; the other five are not, so name alone never clears the flag.
  const placeholder = LEGAL_KEYS.some((k) => {
    if (k === "name") return false;
    const a = merged[k], b = PLACEHOLDER_SELLER[k];
    return Array.isArray(a) ? a.join("|") === (b as readonly string[]).join("|") : a === b;
  }) || /placeholder/i.test(merged.addr.join(" "));
  return {
    name: merged.name,
    addr: merged.addr,
    vat: merged.vat,
    cro: merged.cro,
    email: merged.email,
    town: merged.town,
    bank: { iban: merged.iban, bic: merged.bic },
    placeholder,
  };
}

/** The seller for this deployment. Server code only: it reads the environment. */
export function currentSeller(): Seller {
  return sellerFrom(process.env.SIGNAL_INVOICE_SELLER_JSON);
}
