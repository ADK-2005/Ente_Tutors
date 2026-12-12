"""Pydantic v2 data contracts for Ente Tutors."""

from __future__ import annotations

from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class BlockedSlot(BaseModel):
    """A day/period pair where a teacher is unavailable."""

    day: str
    period: int = Field(ge=1)


class Teacher(BaseModel):
    """Faculty profile and scheduling constraints."""

    id: str
    name: str
    subjects: List[str] = Field(default_factory=list)
    max_periods_per_day: int = Field(default=5, ge=1, le=12)
    blocked_slots: List[BlockedSlot] = Field(default_factory=list)
    weekly_sub_count: int = Field(default=0, ge=0)


class SubjectRequirement(BaseModel):
    """Weekly period quota for a subject in a specific class section."""

    subject: str
    teacher_id: Optional[str] = None
    periods_per_week: int = Field(ge=1)
    current_chapter: str = ""


class ClassSection(BaseModel):
    """A school class section and its subject requirements."""

    id: str
    name: str
    grade: str
    requirements: List[SubjectRequirement] = Field(default_factory=list)


class TimetableConfig(BaseModel):
    """School calendar grid configuration."""

    days: List[str] = Field(default_factory=lambda: ["Mon", "Tue", "Wed", "Thu", "Fri"])
    periods_per_day: int = Field(default=6, ge=1, le=12)


class TimetableSlot(BaseModel):
    """A scheduled class period inside the master timetable."""

    day: str
    period: int = Field(ge=1)
    class_id: str
    class_name: str
    subject: str
    teacher_id: str
    teacher_name: str
    current_chapter: str = ""


class TeacherWorkload(BaseModel):
    """Weekly workload and burnout streak metrics for a teacher."""

    teacher_id: str
    teacher_name: str
    total_periods: int
    daily_breakdown: Dict[str, int]
    max_consecutive: int


class AbsenceInput(BaseModel):
    """Teacher absence across one or more periods on a given day."""

    teacher_id: str
    day: str
    periods: List[int] = Field(default_factory=list)
    reason: str = ""


class CandidateScore(BaseModel):
    """Ranked substitute candidate with transparent score breakdown."""

    teacher_id: str
    teacher_name: str
    score: float
    reasons: List[str] = Field(default_factory=list)


class HandoverPlan(BaseModel):
    """Zero-prep 40-minute classroom handover card and WhatsApp alert."""

    warm_up: str
    core_activity: str
    exit_ticket: str
    whatsapp_message: str


class SubstituteAssignment(BaseModel):
    """Final substitute allocation for an uncovered class period."""

    day: str
    period: int = Field(ge=1)
    class_id: str
    class_name: str
    subject: str
    chapter: str
    absent_teacher_id: str
    absent_teacher_name: str
    substitute_teacher_id: str
    substitute_teacher_name: str
    match_score: float
    selection_reasons: List[str] = Field(default_factory=list)
    alternatives: List[CandidateScore] = Field(default_factory=list)
    handover: HandoverPlan


class HealthResponse(BaseModel):
    """Backend readiness and Adaption configuration summary."""

    status: str
    adaption_configured: bool
    model: str
    handover_dataset_configured: bool


class SampleMessageChip(BaseModel):
    """One-click natural-language absence example for the UI."""

    label: str
    language: str
    message: str


class SampleSchoolResponse(BaseModel):
    """Pre-built Indian school demo dataset."""

    school_name: str
    config: TimetableConfig
    teachers: List[Teacher]
    classes: List[ClassSection]
    sample_messages: List[SampleMessageChip] = Field(default_factory=list)


class TimetableGenerateRequest(BaseModel):
    """Payload for generating a conflict-free master timetable."""

    config: TimetableConfig
    teachers: List[Teacher]
    classes: List[ClassSection]


class TimetableGenerateResponse(BaseModel):
    """Solved master timetable and workload analytics."""

    status: str
    solve_time_ms: float
    slots: List[TimetableSlot]
    workloads: List[TeacherWorkload]
    conflicts_count: int = 0
    assigned_classes: List[ClassSection] = Field(default_factory=list)


class RuleParseRequest(BaseModel):
    """Payload to parse a messy morning leave message into absences."""

    message: str
    teachers: List[Teacher]
    config: Optional[TimetableConfig] = None
    default_day: str = "Mon"


class RuleParseResponse(BaseModel):
    """Structured absences extracted from natural-language text."""

    absences: List[AbsenceInput]
    notes: str
    source: str


class UncoveredSlot(BaseModel):
    """A slot that could not be filled by any eligible substitute."""

    day: str
    period: int
    class_id: str
    class_name: str
    subject: str
    absent_teacher_id: str
    absent_teacher_name: str
    reason: str


class SubstitutionPlanRequest(BaseModel):
    """Payload to allocate substitutes and build handover cards."""

    config: TimetableConfig
    teachers: List[Teacher]
    timetable: List[TimetableSlot]
    absences: List[AbsenceInput]
    generate_handovers: bool = True


class SubstitutionPlanResponse(BaseModel):
    """Allocated substitutes, alternatives, handover cards, and updated sub counts."""

    assignments: List[SubstituteAssignment]
    uncovered_slots: List[UncoveredSlot] = Field(default_factory=list)
    updated_weekly_sub_counts: Dict[str, int] = Field(default_factory=dict)
    source: str = "deterministic"
