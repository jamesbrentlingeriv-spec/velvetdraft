# VelvetDraft

VelvetDraft is a rose-themed, local-first writing studio with Story Mode, Chat Mode, light/dark themes, and an installable PWA shell. It uses LM Studio models or the OpenRouter catalog. It is an original implementation and does not reuse the reference site's branding, copy, or assets.

## Run locally

1. In LM Studio, start the local server. The default OpenAI-compatible endpoint is `http://127.0.0.1:1234/v1`.
2. Install dependencies and start this app from the project directory:

   ```sh
   npm install
   npm start
   ```

3. Open `http://127.0.0.1:4173`.

The app discovers text models from LM Studio's `/v1/models` endpoint and OpenRouter's model catalog. The home page is a full-page Story Mode workspace with a recent-story rail, and `/chat` provides a separate conversation workspace. In either mode, choose a provider and model from the composer.

For OpenRouter, add your own API key using **API key** in the top bar. The key is stored in this browser's local storage and forwarded only with OpenRouter requests; it is not saved by the Node server. Browser storage is not encrypted, so do not save a key on a shared device. OpenRouter usage can incur charges. The app shows a small curated list of models whose current OpenRouter metadata explicitly describes them as uncensored; that description is not a guarantee of behavior or provider policy.

Each story keeps an editable continuity memory. After every new scene or completed novel chapter, the selected model makes an additional, short request to update notes about established character traits, clothing, relationships, timeline, and plot points. The memory and writing stay in this browser and are included in later generation context. OpenRouter memory updates may also incur usage charges.

Use **Plan a novel** in Story Mode to create an editable outline with 8, 12, or 20 chapters. Chapter targets range from 1,500 to 4,000 words. Drafting is split into smaller model requests, saved after each section, and can be resumed with **Continue chapter** if a request stops early. Word targets are approximate and depend on the selected model. Long chapters use multiple requests; OpenRouter usage may incur additional charges.

Stories and novels can be exported as TXT or DOCX. **PDF** opens the browser print dialog; choose **Save as PDF** there. DOCX exports include the outline and any drafted chapters, and PDF print layouts omit the editor controls.

To use LM Studio from another device on the same Wi-Fi, start VelvetDraft with `npm run start:lan`. Open one of the LAN URLs printed by the server on your phone or other device. VelvetDraft will proxy model discovery and generation requests to LM Studio on the computer running the server. Allow Node.js through the computer's private-network firewall if prompted. LAN mode accepts private IPv4 clients but is unauthenticated, so use it only on a trusted private network; do not port-forward the app's port or expose it to the internet. The default `npm start` remains restricted to this computer.

The PWA can be installed from Chrome's menu on Android when served from a secure HTTPS origin. Plain HTTP access by a LAN IP works for browser use but is not a secure origin for PWA installation. You can set `LM_STUDIO_BASE_URL`, `APP_URL`, and `PORT` in the server environment as needed.

## Deploy on Vercel

The project includes `vercel.json`, a shared Node.js API function in `api/handler.js`, and rewrites for `/chat` and `/api/*`. Push the repository to a Git provider and import it in Vercel; the configuration selects the **Other** preset and serves `public/` as the static output directory. No build command is required. Vercel installs Node dependencies from `package-lock.json`, and the API function is configured for up to 60 seconds per request.

Vercel runs in the cloud and cannot access LM Studio on your computer. The hosted app therefore hides LM Studio and uses OpenRouter; use `npm start` or `npm run start:lan` for local LM Studio access. Add your OpenRouter key in the app's Settings after deployment. It stays in that browser's local storage and is forwarded by the API function; do not put it in a public repository or Vercel build setting. OpenRouter requests and memory updates can incur charges.

Vercel automatically sets the deployment URL for OpenRouter's `HTTP-Referer` header. You can override it with the `APP_URL` environment variable if needed. Long provider responses must complete within the deployment's function-duration limit; the current configuration sets 60 seconds, subject to your Vercel plan.
