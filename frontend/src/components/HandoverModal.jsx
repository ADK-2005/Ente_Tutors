import { useState } from 'react';
import { BookOpen, Check, ClipboardCopy, Clock, MessageSquare, Sparkles, X } from 'lucide-react';

export default function HandoverModal({ assignment, onClose }) {
  const [copied, setCopied] = useState(false);

  if (!assignment) return null;

  const { handover } = assignment;

  const handleCopyWhatsapp = async () => {
    try {
      await navigator.clipboard.writeText(handover.whatsapp_message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-200 bg-indigo-50/70 px-6 py-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-indigo-700 uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              40-Minute Zero-Prep Handover Card
            </div>
            <h3 className="mt-1 text-lg font-bold text-slate-900">
              {assignment.class_name} • {assignment.subject} ({assignment.day} P{assignment.period})
            </h3>
            <p className="mt-0.5 text-sm text-slate-600">
              Chapter: <span className="font-medium text-slate-800">{assignment.chapter || 'Core Revision'}</span> •
              Covering for <span className="font-medium">{assignment.absent_teacher_name}</span> →{' '}
              <span className="font-semibold text-emerald-700">{assignment.substitute_teacher_name}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white hover:text-slate-800"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[72vh] space-y-4 overflow-y-auto p-6">
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-amber-800 uppercase">
              <Clock className="h-4 w-4" />
              1. Warm-Up (5 mins)
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-800">{handover.warm_up}</p>
          </div>

          <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-indigo-800 uppercase">
              <BookOpen className="h-4 w-4" />
              2. Core Activity (25 mins)
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-800">{handover.core_activity}</p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-emerald-800 uppercase">
              <Check className="h-4 w-4" />
              3. Exit Ticket / Wrap-Up (10 mins)
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-800">{handover.exit_ticket}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-slate-700 uppercase">
                <MessageSquare className="h-4 w-4 text-emerald-600" />
                Copy-Ready WhatsApp Staff Notification
              </div>
              <button
                type="button"
                onClick={handleCopyWhatsapp}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
                {copied ? 'Copied!' : 'Copy WhatsApp Message'}
              </button>
            </div>
            <pre className="mt-2.5 whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 font-sans text-xs leading-relaxed text-slate-700">
              {handover.whatsapp_message}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
