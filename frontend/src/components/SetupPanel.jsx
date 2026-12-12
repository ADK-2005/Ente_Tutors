import { Fragment, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  Cpu,
  GraduationCap,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';

export default function SetupPanel({
  schoolName,
  config,
  teachers,
  classes,
  loadingSample,
  generating,
  error,
  onLoadSample,
  onUpdateConfig,
  onUpdateTeachers,
  onUpdateClasses,
  onGenerateTimetable,
}) {
  const [expandedBlockedTeacherId, setExpandedBlockedTeacherId] = useState(null);

  const handleTeacherField = (id, field, value) => {
    onUpdateTeachers(
      teachers.map((t) => (t.id === id ? { ...t, [field]: value } : t)),
    );
  };

  const handleToggleBlockedSlot = (teacherId, day, period) => {
    onUpdateTeachers(
      teachers.map((t) => {
        if (t.id !== teacherId) return t;
        const exists = t.blocked_slots.some((b) => b.day === day && b.period === period);
        const nextBlocked = exists
          ? t.blocked_slots.filter((b) => !(b.day === day && b.period === period))
          : [...t.blocked_slots, { day, period }];
        return { ...t, blocked_slots: nextBlocked };
      }),
    );
  };

  const handleAddTeacher = () => {
    const newId = `t_${Date.now()}`;
    onUpdateTeachers([
      ...teachers,
      {
        id: newId,
        name: 'New Teacher',
        subjects: ['Mathematics'],
        max_periods_per_day: 5,
        blocked_slots: [],
        weekly_sub_count: 0,
      },
    ]);
  };

  const handleRemoveTeacher = (id) => {
    onUpdateTeachers(teachers.filter((t) => t.id !== id));
    onUpdateClasses(
      classes.map((cls) => ({
        ...cls,
        requirements: cls.requirements.map((req) =>
          req.teacher_id === id ? { ...req, teacher_id: null } : req,
        ),
      })),
    );
  };

  const handleClassField = (classId, field, value) => {
    onUpdateClasses(
      classes.map((c) => (c.id === classId ? { ...c, [field]: value } : c)),
    );
  };

  const handleRequirementField = (classId, reqIndex, field, value) => {
    onUpdateClasses(
      classes.map((c) => {
        if (c.id !== classId) return c;
        const nextReqs = c.requirements.map((r, idx) =>
          idx === reqIndex ? { ...r, [field]: value } : r,
        );
        return { ...c, requirements: nextReqs };
      }),
    );
  };

  const handleAddRequirement = (classId) => {
    onUpdateClasses(
      classes.map((c) => {
        if (c.id !== classId) return c;
        return {
          ...c,
          requirements: [
            ...c.requirements,
            {
              subject: 'Mathematics',
              teacher_id: null,
              periods_per_week: 4,
              current_chapter: 'Core Concepts',
            },
          ],
        };
      }),
    );
  };

  const handleRemoveRequirement = (classId, reqIndex) => {
    onUpdateClasses(
      classes.map((c) => {
        if (c.id !== classId) return c;
        return {
          ...c,
          requirements: c.requirements.filter((_, idx) => idx !== reqIndex),
        };
      }),
    );
  };

  const handleAddClass = () => {
    const newId = `c_${Date.now()}`;
    onUpdateClasses([
      ...classes,
      {
        id: newId,
        name: `Grade ${classes.length + 9}A`,
        grade: '9',
        requirements: [
          {
            subject: 'Mathematics',
            teacher_id: teachers[0]?.id || null,
            periods_per_week: 5,
            current_chapter: 'Introduction',
          },
        ],
      },
    ]);
  };

  const handleRemoveClass = (classId) => {
    onUpdateClasses(classes.filter((c) => c.id !== classId));
  };

  const totalWeeklyDemand = classes.reduce(
    (sum, c) => sum + c.requirements.reduce((rSum, r) => rSum + Number(r.periods_per_week || 0), 0),
    0,
  );

  return (
    <div className="space-y-6">
      {/* Hero / Quick Action Bar */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-600 via-indigo-700 to-slate-800 p-6 text-white shadow-lg md:flex-row md:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-indigo-100">
            <GraduationCap className="h-3.5 w-3.5" />
            {schoolName || 'School Setup & Demo Workspace'}
          </div>
          <h2 className="mt-2 text-2xl font-bold tracking-tight">
            Configure Faculty, Quotas & Blocked Slots
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-indigo-100">
            Load the realistic 8-teacher, 4-section Indian school preset in one click, customize constraints, and let Google OR-Tools CP-SAT build a 100% clash-free weekly timetable.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onLoadSample}
            disabled={loadingSample}
            className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/20 disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4 text-amber-300" />
            {loadingSample ? 'Loading Demo...' : 'Load Sample School'}
          </button>
          <button
            type="button"
            onClick={onGenerateTimetable}
            disabled={generating || teachers.length === 0 || classes.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-emerald-400 disabled:opacity-60"
          >
            <Cpu className="h-4 w-4" />
            {generating ? 'Solving CP-SAT...' : 'Generate Master Timetable'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      {/* Summary Cards + Calendar Config */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">Teachers</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{teachers.length}</div>
          <div className="mt-0.5 text-xs text-slate-500">Faculty configured</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">Class Sections</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{classes.length}</div>
          <div className="mt-0.5 text-xs text-slate-500">{totalWeeklyDemand} total periods/week</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <label className="block text-xs font-semibold text-slate-500 uppercase">
            Periods Per Day
          </label>
          <input
            type="number"
            min={1}
            max={10}
            value={config.periods_per_day}
            onChange={(e) =>
              onUpdateConfig({
                ...config,
                periods_per_day: Math.max(1, Math.min(10, Number(e.target.value) || 1)),
              })
            }
            className="mt-1.5 w-24 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-hidden"
          />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <label className="block text-xs font-semibold text-slate-500 uppercase">
            School Days
          </label>
          <input
            type="text"
            value={config.days.join(', ')}
            onChange={(e) =>
              onUpdateConfig({
                ...config,
                days: e.target.value
                  .split(',')
                  .map((d) => d.trim())
                  .filter(Boolean),
              })
            }
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-hidden"
          />
        </div>
      </div>

      {/* Teachers Table */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-indigo-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">Faculty Directory & Constraints</h3>
              <p className="text-xs text-slate-500">
                Edit subjects, daily load caps, prior weekly substitutions, and blocked slots.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAddTeacher}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Teacher
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Subjects (comma-separated)</th>
                <th className="px-4 py-3 w-28">Max / Day</th>
                <th className="px-4 py-3 w-28">Weekly Subs</th>
                <th className="px-4 py-3">Blocked Slots</th>
                <th className="px-4 py-3 w-16 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {teachers.map((teacher) => {
                const isExpanded = expandedBlockedTeacherId === teacher.id;
                return (
                  <Fragment key={teacher.id}>
                    <tr className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5">
                        <input
                          type="text"
                          value={teacher.name}
                          onChange={(e) => handleTeacherField(teacher.id, 'name', e.target.value)}
                          className="w-full min-w-[140px] rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-hidden"
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <input
                          type="text"
                          value={teacher.subjects.join(', ')}
                          onChange={(e) =>
                            handleTeacherField(
                              teacher.id,
                              'subjects',
                              e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            )
                          }
                          className="w-full min-w-[200px] rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-700 focus:border-indigo-500 focus:outline-hidden"
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <input
                          type="number"
                          min={1}
                          max={config.periods_per_day}
                          value={teacher.max_periods_per_day}
                          onChange={(e) =>
                            handleTeacherField(
                              teacher.id,
                              'max_periods_per_day',
                              Math.max(1, Number(e.target.value) || 1),
                            )
                          }
                          className="w-20 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-hidden"
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <input
                          type="number"
                          min={0}
                          max={20}
                          value={teacher.weekly_sub_count}
                          onChange={(e) =>
                            handleTeacherField(
                              teacher.id,
                              'weekly_sub_count',
                              Math.max(0, Number(e.target.value) || 0),
                            )
                          }
                          className="w-20 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-hidden"
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedBlockedTeacherId(isExpanded ? null : teacher.id)
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                        >
                          <CalendarClock className="h-3.5 w-3.5 text-indigo-600" />
                          {teacher.blocked_slots.length === 0
                            ? 'None (Edit)'
                            : teacher.blocked_slots.map((b) => `${b.day} P${b.period}`).join(', ')}
                        </button>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveTeacher(teacher.id)}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          title="Remove teacher"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr key={`${teacher.id}_blocked`} className="bg-indigo-50/40">
                        <td colSpan={6} className="px-6 py-3">
                          <div className="text-xs font-semibold text-slate-700">
                            Click slots to mark {teacher.name} unavailable:
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {config.days.map((day) => (
                              <div
                                key={day}
                                className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                              >
                                <span className="mr-1 text-xs font-bold text-slate-600">{day}</span>
                                {Array.from({ length: config.periods_per_day }, (_, i) => i + 1).map(
                                  (p) => {
                                    const active = teacher.blocked_slots.some(
                                      (b) => b.day === day && b.period === p,
                                    );
                                    return (
                                      <button
                                        key={p}
                                        type="button"
                                        onClick={() => handleToggleBlockedSlot(teacher.id, day, p)}
                                        className={`h-6 w-6 rounded text-xs font-semibold transition ${
                                          active
                                            ? 'bg-rose-600 text-white'
                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                        }`}
                                      >
                                        {p}
                                      </button>
                                    );
                                  },
                                )}
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Class Sections & Subject Quotas */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-indigo-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Class Sections, Subject Quotas & Active Chapters
              </h3>
              <p className="text-xs text-slate-500">
                Active chapters feed directly into the 40-minute Zero-Prep Handover Card when a teacher is absent.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAddClass}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Class Section
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {classes.map((cls) => {
            const classTotal = cls.requirements.reduce(
              (acc, r) => acc + Number(r.periods_per_week || 0),
              0,
            );
            const maxSlots = config.days.length * config.periods_per_day;
            return (
              <div
                key={cls.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={cls.name}
                      onChange={(e) => handleClassField(cls.id, 'name', e.target.value)}
                      className="w-36 rounded-lg border border-slate-200 px-2.5 py-1 text-sm font-bold text-slate-900 focus:border-indigo-500 focus:outline-hidden"
                    />
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        classTotal > maxSlots
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-indigo-50 text-indigo-700'
                      }`}
                    >
                      {classTotal} / {maxSlots} slots
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleAddRequirement(cls.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                    >
                      <Plus className="h-3 w-3" />
                      Subject
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveClass(cls.id)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Remove class"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 space-y-2">
                  {cls.requirements.map((req, idx) => (
                    <div
                      key={`${cls.id}_req_${idx}`}
                      className="grid grid-cols-12 items-center gap-2 rounded-xl bg-slate-50 p-2"
                    >
                      <input
                        type="text"
                        value={req.subject}
                        onChange={(e) =>
                          handleRequirementField(cls.id, idx, 'subject', e.target.value)
                        }
                        placeholder="Subject"
                        className="col-span-3 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-900"
                      />
                      <select
                        value={req.teacher_id || ''}
                        onChange={(e) =>
                          handleRequirementField(
                            cls.id,
                            idx,
                            'teacher_id',
                            e.target.value || null,
                          )
                        }
                        className="col-span-3 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
                      >
                        <option value="">Auto-assign</option>
                        {teachers.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={req.periods_per_week}
                        onChange={(e) =>
                          handleRequirementField(
                            cls.id,
                            idx,
                            'periods_per_week',
                            Math.max(1, Number(e.target.value) || 1),
                          )
                        }
                        title="Periods per week"
                        className="col-span-2 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-900"
                      />
                      <input
                        type="text"
                        value={req.current_chapter}
                        onChange={(e) =>
                          handleRequirementField(cls.id, idx, 'current_chapter', e.target.value)
                        }
                        placeholder="Current chapter"
                        className="col-span-3 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveRequirement(cls.id, idx)}
                        className="col-span-1 flex justify-center rounded p-1 text-slate-400 hover:text-rose-600"
                        title="Remove subject"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
