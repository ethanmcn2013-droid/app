/* What the frame has of Home. Read last, inside its wrapper. It is alone there: the other three are links, and it takes back only what was done here */
WHOLE.joint({ land: () => UI.land?.(), undo: () => UI.undo?.(), keys: (on) => UI.keys?.(on), begin: () => document.querySelector("button, a[href]")?.focus({ preventScroll: true }) });
