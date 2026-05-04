(function (global) {
  function stripHtml(html) {
    if (!html || typeof html !== "string") return "";
    const doc = new DOMParser().parseFromString(html, "text/html");
    return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
  }

  function sortEpisodes(episodes) {
    return [...episodes].sort((a, b) => {
      const sa = a.season ?? 0;
      const sb = b.season ?? 0;
      if (sa !== sb) return sa - sb;
      return (a.number ?? 0) - (b.number ?? 0);
    });
  }

  /**
   * Episodes through and including stopSeason / stopNumber (inclusive).
   * @param {object[]} episodes raw TVMaze episode list
   * @param {number} stopSeason
   * @param {number} stopNumber episode number within season
   * @param {boolean} includeSpecials if false, season 0 is omitted
   */
  function filterEpisodesThrough(
    episodes,
    stopSeason,
    stopNumber,
    includeSpecials
  ) {
    let eps = sortEpisodes(episodes);
    if (!includeSpecials) {
      eps = eps.filter((e) => (e.season ?? 0) !== 0);
    }
    return eps.filter((e) => {
      const s = e.season ?? 0;
      const n = e.number ?? 0;
      if (s < stopSeason) return true;
      if (s > stopSeason) return false;
      return n <= stopNumber;
    });
  }

  /**
   * @param {object} show TVMaze show object (from search or embed)
   * @param {object[]} episodesUpToCutoff filtered list
   * @param {{ stopSeason: number, stopNumber: number }} stoppingPoint
   */
  function buildRecapPayload(show, episodesUpToCutoff, stoppingPoint) {
    const eps = episodesUpToCutoff.map((ep) => {
      const summaryRaw = ep.summary || "";
      const summary = stripHtml(summaryRaw);
      return {
        season: ep.season,
        number: ep.number,
        title: ep.name || "",
        airdate: ep.airdate || null,
        summary,
        hasSummary: summary.length > 0,
      };
    });
    const withSummary = eps.filter((e) => e.hasSummary).length;
    return {
      show: {
        id: show.id,
        name: show.name || "",
        summary: stripHtml(show.summary || ""),
        premiered: show.premiered || null,
        genres: Array.isArray(show.genres) ? show.genres : [],
      },
      stoppingPoint,
      episodes: eps,
      meta: {
        episodeCount: eps.length,
        episodesWithWrittenSummary: withSummary,
        episodesTitleOnly: eps.length - withSummary,
      },
    };
  }

  global.LSSPrompt = {
    stripHtml,
    sortEpisodes,
    filterEpisodesThrough,
    buildRecapPayload,
  };
})(typeof window !== "undefined" ? window : globalThis);
