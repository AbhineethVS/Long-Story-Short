(function (global) {
  const BASE = "https://api.tvmaze.com";

  /**
   * @param {string} query
   * @returns {Promise<Array<{ score: number, show: object }>>}
   */
  async function searchShows(query) {
    const q = String(query || "").trim();
    if (!q) return [];
    const res = await fetch(
      `${BASE}/search/shows?q=${encodeURIComponent(q)}`
    );
    if (!res.ok) throw new Error("Could not search shows. Try again.");
    return res.json();
  }

  /**
   * @param {number|string} showId
   * @param {boolean} specials
   */
  async function getShowEpisodes(showId, specials) {
    const id = encodeURIComponent(String(showId));
    const qs = specials ? "?specials=1" : "";
    const res = await fetch(`${BASE}/shows/${id}/episodes${qs}`);
    if (!res.ok) throw new Error("Could not load episodes for this show.");
    return res.json();
  }

  global.TVmaze = { searchShows, getShowEpisodes, BASE };
})(typeof window !== "undefined" ? window : globalThis);
