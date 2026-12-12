"""End-to-end unit and API tests for Ente Tutors backend."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app
from app.sample_data import get_sample_school
from app.schemas import AbsenceInput, SubjectRequirement
from app.solver.substitution_engine import plan_substitutions
from app.solver.timetable_solver import count_timetable_conflicts, generate_timetable

client = TestClient(app)


def test_health_endpoint():
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert "adaption_configured" in data
    assert "model" in data


def test_sample_school_and_timetable_generation():
    sample = get_sample_school()
    result = generate_timetable(sample.config, sample.teachers, sample.classes)
    assert result.status in ("OPTIMAL", "FEASIBLE")
    assert result.conflicts_count == 0
    assert count_timetable_conflicts(result.slots) == 0

    expected_slots = sum(
        req.periods_per_week for cls in sample.classes for req in cls.requirements
    )
    assert len(result.slots) == expected_slots

    # Verify blocked slots and max_periods_per_day are strictly respected
    teacher_map = {t.id: t for t in sample.teachers}
    blocked = {
        (t.id, b.day, b.period) for t in sample.teachers for b in t.blocked_slots
    }
    for slot in result.slots:
        assert (slot.teacher_id, slot.day, slot.period) not in blocked

    for wl in result.workloads:
        max_day = teacher_map[wl.teacher_id].max_periods_per_day
        for day_count in wl.daily_breakdown.values():
            assert day_count <= max_day


def test_auto_assign_missing_teacher_id():
    sample = get_sample_school()
    classes = [c.model_copy(deep=True) for c in sample.classes]
    # Clear one teacher_id to verify auto-assignment by lowest load
    classes[0].requirements[0] = SubjectRequirement(
        subject="Mathematics",
        teacher_id=None,
        periods_per_week=7,
        current_chapter="Number Systems & Polynomials",
    )
    result = generate_timetable(sample.config, sample.teachers, classes)
    assert result.conflicts_count == 0
    assert result.assigned_classes[0].requirements[0].teacher_id in ("t_meera", "t_arjun")


def test_rule_parse_manglish_and_hinglish_fallback():
    sample = get_sample_school()
    resp = client.post(
        "/api/rules/parse",
        json={
            "message": "Meera ma'am inn leave aanu, fever; Arjun sir P1-P2 late aavum",
            "teachers": [t.model_dump() for t in sample.teachers],
            "config": sample.config.model_dump(),
            "default_day": "Mon",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["absences"]) == 2
    by_id = {a["teacher_id"]: a for a in data["absences"]}
    assert by_id["t_meera"]["periods"] == [1, 2, 3, 4, 5, 6, 7]
    assert by_id["t_arjun"]["periods"] == [1, 2]


def test_substitution_fairness_and_no_double_booking():
    sample = get_sample_school()
    tt = generate_timetable(sample.config, sample.teachers, sample.classes)
    absences = [
        AbsenceInput(
            teacher_id="t_meera",
            day="Mon",
            periods=[1, 2, 3, 4, 5, 6, 7],
            reason="Fever",
        )
    ]
    plan = plan_substitutions(
        config=sample.config,
        teachers=sample.teachers,
        timetable=tt.slots,
        absences=absences,
    )
    assert len(plan.assignments) > 0

    # Substitute must never be double-booked with their own regular class or another sub
    occupied = {(s.teacher_id, s.day, s.period) for s in tt.slots}
    for assignment in plan.assignments:
        key = (assignment.substitute_teacher_id, assignment.day, assignment.period)
        assert key not in occupied
        occupied.add(key)
        assert assignment.handover.warm_up
        assert assignment.handover.core_activity
        assert assignment.handover.exit_ticket
        assert assignment.substitute_teacher_name in assignment.handover.whatsapp_message


def test_api_end_to_end_flow():
    sample_resp = client.get("/api/sample-school")
    assert sample_resp.status_code == 200
    sample = sample_resp.json()

    tt_resp = client.post(
        "/api/timetable/generate",
        json={
            "config": sample["config"],
            "teachers": sample["teachers"],
            "classes": sample["classes"],
        },
    )
    assert tt_resp.status_code == 200
    tt_data = tt_resp.json()
    assert tt_data["conflicts_count"] == 0

    parse_resp = client.post(
        "/api/rules/parse",
        json={
            "message": "Divya ma'am half-day leave after lunch on Wed",
            "teachers": sample["teachers"],
            "config": sample["config"],
        },
    )
    assert parse_resp.status_code == 200
    absences = parse_resp.json()["absences"]
    assert len(absences) == 1
    assert absences[0]["day"] == "Wed"
    assert absences[0]["periods"] == [5, 6, 7]

    sub_resp = client.post(
        "/api/substitutions/plan",
        json={
            "config": sample["config"],
            "teachers": sample["teachers"],
            "timetable": tt_data["slots"],
            "absences": absences,
            "generate_handovers": True,
        },
    )
    assert sub_resp.status_code == 200
    sub_data = sub_resp.json()
    assert "assignments" in sub_data
