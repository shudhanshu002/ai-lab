# ScopeSketch

![ScopeSketch planner showing launch pages and deferred work for a ceramics studio](./docs/planner.png)

A browser-based website scoping tool for freelance project conversations. Start with a sample or paste a brief, generate the map, and select pages to move them between launch and later. Export a text file with the brief, page groups and discovery questions.

The local parser recognizes English keywords for common pages. Review its suggestions, especially for exclusions and mixed timelines. Generating replaces manual edits. Export before leaving the tab to keep a copy.

## Choosing a planner

**Generate locally** runs keyword matching in the browser. **Review for Gemini** shows the full draft. Cancel or press Escape to keep it local. **Send to Gemini** approves one request. Remove confidential details first. ScopeSketch sends the draft through FastAPI to Google Gemini alongside fixed planning instructions and a JSON schema. Manual edits and earlier maps stay in the browser.

FastAPI validates the pages, timing and discovery questions, removes duplicate names and reserves Home. Check the proposed scope with your client. A failed request preserves the current map. Export always uses the brief associated with the displayed map. The downloaded file includes that brief in plain text.

## Client proposals

![Editable project details beside the proposal preview](./docs/proposal.png)

Add up to 12 phases. Expand a phase to move it earlier or later, edit its deliverables, or remove it. The schedule and fees update immediately. Duplicate a project before experimenting with alternate quotes.

Choose **Create proposal** to snapshot the current map. The editor works locally without sending client details to Gemini. Reopen the draft after editing the map and use **Refresh from map** to explicitly replace scope and phases.

## Local projects

Search by project name, proposal title or client. **Back up** downloads the current project and proposal as an editable JSON file. **Import** opens a backup under 5 MB as a new project and preserves the original. The file contains plaintext client information. Store it privately.

Use **Projects** in either editor to rename your current project, create a blank project, switch projects or delete one. Each project includes one editable proposal, the draft brief, generated scope and manual revisions. The most recently used project and editor reopen automatically. Opening a project never submits a Gemini request.

ScopeSketch stores plain JSON in localStorage on this origin. Use the same browser profile, host and port. Anyone with access to that profile can read the records. Clearing site data, closing a private session or losing the profile can remove them. Keep exports separately. If a save warning appears, keep the tab open and export your work before leaving.

Review the sample rate and all terms before sharing. The initial estimate uses 5 discovery hours, 4 design hours plus 3 per page, 6 development hours plus 4 per page and 6 per recognized complex page, then 4 testing hours plus 1 per page. Launch includes Home. Deferred pages cost nothing in this estimate. Workdays initially assume 6 billable hours a day rounded up per phase. Edit workdays and hours independently. The schedule skips weekends. Currency selection changes the unit without converting rates.

Enter the client name, then choose **Export PDF** and **Save as PDF** in the browser. Use A4 paper, default margins, background graphics enabled and browser headers and footers disabled.

## Development

Use Node 22 and Python 3.13. From this directory, run `npm ci` and `npm run dev`. Open http://localhost:5195. Local generation works on its own.

For Gemini, create `.env` from `.env.example` if missing and set `GEMINI_API_KEY` there. Restart the API after changing keys. Never prefix the key with VITE_. In a second PowerShell terminal run

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn server:app --host 127.0.0.1 --port 8195
```

Vite proxies POST /api/plan to the local server. Each confirmed request uses gemini-3.1-flash-lite and consumes provider quota. There are no automatic retries. The API uses a six-request per minute limit per client IP per process. Behind a proxy, configure trusted forwarded addresses before public use. For public deployment, add access controls and a shared quota limit to protect your provider account.

## Verification and build

Run `.\.venv\Scripts\python.exe -m pytest -q` for mocked tests without provider calls. Run `npm run build` and restart FastAPI to serve the bundled site and API together on port 8195. Keep the project root and .env outside the static directory.
