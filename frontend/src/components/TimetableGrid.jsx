import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Printer,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';

const SUBJECT_COLORS = {
  mathematics: 'border-indigo-200 bg-indigo-50 text-indigo-900',
  physics: 'border-sky-200 bg-sky-50 text-sky-900',
  chemistry: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  english: 'border-amber-200 bg-amber-50 text-amber-900',
  'social science': 'border-rose-200 bg-rose-50 text-rose-900',
  'computer science': 'border-violet-200 bg-violet-50 text-violet-900',
};

function getSubjectStyle(subject) {
  return (
    SUBJECT_COLORS[(subject || '').toLowerCase()] ||
    'border-slate-200 bg-slate-50 text-slate-900'
  );
}

export default function TimetableGrid({
  config,
  teachers,
  classes,
  timetableResult,
  onGoToSubstitutions,
  onRegenerate,
  generating,
}) {
  const [viewMode, setViewMode] = useState('class');
  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id || '');
  const [selectedTeacherId, setSelectedTeacherId] = useState(teachers[0]?.id || '');

  const activeClassId = classes.some((c) => c.id === selectedClassId)
    ? selectedClassId
    : classes[0]?.id || '';
  const activeTeacherId = teachers.some((t) => t.id === selectedTeacherId)
    ? selectedTeacherId
    : teachers[0]?.id || '';

  const slots = timetableResult?.slots || [];
  const workloads = timetableResult?.workloads || [];

  const slotLookup = useMemo(() => {
    const map = new Map();
    for (const s of slots) {
      if (viewMode === 'class' && s.class_id === activeClassId) {
        map.set(`${s.day}_${s.period}`, s);
      } else if (viewMode === 'teacher' && s.teacher_id === activeTeacherId) {
        map.set(`${s.day}_${s.period}`, s);
      }
    }
    return map;
  }, [slots, viewMode, activeClassId, activeTeacherId]);

  const activeTeacherObj = teachers.find((t) => t.id === activeTeacherId);
  const blockedSet = useMemo(() => {
    if (viewMode !== 'teacher' || !activeTeacherObj) return new Set();
    return new Set(activeTeacherObj.blocked_slots.map((b) => `${b.day}_${b.period}`));
  }, [viewMode, activeTeacherObj]);

  if (!timetableResult) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
        <Cpu className="mx-auto h-10 w-10 text-indigo-500" />
        <h3 className="mt-3 text-lg font-bold text-slate-900">No Master Timetable Generated Yet</h3>
        <p className="mt-1 text-sm text-slate-500">
          Head to Setup & Demo to load the sample school and click Generate Master Timetable.
        </p>
        <button
          type="button"
          onClick={onRegenerate}
          disabled={generating || teachers.length === 0 || classes.length === 0}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          <Cpu className="h-4 w-4" />
          {generating ? 'Solving...' : 'Generate Now'}
        </button>
      </div>
    );
  }

  const periods = Array.from({ length: config.periods_per_day }, (_, i) => i + 1);
  const activeTitle =
    viewMode === 'class'
      ? classes.find((c) => c.id === activeClassId)?.name || 'Class Schedule'
      : `${activeTeacherObj?.name || 'Teacher'} — Personal Schedule`;

  return (
    <div className="space-y-6">
      {/* Solver Stats + Controls */}
      <div className="no-print flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
            <ShieldCheck className="h-4 w-4" />
            {timetableResult.conflicts_count} Conflicts • {timetableResult.status}
          </span>
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            OR-Tools CP-SAT: {timetableResult.solve_time_ms} ms
          </span>
          <span className="text-xs text-slate-500">
            {slots.length} scheduled periods across {classes.length} sections
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode('class')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'class'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Class-Wise
            </button>
            <button
              type="button"
              onClick={() => setViewMode('teacher')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'teacher'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <User className="h-3.5 w-3.5" />
              Teacher-Wise
            </button>
          </div>

          {viewMode === 'class' ? (
            <select
              value={activeClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-800"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          ) : (
            <select
              value={activeTeacherId}
              onChange={(e) => setSelectedTeacherId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-800"
            >
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </button>

          <button
            type="button"
            onClick={onGoToSubstitutions}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
          >
            Open 7:45 AM Substitution Desk →
          </button>
        </div>
      </div>

      {/* Main Timetable Grid */}
      <div className="print-container overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 bg-slate-50/70 px-6 py-3.5">
          <h3 className="text-base font-bold text-slate-900">{activeTitle}</h3>
          <p className="text-xs text-slate-500">
            Zero teacher double-bookings • Blocked slots & daily caps strictly enforced
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase">
                <th className="w-24 border-r border-slate-200 px-4 py-3">Period</th>
                {config.days.map((day) => (
                  <th key={day} className="min-w-[140px] border-r border-slate-200 px-3 py-3 last:border-r-0">
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {periods.map((period) => (
                <tr key={period}>
                  <td className="border-r border-slate-200 bg-slate-50/60 px-4 py-3 text-xs font-bold text-slate-700">
                    Period {period}
                  </td>
                  {config.days.map((day) => {
                    const key = `${day}_${period}`;
                    const slot = slotLookup.get(key);
                    const isBlocked = blockedSet.has(key);

                    return (
                      <td
                        key={key}
                        className="border-r border-slate-200 p-2 align-top last:border-r-0"
                      >
                        {slot ? (
                          <div
                            title={slot.current_chapter ? `Chapter: ${slot.current_chapter}` : ''}
                            className={`rounded-xl border p-2.5 ${getSubjectStyle(slot.subject)}`}
                          >
                            <div className="text-xs font-bold leading-snug">{slot.subject}</div>
                            <div className="mt-0.5 text-[11px] font-medium opacity-85">
                              {viewMode === 'class' ? slot.teacher_name : slot.class_name}
                            </div>
                            {slot.current_chapter && (
                              <div className="mt-1 truncate text-[10px] opacity-70">
                                {slot.current_chapter}
                              </div>
                            )}
                          </div>
                        ) : isBlocked ? (
                          <div className="rounded-xl border border-dashed border-rose-200 bg-rose-50/60 p-2.5 text-center text-[11px] font-semibold text-rose-600">
                            Blocked Slot
                          </div>
                        ) : (
                          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/40 p-2.5 text-center text-[11px] text-slate-400">
                            Free Period
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Workload & Burnout Summary Table */}
      <div className="print-container overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-6 py-4">
          <h3 className="text-base font-bold text-slate-900">
            Teacher Workload & Burnout Summary
          </h3>
          <p className="text-xs text-slate-500">
            Weekly period load, daily distribution, and longest consecutive teaching streak.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Teacher</th>
                <th className="px-4 py-3">Total / Week</th>
                {config.days.map((day) => (
                  <th key={day} className="px-3 py-3 text-center">
                    {day}
                  </th>
                ))}
                <th className="px-4 py-3">Max Consecutive</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {workloads.map((wl) => {
                const burnoutRisk = wl.max_consecutive >= 3;
                return (
                  <tr key={wl.teacher_id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900">{wl.teacher_name}</td>
                    <td className="px-4 py-3 font-bold text-indigo-700">{wl.total_periods}</td>
                    {config.days.map((day) => (
                      <td key={day} className="px-3 py-3 text-center text-slate-700">
                        {wl.daily_breakdown[day] ?? 0}
                      </td>
                    ))}
                    <td className="px-4 py-3">
                      {burnoutRisk ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          {wl.max_consecutive} in a row
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {wl.max_consecutive} max streak
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
