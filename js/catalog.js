
"use strict";

/*
  FLIXORA - Multi-Source Entertainment Catalog

  Movies: Internet Archive
  Series: TVmaze
  Anime: Jikan

  Discovery and metadata only.
  No movie or episode files are hosted or streamed here.
*/

const FlixoraCatalog = (() => {

  const ARCHIVE_API = "https://archive.org/advancedsearch.php";
  const ARCHIVE = "https://archive.org";
  const TVMAZE_API = "https://api.tvmaze.com";
  const JIKAN_API = "https://api.jikan.moe/v4";

  const catalogGrid = document.getElementById("catalogGrid");
  const emptyLibrary = document.getElementById("emptyLibrary");

  const MAX_RESULTS = 12;

  let currentCategory = "All";
  let currentSearchTerm = "";
  let activeController = null;
  let requestNumber = 0;

  function element(tag, className, text) {

    const node = document.createElement(tag);

    if (className) node.className = className;

    if (text !== undefined) {
      node.textContent = String(text);
    }

    return node;

  }

  function cleanText(value, maxLength = 260) {

    if (!value) return "";

    const text = String(value)
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&#39;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/\s+/g, " ")
      .trim();

    return text.length > maxLength
      ? text.slice(0, maxLength).trim() + "..."
      : text;

  }

  function safeImage(url) {

    if (typeof url !== "string") return "";

    try {

      const parsed = new URL(url);

      if (parsed.protocol !== "https:" &&
          parsed.protocol !== "http:") {
        return "";
      }

      return parsed.href;

    } catch {
      return "";
    }

  }

  function isPublicDomainLicense(value) {

    const values = Array.isArray(value) ? value : [value];

    return values.some(item => {

      if (typeof item !== "string") return false;

      const license = item.toLowerCase();

      return (
        license.includes("creativecommons.org/publicdomain/zero/") ||
        license.includes("creativecommons.org/licenses/publicdomain/") ||
        license.includes("creativecommons.org/publicdomain/mark/")
      );

    });

  }

  function escapeLucene(value) {

    return value
      .replace(/\\/g, "\\\\")
      .replace(/\//g, "\\/")
      .replace(/[+\-&|!(){}\[\]^"~*?:]/g, "\\$&");

  }

  function showMessage(message) {

    if (catalogGrid) {
      catalogGrid.replaceChildren();
      catalogGrid.setAttribute("aria-busy", "false");
    }

    if (emptyLibrary) {

      emptyLibrary.hidden = false;

      const paragraph = emptyLibrary.querySelector("p");

      if (paragraph) {
        paragraph.textContent = message;
      }

    }

  }

  function normalizeMovie(item) {

    return {
      id: "movie-" + item.identifier,
      title: item.title || "Untitled movie",
      year: item.year || "Year unavailable",
      description:
        "Movie record from Internet Archive. Review its rights and license information before use.",
      image:
        ARCHIVE + "/services/img/" +
        encodeURIComponent(item.identifier),
      link:
        ARCHIVE + "/details/" +
        encodeURIComponent(item.identifier),
      type: "MOVIE",
      source: "Internet Archive",
      license: "Uploader metadata — review required"
    };

  }

  function normalizeSeries(item) {

    const show = item.show || item;

    return {
      id: "series-" + show.id,
      title: show.name || "Untitled series",
      year: show.premiered
        ? show.premiered.slice(0, 4)
        : "Year unavailable",
      description: cleanText(show.summary) ||
        "Discover this television series.",
      image: safeImage(
        show.image && (show.image.medium || show.image.original)
      ),
      link: show.url || "https://www.tvmaze.com/",
      type: "WEB SERIES",
      source: "TVmaze",
      license: ""
    };

  }

  function normalizeAnime(item) {

    const image =
      item.images &&
      item.images.jpg &&
      (item.images.jpg.large_image_url ||
       item.images.jpg.image_url);

    return {
      id: "anime-" + item.mal_id,
      title: item.title || "Untitled anime",
      year: item.year || "Year unavailable",
      description: cleanText(item.synopsis) ||
        "Discover this anime title.",
      image: safeImage(image),
      link: item.url || "https://myanimelist.net/",
      type: "ANIME",
      source: "MyAnimeList / Jikan",
      license: ""
    };

  }

  async function fetchMovies(query, signal) {

    const params = new URLSearchParams();

    let archiveQuery =
      "mediatype:movies AND licenseurl:*publicdomain*";

    if (query) {

      archiveQuery +=
        ' AND title:("' + escapeLucene(query) + '")';

    }

    params.set("q", archiveQuery);
    params.set("output", "json");
    params.set("rows", String(MAX_RESULTS));
    params.set("page", "1");

    [
      "identifier",
      "title",
      "year",
      "licenseurl"
    ].forEach(field => {
      params.append("fl[]", field);
    });

    const response = await fetch(
      ARCHIVE_API + "?" + params.toString(),
      { signal }
    );

    if (!response.ok) {
      throw new Error("Internet Archive: HTTP " + response.status);
    }

    const data = await response.json();

    if (!data.response ||
        !Array.isArray(data.response.docs)) {
      throw new Error("Invalid Internet Archive response");
    }

    return data.response.docs
      .filter(item =>
        item.identifier &&
        item.title &&
        isPublicDomainLicense(item.licenseurl)
      )
      .map(normalizeMovie);

  }

  async function fetchSeries(query, signal) {

    const endpoint = query
      ? TVMAZE_API + "/search/shows?q=" +
        encodeURIComponent(query)
      : TVMAZE_API + "/shows?page=0";

    const response = await fetch(endpoint, { signal });

    if (!response.ok) {
      throw new Error("TVmaze: HTTP " + response.status);
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
      throw new Error("Invalid TVmaze response");
    }

    return data
      .slice(0, MAX_RESULTS)
      .map(normalizeSeries);

  }

  async function fetchAnime(query, signal) {

    const endpoint = query
      ? JIKAN_API + "/anime?q=" +
        encodeURIComponent(query) +
        "&limit=" + MAX_RESULTS
      : JIKAN_API + "/top/anime?limit=" + MAX_RESULTS;

    const response = await fetch(endpoint, { signal });

    if (!response.ok) {
      throw new Error("Jikan: HTTP " + response.status);
    }

    const data = await response.json();

    if (!data || !Array.isArray(data.data)) {
      throw new Error("Invalid Jikan response");
    }

    return data.data.map(normalizeAnime);

  }

  function createCard(item) {

    const card = element("article", "ia-card");

    const poster = element("img", "ia-poster");

    poster.alt = item.title + " poster";
    poster.loading = "lazy";
    poster.decoding = "async";

    if (item.image) {

      poster.src = item.image;

      poster.onerror = () => {

        poster.removeAttribute("src");
        poster.alt = "Poster unavailable";
        poster.classList.add("poster-unavailable");

      };

    } else {

      poster.alt = "Poster unavailable";
      poster.classList.add("poster-unavailable");

    }

    const info = element("div", "ia-card-info");

    const type = element("span", "ia-card-type", item.type);

    const title = element(
      "h3",
      "ia-card-title",
      item.title
    );

    const year = element(
      "p",
      "ia-card-year",
      item.year
    );

    const description = element(
      "p",
      "ia-card-description",
      item.description
    );

    const source = element(
      "p",
      "ia-card-source",
      "Source: " + item.source
    );

    info.append(type, title, year, description, source);

    if (item.license) {

      info.appendChild(
        element("p", "ia-license-status", item.license)
      );

    }

    const link = element(
      "a",
      "ia-archive-link",
      "View Details ↗"
    );

    link.href = item.link;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    info.appendChild(link);

    card.append(poster, info);

    return card;

  }

  function showResults(items) {

    if (!catalogGrid) return;

    catalogGrid.replaceChildren();

    if (!items.length) {

      showMessage(
        "No matching titles were found. Try another search."
      );

      return;

    }

    if (emptyLibrary) {
      emptyLibrary.hidden = true;
    }

    const fragment = document.createDocumentFragment();

    items.forEach(item => {
      fragment.appendChild(createCard(item));
    });

    catalogGrid.appendChild(fragment);

  }

  async function search(query) {

    currentSearchTerm =
      typeof query === "string" ? query.trim() : "";

    if (!catalogGrid) {
      return { success: false, reason: "Catalog grid missing" };
    }

    if (activeController) {
      activeController.abort();
    }

    const controller = new AbortController();
    activeController = controller;

    const signal = controller.signal;
    const thisRequest = ++requestNumber;

    catalogGrid.setAttribute("aria-busy", "true");

    showMessage(
      "Loading " + currentCategory +
      " collection. Please wait..."
    );

    const tasks = [];

    if (currentCategory === "All" ||
        currentCategory === "Movies") {

      tasks.push({
        name: "Movies",
        run: () => fetchMovies(currentSearchTerm, signal)
      });

    }

    if (currentCategory === "All" ||
        currentCategory === "Series") {

      tasks.push({
        name: "Series",
        run: () => fetchSeries(currentSearchTerm, signal)
      });

    }

    if (currentCategory === "All" ||
        currentCategory === "Anime") {

      tasks.push({
        name: "Anime",
        run: () => fetchAnime(currentSearchTerm, signal)
      });

    }

    try {

      const results = await Promise.allSettled(
        tasks.map(task => task.run())
      );

      if (thisRequest !== requestNumber) {
        return { success: false, reason: "Outdated request" };
      }

      let items = [];
      const errors = [];

      results.forEach((result, index) => {

        if (result.status === "fulfilled") {

          items = items.concat(result.value);

        } else if (result.reason &&
                   result.reason.name !== "AbortError") {

          errors.push(tasks[index].name);

          console.error(
            tasks[index].name + " catalogue error:",
            result.reason
          );

        }

      });

      showResults(items);

      if (errors.length && items.length) {

        const paragraph =
          emptyLibrary &&
          emptyLibrary.querySelector("p");

        // Keep successful results visible.
        console.warn(
          "Some catalog sources could not load:",
          errors.join(", ")
        );

      }

      if (errors.length && !items.length) {

        showMessage(
          "Catalogue sources are temporarily unavailable. Please try again."
        );

        return {
          success: false,
          errors
        };

      }

      return {
        success: true,
        displayed: items.length,
        errors
      };

    } catch (error) {

      if (error.name === "AbortError") {
        return { success: false, reason: "Cancelled" };
      }

      console.error("Flixora catalog error:", error);

      showMessage(
        "Could not load the catalogue. Please check your connection and try again."
      );

      return {
        success: false,
        error: error.message
      };

    } finally {

      if (thisRequest === requestNumber) {

        catalogGrid.setAttribute("aria-busy", "false");

        if (activeController === controller) {
          activeController = null;
        }

      }

    }

  }

  function setCategory(category) {

    const allowed = [
      "All",
      "Movies",
      "Series",
      "Anime"
    ];

    if (!allowed.includes(category)) return;

    currentCategory = category;

    return search(currentSearchTerm);

  }

  return {
    search,
    setCategory
  };

})();

window.FlixoraCatalog = FlixoraCatalog;

document.addEventListener("DOMContentLoaded", () => {
  FlixoraCatalog.search("");
});
