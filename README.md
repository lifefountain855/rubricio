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

```sh
npm run build
npm start
```

The Node server serves the application and its `/api/evaluate` route on `127.0.0.1:4173` by default. Set `HOST` and `PORT` if needed. When deploying for remote users, put the server behind HTTPS. The TypeSafe relay is required for browser requests from origins TypeSafe does not allow directly.
