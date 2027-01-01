import { useCallback, useEffect, useRef, useState } from "react";

/** As long as the slowest part of `.modal.leaving` in globals.css. */
const LEAVE_MS = 150;

/** Which dialog is open. Closing keeps it on screen just long enough to fade away. */
export function useDialog<T extends string>() {
  const [dialog, setDialog] = useState<T | null>(null);
  const [leaving, setLeaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const open = useCallback((next: T) => {
    clearTimeout(timer.current);
    setLeaving(false);
    setDialog(next);
  }, []);
  const close = useCallback(() => {
    clearTimeout(timer.current);
    setLeaving(true);
    timer.current = setTimeout(() => {
      setDialog(null);
      setLeaving(false);
    }, LEAVE_MS);
  }, []);
  return { dialog, leaving, open, close };
}
