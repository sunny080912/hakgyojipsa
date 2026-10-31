/* ============================================================
   notes.js - notes.html(학교정보 · 수시 주의사항) 전용 렌더 로직
   ============================================================ */

function renderGeneralCautions() {
  const wrap = document.getElementById("generalCautionList");
  if (!wrap) return;
  wrap.innerHTML = GENERAL_CAUTIONS.map((c) => `<div class="caution-card"><h3>${c.title}</h3><p>${c.body}</p></div>`).join("");
}

// 텍스트를 HTML에 넣기 전에 특수문자 이스케이프
function esc(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function yesNoText(v, noText = "없음") {
  if (v === true) return "있음";
  if (v === false) return noText;
  return "확인 필요";
}

function rateText(school) {
  const r = school.경쟁률 || {};
  if (r["2027"] == null) return "확인 필요";
  const prev = r["2026"] != null ? ` <span class="text-small" style="font-weight:400;">(전년 ${r["2026"]}：1)</span>` : "";
  return `${r["2027"]}：1${prev}`;
}

function scheduleCell(label, value, emptyText = "확인 필요") {
  return `<div><div class="info-label">${label}</div><div class="info-value">${value ? formatScheduleValue(value) : emptyText}</div></div>`;
}

// 학교 카드 섹션 제목 (모든 학교가 같은 순서·같은 섹션을 갖도록 공통 템플릿 사용)
function sectionTitle(text) {
  return `<h3 style="font-size:var(--font-small);margin:18px 0 8px;padding-top:12px;border-top:1px solid var(--color-border, #e5e5e5);">${text}</h3>`;
}

function listOrEmpty(items, emptyText) {
  if (!items || !items.length) return `<p class="text-small" style="margin:0;">${emptyText}</p>`;
  return `<ul class="text-small" style="margin:0;padding-left:18px;list-style:disc;">${items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;
}

// 학교 카드의 주요 일정 표: 구분 | 일정 | 상태
function scheduleTableHTML(school) {
  const ilj = school.일정 || {};
  const rows = [
    ["수시 원서접수", ilj.수시원서접수, "확인 필요"],
    ["수시 논술고사", ilj.수시논술, school.논술 ? "확인 필요" : "해당 없음"],
    ["수시 면접고사", ilj.수시면접, "해당 없음 또는 확인 필요"],
    ["수시 최종발표", ilj.수시발표, "확인 필요"],
    ["정시 원서접수(예시)", ilj.정시원서접수, "확인 필요"],
    ["정시 합격발표(예시)", ilj.정시발표, "확인 필요"],
  ];
  const body = rows
    .flatMap(([label, value, emptyText]) => {
      if (!value) return [`<tr><th scope="row">${label}</th><td class="sched-empty">${emptyText}</td><td>-</td></tr>`];
      const entries = typeof value === "object" ? Object.entries(value) : [[null, value]];
      return entries.map(([sub, v], i) => {
        const st = scheduleStatus(v);
        const head = i === 0 ? `<th scope="row" rowspan="${entries.length}">${label}</th>` : "";
        return `<tr class="${st.state === "past" ? "is-past" : ""}">${head}<td>${sub ? `<span class="sched-sub">${sub}</span><br>` : ""}${v}</td><td><span class="sched-status ${st.state}">${st.label}</span></td></tr>`;
      });
    })
    .join("");
  return `<div class="table-wrap"><table class="sched-table">
      <thead><tr><th>구분</th><th>일정 (2026~27)</th><th>상태</th></tr></thead>
      <tbody>${body}</tbody>
    </table></div>`;
}

/* 학교 카드 공통 템플릿 (요약 MD와 같은 7개 섹션·같은 순서)
   1 한눈에 보기 → 2 전형별 모집인원·전형방법 → 3 수능 최저학력기준 → 4 주요 일정
   → 5 전년 대비 변경사항 → 6 추가 자료 → 7 출처
   각 섹션은 먼저 요약(data.js)을 보여주고, 카드를 열면 MD 원문 전체(js/details/학교id.js)를 불러와 채운다. */
function mdSlot(index, fallbackHTML) {
  return `<div class="md-slot md-content" data-sec="${index}">${fallbackHTML}</div>`;
}

function schoolAccordionItemHTML(school) {
  const depts = DEPARTMENTS.filter((d) => d.schoolId === school.id);
  const deptTable = depts.length
    ? `<div class="table-wrap" style="margin-top:10px;">
        <table>
          <thead><tr><th>계열</th><th>학과</th><th>예상 등급컷(예시)</th><th>선호도(예시)</th><th>최근 경쟁률(예시)</th></tr></thead>
          <tbody>${depts
            .map((d) => `<tr><td>${d.track}</td><td>${d.name}</td><td>${d.cut.toFixed(1)}등급</td><td>${d.pref}점</td><td>${d.ratio[d.ratio.length - 1]}：1</td></tr>`)
            .join("")}</tbody>
        </table>
      </div>`
    : `<p class="text-small" style="margin:10px 0 0;">학과별 등급컷·선호도: 자료 준비 중(추천학교·경쟁률 분석에는 아직 표시되지 않아요)</p>`;
  const 비율 = school.수시비율 != null ? `${school.수시비율} : ${school.정시비율}(예시)` : "확인 필요";

  return `
    <div class="accordion-item" id="${school.id}" data-region="${esc(school.region)}">
      <div class="accordion-header" data-accordion-toggle>
        <span class="school-row">
          ${schoolBadgeHTML(school.id)}
          <span>
            <span class="school-name">${esc(school.name)}</span>
            <span class="school-region"> · ${esc(school.region)}</span>
          </span>
        </span>
        <svg class="accordion-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="6 9 12 15 18 9"/></svg>
      </div>
      <div class="accordion-body">
        <h3 style="font-size:var(--font-small);margin:0 0 8px;">한눈에 보기</h3>
        <div class="info-grid">
          <div><div class="info-label">수시 모집인원</div><div class="info-value">${school.총모집인원 ? school.총모집인원.toLocaleString() + "명" : "확인 필요"}</div></div>
          <div><div class="info-label">2027 수시 경쟁률</div><div class="info-value">${rateText(school)}</div></div>
          <div><div class="info-label">논술전형</div><div class="info-value">${yesNoText(school.논술)}</div></div>
          <div><div class="info-label">수능 최저학력기준</div><div class="info-value">${yesNoText(school.최저학력기준)}</div></div>
        </div>
        ${mdSlot(0, "")}

        ${sectionTitle("전형별 모집인원·전형방법")}
        ${mdSlot(1, listOrEmpty(school.주요전형, "확인 필요"))}

        ${sectionTitle("수능 최저학력기준")}
        ${mdSlot(2, `<p class="text-small" style="margin:0;">${esc(school.최저요약 || "확인 필요")}</p>
        <p class="text-small" style="margin:6px 0 0;"><b>논술전형</b> · ${school.논술 ? esc(school.논술최저 || "확인 필요") : "논술전형 없음"}</p>`)}

        ${sectionTitle("주요 일정")}
        ${scheduleTableHTML(school)}
        <div class="md-sub-title">세부 일정(모집요강)</div>
        ${mdSlot(3, `<p class="text-small md-loading">세부 일정을 불러오는 중이에요…</p>`)}

        ${sectionTitle("전년 대비 변경사항")}
        ${mdSlot(4, `<p class="text-small" style="margin:0;">${esc(school.변경사항 || "확인된 변경사항 없음")}</p>`)}

        ${sectionTitle("추가 자료")}
        <p class="text-small" style="margin:0;"><b>꼭 알아두세요</b> · ${esc(school.특이사항 || "-")}</p>
        ${mdSlot(5, "")}
        <p class="text-small" style="margin:12px 0 0;"><b>수시 : 정시 비율</b> · ${비율}</p>
        ${deptTable}

        ${sectionTitle("출처")}
        <p class="text-small" style="margin:0 0 6px;">
          기준일 ${esc(school.기준일 || "-")} · ${school.출처 ? `<a href="${esc(school.출처)}" target="_blank" rel="noopener noreferrer">공식 모집요강 보기 ↗</a>` : "출처 확인 필요"}
        </p>
        <div class="md-slot md-content md-note" data-sec="note"></div>
        ${mdSlot(6, "")}
        <details class="text-small" style="margin-top:8px;">
          <summary style="cursor:pointer;font-weight:700;">확인이 더 필요한 내용 (${(school.확인필요 || []).length})</summary>
          ${listOrEmpty(school.확인필요, "없음")}
        </details>
      </div>
    </div>`;
}

/* ---------- MD 원문 상세 불러오기 ----------
   학교별 원문은 js/details/학교id.js 에 있고, 카드를 처음 열 때만 불러온다(첫 화면 속도 유지).
   <script> 방식이라 로컬(file://)에서 index.html을 바로 열어도 동작한다. */
window.SCHOOL_DETAILS = window.SCHOOL_DETAILS || {};
const detailLoading = {};

function loadSchoolDetail(schoolId) {
  if (SCHOOL_DETAILS[schoolId]) return Promise.resolve(SCHOOL_DETAILS[schoolId]);
  if (detailLoading[schoolId]) return detailLoading[schoolId];
  detailLoading[schoolId] = new Promise((resolve, reject) => {
    const sc = document.createElement("script");
    sc.src = `${ASSET_BASE}js/details/${encodeURIComponent(schoolId)}.js`;
    sc.onload = () => (SCHOOL_DETAILS[schoolId] ? resolve(SCHOOL_DETAILS[schoolId]) : reject());
    sc.onerror = reject;
    document.head.appendChild(sc);
  });
  return detailLoading[schoolId];
}

function fillSchoolDetail(item) {
  if (!item || item.dataset.detailLoaded) return;
  item.dataset.detailLoaded = "1";
  loadSchoolDetail(item.id)
    .then((detail) => {
      item.querySelectorAll(".md-slot").forEach((slot) => {
        const key = slot.dataset.sec;
        const html = key === "note" ? detail.note : (detail.sections[Number(key)] || [])[1];
        if (html) slot.innerHTML = html;
      });
      // 모바일에서 표를 카드형으로 보여주기 위해 각 칸에 열 제목(data-label)을 붙임
      item.querySelectorAll(".md-table table").forEach((table) => {
        const heads = [...table.querySelectorAll("thead th")].map((th) => th.textContent.trim());
        table.querySelectorAll("tbody tr").forEach((tr) => {
          [...tr.children].forEach((td, i) => td.setAttribute("data-label", heads[i] || ""));
        });
      });
    })
    .catch(() => {
      item.querySelectorAll(".md-loading").forEach((el) => (el.textContent = "세부 내용을 불러오지 못했어요. 새로고침 후 다시 열어 주세요."));
      delete item.dataset.detailLoaded;
    });
}

let notesRegionFilter = "all";

function renderRegionFilter() {
  const wrap = document.getElementById("regionFilter");
  if (!wrap) return;
  const counts = {};
  SCHOOLS.forEach((s) => (counts[s.region] = (counts[s.region] || 0) + 1));
  const opts = [`<option value="all">전체 지역 (${SCHOOLS.length})</option>`]
    .concat(Object.entries(counts).map(([r, c]) => `<option value="${esc(r)}">${esc(r)} (${c})</option>`))
    .join("");
  wrap.innerHTML = `<label class="text-small" for="regionSelect" style="font-weight:700;margin-right:8px;">지역</label><select id="regionSelect">${opts}</select>`;
  wrap.querySelector("select").addEventListener("change", (e) => {
    notesRegionFilter = e.target.value;
    document.querySelectorAll("#schoolAccordionList .accordion-item").forEach((item) => {
      item.hidden = notesRegionFilter !== "all" && item.dataset.region !== notesRegionFilter;
    });
  });
}

function renderSchoolAccordions() {
  const wrap = document.getElementById("schoolAccordionList");
  if (!wrap) return;
  wrap.innerHTML = SCHOOLS.map(schoolAccordionItemHTML).join("");

  wrap.querySelectorAll("[data-accordion-toggle]").forEach((header) => {
    header.addEventListener("click", () => {
      if (document.body.classList.contains("detail-mode")) return; // 상세보기에서는 항상 펼친 상태 유지
      const item = header.closest(".accordion-item");
      item.classList.toggle("open");
      if (item.classList.contains("open")) fillSchoolDetail(item);
    });
  });

  applySchoolFocus(decodeURIComponent(window.location.hash.replace("#", "")));
}

/* ---------- 학교 상세보기 ----------
   상단 학교 검색·학교 링크(notes.html#학교id)로 들어오면 해당 학교만 상세보기 형태로 보여주고,
   '← 전체 학교 목록'을 누르면 원래 목록(지역 필터 포함)으로 돌아간다. */
function applySchoolFocus(schoolId) {
  const items = document.querySelectorAll("#schoolAccordionList .accordion-item");
  const target = schoolId ? document.getElementById(schoolId) : null;
  const bar = document.getElementById("focusBar");
  const regionWrap = document.getElementById("regionFilter");
  if (!target || !target.classList.contains("accordion-item")) {
    clearSchoolFocus(false);
    return;
  }
  items.forEach((item) => (item.hidden = item !== target));
  target.classList.add("open");
  fillSchoolDetail(target);
  if (regionWrap) regionWrap.hidden = true;
  document.body.classList.add("detail-mode");
  if (bar) {
    const school = getSchoolById(schoolId);
    bar.innerHTML = `<button type="button" class="btn" id="showAllSchoolsBtn">← 전체 학교 목록</button>
      <span class="text-small">학교 상세보기 · ${esc(school ? school.region : "")}</span>`;
    bar.hidden = false;
    document.getElementById("showAllSchoolsBtn").addEventListener("click", () => clearSchoolFocus(true));
  }
  document.title = `대입 내비게이터 | ${getSchoolById(schoolId)?.name || "학교정보"}`;
  // 브라우저의 #앵커 자동 이동이 끝난 뒤 맨 위(상세보기 상단)로 이동
  requestAnimationFrame(() => setTimeout(() => window.scrollTo(0, 0), 30));
}

function clearSchoolFocus(updateUrl) {
  const bar = document.getElementById("focusBar");
  const regionWrap = document.getElementById("regionFilter");
  const wasDetail = document.body.classList.contains("detail-mode");
  document.body.classList.remove("detail-mode");
  document.title = "대입 내비게이터 | 학교정보 · 주의사항";
  if (bar) bar.hidden = true;
  if (regionWrap) regionWrap.hidden = false;
  document.querySelectorAll("#schoolAccordionList .accordion-item").forEach((item) => {
    item.hidden = notesRegionFilter !== "all" && item.dataset.region !== notesRegionFilter;
  });
  if (updateUrl) history.replaceState(null, "", window.location.pathname + window.location.search);
  if (wasDetail) document.getElementById("schoolAccordionList")?.closest("section")?.scrollIntoView({ block: "start" });
}

// 같은 페이지에서 다른 학교를 다시 검색하면 주소의 #만 바뀌므로 이를 감지해 다시 적용
window.addEventListener("hashchange", () => {
  applySchoolFocus(decodeURIComponent(window.location.hash.replace("#", "")));
});

document.addEventListener("DOMContentLoaded", () => {
  renderGeneralCautions();
  renderRegionFilter();
  renderSchoolAccordions();
  onFilterReady(({ track, grade }) => {
    const label = document.getElementById("currentGradeLabel");
    if (label) label.textContent = `${track} · ${grade}등급`;
  });
});
