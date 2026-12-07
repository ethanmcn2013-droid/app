# The gift's sounds

Sixteen short sounds for the gift's moments, in one family: short, soft and mostly tonal, each sitting under a
motion it never outlasts. `cues.json` names each one, says what it is for and gives the level it plays at.

| Cue | For |
|---|---|
| `key1` to `key4` | one typed character; four takes played in turn so typing never repeats exactly |
| `press` | a button pressed |
| `copy` | something copied |
| `confirm` | the main action taken: a plan made, marked done, shown |
| `land` | a square landing on the shelf |
| `seal` | the seal pressed on |
| `fly` | the square flying to the shelf |
| `lift` | the seal lifting off the envelope |
| `open` | the envelope flap turning back |
| `rise` | the card rising out of the envelope |
| `rest` | the card or seal coming to rest |
| `turn` | the card turned over |
| `start` | the card becoming the start page |

Typing and button presses sound only in the review page's playthrough, where they stand in for the person's own
hands. A real visitor pressing a button hears the object moments, not a click under every press.

## Where they come from

They are cut from the Botanica v3.1 sound pack. `cues.json` records the file and offset each one was cut from. The
pack folder carries no licence text. The founder states that the pack may be used here (7 December 2026). Only
these sixteen cut and levelled sounds are kept in the repository: the pack itself is not.

## Remaking them

`make-sfx.mjs` cuts each chosen sound to its audible part, levels it, fades its tail and writes an mp3. It needs
ffmpeg on the path.

```
node make-sfx.mjs "<the pack's root folder>" .
```

They were chosen by measured length, attack and tone, and by spectrogram, not by ear, so any of them may be
swapped: change the row in `make-sfx.mjs`, remake, and rebuild the review page.
