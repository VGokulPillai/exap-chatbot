# EXAP Fire Door Assessment Chatbot

A LangGraph-powered conversational AI agent for evaluating fire door modifications against **Extended Application (EXAP)** rules — BS EN 15269, EN 1634, and related European fire safety standards.

## What It Does

- **Conversational Assessment**: Guides users through a structured decision tree to collect fire door parameters (manufacturer, rating, dimensions, core type, seals, proposed changes)
- **Rule Engine Evaluation**: Compares proposed modifications against country-specific EXAP rules stored in Unity Catalog
- **LLM-Powered Validation**: Uses Llama 3.3 70B to validate user inputs, provide explanations, and handle edge cases
- **Verdict Generation**: Produces per-parameter verdicts (Possible / Conditional / Not Possible / Insufficient Evidence)
- **PDF Report Generation**: Creates formal EXAP compliance reports ready for client submission
- **Rules Browser**: Browse country-wise EXAP rules directly in the sidebar

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    React Frontend (CDN)                       │
│         Glassmorphism UI · Decision Tree · Chat              │
└───────────────────────────┬─────────────────────────────────┘
                            │ REST API
┌───────────────────────────▼─────────────────────────────────┐
│                  FastAPI Application                          │
│    /api/chat · /api/tree · /api/report · /api/rules          │
└───────────────────────────┬─────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────┐
│              LangGraph StateGraph Agent                       │
│   router → tree → qa → report → evidence (nodes)            │
└────────┬──────────────────┬──────────────────┬──────────────┘
         │                  │                  │
┌────────▼────────┐ ┌──────▼──────┐ ┌────────▼────────┐
│  Databricks LLM │ │ Unity Catalog│ │  Web Search     │
│  (Llama 3.3 70B)│ │  (Rules DB)  │ │ (Evidence)      │
└─────────────────┘ └─────────────┘ └─────────────────┘
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 (CDN) + Tailwind CSS + Babel |
| Backend | FastAPI + Uvicorn |
| Agent | LangGraph StateGraph |
| LLM | Databricks Foundation Model API (Llama 3.3 70B Instruct) |
| Storage | Databricks Unity Catalog (SQL tables) |
| Reports | fpdf2 (PDF generation) |
| Deployment | Databricks Apps |

## Project Structure

```
app/
├── main.py                    # FastAPI entry point
├── config.py                  # Environment configuration
├── app.yaml                   # Databricks App deployment config
├── requirements.txt           # Python dependencies
├── agent/
│   ├── graph.py               # LangGraph StateGraph definition
│   ├── nodes.py               # Agent nodes (router, tree, QA, report, evidence)
│   ├── state.py               # Agent state schema
│   └── prompts.py             # System prompts
├── models/
│   └── schemas.py             # Pydantic data models
├── routes/
│   ├── chat.py                # Chat session endpoints
│   ├── assessment.py          # Assessment CRUD
│   ├── decision_tree.py       # Decision tree navigation
│   ├── evidence.py            # Evidence search
│   ├── report.py              # Report generation + download
│   ├── rules_browser.py       # Country rules browsing
│   └── health.py              # Health check
├── services/
│   ├── llm_service.py         # Databricks LLM wrapper
│   ├── decision_tree_service.py # Tree traversal logic
│   ├── rule_engine.py         # EXAP rule evaluation
│   ├── comparison_service.py  # Parameter comparison
│   ├── extraction_service.py  # Extract structured data from text
│   ├── normalization_service.py # Unit normalization
│   ├── evidence_search_service.py # Test evidence retrieval
│   ├── report_service.py      # Assessment report builder
│   ├── pdf_service.py         # PDF document generation
│   ├── session_service.py     # Session state management
│   ├── state_persistence_service.py # UC state persistence
│   ├── intent_service.py      # Intent classification
│   ├── rule_retrieval_service.py # Rule lookup from UC
│   ├── vector_search_service.py # Semantic search
│   └── web_search_service.py  # External web search
├── seed/                      # UC table seeding scripts
├── sql/                       # SQL DDL for UC tables
└── frontend/
    └── dist/
        ├── index.html         # SPA entry point
        ├── assets/index.js    # React application
        └── images/            # Logos and background assets
```

## Quick Start

### Prerequisites

- Python 3.10+
- Databricks workspace with:
  - Foundation Model API endpoint (Llama 3.3 70B)
  - SQL Warehouse
  - Unity Catalog (catalog + schema)

### Local Development

```bash
cd app
pip install -r requirements.txt
export DATABRICKS_HOST=https://your-workspace.cloud.databricks.com
export DATABRICKS_TOKEN=your-token
export WARWICK_CATALOG=your_catalog
export WARWICK_SCHEMA=your_schema
export WARWICK_MODEL_ENDPOINT=databricks-meta-llama-3-3-70b-instruct
uvicorn main:app --host 0.0.0.0 --port 8000
```

### Deploy to Databricks

```bash
# Using Databricks CLI
databricks apps create exap-chatbot --app-source ./app
databricks apps deploy exap-chatbot
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/chat/start` | Start a new session |
| POST | `/api/chat/message` | Send a message |
| POST | `/api/tree/start` | Start decision tree |
| POST | `/api/tree/respond/{id}` | Submit tree response |
| POST | `/api/tree/detect-domain` | Auto-detect intent |
| POST | `/api/report` | Generate assessment report |
| GET | `/api/report/{id}/download` | Download PDF |
| GET | `/api/rules/countries` | List countries with rules |
| GET | `/api/rules/by-country/{code}` | Get rules for a country |
| GET | `/api/health` | Health check |

## How It Works

1. **User describes a fire door modification** (e.g., "I have a Halspan FD30 door at 2040mm, can I increase to 2100mm?")
2. **Intent detection** routes to the EXAP assessment workflow
3. **Decision tree** collects structured parameters step-by-step with LLM validation
4. **Rule engine** evaluates each parameter change against EXAP rules from Unity Catalog
5. **Verdict generation** produces per-parameter and overall compliance verdicts
6. **Report** can be generated as a formal PDF document

## License

Proprietary — Element Materials Technology
