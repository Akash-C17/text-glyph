# FloweryText — Generative Typography Studio

[![Live Demo](https://img.shields.io/badge/Live_Site-GitHub_Pages-09090d?style=for-the-badge&logo=githubpages&logoColor=white)](https://akash-c17.github.io/text-glyph/)
[![HTML5 Canvas](https://img.shields.io/badge/HTML5-Canvas-E34F26?style=for-the-badge&logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)
[![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)

An interactive generative typography studio built with **HTML5 Canvas**, **Vanilla JavaScript**, and **CSS3**. Type any text and watch letterforms bloom across distinct visual worlds, customize styles, palettes, and effects, and export artwork as **PNG**, **SVG**, or square **1080x1080 Posters**.

> **Live Demo:** https://akash-c17.github.io/text-glyph/

---

## Features

- **Art Worlds:** Switch dynamically between **Flower**, **Halloween**, and **Ghost / Horror** generative themes.
- **Type & Poster Modes:** Interactive live typing canvas (**Type Mode**) and dedicated 1080x1080 composition stage (**Poster Mode**).
- **Custom Styling:** Selectable style variants, curated color palettes, and visual effect toggles.
- **Export Support:** One-click **PNG** and **SVG** vector/raster exports.

---

## Project Structure

```text
text-glyph/
├── index.html          # Studio shell and mode/world controls
├── css/                # Application styling
└── js/
    ├── app.js          # App entry point and interaction bindings
    ├── config.js       # Studio configuration defaults
    ├── export.js       # PNG and SVG export utilities
    ├── layout.js       # Text and glyph layout calculations
    ├── poster.js       # 1080x1080 Poster Mode stage renderer
    ├── renderer.js     # HTML5 Canvas generative renderer
    └── themes.js       # World themes, palettes, and variants
```

---

## Running Locally

Open `index.html` directly or serve the directory with any static file server:

```bash
npx serve .
```
