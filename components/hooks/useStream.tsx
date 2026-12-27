import { useState, useEffect, useRef } from "react";

interface RequestInitStream extends RequestInit {
  streaming?: boolean;
}

const useStream = (
  url: string,
  options?: RequestInitStream
): {
  data: ArrayBuffer | null;
  error: Error | null;
  abort: () => void;
} => {
  const [data, setData] = useState<ArrayBuffer | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const lastChunkTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    if (!url) return;
    let active = true;
    let currentController: AbortController | null = null;
    lastChunkTimeRef.current = Date.now();

    let hiddenTime = 0;

    // Re-sync immediately when tab becomes visible if stream has been idle or user was away
    const handleVisibility = () => {
      if (typeof document === "undefined") return;
      if (document.visibilityState === "hidden") {
        hiddenTime = Date.now();
      } else if (document.visibilityState === "visible") {
        const wasAway = hiddenTime > 0 && Date.now() - hiddenTime >= 2000;
        const elapsedSinceChunk = Date.now() - lastChunkTimeRef.current;
        hiddenTime = 0;
        if (wasAway || elapsedSinceChunk >= 15000) {
          currentController?.abort();
        }
      }
    };

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibility);
    }
    if (typeof window !== "undefined") {
      window.addEventListener("focus", handleVisibility);
    }

    // Watchdog: since server emits keepalive every 15s, reconnect if no data received for >35s
    const watchdog = setInterval(() => {
      if (!active) return;
      const elapsed = Date.now() - lastChunkTimeRef.current;
      if (elapsed > 35000) {
        currentController?.abort();
      }
    }, 10000);

    (async () => {
      while (active) {
        currentController = new AbortController();
        controllerRef.current = currentController;

        try {
          const resp = await fetch(url, {
            ...options,
            signal: currentController.signal,
          });
          if (!resp.ok || !resp.body) {
            throw new Error(
              resp.statusText || `Stream request failed with status ${resp.status}`
            );
          }

          const reader = resp.body.getReader();
          while (active && !currentController.signal.aborted) {
            const { value, done } = await reader.read();
            if (done) break;
            if (value) {
              lastChunkTimeRef.current = Date.now();
              const chunk = value.buffer.slice(
                value.byteOffset,
                value.byteOffset + value.byteLength
              );
              setData(chunk);
            }
          }
        } catch (err: any) {
          if (err && err.name !== "AbortError") {
            setError(err);
          }
        }

        if (!active) break;
        // Brief pause before reconnecting, unless aborted intentionally for immediate re-sync
        const wasAborted = currentController?.signal.aborted;
        if (!wasAborted) {
          await new Promise((r) => setTimeout(r, 2000));
        }
      }
    })();

    return () => {
      active = false;
      clearInterval(watchdog);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibility);
      }
      if (typeof window !== "undefined") {
        window.removeEventListener("focus", handleVisibility);
      }
      currentController?.abort();
    };
  }, [url]);

  return {
    data,
    error,
    abort: () => controllerRef.current?.abort(),
  };
};

export default useStream;
