/**
 * The couple, as people outside the wedding read them: guests on their reply
 * page and at the door, the venue, the caterer.
 *
 * The app knows who is in a wedding, never who is getting married: a mother, a
 * friend and the other half all join the same way. So the couple are who the
 * wedding's own name says, "Aoife & Conor", because they typed it. Nobody is
 * taken for one of them because they are in the wedding.
 *
 * Pure, and safe in the browser.
 */

/** At most one of these is known. */
export type Couple = Readonly<{
  /** Both names, when the wedding's own name holds two. */
  names: readonly [string, string] | null;
  /** What the wedding is called, when that isn't two names. */
  called: string | null;
  /** Its owner's first name, while nobody has named it: whoever is doing the inviting. */
  host: string | null;
}>;

/** "Conor’s", "James’", "Finn’s parents’". */
export const possessive = (name: string): string => (/s$/i.test(name) ? `${name}’` : `${name}’s`);

/** "The wedding of …", "Our wedding: …", with two names still to come. */
const BEFORE = /^(?:(?:the|our) )?wedding(?: of| ?[:|–—-])? (?=.*(?:[&+]| and ))/i;
/** "… wedding 2027", "… big day". */
const AFTER = / (?:(?:big|wedding) day|wedding)\b.*$/i;
/** "Conors wedding" has lost its apostrophe and "James wedding" never had one. There is no telling which. */
const UNSURE = /[^’'‘`´]s (?:(?:big|wedding) day|wedding)\b/i;
/** What comes after one of these is about the day, not about them. */
const ASIDE = / ?[([|·•:;,–—]| - /;
/** "Aoife’s", and "Conor’s Italian Wedding": what the second name owns is the day. "O’ Brien" owns nothing. */
const OWNS = /([\p{L}\p{M}]{2})[’'‘`´]s?$/iu;
const OWNS_THE_DAY = /([\p{L}\p{M}]{2})[’'‘`´]s?(?: .*)?$/iu;
/** A word that starts with a capital. Scripts without capitals pass. */
const WORD = /^[\p{Lu}\p{Lt}\p{Lo}][\p{L}\p{M}.’'‘-]*$/u;
/** The small words inside a surname: "Ní Bhriain", "de Búrca", "O’ Brien". */
const SMALL = /^(?:ó|o[’'‘`´]?|ní|nic|mac|mc|uí|ua|de|der|den|van|von|la|le|di|da|del|dos|bin|al|el)$/i;
/** What starts with one of these is about the day, or stands in for a name. */
const NOT_A_NAME = /^(?:the|our|my|me|mr|mrs|ms|miss|groom|partner|husband|wife|team|save|weddings?|marriage|engagement|honeymoon|ceremony|reception|party|planning|plans|budget|guests|seating|catering|venue|flowers|black|white)$/i;

/** How many words a name has, leaving out a surname's small ones, or 0 when it isn't a name. */
function wordsIn(name: string): number {
  const words = name.split(" ");
  if (NOT_A_NAME.test(words[0]!) || !words.every((word, i) => (i > 0 && SMALL.test(word)) || (WORD.test(word) && !/[’'‘`´]s$/i.test(word)))) return 0;
  return words.filter((word, i) => i === 0 || !SMALL.test(word)).length;
}

/**
 * The two names in a wedding's name, or null. It never makes one up: in any
 * doubt the answer is null, and people read the name exactly as it was typed.
 * Both sides must be alike, "Aoife & Conor" or "Aoife Byrne & Conor Murphy".
 * In "Aoife & Conor Italy" and "Save The Date Aoife & Conor" there is no
 * telling where the names stop.
 */
export function namesIn(weddingName: string): readonly [string, string] | null {
  const typed = weddingName.replace(/\s+/g, " ").trim();
  if (UNSURE.test(typed)) return null;
  const words = typed.replace(BEFORE, "").split(ASIDE)[0]!.replace(AFTER, "").replace(/^[^\p{L}]+/u, "");
  // A year after one word is a year. After two, "Conor September 2027", the second may not be a name.
  const [, body = "", number] = /^(.*?)( [\d./ ]+)?[^\p{L}\p{M}\d.]*$/u.exec(words) ?? [];
  const parts = body.split(/ ?[&+] ?| and /i);
  if (parts.length !== 2) return null;
  const [one, two] = parts.map((part, i) => part.replace(i ? OWNS_THE_DAY : OWNS, "$1").replace(/(\p{L}{2})\.+$/u, "$1").trim()) as [string, string];
  const length = wordsIn(one);
  if (!length || length !== wordsIn(two) || (number && two.includes(" "))) return null;
  return [one, two];
}

/** `name` is what the wedding is called, or null while nobody has named it. */
export function coupleOf(name: string | null, owner: string | null): Couple {
  const called = name?.trim() || null;
  const names = called ? namesIn(called) : null;
  return { names, called: names ? null : called, host: called ? null : owner?.trim().split(/\s+/)[0] || null };
}

/** Inside a sentence: "Aoife and Conor", "the couple". */
export const coupleWords = ({ names }: Couple): string => (names ? names.join(" and ") : "the couple");
/** At the start of one: "Aoife and Conor", "The couple". */
export const coupleStart = ({ names }: Couple): string => (names ? names.join(" and ") : "The couple");
/** On its own, as a heading in plain text. */
export const coupleTitle = (couple: Couple): string => couple.called ?? couple.host ?? coupleStart(couple);
/** The day itself, inside a sentence: "Aoife and Conor’s wedding", "The Murphy wedding", "Orla’s wedding", "the wedding". */
export const weddingWords = (couple: Couple): string =>
  couple.called ?? (couple.names || couple.host ? `${possessive(coupleTitle(couple))} wedding` : "the wedding");

/** A first name as it compares: no accents, no capitals. */
const plain = (name: string | null | undefined): string => (name ?? "").trim().split(/\s+/)[0]!.normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase();

/** How alike two first names are. The same is certain; otherwise it is how they start, because Cathy is Catherine and Tom is Thomas. */
function alike(account: string | null | undefined, name: string): number {
  const [a, b] = [plain(account), plain(name)];
  if (a === b) return 99;
  let same = 0;
  while (same < a.length && a[same] === b[same]) same += 1;
  return same;
}

/** One of the couple's two places at a table: whose it is, and which of the wedding's first two accounts an older plan saved it under. */
export type CouplePlace = Readonly<{ name: string; account: 0 | 1 }>;

/**
 * The couple's two places at a table. Their names come from the couple, because
 * an account may be a helper's. The first is the owner's when they are one of
 * the two, so it is still theirs after "The Murphy wedding" becomes "Aoife &
 * Conor"; otherwise it goes to the name said first. In a plan saved under
 * accounts, one called Conor has Conor's place, and any rule saved with it.
 */
export function couplePlaces({ names, called }: Couple, accounts: readonly (string | null | undefined)[]): readonly [CouplePlace, CouplePlace] {
  const [first, second] = accounts;
  const places = (one: string, two: string) => [{ name: one, account: 0 }, { name: two, account: 1 }] as const;
  if (names) {
    const [one, two] = names;
    const saved = alike(first, two) + alike(second, one) > alike(first, one) + alike(second, two) ? places(two, one) : places(one, two);
    return saved[0].name === (alike(first, two) > alike(first, one) ? two : one) ? saved : [saved[1], saved[0]];
  }
  // "Aoife & Conor Murphy" doesn't say where the names stop, but it does say that an account called Conor is one of them.
  const said = (called ?? "").split(/[^\p{L}\p{M}]+/u).map(plain);
  if (second && said.includes(plain(second))) return places(first && said.includes(plain(first)) ? first : `${possessive(second)} partner`, second);
  return first ? places(first, `${possessive(first)} partner`) : places("Partner", "Partner");
}
