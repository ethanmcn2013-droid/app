"use client";

/**
 * The screens of Guests, Money and Seating from before the new tools
 * (24 Dec 2026). A page asks the browser for every script it could need, so
 * each of them is a file of its own, and only a page that shows it fetches it.
 */

import dynamic from "next/dynamic";

export const GuestsSuite = dynamic(() => import("./guests-suite").then((file) => file.GuestsSuite));
export const MoneySuite = dynamic(() => import("./money-suite").then((file) => file.MoneySuite));
export const SeatingSuite = dynamic(() => import("./seating-suite").then((file) => file.SeatingSuite));
