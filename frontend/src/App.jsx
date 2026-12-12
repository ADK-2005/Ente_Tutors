import { useEffect, useState } from 'react';
import {
  Activity,
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  Settings2,
  Sparkles,
} from 'lucide-react';
import {
  fetchSampleSchool,
  generateTimetable,
  parseLeaveRules,
  pingHealth,
  planSubstitutions,
} from './api/client.js';
import SetupPanel from './components/SetupPanel.jsx';
import SubstitutionDesk from './components/SubstitutionDesk.jsx';
import TimetableGrid from './components/TimetableGrid.jsx';

const STORAGE_KEY = 'ente_tutors_state_v1';

const DEFAULT_CONFIG = {
  days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  periods_per_day: 7,
};

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // Ignore storage read failures
  }
  return null;
}

export default function App() {
  const saved = loadInitialState();

  const [activeTab, setActiveTab] = useState(saved?.activeTab || 'setup');
  const [schoolName, setSchoolName] = useState(saved?.schoolName || 'Ente Tutors Workspace');
  const [config, setConfig] = useState(saved?.config || DEFAULT_CONFIG);
  const [teachers, setTeachers] = useState(saved?.teachers || []);
  const [classes, setClasses] = useState(saved?.classes || []);
  const [sampleMessages, setSampleMessages] = useState(saved?.sampleMessages || []);
  const [timetableResult, setTimetableResult] = useState(saved?.timetableResult || null);
  const [absences, setAbsences] = useState(saved?.absences || []);
  const [subPlan, setSubPlan] = useState(saved?.subPlan || null);

  const [healthState, setHealthState] = useState({
    status: 'waking',
    adaptionConfigured: false,
    model: '',
  });

  const [loadingSample, setLoadingSample] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [error, setError] = useState('');

  // Persist workspace state locally
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          activeTab,
          schoolName,
          config,
          teachers,
          classes,
          sampleMessages,
          timetableResult,
          absences,
          subPlan,
        }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    activeTab,
    schoolName,
    config,
    teachers,
    classes,
    sampleMessages,
    timetableResult,
    absences,
    subPlan,
  ]);

  // Silent Render cold-start wake-up ping on mount
  useEffect(() => {
    let cancelled = false;
    async function wake() {
      try {
        const res = await pingHealth({ retries: 5 });
        if (!cancelled) {
          setHealthState({
            status: 'ready',
            adaptionConfigured: Boolean(res.adaption_configured),
            model: res.model || '',
          });
        }
      } catch {
        if (!cancelled) {
          setHealthState({
            status: 'offline',
            adaptionConfigured: false,
            model: '',
          });
        }
      }
    }
    wake();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLoadSample = async () => {
    setError('');
    setLoadingSample(true);
    try {
      const data = await fetchSampleSchool();
      setSchoolName(data.school_name);
      setConfig(data.config);
      setTeachers(data.teachers);
      setClasses(data.classes);
      setSampleMessages(data.sample_messages || []);
      setTimetableResult(null);
      setAbsences([]);
      setSubPlan(null);
    } catch (err) {
      setError(`Could not load sample school: ${err.message}`);
    } finally {
      setLoadingSample(false);
    }
  };

  const handleGenerateTimetable = async () => {
    setError('');
    setGenerating(true);
    try {
      const result = await generateTimetable({ config, teachers, classes });
      setTimetableResult(result);
      if (result.assigned_classes?.length) {
        setClasses(result.assigned_classes);
      }
      setSubPlan(null);
      setActiveTab('timetable');
    } catch (err) {
      setError(`Timetable generation failed: ${err.message}`);
    } finally {
      setGenerating(false);
    }
  };

  const handleParseMessage = async (message, defaultDay) => {
    setError('');
    setParsing(true);
    try {
      const res = await parseLeaveRules({
        message,
        teachers,
        config,
        default_day: defaultDay || config.days[0] || 'Mon',
      });
      setAbsences(res.absences || []);
      return res;
    } catch (err) {
      setError(`Failed to parse morning message: ${err.message}`);
      return null;
    } finally {
      setParsing(false);
    }
  };

  const handlePlanSubstitutions = async () => {
    if (!timetableResult) return;
    setError('');
    setPlanning(true);
    try {
      const res = await planSubstitutions({
        config,
        teachers,
        timetable: timetableResult.slots,
        absences,
        generate_handovers: true,
      });
      setSubPlan(res);
    } catch (err) {
      setError(`Substitution planning failed: ${err.message}`);
    } finally {
      setPlanning(false);
    }
  };

  const handleSwapSubstitute = (assignmentIndex, newCandidate) => {
    if (!subPlan) return;
    const nextAssignments = subPlan.assignments.map((item, idx) => {
      if (idx !== assignmentIndex) return item;
      const previousAsCandidate = {
        teacher_id: item.substitute_teacher_id,
        teacher_name: item.substitute_teacher_name,
        score: item.match_score,
        reasons: item.selection_reasons,
      };
      const remainingAlts = item.alternatives.filter(
        (alt) => alt.teacher_id !== newCandidate.teacher_id,
      );
      const nextAlts = [previousAsCandidate, ...remainingAlts].slice(0, 2);

      const updatedWhatsapp =
        `Good morning ${newCandidate.teacher_name} ji,\n` +
        `Substitution Alert (${item.day}, Period ${item.period}):\n` +
        `- Class: ${item.class_name}\n` +
        `- Subject: ${item.subject} (covering for ${item.absent_teacher_name})\n` +
        `- Chapter: ${item.chapter || 'Core Revision'}\n` +
        `- 40-min Plan: ${item.handover.warm_up}\n` +
        `Thank you! - Academic Coordinator, Ente Tutors`;

      return {
        ...item,
        substitute_teacher_id: newCandidate.teacher_id,
        substitute_teacher_name: newCandidate.teacher_name,
        match_score: newCandidate.score,
        selection_reasons: newCandidate.reasons,
        alternatives: nextAlts,
        handover: {
          ...item.handover,
          whatsapp_message: updatedWhatsapp,
        },
      };
    });

    setSubPlan({
      ...subPlan,
      assignments: nextAssignments,
    });
  };

  const tabs = [
    { id: 'setup', label: '1. Setup & Demo', icon: Settings2 },
    { id: 'timetable', label: '2. Master Timetable', icon: CalendarDays },
    { id: 'substitutions', label: '3. Substitution Desk', icon: ClipboardCheck },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Navigation Bar */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                  Ente Tutors
                </h1>
                <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                  My Teachers
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Conflict-Free Timetables & 7:45 AM Substitution Desk
              </p>
            </div>
          </div>

          {/* Tabs */}
          <nav className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100 p-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Engine Status Pill */}
          <div className="flex items-center gap-2">
            {healthState.status === 'waking' && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                <Activity className="h-3.5 w-3.5 animate-pulse" />
                Waking up solver engine...
              </span>
            )}
            {healthState.status === 'ready' && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Engine Ready
              </span>
            )}
            {healthState.status === 'offline' && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-800">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                Backend Offline
              </span>
            )}

            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                healthState.adaptionConfigured
                  ? 'bg-indigo-100 text-indigo-800'
                  : 'bg-slate-100 text-slate-600'
              }`}
              title={
                healthState.adaptionConfigured
                  ? `Adaption active (${healthState.model})`
                  : 'Adaption API key not set — deterministic local fallback active'
              }
            >
              <Sparkles className="h-3 w-3" />
              {healthState.adaptionConfigured ? 'Adaption AI' : 'Fallback Mode'}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {activeTab === 'setup' && (
          <SetupPanel
            schoolName={schoolName}
            config={config}
            teachers={teachers}
            classes={classes}
            loadingSample={loadingSample}
            generating={generating}
            error={error}
            onLoadSample={handleLoadSample}
            onUpdateConfig={setConfig}
            onUpdateTeachers={setTeachers}
            onUpdateClasses={setClasses}
            onGenerateTimetable={handleGenerateTimetable}
          />
        )}

        {activeTab === 'timetable' && (
          <TimetableGrid
            config={config}
            teachers={teachers}
            classes={classes}
            timetableResult={timetableResult}
            generating={generating}
            onRegenerate={handleGenerateTimetable}
            onGoToSubstitutions={() => setActiveTab('substitutions')}
          />
        )}

        {activeTab === 'substitutions' && (
          <SubstitutionDesk
            config={config}
            teachers={teachers}
            timetableResult={timetableResult}
            sampleMessages={sampleMessages}
            absences={absences}
            subPlan={subPlan}
            parsing={parsing}
            planning={planning}
            error={error}
            onUpdateAbsences={setAbsences}
            onParseMessage={handleParseMessage}
            onPlanSubstitutions={handlePlanSubstitutions}
            onSwapSubstitute={handleSwapSubstitute}
          />
        )}
      </main>
    </div>
  );
}
