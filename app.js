(function () {
  var root = document.documentElement;
  var themeBtn = document.getElementById("theme-toggle");
  var sideBtn = document.getElementById("sidebar-toggle");
  var sidebar = document.getElementById("sidebar");
  var backdrop = document.getElementById("sidebar-backdrop");
  var searchInput = document.getElementById("sidebar-search");
  var emptyMsg = document.getElementById("sidebar-empty");

  function setTheme(next) {
    if (next === "light") {
      root.setAttribute("data-theme", "light");
      themeBtn.textContent = "Dark";
      themeBtn.setAttribute("aria-label", "Switch to dark theme");
    } else {
      root.removeAttribute("data-theme");
      themeBtn.textContent = "Light";
      themeBtn.setAttribute("aria-label", "Switch to light theme");
    }
    try { localStorage.setItem("dit-docs-theme", next); } catch (e) {}
  }

  try {
    var saved = localStorage.getItem("dit-docs-theme");
    if (saved === "light" || saved === "dark") setTheme(saved);
  } catch (e) {}

  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var isLight = root.getAttribute("data-theme") === "light";
      setTheme(isLight ? "dark" : "light");
    });
  }

  function closeSidebar(returnFocus) {
    if (!sidebar) return;
    sidebar.classList.remove("open");
    if (backdrop) backdrop.classList.remove("open");
    if (sideBtn) {
      sideBtn.setAttribute("aria-expanded", "false");
      if (returnFocus) sideBtn.focus();
    }
  }

  function openSidebar() {
    if (!sidebar) return;
    sidebar.classList.add("open");
    if (backdrop) backdrop.classList.add("open");
    if (sideBtn) sideBtn.setAttribute("aria-expanded", "true");
  }

  if (sideBtn && sidebar) {
    sideBtn.addEventListener("click", function () {
      if (sidebar.classList.contains("open")) closeSidebar(false);
      else openSidebar();
    });
    if (backdrop) {
      backdrop.addEventListener("click", function () { closeSidebar(true); });
    }
    sidebar.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () { closeSidebar(false); });
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && sidebar.classList.contains("open")) {
        closeSidebar(true);
      }
    });
  }

  // Live sidebar topic filter
  if (searchInput && sidebar) {
    var groups = Array.from(sidebar.querySelectorAll(".nav-group"));
    searchInput.addEventListener("input", function () {
      var q = searchInput.value.trim().toLowerCase();
      var totalVisible = 0;
      groups.forEach(function (group) {
        var links = Array.from(group.querySelectorAll("a"));
        var groupVisible = 0;
        links.forEach(function (a) {
          var hay = (a.textContent + " " + (a.getAttribute("data-keywords") || "")).toLowerCase();
          var match = !q || hay.indexOf(q) !== -1;
          a.style.display = match ? "" : "none";
          if (match) groupVisible++;
        });
        group.style.display = groupVisible > 0 ? "" : "none";
        totalVisible += groupVisible;
      });
      if (emptyMsg) {
        emptyMsg.style.display = totalVisible === 0 ? "block" : "none";
      }
    });
  }

  // Copy buttons
  document.querySelectorAll(".copy-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var block = btn.closest(".code-block");
      var code = block ? block.querySelector("code") : null;
      if (!code || !navigator.clipboard) return;
      navigator.clipboard.writeText(code.textContent).then(function () {
        var orig = btn.textContent;
        btn.textContent = "Copied";
        setTimeout(function () { btn.textContent = orig; }, 1200);
      }).catch(function () {
        btn.textContent = "Error";
      });
    });
  });

  // Active section highlight in sidebar
  var sections = Array.from(document.querySelectorAll("main section[id]"));
  var navLinks = Array.from(document.querySelectorAll("#sidebar a[href^='#']"));
  if ("IntersectionObserver" in window && sections.length && navLinks.length) {
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          var id = entry.target.getAttribute("id");
          navLinks.forEach(function (a) {
            var isAct = a.getAttribute("href") === "#" + id;
            a.classList.toggle("active", isAct);
            if (isAct) a.setAttribute("aria-current", "true");
            else a.removeAttribute("aria-current");
          });
        }
      });
    }, { rootMargin: "-15% 0px -70% 0px" });
    sections.forEach(function (s) { obs.observe(s); });
  }
})();
