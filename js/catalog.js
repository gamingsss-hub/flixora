
"use strict";

/*
  FLIXORA - Internet Archive Catalog
  Searches for items whose supplied license metadata
  identifies them as public domain.

  Important:
  Archive metadata is not independent legal verification.
  This catalog does not enable playback or downloads.
*/

const FlixoraCatalog = (() => {

  const API = "https://archive.org/advancedsearch.php";
  const ARCHIVE = "https://archive.org";

  const catalogGrid = document.getElementById("catalogGrid");
  const emptyLibrary = document.getElementById("emptyLibrary");

  const MAX_RESULTS = 12;

  function createElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function isPublicDomainLicense(value) {
    if (typeof value !== "string") return false;

    const license = value.toLowerCase();

    return (
      license.includes("creativecommons.org/publicdomain/zero/") ||
      license.includes("creativecommons.org/licenses/publicdomain/") ||
      license.includes("creativecommons.org/publicdomain/mark/")
    );
  }

  function createMovieCard(movie) {

    const card = createElement("article", "ia-card");

    const poster = createElement("img", "ia-poster");
    poster.src =
      ARCHIVE + "/services/img/" + encodeURIComponent(movie.identifier);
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
      "Uploader metadata says public domain — review required"
    );

    const archiveLink = createElement("a", "ia-archive-link", "View on Internet Archive ↗");

    archiveLink.href =
      ARCHIVE + "/details/" + encodeURIComponent(movie.identifier);

    archiveLink.target = "_blank";
    archiveLink.rel = "noopener noreferrer";

    info.append(title, year, license, archiveLink);
    card.append(poster, info);

    return card;
  }

  function showMessage(message) {

    if (catalogGrid) {
      catalogGrid.replaceChildren();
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

    if (!catalogGrid || !emptyLibrary) return;

    catalogGrid.replaceChildren();

    if (!movies.length) {
      showMessage("No matching public-domain license metadata was found.");
      return;
    }

    emptyLibrary.hidden = true;

    const fragment = document.createDocumentFragment();

    movies.forEach(movie => {
      fragment.appendChild(createMovieCard(movie));
    });

    catalogGrid.appendChild(fragment);

  }

  async function search(query = "mediatype:movies AND licenseurl:*publicdomain*") {

    showMessage("Searching Internet Archive for real catalog records...");

    if (catalogGrid) {
      catalogGrid.setAttribute("aria-busy", "true");
    }

    try {

      const params = new URLSearchParams();

      params.set("q", query);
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
        API + "?" + params.toString()
      );

      if (!response.ok) {
        throw new Error("Internet Archive returned HTTP " + response.status);
      }

      const data = await response.json();

      if (!data.response || !Array.isArray(data.response.docs)) {
        throw new Error("Unexpected API response.");
      }

      const movies = data.response.docs.filter(movie => {

        return (
          movie.identifier &&
          movie.title &&
          isPublicDomainLicense(movie.licenseurl)
        );

      });

      showMovies(movies);

      return {
        success: true,
        total: data.response.numFound || 0,
        displayed: movies.length
      };

    } catch (error) {

      console.error("Flixora catalog error:", error);

      showMessage(
        "Could not load the Internet Archive catalog. " +
        "Please check your internet connection and try again."
      );

      return {
        success: false,
        error: error.message
      };

    } finally {

      if (catalogGrid) {
        catalogGrid.setAttribute("aria-busy", "false");
      }

    }

  }

  return { search };

})();


document.addEventListener("DOMContentLoaded", () => {

  const searchForm = document.getElementById("searchForm");
  const searchInput = document.getElementById("searchInput");

  // Load initial catalog
  FlixoraCatalog.search();

  // Connect homepage search form
  if (searchForm && searchInput) {

    searchForm.addEventListener("submit", (event) => {

      event.preventDefault();

      const query = searchInput.value.trim();

      if (!query) {
        FlixoraCatalog.search();
        return;
      }

      // Search only public-domain metadata records
      const safeQuery =
        'mediatype:movies AND licenseurl:*publicdomain* AND title:"' +
        query.replace(/[\\"]/g, " ") +
        '"';

      FlixoraCatalog.search(safeQuery);

      document.getElementById("catalog")?.scrollIntoView({
        behavior: "smooth"
      });

    });

  }

});
