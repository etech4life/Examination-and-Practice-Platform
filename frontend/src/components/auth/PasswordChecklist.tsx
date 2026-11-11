import { Check } from 'lucide-react';
import { evaluatePassword } from '@/utils/passwordValidation';

interface PasswordChecklistProps {
  password: string;
}

export default function PasswordChecklist({ password }: PasswordChecklistProps) {
  const { label, textColor, bars, checks } = evaluatePassword(password);

  const rules = [
    { ok: checks.hasMinLength, text: '6+ characters', spanFull: false },
    { ok: checks.hasNumber, text: 'Number (0-9)', spanFull: false },
    { ok: checks.hasUppercase, text: 'Uppercase (A-Z)', spanFull: false },
    { ok: checks.hasLowercase, text: 'Lowercase (a-z)', spanFull: false },
    { ok: checks.hasSpecial, text: 'Special symbol (@, #, $, !)', spanFull: true },
  ];

  return (
    <div className="space-y-1 pt-0.5">
      <div className="flex items-center justify-between text-xs lg:text-[11px]">
        <span className="text-black/70">Password Strength:</span>
        <span className={`font-bold transition-colors ${textColor}`}>{label}</span>
      </div>

      <div className="grid grid-cols-3 gap-1.5 h-1 w-full">
        <div className={`h-full rounded-full transition-all duration-300 ${bars[0]}`} />
        <div className={`h-full rounded-full transition-all duration-300 ${bars[1]}`} />
        <div className={`h-full rounded-full transition-all duration-300 ${bars[2]}`} />
      </div>

      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] lg:text-[10px] text-black/60 pt-0.5">
        {rules.map((rule) => (
          <span
            key={rule.text}
            className={`${rule.spanFull ? 'col-span-2 ' : ''}inline-flex items-center gap-1 transition-colors ${
              rule.ok ? 'text-green-600 font-bold' : 'text-slate-500'
            }`}
          >
            {rule.ok ? (
              <Check className="w-2.5 h-2.5 text-green-600 shrink-0" />
            ) : (
              <span className="inline-block w-2.5 text-center shrink-0">•</span>
            )}
            {rule.text}
          </span>
        ))}
      </div>
    </div>
  );
}
