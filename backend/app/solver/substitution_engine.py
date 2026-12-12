"""Fairness-ranked substitute eligibility filter and scoring engine."""

from __future__ import annotations

from collections import defaultdict
from typing import Dict, List, Set, Tuple

from app.schemas import (
    AbsenceInput,
    CandidateScore,
    HandoverPlan,
    SubstituteAssignment,
    SubstitutionPlanResponse,
    Teacher,
    TimetableConfig,
    TimetableSlot,
    UncoveredSlot,
)


def _would_streak_3_plus(occupied: Set[int], candidate_period: int) -> bool:
    """Return True if adding candidate_period creates 3 or more consecutive periods."""
    left = 0
    while (candidate_period - 1 - left) in occupied:
        left += 1
    right = 0
    while (candidate_period + 1 + right) in occupied:
        right += 1
    return (1 + left + right) >= 3


def _score_candidate(
    teacher: Teacher,
    slot: TimetableSlot,
    occupied_today: Set[int],
    teacher_classes: Set[str],
    weekly_sub_count: int,
) -> CandidateScore:
    """Apply the transparent Ente Tutors fairness scoring formula."""
    score = 50.0
    reasons: List[str] = []

    subject_lower = slot.subject.strip().lower()
    teaches_subject = any(s.strip().lower() == subject_lower for s in teacher.subjects)
    if teaches_subject:
        score += 35.0
        reasons.append(f"Teaches {slot.subject} (+35)")

    if slot.class_id in teacher_classes:
        score += 15.0
        reasons.append(f"Knows {slot.class_name} (+15)")

    prev_busy = (slot.period - 1) in occupied_today
    next_busy = (slot.period + 1) in occupied_today
    creates_burnout = _would_streak_3_plus(occupied_today, slot.period)

    if creates_burnout:
        score -= 22.0
        reasons.append("3+ consecutive streak (-22)")
    elif not prev_busy and not next_busy:
        score += 8.0
        reasons.append("Well-spaced free slot (+8)")
    else:
        score -= 5.0
        reasons.append("Adjacent to existing class (-5)")

    periods_today = len(occupied_today)
    if periods_today > 0:
        day_penalty = 4.0 * periods_today
        score -= day_penalty
        reasons.append(f"{periods_today} period{'s' if periods_today > 1 else ''} today (-{int(day_penalty)})")
    else:
        reasons.append("0 periods today so far")

    if weekly_sub_count > 0:
        sub_penalty = 12.0 * weekly_sub_count
        score -= sub_penalty
        reasons.append(f"{weekly_sub_count} prior sub{'s' if weekly_sub_count > 1 else ''} this week (-{int(sub_penalty)})")
    else:
        reasons.append("0 prior subs this week")

    return CandidateScore(
        teacher_id=teacher.id,
        teacher_name=teacher.name,
        score=round(score, 1),
        reasons=reasons,
    )


def plan_substitutions(
    config: TimetableConfig,
    teachers: List[Teacher],
    timetable: List[TimetableSlot],
    absences: List[AbsenceInput],
    handover_builder=None,
) -> SubstitutionPlanResponse:
    """Filter eligible substitutes, rank by fairness, and produce handover cards."""
    teacher_map: Dict[str, Teacher] = {t.id: t for t in teachers}
    day_order = {day: idx for idx, day in enumerate(config.days)}

    # Track which teachers are absent at each (day, period)
    absent_slots: Set[Tuple[str, str, int]] = set()
    for ab in absences:
        for p in ab.periods:
            absent_slots.add((ab.teacher_id, ab.day, p))

    # Track original teaching schedule & familiarity
    occupied_periods: Dict[Tuple[str, str], Set[int]] = defaultdict(set)
    teacher_classes: Dict[str, Set[str]] = defaultdict(set)
    blocked_slots: Dict[str, Set[Tuple[str, int]]] = {
        t.id: {(b.day, b.period) for b in t.blocked_slots} for t in teachers
    }

    for slot in timetable:
        occupied_periods[(slot.teacher_id, slot.day)].add(slot.period)
        teacher_classes[slot.teacher_id].add(slot.class_id)

    # Identify all timetable slots that belong to an absent teacher
    slots_to_cover = [
        slot
        for slot in timetable
        if (slot.teacher_id, slot.day, slot.period) in absent_slots
    ]
    slots_to_cover.sort(key=lambda s: (day_order.get(s.day, 99), s.period, s.class_name))

    weekly_sub_counts: Dict[str, int] = {t.id: t.weekly_sub_count for t in teachers}
    assignments: List[SubstituteAssignment] = []
    uncovered_slots: List[UncoveredSlot] = []
    used_ai_handover = False

    for slot in slots_to_cover:
        candidates: List[CandidateScore] = []

        for candidate in teachers:
            if candidate.id == slot.teacher_id:
                continue
            if (candidate.id, slot.day, slot.period) in absent_slots:
                continue
            occ_today = occupied_periods[(candidate.id, slot.day)]
            if slot.period in occ_today:
                continue
            if (slot.day, slot.period) in blocked_slots.get(candidate.id, set()):
                continue
            # Daily load cap (+1 emergency buffer)
            if len(occ_today) >= candidate.max_periods_per_day + 1:
                continue

            scored = _score_candidate(
                teacher=candidate,
                slot=slot,
                occupied_today=occ_today,
                teacher_classes=teacher_classes.get(candidate.id, set()),
                weekly_sub_count=weekly_sub_counts[candidate.id],
            )
            candidates.append(scored)

        if not candidates:
            uncovered_slots.append(
                UncoveredSlot(
                    day=slot.day,
                    period=slot.period,
                    class_id=slot.class_id,
                    class_name=slot.class_name,
                    subject=slot.subject,
                    absent_teacher_id=slot.teacher_id,
                    absent_teacher_name=slot.teacher_name,
                    reason="No eligible free teacher within daily load +1 emergency cap.",
                )
            )
            continue

        candidates.sort(
            key=lambda c: (
                -c.score,
                weekly_sub_counts[c.teacher_id],
                len(occupied_periods[(c.teacher_id, slot.day)]),
                c.teacher_name,
            )
        )

        chosen = candidates[0]
        alternatives = candidates[1:3]

        # Update live state so fairness penalizes assigning multiple subs to same teacher
        occupied_periods[(chosen.teacher_id, slot.day)].add(slot.period)
        weekly_sub_counts[chosen.teacher_id] += 1

        if handover_builder is not None:
            handover, used_ai = handover_builder(slot, chosen.teacher_name)
            if used_ai:
                used_ai_handover = True
        else:
            handover = build_default_handover(slot, chosen.teacher_name)

        assignments.append(
            SubstituteAssignment(
                day=slot.day,
                period=slot.period,
                class_id=slot.class_id,
                class_name=slot.class_name,
                subject=slot.subject,
                chapter=slot.current_chapter,
                absent_teacher_id=slot.teacher_id,
                absent_teacher_name=slot.teacher_name,
                substitute_teacher_id=chosen.teacher_id,
                substitute_teacher_name=chosen.teacher_name,
                match_score=chosen.score,
                selection_reasons=chosen.reasons,
                alternatives=alternatives,
                handover=handover,
            )
        )

    return SubstitutionPlanResponse(
        assignments=assignments,
        uncovered_slots=uncovered_slots,
        updated_weekly_sub_counts=weekly_sub_counts,
        source="adaption" if used_ai_handover else "deterministic",
    )


def build_default_handover(slot: TimetableSlot, substitute_name: str) -> HandoverPlan:
    """Build a crisp deterministic 40-minute handover card and WhatsApp alert."""
    chapter = slot.current_chapter or f"Core {slot.subject} Revision"
    warm_up = (
        f"5-min board recap with {slot.class_name}: ask 3 quick oral questions from "
        f"the previous {slot.subject} class on '{chapter}' and list key formulas/terms on the board."
    )
    core_activity = (
        f"25-min guided classroom practice: pair students to solve 4 NCERT/textbook "
        f"examples from '{chapter}' in notebooks; walk around to check steps and invite 2 pairs to explain on the board."
    )
    exit_ticket = (
        f"10-min rapid check: students complete 2 short application questions from '{chapter}' "
        f"on an exit slip and note any topic {slot.teacher_name} should revisit next class."
    )
    whatsapp_message = (
        f"Good morning {substitute_name} ji,\n"
        f"Substitution Alert ({slot.day}, Period {slot.period}):\n"
        f"- Class: {slot.class_name}\n"
        f"- Subject: {slot.subject} (covering for {slot.teacher_name})\n"
        f"- Chapter: {chapter}\n"
        f"- 40-min Plan: 5m quick recap -> 25m textbook pair drill -> 10m 2-question exit slip.\n"
        f"Thank you! - Academic Coordinator, Ente Tutors"
    )
    return HandoverPlan(
        warm_up=warm_up,
        core_activity=core_activity,
        exit_ticket=exit_ticket,
        whatsapp_message=whatsapp_message,
    )
