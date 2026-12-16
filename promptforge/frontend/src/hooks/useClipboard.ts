import { useCallback, useRef, useState } from "react";

export function useClipboard(resetAfterMs = 2000) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const copyText = useCallback(
    async (text: string, id = "default") => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedId(id);
        if (timerRef.current) {
          window.clearTimeout(timerRef.current);
        }
        timerRef.current = window.setTimeout(() => {
          setCopiedId(null);
        }, resetAfterMs);
        return true;
      } catch {
        return false;
      }
    },
    [resetAfterMs],
  );

  return { copiedId, copyText };
}
