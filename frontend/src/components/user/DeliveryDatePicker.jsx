import { useId, useMemo } from 'react';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/style.css';
import { dateProblem, earliestDate, isoToLocalDate, latestDate, localDateToIso } from '../../lib/delivery';
import { formatDate } from '../../lib/format';

/**
 * Accessible calendar (keyboard: arrows, Page Up/Down, Home/End) with past
 * dates, closed days, cutoff-excluded days and days beyond the booking
 * window greyed out and unselectable. Rules come from store config.
 */
export default function DeliveryDatePicker({ config, value, onChange, label, error, hint }) {
  const labelId = useId();
  const { first, last } = useMemo(() => ({ first: earliestDate(config), last: latestDate(config) }), [config]);

  return (
    <div>
      <p id={labelId} className="mb-1.5 text-sm font-medium text-gray-800">
        {label} <span className="text-red-700" aria-hidden="true">*</span>
      </p>
      <div className="delivery-calendar -mx-3 overflow-x-auto sm:mx-0" role="group" aria-labelledby={labelId}>
        <DayPicker
          mode="single"
          required
          selected={value ? isoToLocalDate(value) : undefined}
          onSelect={(date) => date && onChange(localDateToIso(date))}
          disabled={(date) => Boolean(dateProblem(localDateToIso(date), config))}
          startMonth={isoToLocalDate(first)}
          endMonth={isoToLocalDate(last)}
          defaultMonth={isoToLocalDate(value || first)}
          weekStartsOn={1}
          showOutsideDays
        />
      </div>
      <p className="mt-1 text-sm text-gray-700" aria-live="polite">
        {value ? <>Selected: <strong>{formatDate(value, { dateStyle: 'full' })}</strong></> : 'No date selected'}
      </p>
      {error ? <p className="mt-1.5 text-sm text-red-700">{error}</p> : hint && <p className="mt-1.5 text-sm text-gray-600">{hint}</p>}
    </div>
  );
}
