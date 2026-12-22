# edmondsim1010.github.io

Source for [edmondsim1010.github.io](https://edmondsim1010.github.io/). Plain HTML, CSS and JavaScript modules: no build step, no dependencies, no trackers.

- `index.html` - the home page
- `essays/` - two essays first published in OmniSci Magazine, with working figures
- `js/kaleidoscope.js` - the kaleidoscope: tumbling glass drawn to a canvas, reflected in a WebGL shader
- `js/nbody.js`, `js/pendulum.js`, `js/trilemma.js`, `js/trombone.js` - the things on the home page
- `js/figures.js` - the figures inside the essays
- `cv.pdf` - replace this file to update the CV

To run it locally (modules need a server, so opening the file directly will not work):

```
python3 -m http.server
```

## Credits

The illustrations `img/looking-glass-eric-wang.jpg` and `img/contingent-realities-eric-wang.jpg` are by Eric Wang, for [OmniSci Magazine](https://www.omniscimag.com/). They are not covered by any licence here.

Fonts are [Gravitas One](https://fonts.google.com/specimen/Gravitas+One) and [STIX Two Text](https://www.stixfonts.org/), both under the SIL Open Font License.
