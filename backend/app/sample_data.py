"""1-click Indian school demo dataset for Ente Tutors."""

from __future__ import annotations

from app.schemas import (
    BlockedSlot,
    ClassSection,
    SampleMessageChip,
    SampleSchoolResponse,
    SubjectRequirement,
    Teacher,
    TimetableConfig,
)


def get_sample_school() -> SampleSchoolResponse:
    """Return the pre-built 8-teacher, 4-class, 5x7 Indian school dataset."""
    config = TimetableConfig(
        days=["Mon", "Tue", "Wed", "Thu", "Fri"],
        periods_per_day=7,
    )

    teachers = [
        Teacher(
            id="t_meera",
            name="Meera Nair",
            subjects=["Mathematics"],
            max_periods_per_day=5,
            blocked_slots=[BlockedSlot(day="Mon", period=7), BlockedSlot(day="Fri", period=7)],
            weekly_sub_count=1,
        ),
        Teacher(
            id="t_arjun",
            name="Arjun Menon",
            subjects=["Mathematics", "Physics"],
            max_periods_per_day=5,
            blocked_slots=[BlockedSlot(day="Wed", period=1)],
            weekly_sub_count=0,
        ),
        Teacher(
            id="t_divya",
            name="Divya Krishnan",
            subjects=["Physics", "Chemistry"],
            max_periods_per_day=5,
            blocked_slots=[BlockedSlot(day="Tue", period=6), BlockedSlot(day="Tue", period=7)],
            weekly_sub_count=2,
        ),
        Teacher(
            id="t_rohan",
            name="Rohan Verma",
            subjects=["Chemistry", "Physics"],
            max_periods_per_day=5,
            blocked_slots=[BlockedSlot(day="Thu", period=1)],
            weekly_sub_count=0,
        ),
        Teacher(
            id="t_ananya",
            name="Ananya Iyer",
            subjects=["Chemistry", "Computer Science"],
            max_periods_per_day=5,
            blocked_slots=[BlockedSlot(day="Mon", period=1)],
            weekly_sub_count=1,
        ),
        Teacher(
            id="t_karthik",
            name="Karthik Sharma",
            subjects=["Computer Science", "Social Science"],
            max_periods_per_day=5,
            blocked_slots=[BlockedSlot(day="Fri", period=6)],
            weekly_sub_count=0,
        ),
        Teacher(
            id="t_lakshmi",
            name="Lakshmi Pillai",
            subjects=["English", "Social Science"],
            max_periods_per_day=5,
            blocked_slots=[BlockedSlot(day="Wed", period=7)],
            weekly_sub_count=1,
        ),
        Teacher(
            id="t_suresh",
            name="Suresh Babu",
            subjects=["Social Science", "English"],
            max_periods_per_day=5,
            blocked_slots=[BlockedSlot(day="Thu", period=7)],
            weekly_sub_count=0,
        ),
    ]

    classes = [
        ClassSection(
            id="c_9a",
            name="Grade 9A",
            grade="9",
            requirements=[
                SubjectRequirement(
                    subject="Mathematics",
                    teacher_id="t_meera",
                    periods_per_week=7,
                    current_chapter="Number Systems & Polynomials",
                ),
                SubjectRequirement(
                    subject="Physics",
                    teacher_id="t_divya",
                    periods_per_week=5,
                    current_chapter="Motion & Laws of Motion",
                ),
                SubjectRequirement(
                    subject="Chemistry",
                    teacher_id="t_rohan",
                    periods_per_week=5,
                    current_chapter="Atoms and Molecules",
                ),
                SubjectRequirement(
                    subject="English",
                    teacher_id="t_lakshmi",
                    periods_per_week=6,
                    current_chapter="Beehive Prose & Active-Passive Voice",
                ),
                SubjectRequirement(
                    subject="Social Science",
                    teacher_id="t_karthik",
                    periods_per_week=5,
                    current_chapter="French Revolution & Constitutional Design",
                ),
                SubjectRequirement(
                    subject="Computer Science",
                    teacher_id="t_ananya",
                    periods_per_week=5,
                    current_chapter="Python Fundamentals & Flowcharts",
                ),
            ],
        ),
        ClassSection(
            id="c_9b",
            name="Grade 9B",
            grade="9",
            requirements=[
                SubjectRequirement(
                    subject="Mathematics",
                    teacher_id="t_arjun",
                    periods_per_week=7,
                    current_chapter="Number Systems & Polynomials",
                ),
                SubjectRequirement(
                    subject="Physics",
                    teacher_id="t_divya",
                    periods_per_week=5,
                    current_chapter="Motion & Laws of Motion",
                ),
                SubjectRequirement(
                    subject="Chemistry",
                    teacher_id="t_ananya",
                    periods_per_week=5,
                    current_chapter="Atoms and Molecules",
                ),
                SubjectRequirement(
                    subject="English",
                    teacher_id="t_lakshmi",
                    periods_per_week=6,
                    current_chapter="Beehive Prose & Active-Passive Voice",
                ),
                SubjectRequirement(
                    subject="Social Science",
                    teacher_id="t_karthik",
                    periods_per_week=5,
                    current_chapter="French Revolution & Constitutional Design",
                ),
                SubjectRequirement(
                    subject="Computer Science",
                    teacher_id="t_ananya",
                    periods_per_week=5,
                    current_chapter="Python Fundamentals & Flowcharts",
                ),
            ],
        ),
        ClassSection(
            id="c_10a",
            name="Grade 10A",
            grade="10",
            requirements=[
                SubjectRequirement(
                    subject="Mathematics",
                    teacher_id="t_meera",
                    periods_per_week=7,
                    current_chapter="Quadratic Equations & Trigonometry",
                ),
                SubjectRequirement(
                    subject="Physics",
                    teacher_id="t_divya",
                    periods_per_week=5,
                    current_chapter="Light - Reflection and Refraction",
                ),
                SubjectRequirement(
                    subject="Chemistry",
                    teacher_id="t_rohan",
                    periods_per_week=5,
                    current_chapter="Carbon and its Compounds",
                ),
                SubjectRequirement(
                    subject="English",
                    teacher_id="t_lakshmi",
                    periods_per_week=6,
                    current_chapter="First Flight & Formal Letter Writing",
                ),
                SubjectRequirement(
                    subject="Social Science",
                    teacher_id="t_suresh",
                    periods_per_week=5,
                    current_chapter="Nationalism in India & Sectors of Economy",
                ),
                SubjectRequirement(
                    subject="Computer Science",
                    teacher_id="t_karthik",
                    periods_per_week=5,
                    current_chapter="SQL Queries & Python File Handling",
                ),
            ],
        ),
        ClassSection(
            id="c_10b",
            name="Grade 10B",
            grade="10",
            requirements=[
                SubjectRequirement(
                    subject="Mathematics",
                    teacher_id="t_arjun",
                    periods_per_week=7,
                    current_chapter="Quadratic Equations & Trigonometry",
                ),
                SubjectRequirement(
                    subject="Physics",
                    teacher_id="t_rohan",
                    periods_per_week=5,
                    current_chapter="Light - Reflection and Refraction",
                ),
                SubjectRequirement(
                    subject="Chemistry",
                    teacher_id="t_ananya",
                    periods_per_week=5,
                    current_chapter="Carbon and its Compounds",
                ),
                SubjectRequirement(
                    subject="English",
                    teacher_id="t_suresh",
                    periods_per_week=6,
                    current_chapter="First Flight & Formal Letter Writing",
                ),
                SubjectRequirement(
                    subject="Social Science",
                    teacher_id="t_suresh",
                    periods_per_week=5,
                    current_chapter="Nationalism in India & Sectors of Economy",
                ),
                SubjectRequirement(
                    subject="Computer Science",
                    teacher_id="t_karthik",
                    periods_per_week=5,
                    current_chapter="SQL Queries & Python File Handling",
                ),
            ],
        ),
    ]

    sample_messages = [
        SampleMessageChip(
            label="Manglish Morning Crisis",
            language="Manglish",
            message="Meera ma'am inn leave aanu, fever; Arjun sir P1-P2 late aavum",
        ),
        SampleMessageChip(
            label="Hinglish Dual Leave",
            language="Hinglish",
            message="Aaj Rohan sir chutti par hain aur Lakshmi ma'am P1 to P3 doctor visit ke liye late aayengi",
        ),
        SampleMessageChip(
            label="Mid-Week Half Day",
            language="English",
            message="Divya ma'am half-day leave after lunch on Wed; Karthik sir P1 unavailable due to traffic",
        ),
    ]

    return SampleSchoolResponse(
        school_name="Ente Tutors Model School (Demo)",
        config=config,
        teachers=teachers,
        classes=classes,
        sample_messages=sample_messages,
    )
