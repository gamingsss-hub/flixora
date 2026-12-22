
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
      "Uploader metadata says public domain — review required"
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

      showMessage(
        "No matching public-domain license metadata was found."
      );

      return;

    }

    emptyLibrary.hidden = true;

    const fragment = document.createDocumentFragment();

    movies.forEach(movie => {

      fragment.appendChild(createMovieCard(movie));

    });

    catalogGrid.appendChild(fragment);

  }

  async function search(query) {

    currentSearchTerm = query || "";

    if (currentCategory === "Series" ||
        currentCategory === "Anime") {

      showMessage(
        "This category does not have a supported catalog source yet."
      );

      return {
        success: false,
        reason: "Category unavailable"
      };

    }

    showMessage(
      "Searching Internet Archive for catalog records..."
    );

    if (catalogGrid) {
      catalogGrid.setAttribute("aria-busy", "true");
    }

    try {

      const params = new URLSearchParams();

      let archiveQuery =
        "mediatype:movies AND licenseurl:*publicdomain*";

      if (currentSearchTerm) {

        const safeTerm = currentSearchTerm
          .replace(/[+\-&|!(){}[\]^"~*?:\\/]/g, " ")
          .trim();

        if (safeTerm) {

          archiveQuery +=
            ' AND title:(' + safeTerm + ')';

        }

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
        API + "?" + params.toString()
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

  // Category filtering
  function setCategory(category) {

    if (!["All", "Movies", "Series", "Anime"].includes(category)) {
      return;
    }

    currentCategory = category;

    if (category === "Series" || category === "Anime") {

      showMessage(
        "This category does not have a supported catalog source yet. Movie records are currently available."
      );

      return;

    }

    search(currentSearchTerm);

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

  FlixoraCatalog.search();

});
