"""Google OR-Tools CP-SAT master timetable generator and workload calculator."""

from __future__ import annotations

import time
from collections import defaultdict
from typing import Dict, List, Tuple

from ortools.sat.python import cp_model

from app.schemas import (
    ClassSection,
    Teacher,
    TeacherWorkload,
    TimetableConfig,
    TimetableGenerateResponse,
    TimetableSlot,
)


def _auto_assign_teachers(
    teachers: List[Teacher],
    classes: List[ClassSection],
) -> List[ClassSection]:
    """Return a copy of classes with missing teacher_id values assigned by lowest load."""
    if not teachers:
        raise ValueError("At least one teacher is required to generate a timetable.")

    teacher_map = {t.id: t for t in teachers}
    planned_load: Dict[str, int] = {t.id: 0 for t in teachers}

    # Count already-explicit assignments first
    for cls in classes:
        for req in cls.requirements:
            if req.teacher_id:
                if req.teacher_id not in teacher_map:
                    raise ValueError(
                        f"Class '{cls.name}' references unknown teacher_id '{req.teacher_id}'."
                    )
                planned_load[req.teacher_id] += req.periods_per_week

    resolved_classes: List[ClassSection] = []
    for cls in classes:
        new_reqs = []
        for req in cls.requirements:
            if req.teacher_id:
                new_reqs.append(req.model_copy())
                continue

            subject_lower = req.subject.strip().lower()
            matching = [
                t
                for t in teachers
                if any(s.strip().lower() == subject_lower for s in t.subjects)
            ]
            pool = matching if matching else teachers
            chosen = min(pool, key=lambda t: (planned_load[t.id], t.name))
            planned_load[chosen.id] += req.periods_per_week
            new_reqs.append(req.model_copy(update={"teacher_id": chosen.id}))

        resolved_classes.append(cls.model_copy(update={"requirements": new_reqs}))

    return resolved_classes


def _max_consecutive_periods(periods: List[int]) -> int:
    """Compute the longest consecutive integer streak in a list of period numbers."""
    if not periods:
        return 0
    unique_sorted = sorted(set(periods))
    best = 1
    current = 1
    for idx in range(1, len(unique_sorted)):
        if unique_sorted[idx] == unique_sorted[idx - 1] + 1:
            current += 1
            if current > best:
                best = current
        else:
            current = 1
    return best


def compute_workloads(
    config: TimetableConfig,
    teachers: List[Teacher],
    slots: List[TimetableSlot],
) -> List[TeacherWorkload]:
    """Compute weekly totals, daily breakdown, and max consecutive periods per teacher."""
    teacher_slots: Dict[str, Dict[str, List[int]]] = {
        t.id: {day: [] for day in config.days} for t in teachers
    }

    for slot in slots:
        if slot.teacher_id in teacher_slots and slot.day in teacher_slots[slot.teacher_id]:
            teacher_slots[slot.teacher_id][slot.day].append(slot.period)

    workloads: List[TeacherWorkload] = []
    for t in teachers:
        by_day = teacher_slots[t.id]
        daily_breakdown = {day: len(by_day[day]) for day in config.days}
        total_periods = sum(daily_breakdown.values())
        max_consecutive = max(
            (_max_consecutive_periods(by_day[day]) for day in config.days),
            default=0,
        )
        workloads.append(
            TeacherWorkload(
                teacher_id=t.id,
                teacher_name=t.name,
                total_periods=total_periods,
                daily_breakdown=daily_breakdown,
                max_consecutive=max_consecutive,
            )
        )
    return workloads


def count_timetable_conflicts(slots: List[TimetableSlot]) -> int:
    """Verify zero teacher or class double-bookings in the generated slots."""
    seen_teacher: set[Tuple[str, str, int]] = set()
    seen_class: set[Tuple[str, str, int]] = set()
    conflicts = 0
    for s in slots:
        t_key = (s.teacher_id, s.day, s.period)
        c_key = (s.class_id, s.day, s.period)
        if t_key in seen_teacher:
            conflicts += 1
        seen_teacher.add(t_key)
        if c_key in seen_class:
            conflicts += 1
        seen_class.add(c_key)
    return conflicts


def generate_timetable(
    config: TimetableConfig,
    teachers: List[Teacher],
    classes: List[ClassSection],
) -> TimetableGenerateResponse:
    """Solve a 100% conflict-free master timetable using Google OR-Tools CP-SAT."""
    start_ns = time.perf_counter_ns()
    days = config.days
    num_days = len(days)
    num_periods = config.periods_per_day

    if num_days == 0 or num_periods == 0:
        raise ValueError("TimetableConfig must define at least 1 day and 1 period per day.")

    resolved_classes = _auto_assign_teachers(teachers, classes)
    teacher_map = {t.id: t for t in teachers}

    # Pre-validate basic feasibility before building CP-SAT model
    total_weekly_slots = num_days * num_periods
    for cls in resolved_classes:
        req_sum = sum(r.periods_per_week for r in cls.requirements)
        if req_sum > total_weekly_slots:
            raise ValueError(
                f"Class '{cls.name}' requires {req_sum} periods/week, exceeding {total_weekly_slots} available slots."
            )

    blocked_by_teacher: Dict[str, set[Tuple[str, int]]] = {
        t.id: {(b.day, b.period) for b in t.blocked_slots} for t in teachers
    }

    teacher_weekly_req: Dict[str, int] = defaultdict(int)
    for cls in resolved_classes:
        for req in cls.requirements:
            assert req.teacher_id is not None
            teacher_weekly_req[req.teacher_id] += req.periods_per_week

    for t in teachers:
        available_slots = 0
        for d in days:
            unblocked_today = sum(
                1 for p in range(1, num_periods + 1) if (d, p) not in blocked_by_teacher[t.id]
            )
            available_slots += min(t.max_periods_per_day, unblocked_today)
        if teacher_weekly_req[t.id] > available_slots:
            raise ValueError(
                f"Teacher '{t.name}' is assigned {teacher_weekly_req[t.id]} periods/week, "
                f"but only has {available_slots} available slots given max_periods_per_day={t.max_periods_per_day} "
                f"and blocked slots."
            )

    model = cp_model.CpModel()

    # Decision variables: x[(c_idx, r_idx, d_idx, p)] -> BoolVar
    x: Dict[Tuple[int, int, int, int], cp_model.IntVar] = {}
    teacher_slot_vars: Dict[Tuple[str, int, int], List[cp_model.IntVar]] = defaultdict(list)
    class_slot_vars: Dict[Tuple[int, int, int], List[cp_model.IntVar]] = defaultdict(list)

    for c_idx, cls in enumerate(resolved_classes):
        for r_idx, req in enumerate(cls.requirements):
            t_id = req.teacher_id
            assert t_id is not None
            for d_idx, day in enumerate(days):
                for p in range(1, num_periods + 1):
                    if (day, p) in blocked_by_teacher[t_id]:
                        continue
                    var = model.new_bool_var(f"x_c{c_idx}_r{r_idx}_d{d_idx}_p{p}")
                    x[(c_idx, r_idx, d_idx, p)] = var
                    teacher_slot_vars[(t_id, d_idx, p)].append(var)
                    class_slot_vars[(c_idx, d_idx, p)].append(var)

    # Hard Constraint 1: Zero class double-bookings
    for (c_idx, d_idx, p), vars_list in class_slot_vars.items():
        if len(vars_list) > 1:
            model.add(sum(vars_list) <= 1)

    # Hard Constraint 2: Zero teacher double-bookings
    for (t_id, d_idx, p), vars_list in teacher_slot_vars.items():
        if len(vars_list) > 1:
            model.add(sum(vars_list) <= 1)

    # Hard Constraint 3: Exact weekly period quota per subject per class
    for c_idx, cls in enumerate(resolved_classes):
        for r_idx, req in enumerate(cls.requirements):
            req_vars = [
                x[(c_idx, r_idx, d_idx, p)]
                for d_idx in range(num_days)
                for p in range(1, num_periods + 1)
                if (c_idx, r_idx, d_idx, p) in x
            ]
            model.add(sum(req_vars) == req.periods_per_week)

    # Hard Constraint 4: Max periods per day per teacher
    teacher_busy_slot: Dict[Tuple[str, int, int], cp_model.IntVar] = {}
    for t in teachers:
        for d_idx in range(num_days):
            day_vars = []
            for p in range(1, num_periods + 1):
                slot_vars = teacher_slot_vars.get((t.id, d_idx, p), [])
                if not slot_vars:
                    continue
                if len(slot_vars) == 1:
                    busy = slot_vars[0]
                else:
                    busy = model.new_bool_var(f"busy_{t.id}_d{d_idx}_p{p}")
                    model.add(sum(slot_vars) == busy)
                teacher_busy_slot[(t.id, d_idx, p)] = busy
                day_vars.append(busy)
            if day_vars:
                model.add(sum(day_vars) <= t.max_periods_per_day)

    penalties: List[cp_model.LinearExpr] = []

    # Soft Constraint 1: Heavily penalize 3+ consecutive teaching periods for any teacher
    if num_periods >= 3:
        for t in teachers:
            for d_idx in range(num_days):
                for p in range(1, num_periods - 1):
                    b1 = teacher_busy_slot.get((t.id, d_idx, p))
                    b2 = teacher_busy_slot.get((t.id, d_idx, p + 1))
                    b3 = teacher_busy_slot.get((t.id, d_idx, p + 2))
                    if b1 is not None and b2 is not None and b3 is not None:
                        streak3 = model.new_bool_var(f"streak3_{t.id}_d{d_idx}_p{p}")
                        model.add(b1 + b2 + b3 - 2 <= streak3)
                        penalties.append(streak3 * 50)

    # Soft Constraint 2: Penalize stacking the same subject multiple times in one day
    for c_idx, cls in enumerate(resolved_classes):
        for r_idx, req in enumerate(cls.requirements):
            for d_idx in range(num_days):
                subj_day_vars = [
                    x[(c_idx, r_idx, d_idx, p)]
                    for p in range(1, num_periods + 1)
                    if (c_idx, r_idx, d_idx, p) in x
                ]
                if len(subj_day_vars) < 2:
                    continue
                day_count = sum(subj_day_vars)
                excess2 = model.new_int_var(0, num_periods, f"subj_ex2_c{c_idx}_r{r_idx}_d{d_idx}")
                model.add(excess2 >= day_count - 1)
                penalties.append(excess2 * 12)

                if len(subj_day_vars) >= 3:
                    excess3 = model.new_int_var(0, num_periods, f"subj_ex3_c{c_idx}_r{r_idx}_d{d_idx}")
                    model.add(excess3 >= day_count - 2)
                    penalties.append(excess3 * 60)

                # Also discourage adjacent double-periods of same subject if avoidable
                for p in range(1, num_periods):
                    v1 = x.get((c_idx, r_idx, d_idx, p))
                    v2 = x.get((c_idx, r_idx, d_idx, p + 1))
                    if v1 is not None and v2 is not None:
                        adj_same = model.new_bool_var(f"adj_c{c_idx}_r{r_idx}_d{d_idx}_p{p}")
                        model.add(v1 + v2 - 1 <= adj_same)
                        penalties.append(adj_same * 8)

    if penalties:
        model.minimize(sum(penalties))

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = 5.0
    solver.parameters.num_search_workers = 1

    status_code = solver.solve(model)
    elapsed_ms = round((time.perf_counter_ns() - start_ns) / 1_000_000, 2)

    if status_code not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        raise ValueError(
            "No feasible conflict-free timetable exists with the current teacher constraints, "
            "blocked slots, and class period quotas."
        )

    status_label = "OPTIMAL" if status_code == cp_model.OPTIMAL else "FEASIBLE"

    slots: List[TimetableSlot] = []
    for d_idx, day in enumerate(days):
        for p in range(1, num_periods + 1):
            for c_idx, cls in enumerate(resolved_classes):
                for r_idx, req in enumerate(cls.requirements):
                    var = x.get((c_idx, r_idx, d_idx, p))
                    if var is not None and solver.value(var) == 1:
                        t_id = req.teacher_id
                        assert t_id is not None
                        slots.append(
                            TimetableSlot(
                                day=day,
                                period=p,
                                class_id=cls.id,
                                class_name=cls.name,
                                subject=req.subject,
                                teacher_id=t_id,
                                teacher_name=teacher_map[t_id].name,
                                current_chapter=req.current_chapter,
                            )
                        )

    workloads = compute_workloads(config, teachers, slots)
    conflicts_count = count_timetable_conflicts(slots)

    return TimetableGenerateResponse(
        status=status_label,
        solve_time_ms=elapsed_ms,
        slots=slots,
        workloads=workloads,
        conflicts_count=conflicts_count,
        assigned_classes=resolved_classes,
    )
