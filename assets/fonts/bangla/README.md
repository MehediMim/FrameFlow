# Bundled Bangla fonts

These unmodified font files load locally in Map Studio and Thumbnail Studio. No Google Fonts connection is required for these families:

- Hind Siliguri: regular, semibold and bold.
- Noto Sans Bengali and Noto Serif Bengali: variable weights.
- Anek Bangla, Baloo Da 2 and Alkatra: variable weights.
- Atma: regular, semibold and bold.
- Tiro Bangla, Galada, Mina and Kalpurush.

The first ten families come from the [Google Fonts source repository](https://github.com/google/fonts); each family's original `*-OFL.txt` is included. Kalpurush comes from [Tanbin Islam Siyam's repository](https://github.com/potasiyam/Kalpurush), with its original license in `kalpurush-LICENSE.txt`. Font copyright and naming remain with their authors. The bundled files have not been modified.

`sources.json` records exact download URLs and SHA-256 hashes. `catalog.mjs` maps each family to its local files and supported weights. Refresh with `node scripts/download-bangla-fonts.mjs`. `FRAMEFLOW_GOOGLE_FONTS_REF` and `FRAMEFLOW_KALPURUSH_REF` can select an upstream commit or branch.

Thumbnail Studio can also embed a user's TTF, OTF, WOFF or WOFF2 file in a project backup. Those uploaded fonts are separate from this bundled library.
