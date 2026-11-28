import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary: 'bg-blush-600 text-white hover:bg-blush-700 shadow-soft',
  secondary: 'bg-white text-ink border border-gray-300 hover:border-gray-400 hover:bg-gray-50',
  ghost: 'text-ink hover:bg-gray-100',
  danger: 'bg-red-700 text-white hover:bg-red-800',
  success: 'bg-leaf-600 text-white hover:bg-leaf-700',
};

const SIZES = {
  sm: 'h-11 lg:h-9 px-3 text-sm gap-1.5',
  md: 'h-11 px-4 text-sm gap-2',
  lg: 'h-12 px-6 text-base gap-2',
  icon: 'h-11 w-11 justify-center',
};

const buttonClasses = ({ variant = 'primary', size = 'md', block = false, className = '' } = {}) =>
  `inline-flex items-center justify-center rounded-control font-semibold transition-colors duration-150
   disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]} ${SIZES[size]} ${block ? 'w-full' : ''} ${className}`;

/**
 * Button with variants (primary / secondary / ghost / danger / success) and a
 * loading state that disables the button and shows a spinner (prevents double submits).
 * Pass `to` to render a router Link styled as a button.
 */
const Button = forwardRef(function Button(
  { variant, size, block, loading = false, disabled, className, children, to, type = 'button', ...props },
  ref
) {
  const classes = buttonClasses({ variant, size, block, className });
  if (to) {
    return <Link ref={ref} to={to} className={classes} {...props}>{children}</Link>;
  }
  return (
    <button ref={ref} type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
});

export default Button;
