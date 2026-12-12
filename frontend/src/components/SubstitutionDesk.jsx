import { useState } from 'react';
import {
  AlertCircle,
  ArrowRightLeft,
  BookOpen,
  Check,
  ClipboardCopy,
  MessageSquareText,
  Plus,
  Sparkles,
  Trash2,
  UserCheck,
  Wand2,
} from 'lucide-react';
import HandoverModal from './HandoverModal.jsx';

const DEFAULT_SAMPLE_CHIPS = [
  {
    label: 'Manglish Morning Crisis',
    language: 'Manglish',
    message: "Meera ma'am inn leave aanu, fever; Arjun sir P1-P2 late aavum",
  },
  {
    label: 'Hinglish Dual Leave',
    language: 'Hinglish',
    message:
      "Aaj Rohan sir chutti par hain aur Lakshmi ma'am P1 to P3 doctor visit ke liye late aayengi",
  },
  {
    label: 'Mid-Week Half Day',
    language: 'English',
    message:
      "Divya ma'am half-day leave after lunch on Wed; Karthik sir P1 unavailable due to traffic",
  },
];

export default function SubstitutionDesk({
  config,
  teachers,
  timetableResult,
  sampleMessages,
  absences,
  subPlan,
  parsing,
  planning,
  error,
  onUpdateAbsences,
  onParseMessage,
  onPlanSubstitutions,
  onSwapSubstitute,
}) {
  const [messageText, setMessageText] = useState(
    "Meera ma'am inn leave aanu, fever; Arjun sir P1-P2 late aavum",
  );
  const [parseMeta, setParseMeta] = useState(null);

  // Manual toggle state
  const [manualTeacherId, setManualTeacherId] = useState(teachers[0]?.id || '');
  const [manualDay, setManualDay] = useState(config.days[0] || 'Mon');
  const [manualPeriods, setManualPeriods] = useState(
    Array.from({ length: config.periods_per_day }, (_, i) => i + 1),
  );
  const [manualReason, setManualReason] = useState('Medical leave');

  const [selectedHandoverAssignment, setSelectedHandoverAssignment] = useState(null);
  const [copiedCardKey, setCopiedCardKey] = useState(null);

  const chips = sampleMessages?.length ? sampleMessages : DEFAULT_SAMPLE_CHIPS;
  const allPeriods = Array.from({ length: config.periods_per_day }, (_, i) => i + 1);
  const splitIdx = Math.ceil(config.periods_per_day / 2);

  const handleParseClick = async () => {
    const result = await onParseMessage(messageText, manualDay);
    if (result) {
      setParseMeta({ notes: result.notes, source: result.source });
    }
  };

  const handleToggleManualPeriod = (p) => {
    setManualPeriods((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p].sort((a, b) => a - b),
    );
  };

  const handleAddManualAbsence = () => {
    const tId = teachers.some((t) => t.id === manualTeacherId)
      ? manualTeacherId
      : teachers[0]?.id;
    if (!tId || manualPeriods.length === 0) return;

    const existingIdx = absences.findIndex(
      (a) => a.teacher_id === tId && a.day === manualDay,
    );
    if (existingIdx >= 0) {
      const updated = absences.map((a, idx) =>
        idx === existingIdx
          ? {
              ...a,
              periods: Array.from(new Set([...a.periods, ...manualPeriods])).sort((x, y) => x - y),
              reason: manualReason || a.reason,
            }
          : a,
      );
      onUpdateAbsences(updated);
    } else {
      onUpdateAbsences([
        ...absences,
        {
          teacher_id: tId,
          day: manualDay,
          periods: [...manualPeriods],
          reason: manualReason || 'Manual entry',
        },
      ]);
    }
  };

  const handleRemoveAbsence = (idx) => {
    onUpdateAbsences(absences.filter((_, i) => i !== idx));
  };

  const handleCopyWhatsapp = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCardKey(key);
      setTimeout(() => setCopiedCardKey(null), 2000);
    } catch {
      setCopiedCardKey(null);
    }
  };

  if (!timetableResult) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-amber-500" />
        <h3 className="mt-3 text-lg font-bold text-slate-900">
          Generate the Master Timetable First
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          The Substitution Desk reads directly from your conflict-free master timetable to identify uncovered classes and free teachers.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      {/* Dual Absence Input */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Natural-Language Morning Message Box */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquareText className="h-5 w-5 text-indigo-600" />
              <h3 className="text-base font-bold text-slate-900">
                7:45 AM Natural-Language Leave Parser
              </h3>
            </div>
            {parseMeta && (
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                {parseMeta.source === 'adaption' ? 'Adaption AI' : 'Smart Local Fallback'}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Paste messy morning WhatsApp texts in English, Hinglish, or Manglish.
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            {chips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => setMessageText(chip.message)}
                className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50/70 px-3 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
              >
                <Sparkles className="h-3 w-3" />
                {chip.label} ({chip.language})
              </button>
            ))}
          </div>

          <textarea
            rows={3}
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            placeholder="e.g. Meera ma'am inn leave aanu, fever; Arjun sir P1-P2 late aavum"
            className="mt-3 w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-800 focus:border-indigo-500 focus:outline-hidden"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              {parseMeta?.notes || 'Click Parse Message to extract structured absences.'}
            </span>
            <button
              type="button"
              onClick={handleParseClick}
              disabled={parsing || !messageText.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              <Wand2 className="h-4 w-4" />
              {parsing ? 'Parsing...' : 'Parse Morning Message'}
            </button>
          </div>
        </div>

        {/* Manual Absence Toggle */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <h3 className="text-base font-bold text-slate-900">Manual Absence Toggle</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Quickly add or adjust teacher absences directly.
          </p>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600">Teacher</label>
              <select
                value={
                  teachers.some((t) => t.id === manualTeacherId)
                    ? manualTeacherId
                    : teachers[0]?.id || ''
                }
                onChange={(e) => setManualTeacherId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-800"
              >
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Day</label>
              <select
                value={manualDay}
                onChange={(e) => setManualDay(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-800"
              >
                {config.days.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600">Periods</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setManualPeriods(allPeriods)}
                  className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                >
                  Full Day
                </button>
                <button
                  type="button"
                  onClick={() => setManualPeriods(allPeriods.slice(0, splitIdx))}
                  className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                >
                  First Half
                </button>
                <button
                  type="button"
                  onClick={() => setManualPeriods(allPeriods.slice(splitIdx))}
                  className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                >
                  Second Half
                </button>
              </div>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {allPeriods.map((p) => {
                const selected = manualPeriods.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => handleToggleManualPeriod(p)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                      selected
                        ? 'bg-rose-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    P{p}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <input
              type="text"
              value={manualReason}
              onChange={(e) => setManualReason(e.target.value)}
              placeholder="Reason (optional)"
              className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800"
            />
            <button
              type="button"
              onClick={handleAddManualAbsence}
              className="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-900"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Absence
            </button>
          </div>
        </div>
      </div>

      {/* Active Absences Queue + Run Substitution Engine */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Active Morning Absences ({absences.length})
            </h3>
            <p className="text-xs text-slate-500">
              Review parsed or manual absences, then run fairness-ranked substitute matching and 40-min handover generation.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {absences.length > 0 && (
              <button
                type="button"
                onClick={() => onUpdateAbsences([])}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Clear All
              </button>
            )}
            <button
              type="button"
              onClick={onPlanSubstitutions}
              disabled={planning || absences.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
            >
              <UserCheck className="h-4 w-4" />
              {planning ? 'Ranking & Building Handovers...' : 'Plan Substitutions & Handovers'}
            </button>
          </div>
        </div>

        {absences.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2.5">
            {absences.map((ab, idx) => {
              const teacher = teachers.find((t) => t.id === ab.teacher_id);
              return (
                <div
                  key={`${ab.teacher_id}_${ab.day}_${idx}`}
                  className="inline-flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs"
                >
                  <div>
                    <span className="font-bold text-rose-900">
                      {teacher?.name || ab.teacher_id}
                    </span>{' '}
                    <span className="font-semibold text-rose-700">
                      • {ab.day} (P{ab.periods.join(', P')})
                    </span>
                    {ab.reason && <span className="ml-1.5 text-rose-600">— {ab.reason}</span>}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveAbsence(idx)}
                    className="rounded p-0.5 text-rose-500 hover:bg-rose-100 hover:text-rose-800"
                    title="Remove absence"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-3 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-500">
            No absences queued yet. Parse a morning message above or add one manually.
          </div>
        )}
      </div>

      {/* Substitution Assignment Cards */}
      {subPlan && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Fairness-Ranked Substitution Plan ({subPlan.assignments.length} periods covered)
              </h3>
              <p className="text-xs text-slate-500">
                Transparent scoring prevents junior-teacher burnout. Swap to any runner-up in 1 click.
              </p>
            </div>
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              Handover Source: {subPlan.source === 'adaption' ? 'Adaption file_search' : 'Curriculum Seed + Engine'}
            </span>
          </div>

          {subPlan.uncovered_slots?.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <div className="font-bold">
                {subPlan.uncovered_slots.length} slot(s) could not be covered within daily load limits:
              </div>
              <ul className="mt-1 list-disc pl-5">
                {subPlan.uncovered_slots.map((u, idx) => (
                  <li key={idx}>
                    {u.day} P{u.period} — {u.class_name} ({u.subject}, {u.absent_teacher_name}): {u.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {subPlan.assignments.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              The absent teacher(s) had no scheduled classes during the selected periods.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {subPlan.assignments.map((assignment, idx) => {
                const cardKey = `${assignment.day}_${assignment.period}_${assignment.class_id}`;
                const copied = copiedCardKey === cardKey;
                return (
                  <div
                    key={cardKey}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 text-xs font-bold text-white">
                              {assignment.day} • P{assignment.period}
                            </span>
                            <span className="rounded-lg bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                              {assignment.class_name}
                            </span>
                            <span className="text-sm font-bold text-slate-900">
                              {assignment.subject}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            Chapter: <span className="font-medium text-slate-700">{assignment.chapter || 'Core Revision'}</span> •
                            Absent: <span className="font-medium text-rose-700">{assignment.absent_teacher_name}</span>
                          </p>
                        </div>

                        <div className="rounded-xl bg-emerald-50 px-3 py-1.5 text-right">
                          <div className="text-[10px] font-bold text-emerald-700 uppercase">
                            Match Score
                          </div>
                          <div className="text-base font-extrabold text-emerald-800">
                            {assignment.match_score}
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                        <div className="text-[11px] font-semibold text-emerald-700 uppercase">
                          Assigned Substitute
                        </div>
                        <div className="mt-0.5 text-base font-bold text-slate-900">
                          {assignment.substitute_teacher_name}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {assignment.selection_reasons.map((reason, rIdx) => (
                            <span
                              key={rIdx}
                              className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-700 shadow-2xs"
                            >
                              {reason}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Runner-up alternatives */}
                      {assignment.alternatives?.length > 0 && (
                        <div className="mt-3">
                          <div className="text-[11px] font-semibold text-slate-500 uppercase">
                            Runner-Up Alternatives (1-Click Swap)
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-2">
                            {assignment.alternatives.map((alt) => (
                              <button
                                key={alt.teacher_id}
                                type="button"
                                onClick={() => onSwapSubstitute(idx, alt)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-800"
                                title={alt.reasons.join(' • ')}
                              >
                                <ArrowRightLeft className="h-3 w-3" />
                                {alt.teacher_name} ({alt.score})
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Handover & WhatsApp Actions */}
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => setSelectedHandoverAssignment(assignment)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-indigo-700"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        View 40-Min Handover Card
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyWhatsapp(cardKey, assignment.handover.whatsapp_message)
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                      >
                        {copied ? <Check className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
                        {copied ? 'Copied!' : 'Copy WhatsApp'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <HandoverModal
        assignment={selectedHandoverAssignment}
        onClose={() => setSelectedHandoverAssignment(null)}
      />
    </div>
  );
}
