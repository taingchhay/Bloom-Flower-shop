import { forwardRef, useId } from 'react';

const controlClasses = (error) =>
  `block w-full rounded-control border bg-white px-3 py-2.5 text-base text-ink placeholder:text-gray-400
   focus:outline-none focus:ring-2 focus:ring-blush-600/40 focus:border-blush-600 disabled:bg-gray-100
   ${error ? 'border-red-600' : 'border-gray-300'}`;

/** Label + control + hint/error, wired with aria attributes. */
function FieldShell({ id, label, hint, error, required, children, className = '' }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-gray-800">
          {label}
          {required && <span className="text-red-700" aria-hidden="true"> *</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-red-700">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-gray-600">{hint}</p>
      ) : null}
    </div>
  );
}

const describedBy = (id, error, hint) => (error ? `${id}-error` : hint ? `${id}-hint` : undefined);

export const Input = forwardRef(function Input({ label, hint, error, className, id: idProp, required, ...props }, ref) {
  const autoId = useId();
  const id = idProp || autoId;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <input ref={ref} id={id} required={required} aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy(id, error, hint)} className={controlClasses(error)} {...props} />
    </FieldShell>
  );
});

export const Select = forwardRef(function Select({ label, hint, error, className, id: idProp, required, children, ...props }, ref) {
  const autoId = useId();
  const id = idProp || autoId;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <select ref={ref} id={id} required={required} aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy(id, error, hint)} className={controlClasses(error)} {...props}>
        {children}
      </select>
    </FieldShell>
  );
});

export const Textarea = forwardRef(function Textarea({ label, hint, error, className, id: idProp, required, ...props }, ref) {
  const autoId = useId();
  const id = idProp || autoId;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <textarea ref={ref} id={id} required={required} aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy(id, error, hint)} className={controlClasses(error)} {...props} />
    </FieldShell>
  );
});
