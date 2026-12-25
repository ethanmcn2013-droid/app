/* ===== the plan as it stands: changing it, undoing it, keeping it =====
   The list is a part of one wedding that Guests, Money and Seating share. That wedding, its steps and what is saved of it live outside of all three, in core/. This is Guests' door to it, and it answers as it always did:
     Store.S                   the plan as Guests knows it, see model.js. Another object after every change, the same one for as long as nothing changed
     Store.change(name, ...)   makes one change from CHANGE. Gives back the sentence for it, or null when nothing changed
     Store.arrived(id, answer) an answer that came from another device. It is no step
     Store.undo(), redo()      one list of steps for all three tools. Only what the couple did is in it: what a guest sent stays, whatever is undone. undoIn, redoIn: "Money", when the last thing was done there
     Store.load(wedding)       another wedding, in all three
     Store.on(f)               f(S, why) after every change, also one made in another window, in another tool or on another device (why.kind is "other") */
const { Couple } = CORE; // how the two of them, the wedding and the day are called, whatever is known of them
const Store = CORE.guests({ CHANGE, faults, houseBy, cameIn, WEDDINGS, document, listen: addEventListener }); facts.shown = () => Store.S;
/* an answer from another device waits while a guest's own page is open here, and what one of the couple sends from there when they only have a look at it goes nowhere */
CORE.live.page(() => ({ open: !document.hidden && !!UI.reply, peek: !document.hidden && UI.peek }));
