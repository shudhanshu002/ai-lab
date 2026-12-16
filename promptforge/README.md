# PromptForge

PromptForge turns a rough idea into structured, model-specific prompts. Compare variants side by side or inspect a word diff, fill in placeholders, and edit, save, copy, or export a result.

## Run locally

Requires Python 3.11+, Node.js 22+, and a Gemini Developer API key from [Google AI Studio](https://aistudio.google.com/apikey). Create the key in a project eligible for the free tier and use synthetic examples while developing. [Gemini pricing](https://aistudio.google.com/docs/pricing#gemini-3.1-flash-lite) · [Gemini data terms](https://aistudio.google.com/docs/terms)

From the project root, set up the API in PowerShell.

```powershell
Set-Location backend
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

If `backend/.env` already exists, edit it directly. Set `GEMINI_API_KEY` there and use `LLM_PROVIDER=gemini` and `GEMINI_MODEL=gemini-3.1-flash-lite`. Start the API from the backend directory.

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

In a second terminal from the project root, start the web app.

```powershell
Set-Location frontend
npm ci
npm run dev -- --strictPort
```

Open [PromptForge](http://localhost:5186), select **Try example**, then **Enhance prompt**. Vite proxies local API requests to port 8000. FastAPI provides [OpenAPI docs](http://localhost:8000/docs) and [configuration status](http://localhost:8000/api/v1/health).

## How it works

- **React, TypeScript, and Vite** handle the editor, comparison, and browser-local history. No database is required to run the workspace.
- **FastAPI and Pydantic** validate the draft and settings. Only FastAPI reads Gemini credentials. Choosing Claude as the target influences the rewrite while Gemini generates it.
- **Gemini structured output** requests an exact number of variants. Pydantic validates component fields and the backend checks for duplicates. A valid response can still lose the user's intent. Use the [sample cases](evals/cases.md) to evaluate rewrite quality.
- **Regeneration** sends the submitted draft and settings with the previous variant. This gives Gemini context for a new attempt while leaving any edits to the next draft in place.
- **Usage controls** include a provider timeout, a 4,096-token Gemini output cap, per-client rate limits, and a global daily cap shared by enhancement and regeneration. The limiter is in-process. Use shared storage to enforce the same limits across workers or restarts.

## Verification

```powershell
# From backend
.\.venv\Scripts\python.exe -m pytest

# From frontend
npm run build
```

API tests substitute a provider to verify the contract and error handling without using Gemini quota. Run the [evaluation cases](evals/cases.md) with your development key to check real output quality.

## Deployment

On Vercel, use `frontend` as the project root, `npm run build` as the build command, and `dist` as the output directory. Set `VITE_API_BASE_URL` to the backend HTTPS origin.

On Render, use `backend` as the root, `pip install -r requirements.txt` as the build command, and `uvicorn app.main:app --host 0.0.0.0 --port $PORT` as the start command. Set the backend environment variables in Render, including `CORS_ORIGINS` with the exact frontend origin. Configure trusted proxy forwarding for accurate IP limits. Review billing, provider data terms, and hosting eligibility before publishing the public demo.
