import type { TourDriver, TourTarget } from "./driver";

/**
 * The walkthrough's script: fourteen beats across Guests, Money and Seating,
 * played once. Each beat names the tool it happens in, the line a caption
 * carries, and what the hand does. A beat only presses, drags and underlines;
 * every number on screen moves because the tools moved it. Text is matched by
 * its shape, never by a figure, so the script cannot put a number on the page.
 *
 * On a phone-width stage (`driver.phone`) the same story uses the phone
 * layouts: taps, Seating's list and its Move to menu in place of a drag.
 */

export type TourTool = "guests" | "money" | "seating";
export const TOUR_TOOLS: readonly TourTool[] = ["guests", "money", "seating"];

export type TourBeat = Readonly<{
  id: string;
  tool: TourTool;
  caption: string;
  run: (driver: TourDriver) => Promise<void>;
}>;

/** Every tool's one-line answer, under its name. */
export const HEADLINE: TourTarget = { css: "#app-main-content header p[aria-live]" };

const DIALOG = '[role="dialog"]';
const PANEL = "#app-main-content aside";
const RAIL = 'aside[aria-label="Still to seat"]';
/** A household's handle in Still to seat: a button when it opens, a plain row when it is one person. */
const inRail = (name: string): TourTarget => ({ css: `${RAIL} [data-hh] > div > :first-child`, text: name });
const ROWAN: TourTarget = { role: "button", name: /^Rowan,/ };
/** The line at the foot of the screen that confirms a change. */
const FOOT: TourTarget = { css: 'body > [role="status"]:not(.signal-devbanner)' };
/** Room under a Move to button for the menu it opens. */
const MENU_ROOM = 200;

/** Seats a household at Rowan: a drag in the room, Move to in the phone's list. */
async function seatAtRowan(d: TourDriver, name: string): Promise<void> {
  if (d.phone) {
    const move: TourTarget = { role: "button", name: `Move ${name} to`, within: RAIL };
    // The menu opens under its button: the list is brought up first, so the whole menu is in the picture.
    await d.show(move, MENU_ROOM);
    await d.click(move);
    await d.wait(380);
    await d.click({ role: "menuitem", name: /^Rowan/ });
  } else {
    await d.drag(inRail(name), ROWAN);
  }
  await d.until(FOOT, `${name} seated at Rowan`);
}

/** A hold for the picture to be read: a phone's is longer, since a tap takes less time than a pointer's journey and the type is smaller. */
const read = (d: TourDriver, laptop: number, phone: number): Promise<void> => d.wait(d.phone ? phone : laptop);

export const TOUR_BEATS: readonly TourBeat[] = [
  {
    id: "guests-rest",
    tool: "guests",
    caption: "Start with the people.",
    run: async (d) => {
      await d.find(HEADLINE);
      await read(d, 850, 1200);
    },
  },
  {
    id: "guests-household",
    tool: "guests",
    caption: "Each household replies together.",
    run: async (d) => {
      await d.click({ role: "button", name: /^Lynch household/ });
      await d.find({ role: "button", name: "See what they see", within: PANEL });
      await read(d, 650, 1000);
    },
  },
  {
    id: "guests-invitation",
    tool: "guests",
    caption: "Guests reply on their own link.",
    run: async (d) => {
      await d.click({ role: "button", name: "See what they see", within: PANEL });
      await d.find({ css: `${DIALOG} ul > li button[data-tone="yes"]` });
      // The ivory invitation, read before it is answered.
      await read(d, 650, 900);
      for (let person = 1; person <= 4; person++) {
        await d.click({ css: `${DIALOG} ul > li:nth-child(${person}) button[data-tone="yes"]` });
        if (d.phone) await d.wait(220);
      }
      await read(d, 250, 350);
    },
  },
  {
    id: "guests-thanks",
    tool: "guests",
    caption: "They get a thank-you. You get the answer.",
    run: async (d) => {
      await d.click({ role: "button", name: "Send reply", within: DIALOG });
      await d.find({ role: "button", name: "Close the preview", within: DIALOG });
      // An ivory page is read without a hand over it.
      d.hidePointer();
      await read(d, 1800, 2100);
      // The foot line has said its piece: it goes before the list is looked at again.
      await d.clearFoot();
    },
  },
  {
    id: "guests-count",
    tool: "guests",
    caption: "The count is always right.",
    run: async (d) => {
      await d.click({ role: "button", name: "Close the preview", within: DIALOG });
      await d.click({ role: "button", name: "Close", within: PANEL });
      await d.gone({ css: PANEL });
      d.hidePointer();
      await d.toTop();
      await read(d, 700, 1000);
    },
  },
  {
    id: "guests-venue",
    tool: "guests",
    caption: "One number for the venue.",
    run: async (d) => {
      await d.underline({ css: "#app-main-content header button", text: /^Tell the venue/ });
      await read(d, 850, 1200);
    },
  },
  {
    id: "money-dinner",
    tool: "money",
    caption: "The same 30, now with a price.",
    run: async (d) => {
      await d.find(HEADLINE);
      await read(d, 450, 600);
      await d.underline({ css: '[data-money-focus="row:dinner"]' }, /\d+ adults?(?: and \d+ child(?:ren)?)? if everyone says yes/);
      await read(d, 850, 1200);
      // The line belongs to this beat: it is gone before the next one begins.
      await d.dropUnderlines();
    },
  },
  {
    id: "money-payments",
    tool: "money",
    caption: "Every payment, in date order.",
    run: async (d) => {
      await d.click({ role: "tab", name: "Payments" });
      await d.find({ css: "[data-pay-row]" });
      // Off the tab it has just pressed, and clear of the list.
      await d.drift(230, 8);
      await read(d, 850, 1200);
    },
  },
  {
    id: "money-paid",
    tool: "money",
    caption: "Paid, and the budget already knows.",
    run: async (d) => {
      if (d.phone) {
        // A phone's cost sheet covers the bar, so the payment is marked in the list and the bar is read after.
        await d.click({ css: "[data-pay-row] button", text: "Mark as paid" });
        await d.until(FOOT, /paid\./);
        await d.wait(2300);
        await d.clearFoot();
        await d.click({ role: "tab", name: "Budget" });
        await d.toTop();
        await d.wait(1200);
        return;
      }
      // On a laptop the payment is marked from the cost's own panel, beside the bar, so the bar is seen to grow.
      await d.click({ role: "tab", name: "Budget" });
      // In the clear of the row, between its payments and its price.
      await d.click({ css: '[data-money-focus="row:photo"]' }, { x: 0.74, y: 0.5 });
      await d.click({ css: `${PANEL} button[data-money-focus^="date:"]` });
      await d.until(FOOT, /paid\./);
      // Off the amount it has just paid, so the tick, the bar and the foot line can be read.
      await d.drift(-96, 40);
      await d.wait(700);
      await d.click({ role: "button", name: "Close", within: PANEL });
      await d.gone({ css: PANEL });
      d.hidePointer();
      // The bar at full width, with the foot line still saying what was paid.
      await d.wait(800);
      await d.clearFoot();
    },
  },
  {
    id: "money-page",
    tool: "money",
    caption: "A page for whoever is helping.",
    run: async (d) => {
      await d.click({ role: "tab", name: /^Who.s paying/ });
      if (d.phone) await d.wait(700);
      await d.click({ css: '[data-money-focus="one-page"]' });
      if (d.phone) await d.wait(500);
      await d.click({ css: `${DIALOG} [data-reader="finn-parents"]` });
      await d.find({ css: `${DIALOG} [data-statement="page"][data-reader="finn-parents"]` });
      d.hidePointer();
      // The masthead says who it is for; then the page moves up to the figures they are given.
      await read(d, 600, 800);
      await d.show({ css: `${DIALOG} [data-statement="page"] section` });
      await read(d, 850, 1200);
      await d.click({ role: "button", name: "Close", within: DIALOG });
      await d.gone({ css: DIALOG });
      d.hidePointer();
    },
  },
  {
    id: "seating-room",
    tool: "seating",
    caption: "Now give everyone a seat.",
    run: async (d) => {
      await d.find(HEADLINE);
      await read(d, 650, 1100);
    },
  },
  {
    id: "seating-drag",
    tool: "seating",
    caption: "Drag a household. They sit together.",
    run: async (d) => {
      await seatAtRowan(d, "O’Brien household");
      // The hand lets go and leaves the picture: the table is read without it.
      d.hidePointer();
      if (d.phone) await d.toTop();
      await read(d, 1200, 1500);
      await d.clearFoot();
    },
  },
  {
    id: "seating-everyone",
    tool: "seating",
    caption: "Everyone has a place.",
    run: async (d) => {
      await seatAtRowan(d, "Lynch household");
      if (d.phone) await d.wait(500);
      await seatAtRowan(d, "Kevin Nolan");
      await d.until(HEADLINE, "Everyone has a place");
      d.hidePointer();
      // The plan card has pushed the room down: on a laptop the page comes up a little, so the tables are whole under the headline.
      if (d.phone) await d.toTop();
      else await d.show(ROWAN, 84);
      await read(d, 1100, 1400);
      await d.clearFoot();
      await read(d, 150, 500);
    },
  },
  {
    id: "seating-caterer",
    tool: "seating",
    caption: "And the caterer has the same 30.",
    run: async (d) => {
      await d.click({ css: "[data-share-open]" });
      if (d.phone) await d.wait(600);
      await d.click({ css: `${DIALOG} [data-copy-preview="caterer"]` });
      await d.find({ css: `${DIALOG} [data-caterer="summary"]` });
      d.hidePointer();
      await d.wait(250);
      // The sheet is brought up until the count and every allergy under it are in the picture.
      // The page rests at its head: the leaves, the couple, and the one sentence with the figure in it.
      await d.underline({ css: `${DIALOG} [data-caterer="summary"]` }, /Up to \d+/);
      // The tour rests on this picture, so the ivory page keeps its hold after the last beat is over.
      await d.wait(800);
    },
  },
];

export const TOUR_TOTAL = TOUR_BEATS.length;

/** The first beat of a tool, counted from 1: where a seek lands. */
export const firstBeatOf = (tool: TourTool): number => TOUR_BEATS.findIndex((beat) => beat.tool === tool) + 1;

export type TourEvent = "ready" | "beat" | "ended" | "paused" | "playing";

export type TourOutMessage = Readonly<{
  type: "wedding-tour";
  event: TourEvent;
  /** The beat being played, counted from 1. 0 before the first. */
  beat: number;
  total: number;
  tool: TourTool;
  caption: string;
  /** Only on `ended`, when something the script reached for was not there. */
  error?: true;
}>;

export type TourCommand =
  | Readonly<{ command: "play" | "pause" | "replay" }>
  | Readonly<{ command: "seek"; tool: TourTool }>;

/** `{ type: "wedding-tour", command: "play" }`, or `{ ..., command: "seek", tool: "money" }`. */
export function readTourCommand(data: unknown): TourCommand | null {
  if (!data || typeof data !== "object" || (data as { type?: unknown }).type !== "wedding-tour") return null;
  const { command, tool } = data as { command?: unknown; tool?: unknown };
  if (command === "play" || command === "pause" || command === "replay") return { command };
  if (command === "seek" && TOUR_TOOLS.includes(tool as TourTool)) return { command, tool: tool as TourTool };
  return null;
}
