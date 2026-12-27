# edmondsim1010.github.io

Source for [edmondsim1010.github.io](https://edmondsim1010.github.io/). Plain HTML, CSS and JavaScript modules: no build step, no dependencies, no trackers.

- `index.html` - the home page
- `essays/` - two essays first published in OmniSci Magazine
- `js/vacuum.js` - the gluon field on the first screen, drawn from `data/vacuum.bin` (made by the code in `lattice/`)
- `js/threebody.js` - Burrau's three-body problem, several hundred copies at once
- `js/string.js` - a string breaking in the Schwinger model, drawn from `data/string.bin` (made by the code in `schwinger/`)
- `js/butterfly.js` - the butterfly effect, one three-body problem per pixel
- `cv.pdf` - replace this file to update the CV

To run it locally (modules need a server, so opening the file directly will not work):

```
python3 -m http.server
```

## Credits


Fonts are [Jost](https://indestructibletype.com/Jost.html) and [GFS Neohellenic](https://fonts.google.com/specimen/GFS+Neohellenic), both under the SIL Open Font License (copies in `fonts/`).
