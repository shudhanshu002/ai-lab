"""Local profile editor. Run separately from the public application."""
import json
import os
from pathlib import Path
from typing import Annotated

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from pydantic import Field, StringConstraints
from starlette.middleware.trustedhost import TrustedHostMiddleware

ROOT = Path(__file__).resolve().parent
SKILLS = ROOT / "skills.json"
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1"])
Skill = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
Level = Annotated[int, Field(strict=True, ge=1, le=5)]


@app.get("/")
async def editor():
    return FileResponse(ROOT / "editor.html")


@app.get("/data")
async def data():
    return {"catalog": json.loads((ROOT / "catalog.json").read_text()),
            "skills": json.loads(SKILLS.read_text(encoding="utf-8"))}


@app.put("/skills")
async def save(request: Request, skills: dict[Skill, Level]):
    if request.headers.get("origin") != "http://127.0.0.1:8191":
        raise HTTPException(403)
    if len(skills) > 500:
        raise HTTPException(422)
    temporary = SKILLS.with_suffix(".tmp")
    temporary.write_text(json.dumps(skills, indent=2, ensure_ascii=False), encoding="utf-8")
    os.replace(temporary, SKILLS)
    return {"saved": len(skills)}
