// Makes wedding-tools/made/reply.js before anything else is read, so a test that uses it runs on a fresh clone:
//   node --import tsx --import ./wedding-tools/reply/ready.mjs --test ...
import { make } from "./build.mjs";
await make();
