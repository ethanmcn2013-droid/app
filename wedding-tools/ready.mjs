// Makes wedding-tools/made/ before anything else is read, so whatever takes the app's own files without Next runs on a fresh clone:
//   node --import tsx --import ./wedding-tools/ready.mjs --test ...
import { make } from "./build.mjs";
make();
