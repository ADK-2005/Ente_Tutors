"""Adaption SDK client with file_search grounding and deterministic local fallbacks."""

from __future__ import annotations

import csv
import json
import os
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from dotenv import load_dotenv

from app.schemas import (
    AbsenceInput,
    HandoverPlan,
    RuleParseResponse,
    Teacher,
    TimetableConfig,
    TimetableSlot,
)
from app.solver.substitution_engine import build_default_handover

load_dotenv()

try:
    from adaption import Adaption  # type: ignore
except ImportError:  # pragma: no cover - optional at import time
    Adaption = None  # type: ignore


DATA_DIR = Path(__file__).resolve().parents[3] / "data"
SEED_HANDOVER_CSV = DATA_DIR / "seed_handover_plans.csv"

DAY_ALIASES = {
    "mon": "Mon",
    "monday": "Mon",
    "tue": "Tue",
    "tues": "Tue",
    "tuesday": "Tue",
    "wed": "Wed",
    "wednesday": "Wed",
    "thu": "Thu",
    "thur": "Thu",
    "thurs": "Thu",
    "thursday": "Thu",
    "fri": "Fri",
    "friday": "Fri",
    "sat": "Sat",
    "saturday": "Sat",
}


def _extract_json_object(raw_text: str) -> Dict[str, Any]:
    """Extract the first JSON object from model output (handles markdown fences)."""
    cleaned = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", cleaned, flags=re.DOTALL)
    if fence_match:
        cleaned = fence_match.group(1)
    else:
        brace_match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
        if brace_match:
            cleaned = brace_match.group(0)
    return json.loads(cleaned)


def _match_teacher(name_or_id: str, teachers: List[Teacher]) -> Optional[Teacher]:
    """Match a teacher by id, full name, or first-name token."""
    token = re.sub(r"\b(ma'am|maam|madam|sir|mr|ms|mrs|miss)\b", "", name_or_id, flags=re.I).strip().lower()
    if not token:
        return None
    for t in teachers:
        if t.id.lower() == token or t.name.lower() == token:
            return t
    for t in teachers:
        first_name = t.name.split()[0].lower()
        if first_name == token or token in t.name.lower():
            return t
    return None


class AdaptionService:
    """Orchestrates Adaption Responses API + file_search with resilient local fallbacks."""
    def __init__(self) -> None:
        self.api_key = os.getenv("ADAPTION_API_KEY", "").strip()
        self.model = os.getenv("ADAPTION_MODEL", "gemma-4-26b-a4b-it").strip() or "gemma-4-26b-a4b-it"
        self.rules_model = os.getenv("ADAPTION_RULES_MODEL", "").strip() or self.model
        self.handover_dataset_id = os.getenv("ADAPTION_HANDOVER_DATASET_ID", "").strip()
        self._client = None
        self._seed_handovers: List[Dict[str, str]] = self._load_seed_handovers()

        if self.api_key and Adaption is not None:
            try:
                self._client = Adaption(
                    api_key=self.api_key,
                    timeout=20.0,
                    max_retries=0,
                )
            except Exception as exc:
                print(f"[AdaptionService] Client init failed: {exc}")
                self._client = None

    @property
    def is_configured(self) -> bool:
        return self._client is not None

    @property
    def dataset_configured(self) -> bool:
        return bool(self.handover_dataset_id)

    def _load_seed_handovers(self) -> List[Dict[str, str]]:
        if not SEED_HANDOVER_CSV.exists():
            return []
        try:
            with SEED_HANDOVER_CSV.open("r", encoding="utf-8") as handle:
                return list(csv.DictReader(handle))
        except Exception:
            return []

    def parse_leave_message(
        self,
        message: str,
        teachers: List[Teacher],
        config: Optional[TimetableConfig] = None,
        default_day: str = "Mon",
    ) -> RuleParseResponse:
        """Parse English/Hinglish/Manglish leave text into structured AbsenceInput rows."""
        cfg = config or TimetableConfig(days=["Mon", "Tue", "Wed", "Thu", "Fri"], periods_per_day=7)

        if self._client is not None:
            try:
                directory = [
                    {"id": t.id, "name": t.name, "subjects": t.subjects} for t in teachers
                ]
                instructions = (
                    "You parse Indian school morning teacher leave messages (English, Hinglish, Manglish) "
                    "into strict JSON. Return ONLY valid JSON with keys: "
                    '{"absences":[{"teacher_id":"...","teacher_name":"...","day":"Mon|Tue|Wed|Thu|Fri","periods":[1,2],"reason":"..."}],"notes":"..."}. '
                    f"Available days: {cfg.days}. Periods per day: 1 to {cfg.periods_per_day}. "
                    f"If no day is stated, use '{default_day}'. "
                    "Full day means all periods [1..N]. First half means periods 1..ceil(N/2). "
                    "Second half / after lunch means periods ceil(N/2)+1..N."
                )
                prompt = f"Teacher directory: {json.dumps(directory)}\nMessage: {message}"
                resp = self._client.responses.create(
                    model=self.rules_model,
                    instructions=instructions,
                    input=prompt,
                    temperature=0.1,
                    max_output_tokens=600,
                )
                raw = getattr(resp, "output_text", "") or str(resp)
                parsed = _extract_json_object(raw)
                absences: List[AbsenceInput] = []
                for item in parsed.get("absences", []):
                    matched = None
                    if item.get("teacher_id"):
                        matched = _match_teacher(str(item["teacher_id"]), teachers)
                    if matched is None and item.get("teacher_name"):
                        matched = _match_teacher(str(item["teacher_name"]), teachers)
                    if matched is None:
                        continue
                    day = self._normalize_day(str(item.get("day", default_day)), cfg.days, default_day)
                    periods = sorted(
                        {
                            int(p)
                            for p in item.get("periods", [])
                            if 1 <= int(p) <= cfg.periods_per_day
                        }
                    )
                    if not periods:
                        periods = list(range(1, cfg.periods_per_day + 1))
                    absences.append(
                        AbsenceInput(
                            teacher_id=matched.id,
                            day=day,
                            periods=periods,
                            reason=str(item.get("reason", "Leave reported")),
                        )
                    )
                if absences:
                    return RuleParseResponse(
                        absences=absences,
                        notes=str(parsed.get("notes", "Parsed using Adaption AI.")),
                        source="adaption",
                    )
            except Exception as exc:
                print(f"[AdaptionService] parse_leave_message failed, using fallback: {exc}")

        return self._fallback_parse_leave_message(message, teachers, cfg, default_day)

    def _normalize_day(self, raw_day: str, valid_days: List[str], default_day: str) -> str:
        key = raw_day.strip().lower()
        canonical = DAY_ALIASES.get(key, raw_day.strip())
        for d in valid_days:
            if d.lower() == canonical.lower():
                return d
        return default_day if default_day in valid_days else valid_days[0]

    def _fallback_parse_leave_message(
        self,
        message: str,
        teachers: List[Teacher],
        cfg: TimetableConfig,
        default_day: str,
    ) -> RuleParseResponse:
        """Deterministic English/Hinglish/Manglish morning leave parser."""
        clauses = [
            c.strip()
            for c in re.split(r"[;\n]+|\b(?:aur|and)\b(?=\s+[A-Z])", message)
            if c.strip()
        ]
        if not clauses:
            clauses = [message.strip()]

        all_periods = list(range(1, cfg.periods_per_day + 1))
        split_idx = (cfg.periods_per_day + 1) // 2
        first_half = list(range(1, split_idx + 1))
        second_half = list(range(split_idx + 1, cfg.periods_per_day + 1))

        absences: List[AbsenceInput] = []
        seen_keys: set[Tuple[str, str]] = set()

        for clause in clauses:
            clause_lower = clause.lower()
            matched_teachers: List[Teacher] = []
            for t in teachers:
                first = t.name.split()[0].lower()
                if t.name.lower() in clause_lower or re.search(rf"\b{re.escape(first)}\b", clause_lower):
                    matched_teachers.append(t)

            if not matched_teachers:
                continue

            # Detect day
            day = default_day if default_day in cfg.days else cfg.days[0]
            for alias, canonical in DAY_ALIASES.items():
                if re.search(rf"\b{re.escape(alias)}\b", clause_lower):
                    if canonical in cfg.days:
                        day = canonical
                    break
            if re.search(r"\b(tomorrow|kal)\b", clause_lower) and day in cfg.days:
                next_idx = (cfg.days.index(day) + 1) % len(cfg.days)
                day = cfg.days[next_idx]

            # Detect periods
            periods: List[int] = []
            range_matches = re.findall(r"p\s*(\d+)\s*(?:-|to|–)\s*p?\s*(\d+)", clause_lower)
            for start_s, end_s in range_matches:
                start_p, end_p = int(start_s), int(end_s)
                for p in range(min(start_p, end_p), max(start_p, end_p) + 1):
                    if 1 <= p <= cfg.periods_per_day and p not in periods:
                        periods.append(p)

            if not periods:
                single_matches = re.findall(r"(?:\bp\s*(\d+)\b|\bperiod\s*(\d+)\b|\b(\d+)(?:st|nd|rd|th)\s+period\b)", clause_lower)
                for g1, g2, g3 in single_matches:
                    p_val = int(g1 or g2 or g3)
                    if 1 <= p_val <= cfg.periods_per_day and p_val not in periods:
                        periods.append(p_val)

            if not periods:
                after_p_match = re.search(r"(?:after|kazhinju|ke baad)\s*p\s*(\d+)", clause_lower)
                if after_p_match:
                    p_after = int(after_p_match.group(1))
                    periods = [p for p in all_periods if p > p_after]
                elif any(k in clause_lower for k in ("after lunch", "second half", "afternoon")):
                    periods = second_half
                elif any(k in clause_lower for k in ("first half", "morning session")):
                    periods = first_half
                elif "half-day" in clause_lower or "half day" in clause_lower:
                    periods = second_half if "after" in clause_lower else first_half
                else:
                    periods = all_periods

            periods = sorted(set(periods))

            # Clean human-readable reason
            reason_parts = []
            reason_keywords = [
                ("fever", "Fever"),
                ("migraine", "Migraine"),
                ("sick", "Unwell"),
                ("tabiyat", "Unwell"),
                ("late", "Late arrival"),
                ("traffic", "Traffic delay"),
                ("rain", "Weather/traffic delay"),
                ("doctor", "Doctor appointment"),
                ("hospital", "Hospital visit"),
                ("meeting", "Official meeting"),
                ("valuation", "Valuation duty"),
                ("workshop", "Workshop duty"),
                ("half-day", "Half-day leave"),
                ("half day", "Half-day leave"),
                ("chutti", "Leave"),
                ("leave", "Leave"),
                ("bank", "Personal bank work"),
                ("family", "Family function"),
            ]
            for kw, label in reason_keywords:
                if kw in clause_lower and label not in reason_parts:
                    reason_parts.append(label)
            reason = ", ".join(reason_parts[:2]) if reason_parts else "Reported unavailable"

            for t in matched_teachers:
                if (t.id, day) in seen_keys:
                    # Merge periods if same teacher mentioned twice in same day
                    for existing in absences:
                        if existing.teacher_id == t.id and existing.day == day:
                            existing.periods = sorted(set(existing.periods + periods))
                    continue
                seen_keys.add((t.id, day))
                absences.append(
                    AbsenceInput(
                        teacher_id=t.id,
                        day=day,
                        periods=periods,
                        reason=reason,
                    )
                )

        notes = (
            f"Parsed {len(absences)} absence rule(s) via deterministic English/Hinglish/Manglish parser."
            if absences
            else "No matching teacher names detected. Select a teacher manually or mention their name."
        )
        return RuleParseResponse(absences=absences, notes=notes, source="deterministic")

    def generate_handover_plan(
        self,
        slot: TimetableSlot,
        substitute_name: str,
    ) -> Tuple[HandoverPlan, bool]:
        """Generate a 40-min classroom handover card via Adaption file_search or local CSV/fallback."""
        if self._client is not None:
            instructions = (
                "You are an Indian school academic coordinator creating a 40-minute zero-prep "
                "backup classroom handover card for a substitute teacher. Return ONLY valid JSON with keys: "
                '{"warm_up":"5-min starter","core_activity":"25-min classroom activity","exit_ticket":"10-min wrap-up","whatsapp_message":"concise polite WhatsApp message"}.'
            )
            prompt = (
                f"Class: {slot.class_name}\n"
                f"Subject: {slot.subject}\n"
                f"Chapter: {slot.current_chapter or slot.subject + ' Revision'}\n"
                f"Day & Period: {slot.day}, Period {slot.period}\n"
                f"Absent Teacher: {slot.teacher_name}\n"
                f"Substitute Teacher: {substitute_name}\n"
                "Ground the activities in standard NCERT/CBSE syllabus topics for this chapter."
            )
            base_kwargs: Dict[str, Any] = {
                "model": self.model,
                "instructions": instructions,
                "input": prompt,
                "temperature": 0.3,
                "max_output_tokens": 550,
            }

            attempts: List[Dict[str, Any]] = []
            if self.handover_dataset_id:
                attempts.append({
                    **base_kwargs,
                    "tools": [{"type": "file_search", "dataset_ids": [self.handover_dataset_id]}],
                })
            elif self.model.startswith("stack:"):
                attempts.append({**base_kwargs, "tools": [{"type": "file_search"}]})
            attempts.append(base_kwargs)

            for idx, kwargs in enumerate(attempts):
                try:
                    resp = self._client.responses.create(**kwargs)
                    raw = getattr(resp, "output_text", "") or str(resp)
                    parsed = _extract_json_object(raw)
                    return (
                        HandoverPlan(
                            warm_up=str(parsed["warm_up"]),
                            core_activity=str(parsed["core_activity"]),
                            exit_ticket=str(parsed["exit_ticket"]),
                            whatsapp_message=str(parsed["whatsapp_message"]),
                        ),
                        True,
                    )
                except Exception as exc:
                    print(f"[AdaptionService] handover attempt {idx + 1} failed: {exc}")

        # Seed CSV curriculum match fallback
        grade_match = re.search(r"\d+", slot.class_name)
        grade_str = grade_match.group(0) if grade_match else ""
        subject_lower = slot.subject.strip().lower()
        chapter_lower = slot.current_chapter.strip().lower()

        best_row: Optional[Dict[str, str]] = None
        for row in self._seed_handovers:
            if row.get("subject", "").strip().lower() != subject_lower:
                continue
            if grade_str and row.get("grade", "").strip() == grade_str:
                if chapter_lower and chapter_lower in row.get("chapter", "").strip().lower():
                    best_row = row
                    break
                if best_row is None:
                    best_row = row

        if best_row is not None:
            chapter_label = slot.current_chapter or best_row.get("chapter", slot.subject)
            whatsapp_message = (
                f"Good morning {substitute_name} ji,\n"
                f"Substitution Alert ({slot.day}, Period {slot.period}):\n"
                f"- Class: {slot.class_name}\n"
                f"- Subject: {slot.subject} (covering for {slot.teacher_name})\n"
                f"- Chapter: {chapter_label}\n"
                f"- 40-min Handover: {best_row['warm_up']} | Core: {best_row['core_activity']}\n"
                f"Thank you! - Academic Coordinator, Ente Tutors"
            )
            return (
                HandoverPlan(
                    warm_up=best_row["warm_up"],
                    core_activity=best_row["core_activity"],
                    exit_ticket=best_row["exit_ticket"],
                    whatsapp_message=whatsapp_message,
                ),
                False,
            )

        return build_default_handover(slot, substitute_name), False
