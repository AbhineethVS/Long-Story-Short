(function () {
  const $ = (id) => document.getElementById(id);

  const els = {
    search: $("show-search"),
    searchStatus: $("search-status"),
    results: $("search-results"),
    stepPick: $("step-pick"),
    stepRecap: $("step-recap"),
    posterImg: $("poster-img"),
    posterFallback: $("poster-fallback"),
    selectedTitle: $("selected-title"),
    selectedMeta: $("selected-meta"),
    changeShow: $("change-show"),
    seasonSelect: $("season-select"),
    episodeSelect: $("episode-select"),
    includeSpecials: $("include-specials"),
    btnRecap: $("btn-recap"),
    recapOutput: $("recap-output"),
    recapStatus: $("recap-status"),
  };

  /** @type {object | null} full show from TVMaze */
  let selectedShow = null;
  /** @type {object[] | null} */
  let allEpisodes = null;

  function debounce(fn, ms) {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), ms);
    };
  }

  function showPanel(panel, show) {
    panel.hidden = !show;
    panel.classList.toggle("hidden", !show);
    panel.style.display = show ? "" : "none";
  }

  async function registerSw() {
    if (!("serviceWorker" in navigator)) return;
    const ok =
      location.protocol === "https:" || location.hostname === "localhost";
    if (!ok) return;
    try {
      await navigator.serviceWorker.register("./sw.js", { scope: "./" });
    } catch (e) {
      console.warn("SW register failed", e);
    }
  }

  function renderSearchResults(rows) {
    els.results.innerHTML = "";
    if (!rows.length) {
      els.searchStatus.textContent = "No matches — try another title.";
      return;
    }
    els.searchStatus.textContent = `${rows.length} match${rows.length === 1 ? "" : "es"} — tap one`;
    for (const row of rows) {
      const s = row.show;
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "show-item";
      btn.dataset.showId = String(s.id);
      const thumb = s.image?.medium || s.image?.original;
      btn.innerHTML = `
        ${
          thumb
            ? `<img class="show-item__thumb" src="${thumb.replace(/"/g, "&quot;")}" alt="" width="40" height="56" loading="lazy" />`
            : `<span class="show-item__thumb" style="display:flex;align-items:center;justify-content:center;font-size:0.7rem;font-weight:800;color:var(--accent-dark);">?</span>`
        }
        <span class="show-item__body">
          <span class="show-item__title">${escapeHtml(s.name)}</span>
          <span class="show-item__sub">${metaLine(s)}</span>
        </span>
      `;
      btn.addEventListener("click", () => selectShow(s));
      li.appendChild(btn);
      els.results.appendChild(li);
    }
  }

  function metaLine(s) {
    const parts = [];
    if (s.premiered) parts.push(s.premiered.slice(0, 4));
    if (s.network?.name) parts.push(s.network.name);
    else if (s.webChannel?.name) parts.push(s.webChannel.name);
    if (s.genres?.length) parts.push(s.genres.slice(0, 2).join(", "));
    return parts.join(" · ") || "TV series";
  }

  function escapeHtml(str) {
    const d = document.createElement("div");
    d.textContent = str;
    return d.innerHTML;
  }

  async function selectShow(show) {
    selectedShow = show;
    allEpisodes = null;
    els.searchStatus.textContent = "";
    els.results.innerHTML = "";

    els.selectedTitle.textContent = show.name || "Show";
    els.selectedMeta.textContent = metaLine(show);

    const img = show.image?.medium || show.image?.original;
    if (img) {
      els.posterImg.src = img;
      els.posterImg.alt = `Poster for ${show.name}`;
      els.posterImg.hidden = false;
      els.posterFallback.hidden = true;
    } else {
      els.posterImg.removeAttribute("src");
      els.posterImg.hidden = true;
      els.posterFallback.hidden = false;
    }

    showPanel(els.stepPick, true);
    showPanel(els.stepRecap, true);
    els.recapOutput.textContent =
      "Loading episodes…\n\nHang tight — long shows take a second.";
    els.recapStatus.textContent = "";

    els.seasonSelect.disabled = true;
    els.episodeSelect.disabled = true;
    els.btnRecap.disabled = true;

    try {
      const specials = els.includeSpecials.checked;
      allEpisodes = await TVmaze.getShowEpisodes(show.id, specials);
      populateSeasonEpisodes();
      els.recapOutput.textContent =
        "Choose season & episode, then tap the button for your recap.";
      els.recapStatus.textContent = "";
    } catch (e) {
      els.recapOutput.textContent =
        e.message || "Could not load episodes. Try again.";
      allEpisodes = [];
    }

    els.search.blur();
    els.stepPick.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function uniqueSeasons(episodes, includeSpecials) {
    const set = new Set();
    for (const ep of episodes) {
      const se = ep.season ?? 0;
      if (!includeSpecials && se === 0) continue;
      set.add(se);
    }
    return [...set].sort((a, b) => a - b);
  }

  function episodesForSeason(episodes, season, includeSpecials) {
    return episodes.filter((e) => {
      const s = e.season ?? 0;
      if (!includeSpecials && s === 0) return false;
      return s === season;
    });
  }

  function populateSeasonEpisodes() {
    if (!allEpisodes?.length) {
      els.seasonSelect.innerHTML = "";
      els.episodeSelect.innerHTML = "";
      return;
    }
    const inc = els.includeSpecials.checked;
    const seasons = uniqueSeasons(allEpisodes, inc);
    els.seasonSelect.innerHTML = seasons
      .map(
        (s) =>
          `<option value="${s}">${s === 0 ? "Specials" : `Season ${s}`}</option>`
      )
      .join("");
    els.seasonSelect.disabled = false;
    onSeasonChange();
    updateRecapEnabled();
  }

  function onSeasonChange() {
    if (!allEpisodes?.length) return;
    const inc = els.includeSpecials.checked;
    const season = parseInt(els.seasonSelect.value, 10);
    const eps = episodesForSeason(allEpisodes, season, inc).sort(
      (a, b) => (a.number ?? 0) - (b.number ?? 0)
    );
    els.episodeSelect.innerHTML = eps
      .map((e) => {
        const n = e.number ?? 0;
        const name = e.name ? ` — ${escapeHtml(e.name)}` : "";
        return `<option value="${n}">E${n}${name}</option>`;
      })
      .join("");
    els.episodeSelect.disabled = eps.length === 0;
    updateRecapEnabled();
  }

  function updateRecapEnabled() {
    const ok =
      selectedShow &&
      allEpisodes?.length &&
      els.seasonSelect.value !== "" &&
      els.episodeSelect.value !== "";
    els.btnRecap.disabled = !ok;
  }

  async function onRecap() {
    if (!selectedShow || !allEpisodes?.length) return;
    const stopSeason = parseInt(els.seasonSelect.value, 10);
    const stopNumber = parseInt(els.episodeSelect.value, 10);
    if (Number.isNaN(stopSeason) || Number.isNaN(stopNumber)) {
      els.recapStatus.textContent = "Pick a valid season and episode.";
      return;
    }
    const includeSpecials = els.includeSpecials.checked;

    const filtered = LSSPrompt.filterEpisodesThrough(
      allEpisodes,
      stopSeason,
      stopNumber,
      includeSpecials
    );
    const payload = LSSPrompt.buildRecapPayload(selectedShow, filtered, {
      stopSeason,
      stopNumber,
    });

    els.recapStatus.textContent = "Writing your recap…";
    els.recapOutput.textContent = "";
    els.btnRecap.disabled = true;
    els.stepRecap.scrollIntoView({ behavior: "smooth", block: "nearest" });

    try {
      const text = await requestRecap(payload);
      els.recapOutput.textContent = text;
      els.recapStatus.textContent = window.LSS_RECAP_API_URL?.trim()
        ? "Done."
        : "Demo text — connect your API URL for real AI recaps.";
    } catch (e) {
      els.recapOutput.textContent =
        e.message || "Something went wrong fetching the recap.";
      els.recapStatus.textContent = "";
    } finally {
      els.btnRecap.disabled = false;
    }
  }

  const onSearch = debounce(async () => {
    const q = els.search.value;
    if (!q.trim()) {
      els.results.innerHTML = "";
      els.searchStatus.textContent = "";
      return;
    }
    els.searchStatus.textContent = "Searching…";
    try {
      const rows = await TVmaze.searchShows(q);
      renderSearchResults(rows);
    } catch (e) {
      els.searchStatus.textContent = e.message || "Search failed.";
      els.results.innerHTML = "";
    }
  }, 320);

  function resetToSearch() {
    selectedShow = null;
    allEpisodes = null;
    showPanel(els.stepPick, false);
    showPanel(els.stepRecap, false);
    els.recapOutput.textContent = `Pick a show and a stopping
episode, then tap the button.`;
    els.recapStatus.textContent = "";
  }

  els.search.addEventListener("input", onSearch);
  els.changeShow.addEventListener("click", resetToSearch);
  els.seasonSelect.addEventListener("change", onSeasonChange);
  els.episodeSelect.addEventListener("change", updateRecapEnabled);
  els.includeSpecials.addEventListener("change", async () => {
    if (!selectedShow) return;
    els.recapStatus.textContent = "Reloading episodes…";
    try {
      allEpisodes = await TVmaze.getShowEpisodes(
        selectedShow.id,
        els.includeSpecials.checked
      );
      populateSeasonEpisodes();
      els.recapStatus.textContent = "";
    } catch (e) {
      els.recapStatus.textContent = e.message || "Could not reload.";
    }
  });
  els.btnRecap.addEventListener("click", onRecap);

  registerSw();
})();
