# Ask Shudhanshu

A React and FastAPI assistant that streams first-person answers from Gemini using portfolio project summaries and saved skill ratings. The browser keeps the last 40 exchanges for the tab session. Gemini receives the current question and up to three recent Gemini-backed questions for context. The server handles recognized contact requests locally. Email and social links live in the frontend and are excluded from the model profile. Keep personal information out of free-text questions and custom skill names.

Set `GEMINI_API_KEY` in a local `.env` using `.env.example` as a template. The default model is `gemini-3.1-flash-lite`. Missing configuration, timeouts and provider failures trigger a labeled local response.

## Local setup

Use Node 22 and Python 3.11 or later. From the project directory in PowerShell run

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm ci
npm run build
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m uvicorn server:app --host 127.0.0.1 --port 8190
```

Visit [the assistant](http://127.0.0.1:8190). In another terminal run the owner editor on loopback only.

```powershell
.\.venv\Scripts\python.exe -m uvicorn editor:app --host 127.0.0.1 --port 8191
```

Open [My skills](http://127.0.0.1:8191). Select a level for each skill and save. Unlisted entries have no proficiency claim. Skills are stored locally in `skills.json` and read for every new question. Tests use a temporary profile. Project descriptions live in `server.py`. Keep the editor private. Only serve `server:app` to visitors.

For frontend development, run `npm run dev` alongside the API. Vite proxies chat requests to port 8190.

## Deployment

- **Health check:** `GET /api/health` returns `{ status, model, gemini_configured }`.
- **Single-service deploy (Render / Railway):** Build `dist/` (`npm ci && npm run build`) or serve backend + static `dist/` from `uvicorn server:app --host 0.0.0.0 --port $PORT` (see `render.yaml` for backend-only).
- **Split deploy (Vercel frontend + Render backend):** Set `CORS_ORIGINS` on the backend to your Vercel URL, and set `VITE_API_BASE_URL` on Vercel to your Render backend URL.
- **GitHub repo links:** Fill in the repo slugs in `PROJECTS` inside `server.py` once `PromptForge` and `Ask Shudhanshu` are pushed to GitHub.
