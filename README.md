# Ukalo

Self-initiated concept project by Rash Studio. Not commissioned client work, not a trekking agency.

- `site/` the website: plain HTML, CSS and JavaScript built with Vite. No UI, map or animation libraries
  - `src/map.js` the live terrain map (WebGL2), `src/treks.js` the itineraries, `public/terrain/` elevation for four regions
- `case/` the portfolio case study, a static page
- `data/` the Python that turned elevation tiles into those files and traced the routes

## Run and test

    cd site && npm install && npm run dev
    npm run build && npx vite preview --port 4175
    node qa.mjs        # needs Playwright; set PW=/path/to/playwright if it is not local

The test also fails if any itinerary breaks the altitude rules in `src/treks.js`.

## Deploy on Vercel

This is a static site (no backend, database, or environment variables required).

1. Push this repository to GitHub: `https://github.com/surajshah20/ukalo.git`
2. In Vercel, import `surajshah20/ukalo`.
3. Keep the default project settings — `vercel.json` at the repo root configures everything:
   - **Install command:** `npm --prefix site install`
   - **Build command:** `npm --prefix site run build`
   - **Output directory:** `site/dist`

Or deploy from the CLI at the repo root:

    vercel --prod

If you prefer setting **Root Directory** to `site` in Vercel instead of using the root `vercel.json`, use `npm run build` and output directory `dist`.

## Accuracy

Heights are widely published figures. Private bathrooms are listed only where trekking guides report them. Routes are traced over terrain, not GPS tracks. Deurali and Bamboo are placed approximately. Prices are examples. Not for navigation or medical advice.

## Credits

Photos: Wikimedia Commons, cropped and toned. Every photographer, source and licence is in `site/src/photos.json` and shown under Photo credits in the site footer. Most are CC BY-SA, so keep the credits, and offer changed versions under the same licence.

Terrain: Mapzen terrain tiles; SRTM and GMTED2010 courtesy of the U.S. Geological Survey. Typefaces: Khand and Hind (SIL Open Font License).
