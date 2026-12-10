# Free Deployment (Render + MongoDB Atlas M0)

1. **MongoDB Atlas M0:** Create a free M0 cluster, add a Database User, allow Network Access `0.0.0.0/0`, and copy the `mongodb+srv://...` connection string (with `/interiox` DB name).
2. **Migrate local DB to Atlas:**
   ```bash
   mongodump --uri="mongodb://localhost:27017/interiox" --out=./dump
   mongorestore --uri="mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/" --nsFrom="interiox.*" --nsTo="interiox.*" ./dump
   ```
3. **Render Blueprint:** Go to **New -> Blueprint**, select this repo, and fill `sync: false` variables in this order:
   - Deploy `interiox-ai` first (set `GEMINI_API_KEY`). Copy its public URL (`https://interiox-ai.onrender.com`) and generated `AI_INTERNAL_API_KEY`.
   - On `interiox-api`, set `MONGODB_URI` (Atlas URI), `AI_ENGINE_URL` (AI public URL), and `AI_INTERNAL_API_KEY` (matching `interiox-ai`), then deploy it.
   - Copy `interiox-api` URL into `interiox-web` `VITE_API_BASE_URL` as `https://<api>.onrender.com/api/v1` and deploy `interiox-web`.
   - Set `WEB_PORTAL_URL` on `interiox-api` to the `interiox-web` URL (`https://<web>.onrender.com`).
4. **Verify:** Open `https://<api>.onrender.com/health` (expect `status: ok`), then log in on the web portal. Note: the first request after idle takes ~1 minute due to free-tier cold start.
5. **Warning:** Render free tier has an ephemeral disk — uploaded images and AI-generated outputs are lost on service restart/spin-down.
