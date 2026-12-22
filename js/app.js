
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
  let toastTimer;

  // Footer year
  const currentYear = document.getElementById("currentYear");

  if (currentYear) {
    currentYear.textContent = new Date().getFullYear();
  }

  // Mobile navigation
  if (menuToggle && navLinks) {

    menuToggle.addEventListener("click", () => {

      const isOpen = navLinks.classList.toggle("open");

      menuToggle.setAttribute("aria-expanded", String(isOpen));

    });

    navLinks.querySelectorAll("a").forEach(link => {

      link.addEventListener("click", () => {

        navLinks.classList.remove("open");
        menuToggle.setAttribute("aria-expanded", "false");

        navLinks.querySelectorAll("a").forEach(item => {
          item.classList.remove("active");
        });

        link.classList.add("active");

      });

    });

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

  // Category filtering UI
  function selectCategory(category) {

    currentCategory = category;

    filterChips.forEach(chip => {

      const selected = chip.dataset.category === category;

      chip.classList.toggle("selected", selected);
      chip.setAttribute("aria-pressed", String(selected));

    });

    if (catalogDescription) {

      catalogDescription.textContent =
        category === "All"
          ? "Browse our entertainment collection."
          : "Showing the " + category + " collection.";

    }

    if (resetFilter) {
      resetFilter.hidden = category === "All";
    }

    // Apply category to the catalog when supported
    if (window.FlixoraCatalog) {
      window.FlixoraCatalog.setCategory(category);
    }

  }

  categoryButtons.forEach(button => {

    button.addEventListener("click", () => {

      selectCategory(button.dataset.category);

      document.getElementById("catalog")?.scrollIntoView({
        behavior: "smooth"
      });

      if (navLinks) {
        navLinks.classList.remove("open");
      }

    });

  });

  resetFilter?.addEventListener("click", () => {

    selectCategory("All");

  });

  filterChips.forEach(chip => {

    chip.addEventListener("click", () => {

      selectCategory(chip.dataset.category);

    });

  });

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

  // Initial state
  selectCategory(currentCategory);

});
