
"use strict";

document.addEventListener("DOMContentLoaded", () => {

  const menuToggle = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");

  const searchToggle = document.getElementById("searchToggle");
  const searchForm = document.getElementById("searchForm");
  const searchInput = document.getElementById("searchInput");

  const categoryButtons = document.querySelectorAll("[data-category]");
  const filterChips = document.querySelectorAll(".filter-chip");

  const emptyMessage = document.getElementById("emptyMessage");
  const catalogDescription = document.getElementById("catalogDescription");

  const resetFilter = document.getElementById("resetFilter");
  const toast = document.getElementById("toast");

  let currentCategory = "All";
  let toastTimer;

  // Footer year

  document.getElementById("currentYear").textContent =
    new Date().getFullYear();

  // Mobile navigation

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

  // Search panel

  searchToggle.addEventListener("click", () => {

    searchForm.hidden = !searchForm.hidden;

    if (!searchForm.hidden) {
      searchInput.focus();
    }

  });

  // Honest search behaviour:
  // No catalog records are connected in Step 1.

  searchForm.addEventListener("submit", event => {

    event.preventDefault();

    const query = searchInput.value.trim();

    if (!query) {
      showToast("Please enter a search term.");
      searchInput.focus();
      return;
    }

    showToast(
      "No published titles are available to search yet. Catalog integration comes in Step 2."
    );

  });

  // Category filtering

  function selectCategory(category) {

    currentCategory = category;

    filterChips.forEach(chip => {

      const selected = chip.dataset.category === category;

      chip.classList.toggle("selected", selected);

      chip.setAttribute("aria-pressed", String(selected));

    });

    if (category === "All") {

      catalogDescription.textContent =
        "Browse our entertainment collection.";

      emptyMessage.textContent =
        "The Flixora catalog is being prepared. No titles have been published yet.";

      resetFilter.hidden = true;

    } else {

      catalogDescription.textContent =
        "Showing the " + category + " collection.";

      emptyMessage.textContent =
        "No " + category.toLowerCase() +
        " have been published yet. Verified content will appear here when added.";

      resetFilter.hidden = false;

    }

  }

  categoryButtons.forEach(button => {

    button.addEventListener("click", () => {

      const category = button.dataset.category;

      selectCategory(category);

      document.getElementById("catalog").scrollIntoView({
        behavior: "smooth"
      });

    });

  });

  resetFilter.addEventListener("click", () => {

    selectCategory("All");

  });

  // Toast notification

  function showToast(message) {

    toast.textContent = message;

    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {

      toast.classList.remove("show");

    }, 3500);

  }

  // Initialize

  selectCategory("All");

});
