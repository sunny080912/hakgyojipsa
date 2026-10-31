/* ============================================================
   nav.js
   모든 페이지 공통: 모바일 메뉴 토글, 현재 메뉴 active 표시,
   상단 필터바(계열/등급) 상태 저장 및 변경 이벤트 전파
   ============================================================ */

const FILTER_STORAGE_KEY = {
  track: "unav_track",
  grade: "unav_grade",
};

function getSavedFilter() {
  return {
    track: localStorage.getItem(FILTER_STORAGE_KEY.track) || "이과",
    grade: Number(localStorage.getItem(FILTER_STORAGE_KEY.grade)) || 3,
  };
}

function saveFilter(track, grade) {
  localStorage.setItem(FILTER_STORAGE_KEY.track, track);
  localStorage.setItem(FILTER_STORAGE_KEY.grade, String(grade));
}

// 페이지별 렌더 함수가 이 함수를 호출해 필터 변경을 구독한다.
function onFilterReady(callback) {
  const state = getSavedFilter();
  const trackButtons = document.querySelectorAll("[data-track-btn]");
  const gradeSelect = document.getElementById("gradeSelect");

  function applyActiveTrackUI(track) {
    trackButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.trackBtn === track);
    });
  }

  applyActiveTrackUI(state.track);
  if (gradeSelect) gradeSelect.value = String(state.grade);

  trackButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const track = btn.dataset.trackBtn;
      const grade = gradeSelect ? Number(gradeSelect.value) : getSavedFilter().grade;
      saveFilter(track, grade);
      applyActiveTrackUI(track);
      callback({ track, grade });
    });
  });

  if (gradeSelect) {
    gradeSelect.addEventListener("change", () => {
      const track = getSavedFilter().track;
      const grade = Number(gradeSelect.value);
      saveFilter(track, grade);
      callback({ track, grade });
    });
  }

  callback(state);
}

function initMobileNav() {
  const toggle = document.getElementById("navToggle");
  const menu = document.getElementById("navMenu");
  if (!toggle || !menu) return;
  toggle.addEventListener("click", () => {
    menu.classList.toggle("open");
  });
  menu.querySelectorAll(".nav-link").forEach((link) => {
    link.addEventListener("click", () => menu.classList.remove("open"));
  });
}

function highlightActiveNav() {
  const current = document.body.dataset.page;
  document.querySelectorAll(".nav-link").forEach((link) => {
    if (link.dataset.page === current) link.classList.add("active");
  });
}

// 상단 필터바의 학교 검색: 학교명/약칭으로 검색해 학교정보 페이지로 바로 이동
function initSchoolSearch() {
  const input = document.getElementById("schoolSearchInput");
  const results = document.getElementById("schoolSearchResults");
  if (!input || !results || typeof SCHOOLS === "undefined") return;

  function renderResults(query) {
    const q = query.trim();
    if (!q) {
      results.hidden = true;
      results.innerHTML = "";
      return;
    }
    const qn = q.replace(/\s/g, "");
    const matches = SCHOOLS.filter((s) => s.name.replace(/\s/g, "").includes(qn) || s.short.includes(qn)).slice(0, 8);
    results.innerHTML = matches.length
      ? matches
          .map(
            (s) => `
        <a class="search-result-item" href="${schoolHref(s.id)}">
          ${schoolBadgeHTML(s.id, "sm")}
          <span>
            <span class="school-name">${s.name}</span>
            <span class="school-region"> · ${s.region}</span>
          </span>
        </a>`
          )
          .join("")
      : `<div class="search-empty">"${q.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]))}"와(과) 일치하는 학교가 없어요.</div>`;
    results.hidden = false;
  }

  // 학교를 고르면 검색창·결과 목록을 닫는다(같은 페이지에서 #만 바뀌는 경우에도 화면을 가리지 않도록)
  function closeSearch() {
    results.hidden = true;
    input.value = "";
    input.blur();
  }
  results.addEventListener("click", (e) => {
    if (e.target.closest(".search-result-item")) closeSearch();
  });

  input.addEventListener("input", () => renderResults(input.value));
  input.addEventListener("focus", () => {
    if (input.value.trim()) renderResults(input.value);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const first = results.querySelector(".search-result-item");
      if (first) {
        const href = first.getAttribute("href");
        closeSearch();
        window.location.href = href;
      }
    } else if (e.key === "Escape") {
      results.hidden = true;
      input.blur();
    }
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".school-search")) results.hidden = true;
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initMobileNav();
  highlightActiveNav();
  initSchoolSearch();
});
