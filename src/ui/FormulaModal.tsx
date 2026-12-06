import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { Messages } from '../i18n/messages';

interface FormulaModalProps {
  isOpen: boolean;
  onClose: () => void;
  messages: Messages;
}

export function FormulaModal({ isOpen, onClose, messages }: FormulaModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const t = messages.formulaModal;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="formula-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-[8px] border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
          <div>
            <h2 id="formula-modal-title" className="text-base font-bold text-[#0F172A]">
              {t.title}
            </h2>
            <p className="mt-1 text-xs text-[#475569]">{t.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[6px] border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs leading-relaxed text-[#475569]">
          <div>
            <h3 className="text-xs font-semibold text-[#0F172A]">{t.geometryHeading}</h3>
            <p className="mt-1">{t.geometryBody}</p>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#0F172A]">{t.shellInfillHeading}</h3>
            <pre className="mt-1.5 overflow-x-auto rounded-[6px] border border-[#E2E8F0] bg-[#F8F9FA] p-2.5 text-[11px] text-[#0F172A] font-mono-num">
              {t.shellInfillFormula}
            </pre>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#0F172A]">{t.supportHeading}</h3>
            <pre className="mt-1.5 overflow-x-auto rounded-[6px] border border-[#E2E8F0] bg-[#F8F9FA] p-2.5 text-[11px] text-[#0F172A] font-mono-num">
              {t.supportFormula}
            </pre>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#0F172A]">{t.timeCostHeading}</h3>
            <pre className="mt-1.5 overflow-x-auto rounded-[6px] border border-[#E2E8F0] bg-[#F8F9FA] p-2.5 text-[11px] text-[#0F172A] font-mono-num">
              {t.timeCostFormula}
            </pre>
          </div>

          <div className="rounded-[6px] border border-[#F59E0B]/40 bg-[#FFFBEB] p-3 text-[#92400E]">
            <h3 className="text-xs font-semibold">{t.disclaimerHeading}</h3>
            <p className="mt-1">{t.disclaimerBody}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
