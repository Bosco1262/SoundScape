import type { HTMLAttributes, ReactNode } from 'react';
import { twMerge } from 'tailwind-merge';

export function Panel({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={twMerge('rounded-2xl border border-white/[.09] bg-[#101827]/85 shadow-[0_20px_70px_rgba(0,0,0,.32)] backdrop-blur-2xl', className)} {...props} />;
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'cyan' | 'lime' | 'violet' | 'rose' }) {
  const tones = {
    neutral: 'border-white/10 bg-white/[.06] text-[#AAB4C8]',
    cyan: 'border-cyan/20 bg-cyan/10 text-[#67E8F9]',
    lime: 'border-lime/20 bg-lime/10 text-lime',
    violet: 'border-violet/25 bg-violet/10 text-[#C4B5FD]',
    rose: 'border-[#FB7185]/20 bg-[#FB7185]/10 text-[#FDA4AF]'
  };
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium ${tones[tone]}`}>{children}</span>;
}

export function Waveform({ active = false, bars = 18 }: { active?: boolean; bars?: number }) {
  return <span className="flex h-5 items-center gap-[2px]" aria-hidden="true">
    {Array.from({ length: bars }, (_, index) => <span key={index} className={`w-[2px] rounded-full ${active ? 'animate-pulse-soft bg-cyan' : 'bg-[#8793A8]'}`} style={{ height: `${5 + ((index * 7) % 15)}px`, animationDelay: `${index * 70}ms` }} />)}
  </span>;
}
