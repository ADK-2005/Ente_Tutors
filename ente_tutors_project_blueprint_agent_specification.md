# Ente Tutors — Master Project Blueprint & Build Specification

> **Tagline:** *Ente Tutors ("My Teachers") — Conflict-Free School Timetables & 7:45 AM Substitution Desk*
> **Event:** Rack It Up 2026 (48-Hour Online Hackathon — Fri Dec 11, 6:00 PM to Sun Dec 13, 6:00 PM IST)
> **Team:** Solo Builder
> **Primary Theme:** Student Life & Learning
> **Sponsor Tracks:** Best Use of Adaption + Best Build with OxCode

## 1. Hackathon Constraints & Judging Alignment

Every architectural and product decision in this specification is designed to maximize the official Rack It Up 2026 rubric while staying realistic for a 48-hour solo build:

| Criterion | Weight | How Ente Tutors Maximizes Score | 
| ----- | ----- | ----- | 
| **Working, Deployed Demo** | 31.25% | Live public URL (Vercel + Render) with a 1-click "Load Sample School" button, silent backend wake-up ping, and deterministic fallback logic so the app never crashes during judging. Must stay live through **Demo Day (Dec 20)**. | 
| **Impact** | 25% | Solves two painful, recurring daily workflows for Indian school teachers and academic coordinators instead of building another student study app. Prevents junior-teacher burnout and eliminates wasted "free periods." | 
| **Technical Depth** | 25% | True hybrid architecture: **Google OR-Tools (CP-SAT)** guarantees 0 mathematical clashes, while **Adaption** (Adaptive Data, Inference Stacks with `file_search`, and AutoScientist) handles messy human language and curriculum-grounded lesson handovers. | 
| **Presentation** | 18.75% | Clear 3-minute story ("7:45 AM crisis resolved in 30 seconds"), crisp architecture diagram in README, solver speed metrics, and AutoScientist benchmark chart in the ≤10-slide deck. | 

### Non-Negotiable Rules

* **Fresh Git History:** First commit must be **after Fri Dec 11, 6:00 PM IST**.

* **OxCode Track Eligibility:** Commit project code using the **OxCode agent**.

* **Adaption Track Eligibility:** Actively use Adaption credits in the live build (Adaptive Data + Inference Stack / Responses API + AutoScientist).

* **Required Deliverables (Due Sun Dec 13, 6:00 PM IST on Unstop):**

  1. Live, working deployed URL

  2. Public GitHub repository with a clear README

  3. Demo video (max 3 minutes)

  4. Presentation (PPT/PDF, max 10 slides) using the official Rack It Up 2026 template

## 2. Problem Statement & Product Vision

Most education-tech and hackathon projects focus exclusively on students. **Ente Tutors** focuses on the backbone of Indian schools: **teachers and academic coordinators**.

### The Two Connected Pain Points

1. **Master Timetable Setting (Start of Every Term):** Coordinators spend days manually assembling weekly timetables on spreadsheets while juggling teacher availability, subject quotas, and daily load limits. One faculty change can cascade into double-bookings.

2. **The Substitution Scramble (Every Morning):** When 2–4 teachers call or text in sick before morning assembly, coordinators have \~15 minutes to find free teachers. In the rush, the same junior teachers get overloaded, subject mismatches occur, and substitutes walk into classrooms with no lesson plan—wasting a 40-minute instructional period.

### The Ente Tutors Solution

A unified, two-module web application where the substitution engine reads live directly from the conflict-free master timetable:

* **Module 1 (Timetable Engine):** Mathematically generates a 100% clash-free weekly timetable in under a second, balancing teacher workloads and preventing burnout streaks.

* **Module 2 (Substitution & Handover Desk):** Parses messy morning staff leave messages (English, Hinglish, or Manglish), ranks available substitutes using a transparent fairness algorithm, and generates a 40-minute **Zero-Prep Classroom Handover Card** plus a copy-ready **WhatsApp staff notification** for every reassigned period.

## 3. Core Product Workflows & Feature Specifications

### Module 1: Conflict-Free Master Timetable Setting

* **School Setup & 1-Click Demo Preset:**

  * Users can immediately click **"Load Sample School"** to populate a realistic Indian school dataset (8 teachers, 4 sections: Grade 9A, 9B, 10A, 10B, 5 days × 7 periods/day) with zero manual typing.

  * Coordinators can also add/edit teachers, subjects, max periods per day, blocked/unavailable slots, weekly substitution counts, and each class's subject quotas and current chapter.

* **Hard Constraints (Mathematically Enforced by OR-Tools CP-SAT):**

  * Zero teacher double-bookings across any day and period.

  * Zero class/section double-bookings across any day and period.

  * Exact weekly period count met for every subject in every class.

  * All teacher-specific blocked/unavailable slots strictly respected.

  * No teacher exceeds their configured `max_periods_per_day`.

* **Soft Constraints (Optimized by Solver Objective):**

  * Heavily penalize 3 or more consecutive teaching periods for any teacher on the same day.

  * Penalize stacking the same subject multiple times in a single day for the same class.

* **Outputs & Views:**

  * Interactive **Class-Wise Grid** (select a class like Grade 10A to view its full Mon–Fri schedule).

  * Interactive **Teacher-Wise Grid** (select a teacher like Meera Nair to view their schedule and free periods).

  * **Workload & Burnout Summary Table** showing total weekly periods, daily breakdown, and max consecutive periods per teacher.

  * **Print / Save as PDF** button for clean physical or digital distribution.

### Module 2: Substitution & Zero-Prep Handover Desk

* **Fast Absence Input (Two Modes):**

  * **Natural-Language Morning Message Box:** Paste messy WhatsApp-style staff updates in English, Hinglish, or Manglish (e.g., *"Meera ma'am inn leave aanu, fever; Arjun sir P1–P2 late aavum"* or *"Divya ma'am half-day leave after lunch on Wed"*). Include 2–3 one-click sample message chips for judges.

  * **Manual Absence Toggle:** Select teacher, day, and specific periods (or Full Day / First Half / Second Half) directly in the UI.

* **Fairness-Ranked Substitute Allocation:**

  * **Strict Eligibility Filter:** A teacher is only considered if they are not absent, not teaching another class in that slot, not blocked in that slot, and not exceeding their daily load cap (+1 emergency buffer).

  * **Transparent Scoring Formula (Base Score = 50.0):**

    * **+35.0 pts:** Teacher teaches the exact subject of the uncovered period.

    * **+15.0 pts:** Teacher already teaches that specific class section (student familiarity).

    * **+8.0 pts:** Well-spaced free slot (neither adjacent period is busy).

    * **−5.0 pts:** Adjacent to one existing class.

    * **−22.0 pts:** Burnout penalty if assigning this slot creates 3+ consecutive teaching periods.

    * **−4.0 pts** per period already taught that day.

    * **−12.0 pts** per prior substitution already taken that week (updated live during the run so one teacher isn't assigned multiple subs in a row).

  * **Explainability & Coordinator Control:** Every assignment displays its match score, human-readable reason badges (e.g., *"Teaches Physics"*, *"Well-spaced free slot"*, *"0 prior subs this week"*), and the top 2 runner-up alternatives so the coordinator can swap in 1 click.

* **Zero-Prep Handover Card & WhatsApp Dispatch:**

  * For every assigned substitute, Adaption generates a structured 40-minute classroom plan tailored to the grade, subject, and absent teacher's current chapter:

    1. **Warm-Up (5 mins)**

    2. **Core Activity (25 mins)**

    3. **Exit Ticket / Wrap-Up (10 mins)**

    4. **Copy-Ready WhatsApp Message** addressed to the substitute teacher with class, period, subject, chapter, and absent teacher details.

## 4. Hybrid Technical Architecture (5 Layers)

Pure LLMs hallucinate timetable clashes; pure math solvers cannot read messy morning WhatsApp texts or write classroom lesson plans. Ente Tutors separates deterministic math from AI reasoning across five clean layers:

1. **Layer 1 — Frontend UI (React + Vite + Tailwind CSS):** Deployed free on **Vercel**. Handles the 3-tab workspace (Setup & Demo, Master Timetable, Substitution Desk), local state persistence, print-to-PDF, and a silent `/health` wake-up ping on page load.

2. **Layer 2 — API Gateway (Python + FastAPI + Pydantic v2):** Deployed free on **Render**. Validates all requests/responses, handles CORS, and orchestrates calls between the solver and Adaption service.

3. **Layer 3 — Deterministic Math Engine (Google OR-Tools CP-SAT + Fairness Scorer):** Runs purely in Python inside the backend. Solves timetables in <1 second and ranks substitutes deterministically with zero hallucination risk.

4. **Layer 4 — Adaption AI Service (Official `adaption` Python SDK):** Connects to Adaption over HTTPS (keeping Render's 512 MB RAM usage minimal). Powers natural-language leave parsing and `file_search`-grounded handover generation, with an automatic deterministic fallback if the API is unreachable.

5. **Layer 5 — Seed & Adaptive Data Assets:** Structured CSV datasets expanded via **Adaption Adaptive Data** for retrieval grounding and **AutoScientist** custom model fine-tuning.

## 5. Repository & File Structure

Instruct the agent to organize the repository (`ente-tutors/`) as follows:

* `data/`

  * `seed_leave_rules.csv` — Seed prompt/completion pairs for Indian school leave messages (English, Hinglish, Manglish) → structured JSON constraints.

  * `seed_handover_plans.csv` — Seed curriculum-aligned 40-minute backup lesson plans by grade, subject, and chapter.

* `backend/`

  * `app/main.py` — FastAPI app (`Ente Tutors — Timetable & Substitution Engine`), CORS middleware, and all HTTP routes.

  * `app/schemas.py` — Pydantic v2 request/response data contracts.

  * `app/sample_data.py` — 1-click Indian school demo dataset ("Ente Tutors Model School (Demo)").

  * `app/solver/timetable_solver.py` — Google OR-Tools CP-SAT constraint model and workload calculator.

  * `app/solver/substitution_engine.py` — Eligibility filter and fairness-ranked substitute allocator.

  * `app/services/adaption_service.py` — Adaption SDK client (`responses.create`, Inference Stack / `file_search` support, JSON extraction, and local fallback).

  * `scripts/train_adaption.py` — Utility script to upload adapted datasets and trigger an AutoScientist training/evaluation run.

  * `requirements.txt` — Python dependencies (`fastapi`, `uvicorn[standard]`, `pydantic`, `ortools`, `adaption`, `python-dotenv`).

  * `.env.example` — Template for `ADAPTION_API_KEY`, `ADAPTION_MODEL`, and `ADAPTION_HANDOVER_DATASET_ID`.

* `frontend/`

  * `src/api/client.js` — API client pointing to `VITE_API_BASE_URL` with Render cold-start wake-up ping and retry handling.

  * `src/components/SetupPanel.jsx` — 1-click Sample School loader + editable teacher and class tables.

  * `src/components/TimetableGrid.jsx` — Class-wise / Teacher-wise toggle, workload summary cards, and PDF print view.

  * `src/components/SubstitutionDesk.jsx` — Natural-language morning message box (with sample chips), manual absence toggles, and fairness-ranked assignment cards with 1-click runner-up swap.

  * `src/components/HandoverModal.jsx` — 40-minute Zero-Prep Handover viewer + 1-click Copy WhatsApp Message button.

  * `src/App.jsx` — Top navigation bar ("Ente Tutors"), server status indicator, and 3-tab layout.

  * `package.json` — React, Vite, Tailwind CSS, and Lucide icons.

* `.gitignore` — Excludes `.env`, `.venv`, `__pycache__`, `node_modules`, and `dist`.

* `README.md` — Project overview, architecture diagram, Adaption/AutoScientist benchmark results, and local/live run instructions.

## 6. Data Contracts & API Endpoints

### Core Data Entities

* **BlockedSlot:** `day` (string, e.g. `"Mon"`), `period` (1-indexed integer).

* **Teacher:** `id`, `name`, `subjects` (list of strings), `max_periods_per_day` (default 5), `blocked_slots` (list of BlockedSlot), `weekly_sub_count` (integer, default 0).

* **SubjectRequirement:** `subject`, `teacher_id` (optional; auto-assigned by lowest planned load if omitted), `periods_per_week`, `current_chapter`.

* **ClassSection:** `id`, `name` (e.g. `"Grade 10A"`), `grade` (e.g. `"10"`), `requirements` (list of SubjectRequirement).

* **TimetableConfig:** `days` (default `["Mon", "Tue", "Wed", "Thu", "Fri"]`), `periods_per_day` (default `6`).

* **TimetableSlot:** `day`, `period`, `class_id`, `class_name`, `subject`, `teacher_id`, `teacher_name`, `current_chapter`.

* **TeacherWorkload:** `teacher_id`, `teacher_name`, `total_periods`, `daily_breakdown` (map of day → count), `max_consecutive`.

* **AbsenceInput:** `teacher_id`, `day`, `periods` (list of 1-indexed integers), `reason`.

* **CandidateScore:** `teacher_id`, `teacher_name`, `score`, `reasons` (list of strings).

* **HandoverPlan:** `warm_up`, `core_activity`, `exit_ticket`, `whatsapp_message`.

* **SubstituteAssignment:** `day`, `period`, `class_id`, `class_name`, `subject`, `chapter`, `absent_teacher_id`, `absent_teacher_name`, `substitute_teacher_id`, `substitute_teacher_name`, `match_score`, `selection_reasons`, `alternatives` (top 2 CandidateScores), `handover` (HandoverPlan).

### Backend HTTP Endpoints

| Method | Endpoint | Purpose | 
| ----- | ----- | ----- | 
| `GET` | `/health` | Returns server status, whether Adaption is configured, and active model name. Used by frontend to wake Render's free tier. | 
| `GET` | `/api/sample-school` | Returns the pre-built 8-teacher, 4-class Indian school dataset for 1-click demoing. | 
| `POST` | `/api/timetable/generate` | Runs OR-Tools CP-SAT and returns `status` (`OPTIMAL`/`FEASIBLE`), `solve_time_ms`, `slots`, `workloads`, and `conflicts_count: 0`. | 
| `POST` | `/api/rules/parse` | Sends a messy morning leave message + teacher directory to Adaption and returns structured `absences`, `notes`, and `source`. | 
| `POST` | `/api/substitutions/plan` | Runs the fairness-ranked substitution engine and (when enabled) calls Adaption to generate 40-minute handover plans + WhatsApp alerts. | 

## 7. Adaption Platform Integration Strategy

Use Adaption across all three pillars to build a high-depth, leaderboard-competitive submission:

1. **Adaptive Data:**

   * Upload `data/seed_leave_rules.csv` (25–50 rows of Indian school leave messages in English, Hinglish, and Manglish mapped to strict JSON) and expand/localize it into a larger training dataset.

   * Upload `data/seed_handover_plans.csv` (CBSE/State-board 40-minute backup plans for Grades 9–12 across Maths, Physics, Chemistry, English, Social Science, Computer Science) and expand it for retrieval.

2. **Inference Stacks & Responses API:**

   * Create an Inference Stack attached to the expanded handover dataset with `file_search` (and `agentic_memory` if desired) enabled.

   * Call `client.responses.create` from `adaption_service.py` using `ADAPTION_MODEL` (either `stack:<slug>` or a hosted model like `qwen3.5-397b`).

   * Keep a deterministic local fallback in `adaption_service.py` so the live demo remains 100% functional even if an external call times out.

3. **AutoScientist (Custom Model Fine-Tuning):**

   * Run an AutoScientist job on the expanded `seed_leave_rules` dataset in the background on Saturday while building/polishing the UI.

   * Capture the resulting head-to-head win-rate benchmarks against the baseline model and feature them prominently in the README and pitch deck.

## 8. Free Deployment & Reliability Safeguards

Both frontend and backend deploy for **\$0 with no credit card required**:

* **Frontend on Vercel (Hobby Tier):** Connect GitHub repo, set Root Directory to `frontend`, and configure `VITE_API_BASE_URL` pointing to the Render backend URL.

* **Backend on Render (Free Web Service):** Connect GitHub repo, set Root Directory to `backend`, Build Command to `pip install -r requirements.txt`, Start Command to `uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 1`. Add `ADAPTION_API_KEY`, `ADAPTION_MODEL`, and `ADAPTION_HANDOVER_DATASET_ID` as environment variables.

* **Handling Render's Free-Tier Limits:**

  * **512 MB RAM:** Use `--workers 1` and never install heavy local ML frameworks (like PyTorch) in the backend; all AI inference runs remotely via the Adaption API.

  * **15-Minute Spin-Down (\~45–60s Cold Start):** Fire a silent `GET /health` request immediately when the React app mounts, and display a subtle status pill (*"Waking up solver engine..."* → *"Engine Ready"*) with automatic retry so judges never see a timeout error on their first click.

## 9. Scope Boundary: Sunday MVP vs. Semi-Finals Refinement

### Must Ship by Sunday Dec 13, 6:00 PM IST (Core MVP)

* 1-click "Load Sample School" + editable teachers, blocked slots, and class subject quotas.

* Clash-free OR-Tools CP-SAT timetable generator with Class-wise & Teacher-wise views, workload/burnout summary, and print-to-PDF.

* Natural-language morning leave parser (Adaption-powered, supporting English/Hinglish/Manglish) + manual absence toggle.

* Fairness-ranked substitute allocator with transparent score reasons and 1-click swap to runner-up candidates.

* Adaption-generated 40-minute Zero-Prep Handover Card + 1-click Copy WhatsApp Message.

* Live Vercel + Render deployment, public GitHub repo (committed via OxCode), README, ≤3-min demo video, and ≤10-slide PPT on the official template.

### Save for Dec 16–17 Semi-Finals Refinement (If Shortlisted)

* Multi-school accounts and persistent PostgreSQL storage.

* Drag-and-drop manual timetable cell swaps with live clash validation.

* Regional language handover toggle (Malayalam / Hindi / Tamil).

* Bulk CSV/Excel roster import and direct WhatsApp Business API dispatch.

## 10. 47-Hour Solo Build Schedule (IST)

| Window | Milestone | Done Criteria | 
| ----- | ----- | ----- | 
| **Fri 8:00 PM – 11:30 PM** | **Repo + Backend Core** | Fresh repo created; first OxCode commit pushed; OR-Tools CP-SAT solver + sample school + FastAPI routes passing local tests. | 
| **Sat 9:00 AM – 2:00 PM** | **Substitution + Adaption** | Fairness-ranked substitution engine wired; Adaptive Data CSVs uploaded; Inference Stack connected to FastAPI; AutoScientist training job launched. | 
| **Sat 2:30 PM – 9:30 PM** | **React Frontend UI** | Complete 3-tab Ente Tutors dashboard (Setup, Timetable Grid, Substitution & Handover Desk) connected to local backend. | 
| **Sat 9:30 PM – 11:30 PM** | **First Live Deploy** | Backend live on Render, frontend live on Vercel; full end-to-end flow verified on public URL. | 
| **Sun 9:00 AM – 1:00 PM** | **Polish & Benchmarks** | Print-to-PDF styling, Manglish/Hinglish sample chips, Render wake-up badge, AutoScientist benchmark numbers captured. | 
| **Sun 1:30 PM – 4:30 PM** | **Submission Assets** | Record ≤3-min demo video, build ≤10-slide deck on official Rack It Up template, finalize README. | 
| **Sun 4:30 PM – 5:30 PM** | **Smoke Test & Submit** | Verify zero console/API errors on live link; submit on Unstop before the 6:00 PM IST rush. | 
