
"use strict";

document.addEventListener("DOMContentLoaded", () => {

  const menuToggle = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");

  const searchToggle = document.getElementById("searchToggle");
  const searchForm = document.getElementById("searchForm");
  const searchInput = document.getElementById("searchInput");

  const categoryButtons = document.querySelectorAll("[data-category]");
  const filterChips = document.querySelectorAll(".filter-chip");

  const catalogDescription = document.getElementById("catalogDescription");
  const resetFilter = document.getElementById("resetFilter");
  const toast = document.getElementById("toast");

  let currentCategory = "All";
  let toastTimer = null;

  // Footer year
  const currentYear = document.getElementById("currentYear");

  if (currentYear) {
    currentYear.textContent = new Date().getFullYear();
  }

  // Mobile navigation
  if (menuToggle && navLinks) {

    menuToggle.addEventListener("click", () => {

      const isOpen = navLinks.classList.toggle("open");

      menuToggle.setAttribute(
        "aria-expanded",
        String(isOpen)
      );

    });

    navLinks.querySelectorAll("a").forEach(link => {

      link.addEventListener("click", () => {

        navLinks.classList.remove("open");

        menuToggle.setAttribute(
          "aria-expanded",
          "false"
        );

        navLinks.querySelectorAll("a").forEach(item => {
          item.classList.remove("active");
        });

        link.classList.add("active");

      });

    });

  }

  // Toast notification
  function showToast(message) {

    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {

      toast.classList.remove("show");

    }, 3500);

  }

  // Search panel toggle
  if (searchToggle && searchForm && searchInput) {

    searchToggle.addEventListener("click", () => {

      searchForm.hidden = !searchForm.hidden;

      if (!searchForm.hidden) {
        searchInput.focus();
      }

    });

  }

  // Category selection
  function selectCategory(category, updateCatalog = true) {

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

    // Update all category buttons together.
    const allCategoryElements = new Set([
      ...categoryButtons,
      ...filterChips
    ]);

    allCategoryElements.forEach(element => {

      const selected =
        element.dataset.category === category;

      element.classList.toggle("selected", selected);

      element.setAttribute(
        "aria-pressed",
        String(selected)
      );

    });

    // Update catalogue description.
    if (catalogDescription) {

      const descriptions = {
        All: "Browse our entertainment collection.",
        Movies: "Browse movie records available through Internet Archive.",
        Series: "Series catalogue is not connected yet.",
        Anime: "Anime catalogue is not connected yet."
      };

      catalogDescription.textContent =
        descriptions[category];

    }

    if (resetFilter) {
      resetFilter.hidden = category === "All";
    }

    // Update the actual catalogue.
    if (updateCatalog && window.FlixoraCatalog) {

      window.FlixoraCatalog.setCategory(category);

    }

  }

  // Attach only one click listener to each category element.
  const allCategoryElements = new Set([
    ...categoryButtons,
    ...filterChips
  ]);

  allCategoryElements.forEach(element => {

    element.addEventListener("click", event => {

      event.preventDefault();

      const category = element.dataset.category;

      if (!category) return;

      selectCategory(category);

      document.getElementById("catalog")?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });

      if (navLinks) {
        navLinks.classList.remove("open");
      }

      if (menuToggle) {
        menuToggle.setAttribute("aria-expanded", "false");
      }

    });

  });

  // Reset category filter.
  resetFilter?.addEventListener("click", () => {

    selectCategory("All");

  });

  // Catalogue search.
  if (searchForm && searchInput) {

    searchForm.addEventListener("submit", event => {

      event.preventDefault();

      const query = searchInput.value.trim();

      if (!window.FlixoraCatalog) {

        showToast("Catalogue is not available right now.");

        return;

      }

      window.FlixoraCatalog.search(query);

      document.getElementById("catalog")?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });

    });

  }

  // Initial UI state.
  // Do not trigger another API request here:
  // catalog.js already performs the initial loading.
  selectCategory(currentCategory, false);

});
