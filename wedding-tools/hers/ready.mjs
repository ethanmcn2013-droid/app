// Makes wedding-tools/made/hers.js, and the sample wedding the page opens in demo mode, before anything else is read. So a test that uses them runs on a fresh clone:
//   node --import tsx --import ./wedding-tools/hers/ready.mjs --test ...
import { makeSample } from "../build.mjs";
import { make } from "./build.mjs";
makeSample();
await make();
