# rubric.io web

Run the React workspace from this directory with Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The bundled Python example and its original rubric load by default. Enter your TypeSafe API key, choose **Run evaluation**, and use **Download** to save the results.

## Settings and reports

- **Rubric** allows adding, editing, and removing Score, Choice, and Noul questions. Score awards points using the Python formula and rounding. Choice and Noul show decisions and probabilities and carry no point weight.
- **Input** lets you select files, edit the file name pattern and index, choose an encoding, change the delimiter, and discard the last segment. Selecting one file uses that file directly. With multiple files or the bundled example, the file name pattern and index select the matching file. The Python defaults evaluate four scenarios from the example. Turn off **Discard the last segment** to include the fifth.
- **Settings** includes the model, global confidence tolerance, and test mode (first scenario only). The API key is held in browser memory for the open tab. Each evaluation request forwards it to TypeSafe through the same-origin server without logging or storing it.
- **JSON report** matches the JSON preview. It contains the scenario inputs, the rubric questions sent to TypeSafe, and the raw answers received. **Terminal report** includes the ANSI-colored score bars for the scenarios that completed.

## Serve a production build

Run these commands from the repository root with Node.js 22.12 or newer.

```sh
npm ci
npm run build
npm start
```

For a Node hosting service, set the build command to `npm ci && npm run build` and the start command to `npm start`. Set `HOST=0.0.0.0` if the platform routes traffic to the app over its network. The server uses the platform's `PORT` when provided and defaults to `127.0.0.1:4173` locally.

Vite writes the production site to `dist/`. If your host serves static files, set its publish directory to `dist` and route `/api/evaluate` on the same origin to the Node server. If the browser tries to load `/src/main.jsx`, check that the host serves `dist/index.html` and purge any cached copy of the source HTML.

## Cloudflare Pages

For a Git-connected Pages project, leave **Root directory** blank to use the repository root, set **Build command** to `npm run build`, and set **Build output directory** to `dist`. Pages builds the `/api/evaluate` Function from the repository's `functions/` directory. Each client supplies their TypeSafe key in the app.

For Direct Upload, run `npm ci`, `npm run build`, and `npx wrangler pages deploy dist` from the repository root. Use Wrangler so the deployment includes both the built files and the Pages Function.
