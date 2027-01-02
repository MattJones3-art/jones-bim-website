# Jones BIM Solutions website

Live at https://jonesbimsolutions.build (Netlify project `jonesbimsolutions`). Netlify serves the `public/` folder as is.

- `public/index.html`, `style.css`, `privacy.html`: words and look
- `public/config.js`: visitor tracking settings (PostHog public key, which hosts count)
- `public/demo/`: the sample 3D viewer and logistics sheets (fictional project)
- `src/scene.js`, `kit.js`: the 3D jobsite. `src/main.js`: scroll and controls. `src/track.js`: visitor stats. `src/form.js`: quote form
- `public/homes/`: the "Five mistakes" house game for home builders (https://jonesbimsolutions.build/homes/). Source in `src/homes/`: `home.js` is the house (feet, driven by `day` 0 to 100 plus one switch per mistake), `app.js` is the game. It uses its own pinned three.js (`three-180`). Events: `home_started`, `home_mistake`, `home_finished`, and `cta_clicked` with `homes-start` or `homes-end`
- `public/4d/` and `public/bim-coordination/`: the service pages. Each has a self-playing video beside a live panel (`page.js`). `public/shared/` holds their common look, player and quote form; `src/services.js` is their tracking. Events: `film_toggled`, `film_jumped`, `cta_clicked` with `4d-...` or `bim-...`, plus the quote events
- After changing anything in `src/`: `npm install && npm run build`

Open the site once with `?team=1` on a device to leave it out of visitor stats (`?team=0` undoes it).
