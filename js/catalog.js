
"use strict";

/*
  FLIXORA - Internet Archive Catalog

  Searches Internet Archive for records whose supplied
  license metadata identifies them as public domain.

  IMPORTANT:
  Uploader metadata is not independent legal verification.
  Flixora does not host, play or download movie files.
*/

const FlixoraCatalog = (() => {

  const API = "https://archive.org/advancedsearch.php";
  const ARCHIVE = "https://archive.org";

  const catalogGrid = document.getElementById("catalogGrid");
  const emptyLibrary = document.getElementById("emptyLibrary");

  const MAX_RESULTS = 12;

  let currentCategory = "All";
  let currentSearchTerm = "";
  let activeController = null;
  let requestNumber = 0;

  function createElement(tag, className, text) {

    const element = document.createElement(tag);

    if (className) {
      element.className = className;
    }

    if (text !== undefined) {
      element.textContent = String(text);
    }

    return element;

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

  function escapeLucenePhrase(value) {

    return value.replace(
      /[+\-&|!(){}\[\]^"~*?:\\/]/g,
      "\\$&"
    );

  }

  function createMovieCard(movie) {

    const card = createElement("article", "ia-card");

    const poster = createElement("img", "ia-poster");

    poster.src =
      ARCHIVE + "/services/img/" +
      encodeURIComponent(movie.identifier);

    poster.alt = "Archive thumbnail for " + movie.title;
    poster.loading = "lazy";

    poster.onerror = () => {

      poster.removeAttribute("src");
      poster.alt = "Poster unavailable";
      poster.classList.add("poster-unavailable");

    };

    const info = createElement("div", "ia-card-info");

    const title = createElement(
      "h3",
      "ia-card-title",
      movie.title || "Untitled archive item"
    );

    const year = createElement(
      "p",
      "ia-card-year",
      movie.year || "Year unavailable"
    );

    const license = createElement(
      "p",
      "ia-license-status",
      "Uploader metadata indicates public domain — review required"
    );

    const archiveLink = createElement(
      "a",
      "ia-archive-link",
      "View on Internet Archive ↗"
    );

    archiveLink.href =
      ARCHIVE + "/details/" +
      encodeURIComponent(movie.identifier);

    archiveLink.target = "_blank";
    archiveLink.rel = "noopener noreferrer";

    info.append(title, year, license, archiveLink);

    card.append(poster, info);

    return card;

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

  function showMovies(movies) {

    if (!catalogGrid) return;

    catalogGrid.replaceChildren();

    if (!movies.length) {

      showMessage(
        "No matching records with the requested public-domain license metadata were found."
      );

      return;

    }

    if (emptyLibrary) {
      emptyLibrary.hidden = true;
    }

    const fragment = document.createDocumentFragment();

    movies.forEach(movie => {

      fragment.appendChild(createMovieCard(movie));

    });

    catalogGrid.appendChild(fragment);

  }

  async function search(query) {

    currentSearchTerm =
      typeof query === "string" ? query.trim() : "";

    if (currentCategory === "Series" ||
        currentCategory === "Anime") {

      if (activeController) {
        activeController.abort();
        activeController = null;
      }

      requestNumber++;

      showMessage(
        currentCategory +
        " catalogue is not connected yet. Movie records are currently available."
      );

      return {
        success: false,
        reason: "Category unavailable"
      };

    }

    if (!catalogGrid) {

      return {
        success: false,
        reason: "Catalog grid not found"
      };

    }

    if (activeController) {
      activeController.abort();
    }

    activeController = new AbortController();

    const controller = activeController;
    const thisRequest = ++requestNumber;

    showMessage(
      currentSearchTerm
        ? 'Searching movies for "' + currentSearchTerm + '"...'
        : "Loading movie collection..."
    );

    catalogGrid.setAttribute("aria-busy", "true");

    try {

      const params = new URLSearchParams();

      let archiveQuery =
        "mediatype:movies AND licenseurl:*publicdomain*";

      if (currentSearchTerm) {

        const safeTerm = escapeLucenePhrase(currentSearchTerm);

        archiveQuery +=
          ' AND title:"' + safeTerm + '"';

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
        API + "?" + params.toString(),
        {
          method: "GET",
          signal: controller.signal
        }
      );

      if (!response.ok) {

        throw new Error(
          "Internet Archive returned HTTP " + response.status
        );

      }

      const data = await response.json();

      if (!data.response ||
          !Array.isArray(data.response.docs)) {

        throw new Error("Unexpected API response.");

      }

      // Ignore responses belonging to an older search.
      if (thisRequest !== requestNumber) {
        return {
          success: false,
          reason: "Outdated request"
        };
      }

      const seen = new Set();

      const movies = data.response.docs.filter(movie => {

        if (
          !movie.identifier ||
          !movie.title ||
          !isPublicDomainLicense(movie.licenseurl)
        ) {
          return false;
        }

        if (seen.has(movie.identifier)) {
          return false;
        }

        seen.add(movie.identifier);

        return true;

      });

      showMovies(movies);

      return {
        success: true,
        total: data.response.numFound || 0,
        displayed: movies.length
      };

    } catch (error) {

      if (error.name === "AbortError") {

        return {
          success: false,
          reason: "Request cancelled"
        };

      }

      // Do not let an older request display an error
      // over a newer successful search.
      if (thisRequest !== requestNumber) {

        return {
          success: false,
          reason: "Outdated request"
        };

      }

      console.error("Flixora catalog error:", error);

      showMessage(
        "Could not load the Internet Archive catalogue. Please check your internet connection and try again."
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

    const allowedCategories = [
      "All",
      "Movies",
      "Series",
      "Anime"
    ];

    if (!allowedCategories.includes(category)) {
      return;
    }

    currentCategory = category;

    return search(currentSearchTerm);

  }

  return {
    search,
    setCategory
  };

})();

// Make catalog available to app.js
window.FlixoraCatalog = FlixoraCatalog;

// Initial catalog loading
document.addEventListener("DOMContentLoaded", () => {

  FlixoraCatalog.search("");

});
