/* The leaves that Seating's tables carry, on the table itself and on its card. All of them are in one picture, a frame for each tree (../seating/leaves.webp, made by ../build/leaves.mjs). So there is one thing to fetch, it can come ahead of the tool, and a room is drawn with its leaves in the first frame.
   A frame is the leaf as light on the dark. In such a picture the shape and the colour stand one behind the other, and by day a leaf is the same shape in the green it has on the sign. So both looks are here as soon as the picture is, and a change of look has nothing to wait for. After the leaves come the top table's flower, which has a shape of its own by day, and the green of each tree, which has none */
export const TREES = "top hazel birch rowan ash alder oak elm yew willow beech cedar holly maple aspen linden pine larch juniper poplar sycamore chestnut hawthorn sprig".split(" ");

/** The address of each tree's leaf in each look, for the tools (host/open.mjs). Empty until they are here. `late`: called when they have come after the room was drawn. */
export const LEAVES = { dark: {}, light: {}, late: null };

let held = []; // whoever draws one of these finds it opened already
/** `bytes`: the picture. The addresses are there at once, and it resolves when each leaf can be drawn. */
export const openLeaves = async (bytes) => {
  const at = new DataView(bytes), long = (i) => { const n = at.getUint32(i + 4, true); return 8 + n + (n & 1); }, frames = [];
  for (let i = 12; i < bytes.byteLength; i += long(i)) if (at.getUint32(i) === 0x414e4d46 /* ANMF */) { const shape = i + 24, colour = at.getUint32(shape) === 0x414c5048 /* ALPH */ ? shape + long(shape) : shape; frames.push([bytes.slice(shape, colour), bytes.slice(colour, i + long(i))]); }
  if (frames.length !== 2 * TREES.length + 1) throw new Error("the leaves aren't what they should be");
  const [flower, ...greens] = frames.splice(TREES.length), one = ([shape], [, colour]) => { const head = new DataView(bytes.slice(0, 30)); head.setUint32(4, 22 + shape.byteLength + colour.byteLength, true); head.setUint8(20, 16); /* with a shape, and no longer one of many */ return URL.createObjectURL(new Blob([head, shape, colour], { type: "image/webp" })); };
  TREES.forEach((k, i) => { LEAVES.dark[k] = one(frames[i], frames[i]); LEAVES.light[k] = k === "top" ? one(flower, flower) : one(frames[i], greens[i]); });
  held = [...Object.values(LEAVES.dark), ...Object.values(LEAVES.light)].map((url) => Object.assign(new Image(), { src: url }));
  await Promise.all(held.map((i) => i.decode().catch(() => 0))); LEAVES.late?.();
};
