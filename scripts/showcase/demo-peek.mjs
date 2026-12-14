// (A) The picture held up over a mark: rise, then photos 2 and 3, then the cover again.
// The fourth mark on a guest's line (Invitations sent on the planning day), opened by `data-peek`.
const tag = "document.querySelectorAll('ol > li').forEach((li) => { const b = li.querySelector('[data-m4-opens]'); if (b) li.setAttribute('data-sc', String([...document.querySelectorAll('ol > li [data-m4-opens]')].indexOf(b))); })";
const script = {
  setup: [{ type: "eval", js: tag }],
  actions: [{ at: 200, type: "attr", selector: 'li[data-sc="3"]', name: "data-peek" }],
};
export default script;
