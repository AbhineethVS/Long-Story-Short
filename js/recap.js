(function (global) {
  /**
   * POST JSON to your Cloudflare Worker (or any backend) that calls Claude.
   * Set window.LSS_RECAP_API_URL in index.html when ready.
   * Empty URL uses demo text built from the payload.
   * @param {object} payload from LSSPrompt.buildRecapPayload
   * @returns {Promise<string>}
   */
  async function requestRecap(payload) {
    const url =
      (typeof global.LSS_RECAP_API_URL === "string" &&
        global.LSS_RECAP_API_URL.trim()) ||
      "";
    if (!url) {
      return Promise.resolve(mockRecap(payload));
    }
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(text || `Recap request failed (${res.status})`);
    }
    try {
      const data = JSON.parse(text);
      if (typeof data === "string") return data;
      if (data.recap) return String(data.recap);
      if (data.text) return String(data.text);
      return text;
    } catch {
      return text;
    }
  }

  function mockRecap(payload) {
    const sp = payload.stoppingPoint || {};
    const n = payload.episodes?.length ?? 0;
    const first = payload.episodes?.[0];
    const last = payload.episodes?.[n - 1];
    const lines = [
      "[Demo mode — no recap API URL]",
      "",
      "When your Claude Worker is ready, set window.LSS_RECAP_API_URL in index.html (or inject it before load).",
      "",
      `Show: ${payload.show?.name || "?"}`,
      `Stopping point: S${sp.stopSeason ?? "?"}E${sp.stopNumber ?? "?"}`,
      `Episodes included: ${n}`,
      payload.meta
        ? `Episodes with TVMaze text summaries: ${payload.meta.episodesWithWrittenSummary} · title-only: ${payload.meta.episodesTitleOnly}`
        : "",
      "",
      n > 0
        ? `First: S${first.season}E${first.number} — ${first.title}`
        : "",
      n > 1
        ? `Last: S${last.season}E${last.number} — ${last.title}`
        : "",
      "",
      "The real prompt sent to your backend will include full episode rows (titles + summaries when available) for the model to synthesize.",
    ];
    return lines.filter(Boolean).join("\n");
  }

  global.requestRecap = requestRecap;
  global.mockRecap = mockRecap;
})(typeof window !== "undefined" ? window : globalThis);
