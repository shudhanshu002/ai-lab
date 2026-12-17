# AI Lab — Full-Stack Generative AI Applications

A collection of standalone, production-minded AI applications built with **React**, **TypeScript**, **Python FastAPI**, and the **Google Gemini API** by [Shudhanshu Singh](https://github.com/shudhanshu002).

---

## Applications

### 1. PromptForge — Structured AI Prompt Workbench

Transforms rough instructions into structured, model-optimized prompts for Claude, GPT, Gemini, and diffusion models.

- **Key Capabilities:** Domain rubrics (`Coding`, `Writing`, `Research`, `Image Gen`, `Business`), strict JSON `responseSchema` validation, up to 3 variations per run, word-level inline diff, live `{{variable}}` substitution, per-variation regeneration, quality scores, local history, and `.md` / `.json` export.
- **Tech Stack:** React 19, TypeScript, Vite, FastAPI, Pydantic v2, `httpx`, `slowapi`, `pytest`.
- **Folder:** [`promptforge/`](./promptforge/README.md)

![PromptForge Screenshot](./docs/screenshots/promptforge.png)

---

### 2. Ask Shudhanshu — Streaming AI Portfolio Assistant

An interactive first-person portfolio assistant that streams answers from Gemini using curated project summaries and saved skill ratings, with deterministic boundaries for personal/contact inquiries.

- **Key Capabilities:** NDJSON streaming responses, automatic labeled local fallback when Gemini is unavailable, loopback-only private skill editor (`editor.py`), privacy/contact filtering, session conversation history, and `pytest` boundary coverage.
- **Tech Stack:** React 19, TypeScript, Vite, FastAPI, `httpx`, `slowapi`, `pytest`.
- **Folder:** [`ask-shudhanshu/`](./ask-shudhanshu/README.md)

![Ask Shudhanshu Screenshot](./docs/screenshots/ask-shudhanshu.png)

---

### 3. ScopeSketch

Turn a website brief into a launch map, estimate and editable client proposal. Plan locally or review the brief before sending it to Gemini. Save projects in the browser, compare quotes with duplicate drafts and export a PDF.

[Explore ScopeSketch and run it locally](./scopesketch/README.md)

![ScopeSketch website planner](./scopesketch/docs/planner.png)

---

## Repository Structure

```text
.
├── docs/
│   └── screenshots/
│       ├── promptforge.png
│       └── ask-shudhanshu.png
├── promptforge/             # Structured AI prompt workbench (React + FastAPI)
├── ask-shudhanshu/          # Streaming AI portfolio assistant (React + FastAPI)
├── scopesketch/             # Website planning and client proposals (React + FastAPI)
├── .gitignore
└── README.md
```

---

## Quick Start

### PromptForge

```powershell
# Backend (port 8000)
cd promptforge\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env   # Add GEMINI_API_KEY
pytest -v
uvicorn app.main:app --reload --port 8000

# Frontend (port 5173)
cd promptforge\frontend
npm install
npm run dev
```

### Ask Shudhanshu

```powershell
cd ask-shudhanshu
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
copy .env.example .env   # Add GEMINI_API_KEY
npm ci
npm run build
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m uvicorn server:app --host 127.0.0.1 --port 8190
```

---

## Security & Privacy Practices

- API keys (`GEMINI_API_KEY`) stay strictly server-side in `.env` files (ignored by `.gitignore`).
- Both backends enforce request validation via Pydantic and IP rate limiting via `slowapi`.
- Untrusted user inputs are isolated from system instructions, and Ask Shudhanshu enforces deterministic contact/biography boundaries.
