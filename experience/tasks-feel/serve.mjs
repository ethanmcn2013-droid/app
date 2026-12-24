/**
 * Serves the board feel lab on http://127.0.0.1:3218 and rebuilds on every
 * page load. Local only: node experience/tasks-feel/serve.mjs
 */
import http from "node:http";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(import.meta.url);
const esbuild = createRequire(require.resolve("tsx/package.json"))("esbuild");
const stubs = new Map([
  ["next/navigation", `export const useRouter=()=>({push:u=>window.tasksProbe.pushed.push(u),replace:u=>window.tasksProbe.pushed.push(u),refresh:()=>{}});export const usePathname=()=>"/the-orchard-events-demows/tasks";export const useSearchParams=()=>new URLSearchParams();`],
  ["next/link", `import {createElement} from "react";export default function Link({href,prefetch,scroll,...rest}){return createElement("a",{href,...rest})}`],
  ["next/dynamic", `import {createElement,lazy,Suspense} from "react";export default function dynamic(load,options={}){const View=lazy(()=>load().then(m=>({default:m.default??m})));const Loading=options.loading;return function Dynamic(props){return createElement(Suspense,{fallback:Loading?createElement(Loading):null},createElement(View,props))}}`],
  [
    "@/lib/domain-context",
    `import {LAB_PEOPLE,LAB_LABELS} from "@/components/hybrid/fixtures";
const members=LAB_PEOPLE.map((p,i)=>({id:p.id,name:p.name,initials:p.initials,role:i===0?"owner":"member",color:p.color}));
const tags=LAB_LABELS.map(l=>({name:l.id,color:undefined}));
const workspace={id:"ws-orchard",name:"The Orchard, events"};
const domain={boardName:"The Orchard, events",workspaceName:"The Orchard, events",workspaceTitle:"The Orchard, events"};
const personalization={headline:"Start with the first thing that needs doing",body:"Add a task and it lands in To do. Drag it along as the work moves.",firstTaskExample:"Book the room for the open day"};
const money={currency:null,budgetCents:null};
export const useWorkspaceMembers=()=>members;export const useTagDefs=()=>tags;export const useActiveWorkspace=()=>workspace;export const useDomain=()=>domain;export const useColumnConfig=()=>null;export const usePersonalization=()=>personalization;export const useProjectMoney=()=>money;export const useWorkspaceAnchor=()=>({anchor:null});`,
  ],
  ["@/lib/tasks/tasks-context", `const noop=new Proxy({}, {get:()=>()=>{}});export const useTasksState=()=>({tasks:window.tasksFixture.records});export const useAuthoritativeTaskVersions=()=>new Map();export const useTasksDispatch=()=>noop;export const useTasks=()=>({state:{tasks:window.tasksFixture.records},...noop});`],
  ["@/lib/tasks/use-task-panel", `export const useTaskPanel=()=>({taskId:null,openTask:id=>window.tasksProbe.opened.push(id),closeTask:()=>{}});`],
  ["@/components/app/add-task/add-task-context", `const api={open:false,defaults:{},openDialog:d=>window.tasksProbe.composed.push(d??null),closeDialog:()=>{},setDefaultsProvider:()=>{}};export const useAddTask=()=>api;`],
  ["@/components/app/share/share-button", `import {createElement} from "react";export const ShareButton=()=>createElement("button",{type:"button","data-band-action":"",style:{height:28,padding:"0 8px",fontSize:12,fontWeight:500,color:"var(--v3-text-2)"}},"Share");`],
  ["@/components/primitives/toast", `const api={toast:(title)=>window.tasksProbe.toasts.push(title),dismiss:()=>{}};export const useToast=()=>api;`],
  ["@/components/app/active-project-provider", `export const useActiveProject=()=>null;`],
  ["@/components/app/done-dopamine/first-completion-moment", `export const maybeFireFirstCompletion=()=>{};`],
  // Server actions that reached the board after 15 December (finale, calendar payments).
  ["@/server/actions/project-completion", `export const completeProjectAction=async()=>({ok:true});export const reopenProjectAction=async()=>({ok:true});export const listProjectCompletionsAction=async()=>[];`],
  ["@/server/actions/wedding-guests", `export const loadCalendarPaymentsAction=async()=>[];`],
  ["@/server/actions/planning",`export const archiveProjectAction=async()=>({ok:true});`],
  ["@/server/actions/board", `const done=async()=>({ok:true});export const addColumnAction=done,deleteColumnAction=done,renameColumnAction=done,reorderColumnsAction=done,setColumnColorAction=done,setColumnDescriptionAction=done,setColumnDoneAction=done,setColumnLimitAction=done;`],
]);
const plugin = {
  name: "server-seams",
  setup(build) {
    build.onResolve({ filter: /.*/ }, (args) => (stubs.has(args.path) ? { path: args.path, namespace: "fixture-stub" } : undefined));
    build.onLoad({ filter: /.*/, namespace: "fixture-stub" }, (args) => ({ contents: stubs.get(args.path), loader: "js", resolveDir: root }));
  },
};
const ctx = await esbuild.context({
  entryPoints: [path.join(root, "experience/tasks-feel/lab.tsx")],
  absWorkingDir: root,
  outdir: path.join(root, "experience/output/tasks-feel/bundle"),
  bundle: true,
  write: false,
  platform: "browser",
  format: "iife",
  jsx: "automatic",
  alias: { "@": path.join(root, "src") },
  loader: { ".module.css": "local-css", ".css": "css" },
  external: ["/fonts/*"],
  plugins: [plugin],
  logLevel: "error",
  define: { "process.env.NODE_ENV": '"production"', "process.env.FEEL_SWITCH": '"1"', "process.env": "{}" },
});
let out = { js: "", css: "" };
const build = async () => {
  const r = await ctx.rebuild();
  out = { js: r.outputFiles.find((f) => f.path.endsWith(".js")).text, css: r.outputFiles.find((f) => f.path.endsWith(".css")).text };
};
await build();
const FONTS = {
  "Geist-Variable.woff2": "node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2",
  "GeistMono-Variable.woff2": "node_modules/geist/dist/fonts/geist-mono/GeistMono-Variable.woff2",
};
const HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Board feel lab</title><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div><script src="/app.js"></script></body></html>`;
http
  .createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    try {
      if (url.pathname === "/") {
        await build();
        res.writeHead(200, { "content-type": "text/html" }).end(HTML);
      } else if (url.pathname === "/app.js") res.writeHead(200, { "content-type": "text/javascript" }).end(out.js);
      else if (url.pathname === "/app.css") res.writeHead(200, { "content-type": "text/css" }).end(out.css);
      else if (url.pathname.startsWith("/fonts/") && FONTS[url.pathname.slice(7)]) res.writeHead(200, { "content-type": "font/woff2" }).end(readFileSync(path.join(root, FONTS[url.pathname.slice(7)])));
      else if (url.pathname === "/favicon.ico") res.writeHead(204).end();
      else res.writeHead(404).end();
    } catch (error) {
      res.writeHead(500, { "content-type": "text/plain" }).end(String(error));
    }
  })
  .listen(3218, "127.0.0.1", () => console.log("feel lab on http://127.0.0.1:3218"));
