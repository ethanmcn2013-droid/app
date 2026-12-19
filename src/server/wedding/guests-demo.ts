import type { Guest, GuestListRead, Household, InvitedTo, Meal, Rsvp } from "@/lib/wedding/guests";

/**
 * The sample guest list for Mara & Finn (review and demo only). It agrees with
 * the sample conversations: the dietary list is not final yet, and one
 * coeliac and one nut allergy are known so far. 91 people in 46 households;
 * for dinner up to 78 guests, so 80 with the couple.
 */

type P = [first: string | null, last: string | null, rsvp: Rsvp, meal: Meal, dietary?: string | null, child?: boolean, plusOneOfIndex?: number];

function household(
  n: number,
  name: string,
  group: string,
  people: P[],
  extra: Partial<Pick<Household, "email" | "phone" | "address" | "notes">> & { invitedTo?: InvitedTo; sent?: boolean } = {},
): Household {
  const id = `demo-wh-${String(n).padStart(2, "0")}`;
  const guests: Guest[] = people.map(([firstName, lastName, rsvp, meal, dietary, child, plusOneOfIndex], i) => ({
    id: `${id}-g${i + 1}`,
    householdId: id,
    firstName,
    lastName,
    rsvp,
    meal,
    dietary: dietary ?? null,
    isChild: child === true,
    plusOneOf: plusOneOfIndex === undefined ? null : `${id}-g${plusOneOfIndex + 1}`,
  }));
  return {
    id,
    name,
    email: extra.email ?? null,
    phone: extra.phone ?? null,
    address: extra.address ?? null,
    groupLabel: group,
    invitedTo: extra.invitedTo ?? "day",
    invitation: extra.sent === false ? "not_sent" : "sent",
    notes: extra.notes ?? null,
    guests,
  };
}

export const DEMO_GUEST_LIST: GuestListRead = {
  households: [
    household(1, "Byrne household", "Mara’s family", [
      ["Siobhán", "Byrne", "attending", "no_preference"],
      ["Declan", "Byrne", "attending", "no_preference"],
    ], { email: "siobhan.byrne@example.com", address: "14 Orchard Lane, Kilkenny" }),
    household(2, "Aoife and Rob", "Mara’s family", [
      ["Aoife", "Byrne", "attending", "vegetarian"],
      ["Rob", "Keane", "attending", "no_preference"],
      ["Ella", "Keane", "attending", "child", null, true],
    ], { email: "aoife.byrne@example.com" }),
    household(3, "Nana Kathleen", "Mara’s family", [
      ["Kathleen", "Doyle", "attending", "pescatarian", "Soft food, please. No shellfish."],
    ], { phone: "056 772 1180", notes: "Needs a seat near the door and step-free access." }),
    household(4, "Gallagher household", "Finn’s family", [
      ["Úna", "Gallagher", "attending", "no_preference"],
      ["Pádraig", "Gallagher", "attending", "no_preference", "Coeliac"],
    ], { email: "una.gallagher@example.com" }),
    household(5, "Conor Gallagher", "Finn’s family", [
      ["Conor", "Gallagher", "attending", "no_preference"],
      [null, null, "attending", "not_provided", null, false, 0],
    ], { email: "conor.g@example.com" }),
    household(6, "Lynch household", "Finn’s family", [
      ["Gráinne", "Lynch", "awaiting", "not_provided"],
      ["Tadhg", "Lynch", "awaiting", "not_provided"],
      ["Rían", "Lynch", "awaiting", "child", null, true],
      ["Saoirse", "Lynch", "awaiting", "child", null, true],
    ], { email: "grainne.lynch@example.com" }),
    household(7, "Auntie Bríd", "Finn’s family", [
      ["Bríd", "Gallagher", "not_attending", "not_provided"],
    ], { notes: "Sent a card. In Boston that week." }),
    household(8, "Niamh and Jack", "College friends", [
      ["Niamh", "Walsh", "attending", "vegetarian"],
      ["Jack", "Moran", "attending", "no_preference", "Nut allergy, severe"],
    ], { email: "niamh.walsh@example.com" }),
    household(9, "Ciara Fitzgerald", "College friends", [
      ["Ciara", "Fitzgerald", "attending", "vegan"],
    ], { email: "ciara.fitz@example.com" }),
    household(10, "Seán and Holly", "College friends", [
      ["Seán", "Kelly", "awaiting", "not_provided"],
      ["Holly", "Brennan", "awaiting", "not_provided"],
    ], { email: "sean.kelly@example.com" }),
    household(11, "Dara Quinn", "College friends", [
      ["Dara", "Quinn", "attending", "not_provided"],
      ["Méabh", "Quinn", "attending", "not_provided"],
    ], { email: "dara.quinn@example.com" }),
    household(12, "Tom Ryan", "College friends", [
      ["Tom", "Ryan", "not_attending", "not_provided"],
    ], { email: "tom.ryan@example.com" }),
    household(13, "O’Brien household", "Mara’s work", [
      ["Lauren", "O’Brien", "attending", "no_preference"],
      ["Mark", "O’Brien", "attending", "no_preference"],
    ], { email: "lauren.obrien@example.com" }),
    household(14, "Emma Daly", "Mara’s work", [
      ["Emma", "Daly", "awaiting", "not_provided"],
      [null, null, "awaiting", "not_provided", null, false, 0],
    ], { email: "emma.daly@example.com" }),
    household(15, "Kevin Nolan", "Finn’s work", [
      ["Kevin", "Nolan", "attending", "no_preference"],
    ], { email: "kevin.nolan@example.com" }),
    household(16, "Róisín and Eoin", "Finn’s work", [
      ["Róisín", "Murphy", "awaiting", "not_provided"],
      ["Eoin", "Murphy", "awaiting", "not_provided"],
    ], { email: "roisin.murphy@example.com", sent: false }),
    household(17, "Football club", "Finn’s friends", [
      ["Liam", "Healy", "attending", "no_preference"],
      ["Cathal", "Burke", "attending", "no_preference"],
      ["Shane", "Duffy", "awaiting", "not_provided"],
    ], { invitedTo: "evening", email: "liam.healy@example.com" }),
    household(18, "Neighbours on Orchard Lane", "Mara’s family", [
      ["Maura", "Kinsella", "attending", "no_preference"],
      ["Joe", "Kinsella", "attending", "no_preference"],
    ], { invitedTo: "evening" }),
    household(19, "Book club", "Mara’s friends", [
      ["Fiona", "Hayes", "awaiting", "not_provided"],
      ["Gemma", "Power", "attending", "no_preference"],
      ["Sinéad", "Carroll", "not_attending", "not_provided"],
    ], { invitedTo: "evening", email: "fiona.hayes@example.com", sent: false }),
    household(20, "Brendan and Marian", "Mara’s family", [
      ["Brendan", "Doyle", "attending", "no_preference"],
      ["Marian", "Doyle", "attending", "pescatarian"],
    ], { email: "marian.doyle@example.com", address: "3 Chapel Row, Thomastown" }),
    household(21, "Clodagh and Ruairí", "Mara’s family", [
      ["Clodagh", "Byrne", "attending", "vegan"],
      ["Ruairí", "Fahy", "attending", "no_preference"],
      ["Aoibhinn", "Fahy", "attending", "child", null, true],
      ["Fionn", "Fahy", "attending", "child", null, true],
    ], { email: "clodagh.byrne@example.com" }),
    household(22, "Uncle Colm", "Mara’s family", [
      ["Colm", "Byrne", "attending", "no_preference"],
      ["Patricia", "Byrne", "attending", "no_preference"],
    ], { phone: "056 772 4031" }),
    household(23, "Sorcha and Darragh", "Mara’s family", [
      ["Sorcha", "Doyle", "attending", "vegetarian"],
      ["Darragh", "Doyle", "attending", "no_preference"],
    ], { email: "sorcha.doyle@example.com" }),
    household(24, "Gallagher cousins", "Finn’s family", [
      ["Eimear", "Gallagher", "attending", "no_preference"],
      ["Cillian", "Gallagher", "attending", "no_preference"],
    ], { email: "eimear.gallagher@example.com" }),
    household(25, "Hennessy household", "Finn’s family", [
      ["Noel", "Hennessy", "attending", "no_preference"],
      ["Bernie", "Hennessy", "attending", "no_preference"],
    ], { email: "bernie.hennessy@example.com" }),
    household(26, "Granda Peadar", "Finn’s family", [
      ["Peadar", "Gallagher", "attending", "no_preference", "Low sugar, please."],
    ], { phone: "091 555 2210", notes: "Comes with a walking frame. A seat he can get out of easily." }),
    household(27, "Ronan and Nessa", "Finn’s family", [
      ["Ronan", "Gallagher", "awaiting", "not_provided"],
      ["Nessa", "Gallagher", "awaiting", "not_provided"],
      ["Oisín", "Gallagher", "awaiting", "child", null, true],
    ], { email: "ronan.gallagher@example.com" }),
    household(28, "Mullins household", "Finn’s family", [
      ["Ger", "Mullins", "attending", "no_preference"],
      ["Karen", "Mullins", "attending", "vegetarian"],
    ], { email: "karen.mullins@example.com" }),
    household(29, "Aoibheann and Luke", "College friends", [
      ["Aoibheann", "Ward", "attending", "vegetarian"],
      ["Luke", "Shaw", "attending", "no_preference"],
    ], { email: "aoibheann.ward@example.com" }),
    household(30, "Pádraic Moore", "College friends", [
      ["Pádraic", "Moore", "attending", "no_preference"],
      [null, null, "attending", "not_provided", null, false, 0],
    ], { email: "padraic.moore@example.com" }),
    household(31, "Chloe and Sam", "College friends", [
      ["Chloe", "Nash", "attending", "no_preference"],
      ["Sam", "Okafor", "attending", "no_preference"],
    ], { email: "chloe.nash@example.com" }),
    household(32, "Eva and Tomasz", "College friends", [
      ["Eva", "Kowalska", "attending", "vegetarian"],
      ["Tomasz", "Kowalski", "attending", "no_preference", "Dairy free"],
    ], { email: "eva.kowalska@example.com" }),
    household(33, "Rachel Tierney", "College friends", [
      ["Rachel", "Tierney", "awaiting", "not_provided"],
    ], { email: "rachel.tierney@example.com" }),
    household(34, "Deirdre and Paul", "Mara’s work", [
      ["Deirdre", "Costello", "attending", "no_preference"],
      ["Paul", "Costello", "attending", "no_preference"],
    ], { email: "deirdre.costello@example.com" }),
    household(35, "Amira Haddad", "Mara’s work", [
      ["Amira", "Haddad", "attending", "vegetarian"],
      [null, null, "attending", "not_provided", null, false, 0],
    ], { email: "amira.haddad@example.com" }),
    household(36, "Niall Keogh", "Mara’s work", [
      ["Niall", "Keogh", "attending", "no_preference"],
    ], { email: "niall.keogh@example.com" }),
    household(37, "Barry and Louise", "Finn’s work", [
      ["Barry", "Flood", "attending", "no_preference"],
      ["Louise", "Flood", "attending", "no_preference"],
    ], { email: "barry.flood@example.com" }),
    household(38, "Priya and Arjun", "Finn’s work", [
      ["Priya", "Nair", "awaiting", "not_provided"],
      ["Arjun", "Nair", "awaiting", "not_provided"],
    ], { email: "priya.nair@example.com" }),
    household(39, "Fergal Dunne", "Finn’s work", [
      ["Fergal", "Dunne", "attending", "no_preference", "Shellfish allergy"],
    ], { email: "fergal.dunne@example.com" }),
    household(40, "Eoghan and Ailbhe", "Finn’s friends", [
      ["Eoghan", "Rafferty", "awaiting", "not_provided"],
      ["Ailbhe", "Rafferty", "awaiting", "not_provided"],
    ], { email: "eoghan.rafferty@example.com" }),
    household(41, "Dónal Kearney", "Finn’s friends", [
      ["Dónal", "Kearney", "attending", "no_preference"],
      [null, null, "attending", "not_provided", null, false, 0],
    ], { email: "donal.kearney@example.com" }),
    household(42, "Lisa and Craig", "Mara’s friends", [
      ["Lisa", "Mahon", "attending", "no_preference"],
      ["Craig", "Mahon", "attending", "no_preference"],
      ["Lily", "Mahon", "attending", "child", null, true],
    ], { email: "lisa.mahon@example.com" }),
    household(43, "Jen Bradley", "Mara’s friends", [
      ["Jen", "Bradley", "not_attending", "not_provided"],
    ], { email: "jen.bradley@example.com", notes: "Due a baby that month. Sent a lovely note." }),
    household(44, "Grace and Michael", "Mara’s friends", [
      ["Grace", "Whelan", "awaiting", "not_provided"],
      ["Michael", "Whelan", "awaiting", "not_provided"],
    ], { email: "grace.whelan@example.com" }),
    household(45, "Mags and Dermot", "Mara’s family", [
      ["Mags", "Byrne", "attending", "no_preference"],
      ["Dermot", "Byrne", "attending", "no_preference"],
    ], { phone: "056 772 3398" }),
    household(46, "Hanlons next door", "Finn’s family", [
      ["Pat", "Hanlon", "attending", "no_preference"],
      ["Mary", "Hanlon", "attending", "no_preference"],
    ], { invitedTo: "evening" }),
  ],
};
