export const subscribeProcessingEvents = (onChanged: (mediaId: string) => void) => {
  const controller = new AbortController();
  const run = async () => {
    let retry = 1000;
    while (!controller.signal.aborted) {
      try {
        const credential = await fetch("/api/media/events-token", { cache: "no-store", signal: controller.signal });
        if (credential.status === 503 || credential.status === 401) return;
        if (!credential.ok) throw new Error("Unable to authorize processing events");
        const { token, eventsUrl } = await credential.json() as { token: string; eventsUrl: string };
        const response = await fetch(eventsUrl, {
          headers: { authorization: `Bearer ${token}` },
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok || !response.body) throw new Error("Processing events unavailable");
        retry = 1000;
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let pending = "";
        // Refresh after a new connection to catch events missed while offline.
        onChanged("");
        while (!controller.signal.aborted) {
          const { done, value } = await reader.read();
          if (done) break;
          pending += decoder.decode(value, { stream: true });
          const frames = pending.split(/\r?\n\r?\n/);
          pending = frames.pop() ?? "";
          for (const frame of frames) {
            if (!frame.includes("event: photo-processing-changed")) continue;
            const data = frame.split(/\r?\n/).find((line) => line.startsWith("data: "))?.slice(6);
            if (!data) continue;
            try {
              const payload = JSON.parse(data) as { mediaId?: string };
              if (payload.mediaId) onChanged(payload.mediaId);
            } catch { /* Ignore malformed event. */ }
          }
        }
      } catch {
        if (controller.signal.aborted) break;
      }
      await new Promise<void>((resolve) => {
        const timeout = setTimeout(resolve, retry);
        controller.signal.addEventListener("abort", () => { clearTimeout(timeout); resolve(); }, { once: true });
      });
      retry = Math.min(retry * 2, 30_000);
    }
  };
  void run();
  return () => controller.abort();
};
