# ADR 0002: The wedding is in the path

**Status:** accepted, 24 December 2026
**Replaces:** section 8 of ADR 0001. The rest of ADR 0001 stands: one project identity, membership checked fresh on every request, and one neutral answer for missing, forbidden and deleted.
**Contract:** `docs/SUITE_URL_AND_NAMING_CONTRACT.md`

## Decision

Every signed-in page is at `app.signalstudio.ie/{wedding}/{page}`. `{wedding}` is the wedding's current name and the last six characters of its project ID, such as `aoife-and-conor-3f2b8c`. It is worked out each time and never stored.

The six characters find the wedding among the projects the reader belongs to. They grant nothing. The full ID they lead to then goes through the same membership check as before.

`/app/...` and `?workspaceId=` are accepted for good and never written.

## Why

- The old address named the wedding twice after the question mark, once as a hint and once as a 39-character ID, and said "app" twice.
- The path is the one part of an address a layout and a page both receive, so the frame and its content can't disagree about which wedding is open.
- A wedding is found by its ID, so a rename changes the link without breaking the one already sent.

## Alternatives

- **The stored short name.** A couple's first project is stored as `personal-` and eight characters, and a rename never changes it, so a venue's couple would keep that for good. Published pages use the same value.
- **A name with no characters after it.** Two couples can share a name. It would need each couple to choose an address, which is a database change and one more step for them.
- **A rewrite in the proxy, with the pages left where they were.** Next warns that a rewrite can leave the server and the browser disagreeing about the address. Real route folders can't.

## Consequences

- Two of one person's projects can share six characters. With 36 possible values each, that is about one in two billion for a pair. The name then decides, and if it can't, the answer is "unavailable".
- A couple's names are now in the path. They are kept out of analytics and error reports, and the referrer policy stops them reaching other sites.
- `/tasks`, `/guests` and the other page names are taken at the root, as are the folder names already there.
- An address that ends in a hyphen and six characters is treated as a wedding, so it asks for sign-in. A fixed route with that shape has to be on the list the gate reads first. A test checks the list against the folders.
