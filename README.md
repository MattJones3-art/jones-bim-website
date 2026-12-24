# Jones BIM Solutions website

Live at https://jonesbimsolutions.build (Netlify project `jonesbimsolutions`). Netlify serves the `public/` folder as is.

- `public/index.html`, `style.css`, `privacy.html`: words and look
- `public/config.js`: visitor tracking settings (PostHog public key, which hosts count)
- `public/demo/`: the sample 3D viewer and logistics sheets (fictional project)
- `src/scene.js`, `kit.js`: the 3D jobsite. `src/main.js`: scroll and controls. `src/track.js`: visitor stats. `src/form.js`: quote form
- After changing anything in `src/`: `npm install && npm run build`

Open the site once with `?team=1` on a device to leave it out of visitor stats (`?team=0` undoes it).
