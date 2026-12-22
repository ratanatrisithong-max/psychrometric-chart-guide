import React, { useEffect, useRef, useState } from 'react';

export interface NumInputProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    'type' | 'value' | 'onChange' | 'defaultValue'
  > {
  value: number;
  onValueChange: (val: number) => void;
  /** Optional minimum bound clamped on blur (and optionally while typing if clampOnType) */
  minVal?: number;
  /** Optional maximum bound clamped on blur */
  maxVal?: number;
  /** Value emitted when user deletes all characters to empty string (defaults to 0) */
  emptyValue?: number;
  /** Step size for ArrowUp / ArrowDown keyboard nudging */
  step?: number;
  /** Optional custom formatter when not focused */
  formatDisplay?: (val: number) => string;
}

/**
 * Exam-friendly numeric input:
 * 1. Auto-selects the entire value on click / focus so you can immediately type a replacement number
 *    without dragging the mouse or pressing Backspace.
 * 2. Lets you delete EVERY character cleanly to empty ("") and type negatives ("-0.5") or decimals (".5")
 *    without fighting React snap-backs.
 * 3. Updates live calculations on every valid keystroke and strips thousands commas on paste.
 */
export const NumInput: React.FC<NumInputProps> = ({
  value,
  onValueChange,
  minVal,
  maxVal,
  emptyValue = 0,
  step = 1,
  formatDisplay,
  className,
  onFocus,
  onBlur,
  onMouseUp,
  onKeyDown,
  ...rest
}) => {
  const fmt = (v: number) => (formatDisplay ? formatDisplay(v) : String(v));

  const [draft, setDraft] = useState<string>(() => fmt(value));
  const isFocusedRef = useRef(false);
  const justFocusedByMouseRef = useRef(false);
  const lastEmittedRef = useRef<number>(value);

  // Sync draft when value changes externally (e.g. "Send U", surface switch, preset, unit toggle, reset)
  useEffect(() => {
    if (!isFocusedRef.current) {
      setDraft(fmt(value));
      lastEmittedRef.current = value;
      return;
    }
    // Even if focused, if parent pushed a genuinely new external value (different from what we emitted), sync it
    if (Math.abs(value - lastEmittedRef.current) > 1e-12) {
      setDraft(fmt(value));
      lastEmittedRef.current = value;
    }
  }, [value]);

  const clamp = (n: number) => {
    let out = n;
    if (minVal !== undefined) out = Math.max(minVal, out);
    if (maxVal !== undefined) out = Math.min(maxVal, out);
    return out;
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = true;
    justFocusedByMouseRef.current = true;
    const el = e.currentTarget;
    el.select();
    // Ensure selection sticks on browsers that process focus before mouseup
    window.requestAnimationFrame(() => {
      if (document.activeElement === el) {
        el.select();
      }
    });
    onFocus?.(e);
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLInputElement>) => {
    if (justFocusedByMouseRef.current) {
      e.preventDefault();
      e.currentTarget.select();
      justFocusedByMouseRef.current = false;
    }
    onMouseUp?.(e);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/,/g, '');
    // Allow empty string, standalone '-', '.', '-.', or valid partial decimal numbers
    if (!/^-?\d*\.?\d*$/.test(raw)) return;
    setDraft(raw);

    if (raw === '' || raw === '-' || raw === '.' || raw === '-.') {
      if (raw === '') {
        const fallback = clamp(emptyValue);
        lastEmittedRef.current = fallback;
        onValueChange(fallback);
      }
      return;
    }

    const parsed = parseFloat(raw);
    if (Number.isFinite(parsed)) {
      const next = clamp(parsed);
      lastEmittedRef.current = next;
      onValueChange(next);
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = false;
    justFocusedByMouseRef.current = false;
    const trimmed = draft.trim();
    if (trimmed === '' || trimmed === '-' || trimmed === '.' || trimmed === '-.') {
      const fallback = clamp(emptyValue);
      lastEmittedRef.current = fallback;
      onValueChange(fallback);
      setDraft(fmt(fallback));
    } else {
      const parsed = parseFloat(trimmed);
      if (Number.isFinite(parsed)) {
        const clamped = clamp(parsed);
        lastEmittedRef.current = clamped;
        if (clamped !== value) onValueChange(clamped);
        setDraft(fmt(clamped));
      } else {
        setDraft(fmt(value));
      }
    }
    onBlur?.(e);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const cur = Number.isFinite(parseFloat(draft)) ? parseFloat(draft) : value;
      const delta = e.key === 'ArrowUp' ? step : -step;
      const decimals = (String(step).split('.')[1] || '').length;
      const rawNext = Number((cur + delta).toFixed(Math.max(decimals, 4)));
      const next = clamp(rawNext);
      lastEmittedRef.current = next;
      onValueChange(next);
      setDraft(fmt(next));
    }
    onKeyDown?.(e);
  };

  return (
    <input
      {...rest}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={draft}
      onFocus={handleFocus}
      onMouseUp={handleMouseUp}
      onChange={handleChange}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      className={className}
    />
  );
};
