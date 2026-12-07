# The gift's sounds

Ten short sounds for the gift's moments. `cues.json` names each one, says what it is for and gives the level it
plays at.

| Cue | For |
|---|---|
| `key` | one typed character |
| `press` | a button pressed |
| `confirm` | the main action taken: a plan made, marked done |
| `copy` | something copied; a square landing on the shelf |
| `seal` | the seal pressed on, or coming to rest |
| `fly` | the square flying to the shelf |
| `open` | the envelope flap turning back |
| `rise` | the card rising out of the envelope |
| `turn` | the card turned over |
| `start` | the card becoming the start page |

## Where they come from

They are cut from "Botanica Free SFXs", a free sample of the Botanica sound pack. `cues.json` records the file
each one was cut from. The sample's own readme carries no licence text. The founder states that it is free to use
and may be used here (7 December 2026). Only these ten cut and levelled sounds are kept in the repository: the
sample pack itself is not.

## Remaking them

`make-sfx.mjs` trims each chosen sound to its audible part, levels it, fades its tail and writes an mp3. It needs
ffmpeg on the path.

```
node make-sfx.mjs "<the pack's FREE SFXs folder>" .
```

They were chosen by name, length and measured tone, not by ear, so any of them may be swapped: change the row in
`make-sfx.mjs`, remake, and rebuild the review page.
