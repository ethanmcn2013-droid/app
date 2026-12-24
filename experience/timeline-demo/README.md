# Timeline demo

The page at `/demo/timeline`. It shows a wedding timeline from the empty start to after the wedding day, for the couple and for a guest. Mara and Finn are invented. It is one static page: nothing a visitor types, adds or uploads leaves their browser, and it does not touch the product or its data.

- Change the files in `parts/`, then run `node experience/timeline-demo/build.mjs`.
- The page and its photos are in `public/demo/timeline/`.
- `?stage=start|one|two|half|all|done` picks the moment, `?as=guest` shows what guests see.
