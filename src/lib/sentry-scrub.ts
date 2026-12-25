import type { Event, EventHint } from "@sentry/nextjs";
import { hideWeddings, weddingsIn } from "@/lib/projects/wedding-address";

/**
 * Strip PII from a Sentry event before it leaves the browser/server.
 *
 *   - user → reduced to `{id}` only (opaque Clerk userId)
 *   - request.cookies / data / query_string → dropped
 *   - request.headers → sensitive auth/session headers redacted
 *   - breadcrumbs to clerk/stripe/svix/webhooks endpoints → dropped
 *   - failed database queries → the query stays, its values are dropped
 *   - the secret in a page's address → removed wherever else it turns up
 *   - the wedding in a page's address, which has the couple's names → the same
 *   - the words on a button someone pressed → dropped, the button stays
 *
 * Pairs with `sendDefaultPii: false` on the init, together they keep
 * IP, cookies, and Clerk session tokens out of Sentry payloads.
 */
const MAX_SCRUB_DEPTH = 12;
const CIRCULAR_VALUE = "[circular]";
const TRUNCATED_VALUE = "[truncated]";
const UNSUPPORTED_VALUE = "[unsupported]";

/**
 * Whether a field name identifies credential material rather than useful
 * diagnostics. Keep `code` narrow: an OAuth response's bare `code` is a
 * credential, while `statusCode` is the useful shape of a provider failure.
 */
export function isSensitiveFieldName(value: string): boolean {
  const normalized = value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-z0-9]+/gi, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  if (
    /(?:^|_)(?:authorization|cookie|credential|password|passphrase|secret|tokens?)(?:_|$)/.test(
      normalized,
    )
  ) {
    return true;
  }

  return /^(?:code|(?:oauth|auth(?:orization)?)_code|code_verifier|(?:oauth_)?state|api_key|private_key|signing_key|(?:session|upload|resumable)_(?:url|uri)|x_(?:forwarded_for|real_ip|clerk_.+)|stripe_signature|svix_.+)$/.test(
    normalized,
  );
}

/**
 * WP-2. Key-name matching catches `refreshToken` and `refresh_token_cipher`
 * because both contain "token" — but it does nothing for a credential that
 * turns up inside a message string, which is exactly where one lands when
 * an SDK stringifies a failed request. These are the shapes Project Drive
 * introduces, matched on their own distinctive prefixes:
 *
 *   1//0g…      a Google OAuth refresh token
 *   ya29.…      a Google OAuth access token
 *   GOCSPX-…    a Google OAuth client secret
 *   sb1.1.…     one of our own sealed envelopes (see secret-box.ts)
 *
 * The sealed envelope is not a secret — that is the point of sealing it —
 * but it is still a per-customer credential blob, and Sentry is not where
 * it belongs.
 */
const CREDENTIAL_SHAPE =
  /https:\/\/www\.googleapis\.com\/upload\/drive\/v3\/files\?[^\s"'<>]+|\b(?:1\/\/[\w-]{10,}|ya29\.[\w.-]{10,}|GOCSPX-[\w-]{10,}|sb1\.\d+(?:\.[\w-]+){3})/gi;

/** Replace anything shaped like a provider credential, wherever it sits. */
export function redactCredentialShapes(value: string): string {
  return value.replace(CREDENTIAL_SHAPE, "[redacted]");
}

export function redactSensitiveUrl(value: string): string {
  const withoutUserInfo = value.replace(
    /\b(https?:\/\/)[^\s/:@]+:[^\s/@]+@/gi,
    "$1[redacted]@",
  );
  const withoutBearerPaths = withoutUserInfo
    .replace(
      /\/(s|share|reply|day|invite|redeem|venue\/join|i|oauth)\/[^/?#]+/gi,
      "/$1/[redacted]",
    )
    // The same paths inside another address: sign-in's `redirect_url`.
    .replace(
      /(%(?:25)*2F)(s|share|reply|day|invite|redeem|venue%(?:25)*2Fjoin|i|oauth)\1[^%&#\s"'<>]+/gi,
      "$1$2$1[redacted]",
    );
  return hideWeddings(withoutBearerPaths).replace(
    /([?&#](?:code|token|(?:access|refresh|id)_token|state|client_secret|authorization|password|credential|signature|upload_id)=)[^&#\s]*/gi,
    "$1[redacted]",
  );
}

const SENSITIVE_TEXT_PAIR =
  /(["']?\b(?:(?:(?:access|refresh|id)[_-]?)?token|(?:(?:oauth|auth(?:orization)?)[_-]?)?code|(?:client[_-]?)?secret|authorization|password|credential)\b["']?\s*[:=]\s*)("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|(?:Bearer|Basic)\s+[^\s,;}\]]+|[^\s,;&}\]]+)/gi;

/**
 * A failed query's message ends with the values it was given: the secret from
 * someone's link, or a guest's name. They have no key name and no shape to
 * match, so everything after `params:` goes. The query holds only placeholders.
 */
const FAILED_QUERY_VALUES = /(Failed query: [\s\S]*?\nparams: )[\s\S]+/g;

/** The one string transform used at every telemetry/logging boundary. */
export function redactSensitiveText(value: string): string {
  // Shapes first: a bare credential in a message has no key name and no
  // query-string framing for the two passes below to catch it by.
  const withoutCredentials = redactSensitiveUrl(
    redactCredentialShapes(value.replace(FAILED_QUERY_VALUES, "$1[redacted]")),
  ).replace(
    /\b(Bearer|Basic)\s+[\w.~+/=-]{8,}/gi,
    "$1 [redacted]",
  );
  return withoutCredentials.replace(
    SENSITIVE_TEXT_PAIR,
    (_match, prefix: string, rawValue: string) => {
      const quote = /^["']/.exec(rawValue)?.[0] ?? "";
      return `${prefix}${quote}[redacted]${quote}`;
    },
  );
}

function scrubUnknown(
  value: unknown,
  depth: number,
  seen: WeakSet<object>,
  clean: (text: string) => string,
): unknown {
  if (typeof value === "string") return clean(value);
  if (
    value === null ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "undefined"
  ) {
    return value;
  }
  if (typeof value === "bigint" || typeof value === "symbol") {
    return String(value);
  }
  if (typeof value === "function") return "[function]";
  if (typeof value !== "object") return value;

  if (depth >= MAX_SCRUB_DEPTH) return TRUNCATED_VALUE;
  if (seen.has(value)) return CIRCULAR_VALUE;
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => scrubUnknown(item, depth + 1, seen, clean));
  }

  // Sentry events are JSON records. Fail closed on browser/provider class
  // instances rather than guessing how to serialize a credential-bearing
  // URL, Headers, Map, typed array, or future SDK object.
  const prototype = Object.getPrototypeOf(value);
  if (
    !(value instanceof Error) &&
    prototype !== Object.prototype &&
    prototype !== null
  ) {
    return UNSUPPORTED_VALUE;
  }

  const result: Record<string, unknown> = {};
  const keys = new Set(Object.keys(value as object));
  if (value instanceof Error) {
    for (const key of ["name", "message", "stack", "cause"]) {
      if (key in value) keys.add(key);
    }
  }

  for (const key of keys) {
    if (isSensitiveFieldName(key) || clean(key) !== key) continue;
    try {
      result[key] = scrubUnknown(
        (value as Record<string, unknown>)[key],
        depth + 1,
        seen,
        clean,
      );
    } catch {
      // Provider errors occasionally expose accessor-backed response fields.
      // A failing getter must not disable the whole beforeSend boundary.
      result[key] = "[unavailable]";
    }
  }
  return result;
}

/**
 * The secret in a page's address also travels without the address. Next sends
 * it in a header with every button press, and a host can add it to the query.
 * So the event's own addresses say what the secret is, and it goes wherever it
 * turns up. Eight characters is the shortest link still accepted.
 */
const ADDRESS_SECRET =
  /(?:\/|%(?:25)*2F)(?:s|share|reply|day|invite|redeem|venue(?:\/|%(?:25)*2F)join|i)(?:\/|%(?:25)*2F)([\w-]{8,})/gi;

function cleanerFor(event: Event): (text: string) => string {
  const secrets = new Set<string>();
  const weddings = new Set<string>();
  scrubUnknown(event, 0, new WeakSet<object>(), (text) => {
    for (const [, secret] of text.matchAll(ADDRESS_SECRET)) secrets.add(secret);
    for (const wedding of weddingsIn(text)) weddings.add(wedding);
    return text;
  });
  if (secrets.size === 0 && weddings.size === 0) return redactSensitiveText;
  const anySecret = anyOf(secrets);
  const anyWedding = anyOf(weddings);
  return (text) => redactSensitiveText(text).replace(anySecret, "[redacted]").replace(anyWedding, "[wedding]");
}

/** Matches any of these, and nothing at all when there are none. */
function anyOf(words: ReadonlySet<string>): RegExp {
  return words.size === 0 ? /(?!)/g : new RegExp([...words].map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "gi");
}

/** Sentry names a pressed button by its label too: `button[aria-label="Aoife & Conor, switch project"]`. */
function withoutLabels(selector: string): string {
  return selector.replace(/\[(aria-label|title|alt|name|data-[\w-]+)="[^"]*"\]/g, "[$1]");
}

function isSensitiveBreadcrumbUrl(url: string): boolean {
  return /clerk\.|stripe\.com|svix\.com|www\.googleapis\.com\/upload\/drive\/|\/api\/(?:webhooks|auth)\//i.test(
    url,
  );
}

export function scrubEvent<T extends Event>(
  event: T,
  _hint: EventHint,
): T | null {
  void _hint;
  const prepared: T = { ...event };
  if (event.user) {
    prepared.user = event.user.id ? { id: event.user.id } : undefined;
  }

  const req = event.request;
  if (req) {
    const request = { ...req };
    if (request.url) request.url = redactSensitiveText(request.url);
    delete request.cookies;
    delete request.data;
    delete request.query_string;
    if (request.headers) {
      const filtered: Record<string, string> = {};
      for (const [k, v] of Object.entries(request.headers)) {
        const key = k.toLowerCase();
        if (isSensitiveFieldName(key)) {
          continue;
        }
        if (typeof v === "string") filtered[k] = redactSensitiveText(v);
      }
      request.headers = filtered;
    }
    prepared.request = request;
  }

  if (event.breadcrumbs) {
    prepared.breadcrumbs = event.breadcrumbs
      .filter((breadcrumb) => {
        const url =
          typeof breadcrumb.data?.url === "string" ? breadcrumb.data.url : "";
        return !isSensitiveBreadcrumbUrl(url);
      })
      .map((breadcrumb) =>
        breadcrumb.category?.startsWith("ui.") && breadcrumb.message
          ? { ...breadcrumb, message: withoutLabels(breadcrumb.message) }
          : breadcrumb,
      );
  }

  // One bounded recursive pass covers every present and future Sentry field,
  // including arrays and the nested config/response/cause shape of provider
  // SDK errors. Returning copies also replaces cycles with a safe marker so
  // Sentry's serializer cannot bypass this boundary by failing on one.
  return scrubUnknown(prepared, 0, new WeakSet<object>(), cleanerFor(event)) as T;
}
