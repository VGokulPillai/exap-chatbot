"""FastAPI application entry point — EXAP Fire Door Assessment Chatbot."""
from __future__ import annotations

import logging
import os
import sys
import types

_this_dir = os.path.dirname(os.path.abspath(__file__))
_parent_dir = os.path.dirname(_this_dir)

for p in (_parent_dir, _this_dir):
    if p not in sys.path:
        sys.path.insert(0, p)

if "app" not in sys.modules:
    _pkg = types.ModuleType("app")
    _pkg.__path__ = [_this_dir]
    _pkg.__package__ = "app"
    sys.modules["app"] = _pkg

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.routes.assessment import router as assessment_router
from app.routes.chat import router as chat_router
from app.routes.decision_tree import router as decision_tree_router
from app.routes.evidence import router as evidence_router
from app.routes.health import router as health_router
from app.routes.report import router as report_router
from app.routes.rules_browser import router as rules_browser_router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="EXAP Fire Door Assessment Chatbot",
    description="LangGraph-powered EXAP compliance assessment with decision tree, rule engine, and report generation",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(chat_router)
app.include_router(assessment_router)
app.include_router(evidence_router)
app.include_router(report_router)
app.include_router(rules_browser_router)
app.include_router(decision_tree_router)


@app.on_event("startup")
async def startup_event():
    """Initialize UC tables on app startup."""
    try:
        from app.services.state_persistence_service import create_state_table
        create_state_table()
    except Exception as e:
        logger.warning("State table init skipped: %s", e)


frontend_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "frontend", "dist")
if os.path.isdir(frontend_dir):
    app.mount("/", StaticFiles(directory=frontend_dir, html=True), name="frontend")


if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
