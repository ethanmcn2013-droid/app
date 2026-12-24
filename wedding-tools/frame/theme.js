/* Dark or light: data-theme="light" on the page itself, and nothing for the dark look. ?theme=light opens it light. It is there before anything is drawn, and it can change while the page is open: every colour is a name (light.css beside the styles of each tool), and what is made into a picture follows by itself (light.js in Seating) */
(() => {
  const page = document.documentElement, bar = () => { const e = document.querySelector('meta[name="theme-color"]'); if (e) e.content = page.dataset.theme === "light" ? "#ffffff" : "#0f0f10"; };
  if (new URLSearchParams(location.search).get("theme") === "light") page.dataset.theme = "light";
  bar(); new MutationObserver(bar).observe(page, { attributes: true, attributeFilter: ["data-theme"] });
})();
