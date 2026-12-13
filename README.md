# Ente Tutors ("My Teachers")

> **Conflict-Free School Timetables & 7:45 AM Substitution Desk**  
> Built for **Rack It Up 2026** (Student Life & Learning • Best Use of Adaption • Best Build with OxCode)  
> **Live App:** [https://ente-tutors.vercel.app](https://ente-tutors.vercel.app) • **Backend API:** [https://entetutors.onrender.com](https://entetutors.onrender.com)

Ente Tutors solves the two most painful operational workflows for Indian school teachers and academic coordinators:
1. **Master Timetable Setting:** Generates a 100% clash-free weekly timetable in milliseconds using **Google OR-Tools CP-SAT**, enforcing blocked slots, daily teacher caps, and burnout protection.
2. **7:45 AM Substitution & Zero-Prep Handover Desk:** Parses messy morning WhatsApp leave updates (English, Hinglish, Manglish), ranks fair substitutes with transparent score breakdowns, and creates a **40-minute Zero-Prep Classroom Handover Card** + copy-ready **WhatsApp staff notification**.

---

## Hybrid 5-Layer Architecture

```mermaid
flowchart LR
    UI["Layer 1: React + Vite + Tailwind UI (Vercel)"] -->|REST / JSON + Health Wake-Up| API["Layer 2: FastAPI + Pydantic v2 (Render)"]
    API --> MATH["Layer 3: OR-Tools CP-SAT & Fairness Scorer"]
    API --> AI["Layer 4: Adaption SDK (Responses API + file_search)"]
    AI --> DATA["Layer 5: Adaptive Data CSVs & AutoScientist"]
    AI -.->|Zero-downtime fallback| FALLBACK["Deterministic Local Parser & Seed CSVs"]
```

---

## Verified Adaption AI & AutoScientist Results

| Component | Purpose | Verified Artifact / Metric |
| :--- | :--- | :--- |
| **Live Production Inference** | Real-time Manglish/Hinglish leave parsing & handover generation | `gemma-4-26b-a4b-it` (~0.57s latency) |
| **Grounded Lesson Retrieval** | Adaption `file_search` over CBSE/NCERT backup lesson plans | Dataset ID: `347f4522-c421-4ab8-91dc-38f2a5b07966` |
| **Clean On-Domain Dataset** | 1,230 synthetic leave-rule rows (`similar_rows` from 30 seed rules `eac89f1b-8040-4ba3-9bb4-a11c80cb945a`) | Dataset ID: `752b7d16-1aee-4c1e-a060-acc983a91aa6` |
| **AutoScientist Specialist SFT** | Exportable 4B specialist model for private school / edge hosting | Run ID: `19763d7a-7bcf-4d63-8fc1-0b415723696f` |

- **Win Rate Lift:** **10% (base) → 91% (adapted)** (+81 percentage points)
- **Convergence:** Validation loss dropped cleanly from **~2.6 → ~0.12** after auditing general-pool drift from our initial run (`ae1754f3-5609-4aec-b8ca-9d76601fe83d`, `85.1%`) and retraining strictly on 1,230 on-domain synthetic rows.

---

## Repository Structure

```text
.
├── data/
│   ├── seed_leave_rules.csv        # English/Hinglish/Manglish leave messages -> JSON rules
│   └── seed_handover_plans.csv     # CBSE/State-board 40-min backup lesson plans (Grades 9-12)
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI app & HTTP routes
│   │   ├── schemas.py              # Pydantic v2 data contracts
│   │   ├── sample_data.py          # 1-click 8-teacher, 4-class Indian school demo dataset
│   │   ├── solver/
│   │   │   ├── timetable_solver.py # OR-Tools CP-SAT model & workload analytics
│   │   │   └── substitution_engine.py # Fairness-ranked substitute allocator
│   │   └── services/
│   │       └── adaption_service.py # Adaption SDK client (file_search + local fallback)
│   ├── scripts/
│   │   └── train_adaption.py       # Uploads datasets, indexes retrieval, starts AutoScientist
│   ├── tests/
│   │   └── test_engine.py          # Unit & end-to-end API tests
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── api/client.js           # API client with Render cold-start wake-up ping
    │   ├── components/
    │   │   ├── SetupPanel.jsx
    │   │   ├── TimetableGrid.jsx
    │   │   ├── SubstitutionDesk.jsx
    │   │   └── HandoverModal.jsx
    │   └── App.jsx
    ├── vercel.json                 # Same-origin /api/* rewrite to Render backend
    └── package.json
```

---

## Local Development

### 1. Backend (FastAPI + OR-Tools)
```bash
cd backend
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Run backend tests:
```bash
cd backend
pytest -v
```

### 2. Frontend (React + Vite + Tailwind CSS)
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```
Open `http://localhost:5173`, click **Load Sample School**, and generate a conflict-free timetable in one click.

---

## Adaption Platform & AutoScientist Setup

1. Add `ADAPTION_API_KEY` to `backend/.env`.
2. Run the dataset upload, retrieval indexing, and AutoScientist job launcher:
   ```bash
   cd backend
   python scripts/train_adaption.py
   ```
3. Copy the printed `ADAPTION_HANDOVER_DATASET_ID` into `backend/.env` (and Render environment variables).
4. Optionally set `ADAPTION_MODEL` to your hosted model (`gemma-4-26b-a4b-it`) or Inference Stack slug (`stack:...`), and `ADAPTION_RULES_MODEL` to your AutoScientist fine-tuned model ID.

---

## Live Deployment (Vercel + Render)

- **Backend (Render Web Service — `https://entetutors.onrender.com`):**
  - Root Directory: `backend`
  - Build Command: `pip install -r requirements.txt`
  - Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 1`
  - Env Vars: `ADAPTION_API_KEY`, `ADAPTION_MODEL=gemma-4-26b-a4b-it`, `ADAPTION_HANDOVER_DATASET_ID=347f4522-c421-4ab8-91dc-38f2a5b07966`
- **Frontend (Vercel — `https://ente-tutors.vercel.app`):**
  - Root Directory: `frontend`
  - Routing: Same-origin `/api/*` rewrite in `frontend/vercel.json` proxying to Render (prevents ad-blocker interference).

---

## License

© 2026 Ente Tutors. All rights reserved.

Built for **Rack It Up 2026** (Student Life & Learning • Best Use of Adaption • Best Build with OxCode).
