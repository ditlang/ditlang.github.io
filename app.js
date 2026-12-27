(function () {
  var root = document.documentElement;
  var themeBtn = document.getElementById("theme-toggle");
  var sideBtn = document.getElementById("sidebar-toggle");
  var sidebar = document.getElementById("sidebar");
  var backdrop = document.getElementById("sidebar-backdrop");
  var searchInput = document.getElementById("sidebar-search");
  var searchStatus = document.getElementById("search-status");
  var emptyMsg = document.getElementById("sidebar-empty");
  var progressBar = document.getElementById("progress-bar");

  // Theme toggle (persisted)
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
      setTheme(root.getAttribute("data-theme") === "light" ? "dark" : "light");
    });
  }

  // Reading progress bar
  if (progressBar) {
    window.addEventListener("scroll", function () {
      var doc = document.documentElement;
      var max = doc.scrollHeight - doc.clientHeight;
      var pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
      progressBar.style.width = pct.toFixed(1) + "%";
    }, { passive: true });
  }

  // Sidebar drawer (mobile)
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
  }

  // Collapsible nav groups
  if (sidebar) {
    sidebar.querySelectorAll(".nav-group-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var group = btn.closest(".nav-group");
        if (!group) return;
        var collapsed = group.classList.toggle("collapsed");
        btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
      });
    });
  }

  // Keyboard shortcuts: "/" focuses search, "Escape" clears or closes drawer
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "/" && document.activeElement !== searchInput &&
        !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || "")) {
      if (searchInput) {
        ev.preventDefault();
        openSidebar();
        searchInput.focus();
      }
    } else if (ev.key === "Escape") {
      if (searchInput && document.activeElement === searchInput && searchInput.value) {
        searchInput.value = "";
        searchInput.dispatchEvent(new Event("input"));
      } else if (sidebar && sidebar.classList.contains("open")) {
        closeSidebar(true);
      }
    }
  });

  // Live searchable sidebar filter
  if (searchInput && sidebar) {
    var groups = Array.from(sidebar.querySelectorAll(".nav-group"));
    var allLinks = Array.from(sidebar.querySelectorAll(".nav-items a"));
    searchInput.addEventListener("input", function () {
      var q = searchInput.value.trim().toLowerCase();
      var visibleCount = 0;
      groups.forEach(function (group) {
        var links = Array.from(group.querySelectorAll(".nav-items a"));
        var gVis = 0;
        links.forEach(function (a) {
          var hay = (a.textContent + " " + (a.getAttribute("data-keywords") || "")).toLowerCase();
          var match = !q || hay.indexOf(q) !== -1;
          a.style.display = match ? "" : "none";
          if (match) { gVis++; visibleCount++; }
        });
        group.style.display = gVis > 0 ? "" : "none";
        if (q && gVis > 0) {
          group.classList.remove("collapsed");
          var b = group.querySelector(".nav-group-btn");
          if (b) b.setAttribute("aria-expanded", "true");
        }
      });
      if (emptyMsg) emptyMsg.style.display = visibleCount === 0 ? "block" : "none";
      if (searchStatus) {
        searchStatus.textContent = q
          ? "Showing " + visibleCount + " of " + allLinks.length + " topics"
          : "";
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
  var sections = Array.from(document.querySelectorAll("main section[id], main div#overview"));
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

  // Interactive Benchmark Charts (real measured Apple Silicon data)
  var CHARTS = [
    {
      id: "chart-wa",
      unit: "ms",
      logSupported: true,
      rows: [
        { label: "ditc + clang -O3", val: 3.10, cls: "ditc" },
        { label: "Dit native", val: 3.11, cls: "dit" },
        { label: "Rust (-O)", val: 4.05, cls: "rust" },
        { label: "Go (1.26.4)", val: 263.02, cls: "go" }
      ]
    },
    {
      id: "chart-wb",
      unit: "ms",
      logSupported: false,
      rows: [
        { label: "ditc + clang -O3", val: 3.12, cls: "ditc" },
        { label: "Rust (-O)", val: 4.23, cls: "rust" },
        { label: "Dit native", val: 5.58, cls: "dit" },
        { label: "Go (1.26.4)", val: 7.43, cls: "go" }
      ]
    },
    {
      id: "chart-wc-time",
      unit: "ms",
      logSupported: false,
      rows: [
        { label: "ditc + clang -O3", val: 7.64, cls: "ditc" },
        { label: "Dit native", val: 10.60, cls: "dit" },
        { label: "Rust (-O)", val: 11.52, cls: "rust" },
        { label: "Go (1.26.4)", val: 12.31, cls: "go" }
      ]
    },
    {
      id: "chart-wc-rss",
      unit: "KB",
      logSupported: false,
      rows: [
        { label: "ditc + clang -O3", val: 1360, cls: "ditc" },
        { label: "Dit native", val: 1360, cls: "dit" },
        { label: "Rust (-O)", val: 1648, cls: "rust" },
        { label: "Go (1.26.4)", val: 6848, cls: "go" }
      ]
    },
    {
      id: "chart-wd-time",
      unit: "ms",
      logSupported: false,
      rows: [
        { label: "ditc + clang -O3", val: 9.88, cls: "ditc" },
        { label: "Rust (-O)", val: 11.12, cls: "rust" },
        { label: "Go (1.26.4)", val: 12.33, cls: "go" },
        { label: "Dit native", val: 12.77, cls: "dit" }
      ]
    },
    {
      id: "chart-wd-rss",
      unit: "KB",
      logSupported: false,
      rows: [
        { label: "Dit native", val: 2128, cls: "dit" },
        { label: "ditc + clang -O3", val: 2160, cls: "ditc" },
        { label: "Rust (-O)", val: 2384, cls: "rust" },
        { label: "Go (1.26.4)", val: 9008, cls: "go" }
      ]
    },
    {
      id: "chart-wf-get",
      unit: "req/s",
      logSupported: false,
      rows: [
        { label: "Rust + SQLite", val: 5326, cls: "rust" },
        { label: "Dit + SQLite (--lib)", val: 4930, cls: "dit" },
        { label: "Go net/http + SQLite", val: 4159, cls: "go" },
        { label: "Python + sqlite3", val: 4111, cls: "py" }
      ]
    },
    {
      id: "chart-wf-post",
      unit: "req/s",
      logSupported: false,
      rows: [
        { label: "Rust + SQLite", val: 6290, cls: "rust" },
        { label: "Dit + SQLite (--lib)", val: 6242, cls: "dit" },
        { label: "Go net/http + SQLite", val: 5708, cls: "go" },
        { label: "Python + sqlite3", val: 4224, cls: "py" }
      ]
    },
    {
      id: "chart-wf-rss",
      unit: "KB",
      logSupported: false,
      rows: [
        { label: "Dit + SQLite (--lib)", val: 1936, cls: "dit" },
        { label: "Rust + SQLite", val: 2288, cls: "rust" },
        { label: "Go net/http + SQLite", val: 14656, cls: "go" },
        { label: "Python + sqlite3", val: 22368, cls: "py" }
      ]
    },
    {
      id: "chart-wf-bin",
      unit: "KB",
      logSupported: true,
      rows: [
        { label: "Dit + SQLite (--lib)", val: 35.4, cls: "dit" },
        { label: "Rust + SQLite", val: 499.4, cls: "rust" },
        { label: "Go net/http + SQLite", val: 7889.5, cls: "go" }
      ]
    }
  ];

  var useLog = true;

  function fmtVal(val, unit) {
    if (unit === "ms") return val.toFixed(2) + " ms";
    if (unit === "req/s") return Math.round(val).toLocaleString("en-US") + " req/s";
    return (Number.isInteger(val) ? val.toLocaleString("en-US") : val.toFixed(1)) + " " + unit;
  }

  function renderCharts() {
    CHARTS.forEach(function (chart) {
      var el = document.getElementById(chart.id);
      if (!el) return;
      var useChartLog = useLog && chart.logSupported;
      var maxVal = Math.max.apply(null, chart.rows.map(function (r) { return r.val; }));
      var denom = useChartLog ? Math.log10(maxVal + 1) : maxVal;
      el.innerHTML = "";
      chart.rows.forEach(function (row) {
        var num = useChartLog ? Math.log10(row.val + 1) : row.val;
        var pct = denom > 0 ? Math.max(2, (num / denom) * 100) : 0;

        var line = document.createElement("div");
        line.className = "bar-row";

        var label = document.createElement("div");
        label.className = "bar-label";
        label.textContent = row.label;
        label.title = row.label;

        var track = document.createElement("div");
        track.className = "bar-track";
        track.setAttribute("role", "img");
        track.setAttribute("aria-label", row.label + ": " + fmtVal(row.val, chart.unit));

        var fill = document.createElement("div");
        fill.className = "bar-fill " + row.cls;
        fill.style.width = pct.toFixed(1) + "%";
        track.appendChild(fill);

        var val = document.createElement("div");
        val.className = "bar-val";
        val.textContent = fmtVal(row.val, chart.unit);

        line.appendChild(label);
        line.appendChild(track);
        line.appendChild(val);
        el.appendChild(line);
      });
    });
  }

  renderCharts();

  // Benchmark Tabs
  var tabs = Array.from(document.querySelectorAll(".bench-tab"));
  var panels = Array.from(document.querySelectorAll(".chart-panel"));
  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      var target = tab.getAttribute("data-panel");
      tabs.forEach(function (t) {
        t.setAttribute("aria-selected", t === tab ? "true" : "false");
      });
      panels.forEach(function (p) {
        p.classList.toggle("active", p.id === target);
      });
    });
  });

  // Log / Linear scale toggle
  var logBtn = document.getElementById("scale-log");
  var linBtn = document.getElementById("scale-linear");
  if (logBtn && linBtn) {
    logBtn.addEventListener("click", function () {
      useLog = true;
      logBtn.setAttribute("aria-pressed", "true");
      linBtn.setAttribute("aria-pressed", "false");
      renderCharts();
    });
    linBtn.addEventListener("click", function () {
      useLog = false;
      logBtn.setAttribute("aria-pressed", "false");
      linBtn.setAttribute("aria-pressed", "true");
      renderCharts();
    });
  }
})();
