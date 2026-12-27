# Piano Mechanism

The key C3 of a grand and of an upright piano in 3D, with everything it moves on its way to the strings. Move the pointer down onto the key: the faster the move, the louder the note. A slow press moves everything and stays silent.

Live: https://pteroscillator.github.io/piano-mechanism/

The movement is not a recorded animation. It is computed 100,000 times per second from the measured weights, springs, felts and friction of two real actions. What is measured, adapted and only estimated is listed on the page itself (`sources.html`).

Browsers tested: Safari and Firefox on macOS

Needs WebGL. The page has to be served over HTTP to load its sounds.

The 3D models are in `models/` as GLB files (grand and upright, realistic and schematic).

License: MIT, see `LICENSE`. It covers the code and the 3D models, not the third-party files below.

## Third-party files

`SOUNDS/MP3/`: The bitKlavier Grand Sample Library, Stage Lid ORTF Mic Image, Princeton University, 2021, recorded by Andrés Villalta, played by Matt Wang, produced by Dan Trueman, https://datacommons.princeton.edu/discovery/catalog/doi-10-34770-csaa-6a71. License CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Changed: one note and a few noises only, shortened, faded out, noises rebalanced, converted to MP3.

`SOUNDS/MP3-UPRIGHT/`: Versilian Community Sample Library, Versilian Studios, https://github.com/sgossner/VCSL. License CC0 1.0. Changed in the same way.

`lib/`: three.js, MIT, see `lib/three-LICENSE.txt`.
