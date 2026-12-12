"""FastAPI application for Ente Tutors — Timetable & Substitution Engine."""

from __future__ import annotations

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.sample_data import get_sample_school
from app.schemas import (
    HealthResponse,
    RuleParseRequest,
    RuleParseResponse,
    SampleSchoolResponse,
    SubstitutionPlanRequest,
    SubstitutionPlanResponse,
    TimetableGenerateRequest,
    TimetableGenerateResponse,
)
from app.services.adaption_service import AdaptionService
from app.solver.substitution_engine import plan_substitutions
from app.solver.timetable_solver import generate_timetable

app = FastAPI(
    title="Ente Tutors — Timetable & Substitution Engine",
    description="Conflict-free OR-Tools CP-SAT master timetable generator and Adaption-powered morning substitution desk.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

adaption_service = AdaptionService()


@app.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    """Return backend readiness and Adaption integration status (used for Render wake-up)."""
    return HealthResponse(
        status="ok",
        adaption_configured=adaption_service.is_configured,
        model=adaption_service.model,
        handover_dataset_configured=adaption_service.dataset_configured,
    )


@app.get("/api/sample-school", response_model=SampleSchoolResponse)
def sample_school() -> SampleSchoolResponse:
    """Return the pre-built 8-teacher, 4-class Indian school dataset."""
    return get_sample_school()


@app.post("/api/timetable/generate", response_model=TimetableGenerateResponse)
def api_generate_timetable(payload: TimetableGenerateRequest) -> TimetableGenerateResponse:
    """Solve a 100% clash-free weekly master timetable using Google OR-Tools CP-SAT."""
    try:
        return generate_timetable(
            config=payload.config,
            teachers=payload.teachers,
            classes=payload.classes,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/rules/parse", response_model=RuleParseResponse)
def api_parse_rules(payload: RuleParseRequest) -> RuleParseResponse:
    """Parse messy English/Hinglish/Manglish morning leave updates into structured absences."""
    if not payload.message.strip():
        raise HTTPException(status_code=400, detail="Leave message cannot be empty.")
    return adaption_service.parse_leave_message(
        message=payload.message,
        teachers=payload.teachers,
        config=payload.config,
        default_day=payload.default_day,
    )


@app.post("/api/substitutions/plan", response_model=SubstitutionPlanResponse)
def api_plan_substitutions(payload: SubstitutionPlanRequest) -> SubstitutionPlanResponse:
    """Rank fair substitutes and generate 40-minute Zero-Prep Handover Cards."""
    handover_builder = (
        adaption_service.generate_handover_plan if payload.generate_handovers else None
    )
    return plan_substitutions(
        config=payload.config,
        teachers=payload.teachers,
        timetable=payload.timetable,
        absences=payload.absences,
        handover_builder=handover_builder,
    )
