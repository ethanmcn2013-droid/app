/* ===== the plan as it stands: changing it, undoing it, keeping it =====
   What it costs is a part of one wedding that Guests, Money and Seating share. That wedding, its steps and what is saved of it live outside of all three, in core/. This is Money's door to it, and it answers as it always did.
   How many are coming (S.guests) is what the guest list says: Money can not change it, and only has a number of its own (about) for as long as there is no list.
     Store.look(name, ...), forget()   something that has to be there to be looked at, and is no step      Store.said, before, undone, last   the words and the plan of the last steps
     Store.undoIn, redoIn              "Guests", when the last thing was done there and not here */
const { Couple } = CORE; // how the two of them, the wedding and the day are called, whatever is known of them
const Store = CORE.money({ CHANGE, faults, WEDDINGS, document, listen: addEventListener });
