# Reverend Insanity Reader

A free, ad-free reading site for Reverend Insanity (English now, Khmer ready).

## Files
```
index.html            page markup
assets/css/           base.css, home.css, reader.css
assets/js/            guard.js (anti-framing), data.js (titles, volumes, Khmer), app.js (everything else)
assets/favicon.svg
cover.png
library/index.json    list of every chapter and volume
library/packs/        chapter text, 25 chapters per file (000.json = chapters 1-25)
tools/                scripts to add or rebuild chapters
robots.txt  _headers  SECURITY.md  .nojekyll
```

## Deploy on GitHub Pages
1. Create a repository and upload everything in this folder to the root.
2. Settings > Pages > Source: **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. Wait a minute, then open `https://<your-name>.github.io/<repo>/`.

## Add or change chapters
```
python3 tools/build_library.py "path/to/xhtml-folder" -o biglib --volume 1
python3 tools/pack_library.py biglib library
```
Commit the new `library/` folder. `pack_library.py` groups 25 chapters per file and keeps `index.json` in sync.

## Edit the site
Edit the CSS and JS files directly. Keep scripts and styles in files (no inline `<script>` or `style=""`), because the security policy blocks inline code.
Khmer text lives in `assets/js/data.js` under `KM`.

See `SECURITY.md` for protections and Cloudflare setup.
