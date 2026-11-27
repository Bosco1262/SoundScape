import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { twMerge } from 'tailwind-merge';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg' | 'icon';
}

export const Button = forwardRef<HTMLButtonElement, Props>(function Button({ className, variant = 'primary', size = 'md', type = 'button', ...props }, ref) {
  const variants = {
    primary: 'bg-violet text-white shadow-[0_8px_28px_rgba(139,92,246,.28)] hover:bg-[#9D71F8] active:scale-[.98]',
    secondary: 'border border-white/10 bg-white/[.07] text-[#F7F8FC] hover:bg-white/[.12]',
    ghost: 'text-[#AAB4C8] hover:bg-white/[.07] hover:text-white',
    danger: 'border border-[#FB7185]/25 bg-[#FB7185]/10 text-[#FDA4AF] hover:bg-[#FB7185]/20'
  };
  const sizes = { sm: 'h-8 px-3 text-xs', md: 'h-10 px-4 text-sm', lg: 'h-12 px-5 text-sm', icon: 'h-10 w-10 p-0' };
  return <button ref={ref} type={type} className={twMerge('inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl font-semibold transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan disabled:cursor-not-allowed disabled:opacity-45', variants[variant], sizes[size], className)} {...props} />;
});
