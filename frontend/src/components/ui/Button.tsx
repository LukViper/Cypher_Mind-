import { ButtonHTMLAttributes, ReactNode } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  children: ReactNode;
}

const styles: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary: 'bg-accent-violet text-white hover:bg-accent-blue',
  secondary: 'border border-white/20 bg-charcoal-800 text-white hover:bg-charcoal-700',
  ghost: 'text-mist-50 hover:bg-charcoal-800',
  danger: 'bg-red-700 text-white hover:bg-red-800',
};

export default function Button({ variant = 'primary', className = '', children, ...props }: ButtonProps) {
  return (
    <button
      type={props.type ?? 'button'}
      className={`inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
