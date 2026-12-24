import type { Some, WeddingFigures } from "./figures";

const nobody: Some = { dinner: 0, evening: 0, only: null };
const nothing = { count: 0, amount: "€0" };

/**
 * Mara and Finn's wedding in figures, for Home and the Calendar in demo and
 * review mode. The wedding itself is only in the browser there (`toolsFor`),
 * so the server has to be told. `figures.test.ts` works it out from the demo's
 * own wedding, and fails when this says something else.
 */
export const SAMPLE_FIGURES: WeddingFigures = {
  today: "2026-07-16", day: "2026-10-03", place: "The Orchard",
  guests: { listed: 81, most: 70, making: false, notInvited: nobody, waiting: { dinner: 10, evening: 2, only: null }, replyBy: "2026-08-14", allIn: false },
  venue: { needs: null, by: "2026-09-19" },
  seating: { begun: true, standing: { dinner: 3, evening: 0, only: null } },
  money: {
    begun: true, late: nothing, undated: nothing, allPaid: false,
    toPay: [
      { id: "photo-p1", costId: "photo", cost: "Photography", label: "Second payment", amount: "€450", due: "2026-07-24" },
      { id: "outfits-p1", costId: "outfits", cost: "Outfits", label: "The rest", amount: "€750", due: "2026-08-14" },
      { id: "ceremony-p1", costId: "ceremony", cost: "Ceremony", label: "The rest", amount: "€350", due: "2026-08-21" },
      { id: "venue-p1", costId: "venue", cost: "Venue hire", label: "The rest", amount: "€3,000", due: "2026-09-04" },
      { id: "flowers-p1", costId: "flowers", cost: "Flowers", label: "The rest", amount: "€900", due: "2026-09-18" },
      { id: "dinner-p0", costId: "dinner", cost: "Dinner and drinks", label: "All of it", amount: "€6,430", due: "2026-09-19" },
      { id: "photo-p2", costId: "photo", cost: "Photography", label: "The rest", amount: "€900", due: "2026-09-25" },
    ],
  },
};
