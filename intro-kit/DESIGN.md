# The Freally intro: design notes (working, 2026-11-17)

The owner, 2026-11-17, in order:

- *"i want all my apps to have the same type of intro to start the app as Oscillate does with the same type of being able to skip it with the icon being shown and doing that same exact animation, it will be a "Freally" staple"*
- *"i made the animation from a web site, but i think you can do it with code the same exact way"*
- *"don't forget about the intro to Freally File Manager, and Sourcerer and MIDI Master … the same way that yours is … but with their icon … in code"*
- *"or it can do another animation that is "VERY COOL" for each app and each app can have its completely own unique animation"*; *"how about that instead, each app gets it's own "VERY COOL" animation the way Claude wants it done"*
- *"the animation needs to be "VERY, VERY, VERY, COOL" not something lazily done for the icon, like maybe for "Freally Oscillate" using this image instead for it's icon and the hands actually playing the music instead of the animation it has now"* (the image: `Freally Handscore/images/freally-icon.png`)
- *"like the hands starting where they are on the exact icon, then starting to play some chords, that it actually plays a trap beat dark chord and melody, and then the hands go back to the original position of the icon"*; *"and you can hear the trap beat with real instruments from my library … like a piano … and a violin in the background, etc. … so that it sounds really good"*; *"but the hands are actually playing the piano part"*

## The staple (every app the same)

- A transparent, frameless window centred on the screen; nothing else in it (Oscillate's `splash.html` / `open_splash`).
- Waits for its artwork to decode before it starts; fades out (420 ms) at the end; the app's window appears behind it.
- *Skip the splash screen* in Settings ▸ General (mandatory until it has played through once: `splashSeen`); the system's reduced motion or the app's own *Reduce* shows the still for 0.9 s, silent.
- Each app's animation is its own, in code, on its own icon, with its own sound where it has one.

## Oscillate: the hands play

- **The picture:** Handscore's icon (1254 × 1254): the F, waveform bars either side, the plugin piece, an open grand piano, two hands on the keys.
- **The music:** a dark trap phrase, C minor, 140 BPM, two bars (3.43 s), with a lead-in and a ring-out (about 4.5 s in all):
  - piano (the hands): left hand chords Cm → Ab | Fm → G, right hand a dark melody over them; a final Cm on the next downbeat;
  - violin behind (long notes on the chord tones, the leading tone in bar 2);
  - 808 sub, kick, clap on 3, hats with 1/16 and 1/32 rolls.
  Rendered by Oscillate's own engine (factory.grandpiano, factory.violin, factory.kick808 / subbass, factory.clap808, factory.hat808, factory.openhat808) through its companion export (one WAV stem per track), mixed into the intro's audio.
- **The picture moves with the same notes:** each piano note presses its key (it goes down and lights green) under the finger that plays it; the fingers press and lift; the waveform bars bounce with the mix; the piano's strings flash where the hammers strike; the F glows on the downbeats; light rises from struck keys. ⛔ The camera stands still: the icon stays the same size in the same place throughout (the owner, 2026-11-17, having watched it: *"i do not want a closeup, only for the icon to stay the same size"*; *"do not do a closeup"*; it first pushed in toward the keys and back).
- **Rendering:** WebGL, one fragment shader over the image: a finger's press displaces its pixels (a soft capsule from knuckle to tip), a key's press darkens, drops and lights its quad, a bar's amplitude scales it about the centre line.

### Measured (source pixels, 1254 × 1254)

- Left hand fingertips: pinky (230, 907), ring (290, 870), middle (352, 845), index (500, 925), thumb (532, 990).
- Right hand fingertips: thumb (725, 1025), index (752, 920), middle (815, 872), ring (905, 868), pinky (975, 893).
- White key fronts between the hands at y = 960: gaps at x ≈ 527, 581, 636, 693, 752 (about 55 px a key); right of the right hand 1054, 1110.
- **The hammers** (the owner, 2026-11-17: *"don't forget to have the Piano's hammers moving with the right keys in the background of that image too"*): 33 heads visible in the open piano, posts about 14 px apart from y ≈ 618 (the red felt) to 648: x = 131 147 162 172 186 201 217 232 249 265 278 (bass side), 525 539 553 567 581 596 612 626 645 659 677 695 (between the F and the plugin piece), 960 975 983 1000 1017 1032 1047 1077 1086 1095 (treble side); the rest are behind the F and the piece. A note strikes its hammer in pitch order: the left hand's chords on the bass side and the middle, the right hand's melody on the treble side. A strike lifts the head (about 8 px, fast) and lets it fall back, and the strings above it flash.
- Oscillate's old GIF (`images/freally-logo-gif.gif`): 12 horizontal strips 20.8 px apart over the icon drawn at 250 px in 300, each scaled about its centre by a measured table (39 frames × 50 ms, a wave climbing the icon); kept as the `strips` scene.

## The other apps (each its own scene, the same quality)

- File Manager (the F, folders, the move arrows, the bin with its shield): to be designed on its icon.
- Sourcerer (the magnifying glass on dark): to be designed on its icon.
- MIDI Master (the shield F, the piano-and-faders badge, the MELODY / BASSLINE / CHORDS / DRUMS panels, MIDI GENERATION): to be designed on its icon.
