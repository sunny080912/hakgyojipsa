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

// 학교 목록 줄에 펼치지 않고도 비교할 수 있는 요약 태그(경쟁률·논술·수능 최저)
function schoolSummaryTagsHTML(school) {
  const tags = [];
  const r = (school.경쟁률 || {})["2027"];
  if (r != null) tags.push(`<span class="summary-tag">경쟁률 ${r}：1</span>`);
  if (school.논술 === true) tags.push(`<span class="summary-tag is-accent">논술</span>`);
  if (school.최저학력기준 === true) tags.push(`<span class="summary-tag is-warning">수능 최저 있음</span>`);
  else if (school.최저학력기준 === false) tags.push(`<span class="summary-tag">수능 최저 없음</span>`);
  return tags.length ? `<span class="summary-tags">${tags.join("")}</span>` : "";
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
      <button type="button" class="accordion-header" data-accordion-toggle aria-expanded="false" aria-controls="${school.id}-body">
        <span class="school-row">
          ${schoolBadgeHTML(school.id)}
          <span class="school-row-text">
            <span>
              <span class="school-name">${esc(school.name)}</span>
              <span class="school-region"> · ${esc(school.region)}</span>
            </span>
            ${schoolSummaryTagsHTML(school)}
            <span class="dept-match" hidden></span>
          </span>
        </span>
        <svg class="accordion-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
      </button>
      <div class="accordion-body" id="${school.id}-body">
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

        ${sectionTitle("학과(모집단위) 정보")}
        <div class="dept-slot"><p class="text-small md-loading">학과 정보를 불러오는 중이에요…</p></div>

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

/* ---------- 학과(모집단위) 정보 ----------
   js/departments/<학교id>.js 파일을 학교를 펼칠 때만 불러온다(상세 자료와 같은 방식). */
window.SCHOOL_DEPTS = window.SCHOOL_DEPTS || {};
const deptLoading = {};
function loadSchoolDepts(schoolId) {
  if (SCHOOL_DEPTS[schoolId]) return Promise.resolve(SCHOOL_DEPTS[schoolId]);
  if (deptLoading[schoolId]) return deptLoading[schoolId];
  deptLoading[schoolId] = new Promise((resolve, reject) => {
    const sc = document.createElement("script");
    sc.src = `${ASSET_BASE}js/departments/${encodeURIComponent(schoolId)}.js`;
    sc.onload = () => (SCHOOL_DEPTS[schoolId] ? resolve(SCHOOL_DEPTS[schoolId]) : reject());
    sc.onerror = () => {
      delete deptLoading[schoolId];
      reject();
    };
    document.head.appendChild(sc);
  });
  return deptLoading[schoolId];
}

const DEPT_TRACKS = ["인문", "자연", "예체능", "통합"];
const DEPT_TRACK_CLASS = { 인문: "is-hum", 자연: "is-sci", 예체능: "is-art", 통합: "is-all" };

function deptSectionHTML(data) {
  const colleges = (data.colleges || []).filter((c) => (c.depts || []).length);
  const all = colleges.flatMap((c) => c.depts);
  const notes = (data.notes || []).length ? `<ul class="text-small dept-notes">${data.notes.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : "";
  const sourceLine = `<p class="text-tiny dept-source">기준: ${esc(data.basis || "-")}${
    data.sourceUrl ? ` · <a href="${esc(data.sourceUrl)}" target="_blank" rel="noopener noreferrer">출처 보기 ↗</a>` : ""
  }${data.confidence && data.confidence !== "high" ? " · 2027 수시 모집단위와 다를 수 있으니 모집요강으로 꼭 확인하세요." : ""}</p>`;
  if (!all.length) {
    return `<p class="text-small" style="margin:0;">학과(모집단위) 목록을 공식 자료에서 확인하지 못했어요. 대학 입학처 모집요강을 확인해 주세요.</p>${notes}${sourceLine}`;
  }
  const counts = {};
  all.forEach((d) => (counts[d.track] = (counts[d.track] || 0) + 1));
  const presentTracks = DEPT_TRACKS.filter((t) => counts[t]);
  const chips = presentTracks.length > 1
    ? `<div class="dept-filter" role="group" aria-label="계열별로 보기">
        <button type="button" class="dept-filter-btn active" data-track="all" aria-pressed="true">전체 ${all.length}</button>
        ${presentTracks.map((t) => `<button type="button" class="dept-filter-btn ${DEPT_TRACK_CLASS[t]}" data-track="${t}" aria-pressed="false"><span class="dept-dot" aria-hidden="true"></span>${t} ${counts[t]}</button>`).join("")}
      </div>`
    : `<p class="text-small" style="margin:0 0 8px;">모집단위 ${all.length}개</p>`;
  const multiCampus = new Set(colleges.map((c) => c.campus || "")).size > 1;
  const groups = colleges
    .map((c) => `<div class="dept-college">
        <div class="dept-college-name">${esc(c.name)}${multiCampus && c.campus ? ` <span class="dept-campus">${esc(c.campus)}</span>` : ""}</div>
        <ul class="dept-list">${c.depts
          .map((d) => `<li class="dept-item ${DEPT_TRACK_CLASS[d.track] || ""}" data-track="${esc(d.track)}" data-name="${esc(d.name)}"><span class="dept-dot" aria-hidden="true"></span><span class="dept-item-name">${esc(d.name)}<span class="visually-hidden"> (${esc(d.track)})</span></span>${deptCutChipHTML(data.schoolId, d)}</li>`)
          .join("")}</ul>
      </div>`)
    .join("");
  return `${chips}${deptCutLegendHTML()}<div class="dept-groups">${groups}</div>${notes}${sourceLine}`;
}

/* ---------- 학과별 예상컷(deptcut.js의 추정 로직 사용) ---------- */
const DEPT_TRACK_CODE = { 인문: "인", 자연: "자", 예체능: "예", 통합: "통" };
const TIER_CUT_CLASS = { 상향: "tier-up", 적정: "tier-match", 하향: "tier-down" };
let notesGrade = getSavedFilter().grade;

function deptCutChipHTML(schoolId, d) {
  const est = estimateDeptCut(schoolId, d.name, DEPT_TRACK_CODE[d.track]);
  if (!est) return "";
  const title = est.estimated ? `추정 근거: ${est.basis}${est.artNote ? ` · ${est.artNote}` : ""}` : "예시 데이터";
  return `<span class="dept-cut" data-cut="${est.cut}" title="${esc(title)}"><span class="visually-hidden">예상컷 </span>${est.cut.toFixed(1)}${est.estimated ? "" : "*"}</span>`;
}

function deptCutLegendHTML() {
  return `<p class="text-tiny dept-cut-legend">오른쪽 숫자는 <b>예상 등급컷</b>이에요. 색은 내 등급(<b class="dept-cut-grade">${notesGrade}</b>등급) 기준
    <span class="dept-cut tier-up">상향</span> <span class="dept-cut tier-match">적정</span> <span class="dept-cut tier-down">하향</span>.
    *표시는 예시 데이터, 나머지는 학교 기준컷과 학과 유형으로 낸 추정치(실제 입결 아님)예요.</p>`;
}

// 등급이 바뀌면 이미 펼친 학과 목록의 색(상향·적정·하향)만 다시 칠한다
function paintDeptCuts(root = document) {
  root.querySelectorAll(".dept-item .dept-cut").forEach((el) => {
    const tier = computeTier(Number(el.dataset.cut), notesGrade);
    el.classList.remove("tier-up", "tier-match", "tier-down", "tier-none");
    el.classList.add(TIER_CUT_CLASS[tier] || "tier-none");
  });
  root.querySelectorAll(".dept-cut-grade").forEach((el) => (el.textContent = notesGrade));
}

function bindDeptFilter(slot) {
  slot.querySelectorAll(".dept-filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const track = btn.dataset.track;
      slot.querySelectorAll(".dept-filter-btn").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", String(on));
      });
      slot.querySelectorAll(".dept-item").forEach((li) => (li.hidden = track !== "all" && li.dataset.track !== track));
      slot.querySelectorAll(".dept-college").forEach((g) => (g.hidden = !g.querySelector(".dept-item:not([hidden])")));
    });
  });
}

function fillSchoolDepts(item) {
  const slot = item.querySelector(".dept-slot");
  if (!slot || slot.dataset.loaded) return;
  slot.dataset.loaded = "1";
  loadSchoolDepts(item.id)
    .then((data) => {
      slot.innerHTML = deptSectionHTML({ ...data, schoolId: item.id });
      paintDeptCuts(slot);
      bindDeptFilter(slot);
      highlightDeptMatches(item);
    })
    .catch(() => {
      slot.innerHTML = `<p class="text-small" style="margin:0;">학과(모집단위) 정보는 준비 중이에요. 대학 입학처 모집요강을 확인해 주세요.</p>`;
      delete slot.dataset.loaded;
    });
}

function fillSchoolDetail(item) {
  fillSchoolDepts(item);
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

// 지역 필터 정렬: 수도권 → 강원 → 충청 → 호남 → 영남 → 제주 순
const REGION_ORDER = ["서울", "경기", "인천", "강원", "대전", "세종", "충북", "충남", "광주", "전북", "전남", "대구", "경북", "부산", "울산", "경남", "제주"];
function regionOrder(r) {
  const i = REGION_ORDER.indexOf(r);
  return i === -1 ? REGION_ORDER.length : i;
}

function renderRegionFilter() {
  const wrap = document.getElementById("regionFilter");
  if (!wrap) return;
  const counts = {};
  SCHOOLS.forEach((s) => (counts[s.region] = (counts[s.region] || 0) + 1));
  const opts = [`<option value="all">전체 지역 (${SCHOOLS.length})</option>`]
    .concat(Object.entries(counts).sort(([a], [b]) => regionOrder(a) - regionOrder(b)).map(([r, c]) => `<option value="${esc(r)}">${esc(r)} (${c})</option>`))
    .join("");
  wrap.innerHTML = `<div class="list-toolbar">
      <div class="list-toolbar-field">
        <label class="text-small" for="regionSelect">지역</label>
        <select id="regionSelect" class="grade-select">${opts}</select>
      </div>
      <div class="list-toolbar-field dept-search">
        <label class="text-small" for="deptSearch">학과 검색</label>
        <input id="deptSearch" class="grade-select" type="search" placeholder="예: 컴퓨터, 간호, 경영" autocomplete="off">
      </div>
    </div>
    <p id="deptSearchStatus" class="text-small dept-search-status" aria-live="polite" hidden></p>`;
  wrap.querySelector("#regionSelect").addEventListener("change", (e) => {
    notesRegionFilter = e.target.value;
    applyListFilters();
  });
  const input = wrap.querySelector("#deptSearch");
  let timer = null;
  input.addEventListener("focus", () => loadDeptIndex().catch(() => {}), { once: true });
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      notesDeptQuery = input.value.trim();
      if (!notesDeptQuery) return applyListFilters();
      loadDeptIndex()
        .then(applyListFilters)
        .catch(() => showDeptSearchStatus("학과 검색 자료를 불러오지 못했어요. 새로고침 후 다시 시도해 주세요."));
    }, 150);
  });
}

/* ---------- 학과 검색 ----------
   js/departments/index.js(학교별 학과명 색인)를 검색창을 처음 쓸 때 불러와,
   검색어가 들어간 학과가 있는 학교만 목록에 남기고 일치하는 학과명을 보여준다. */
let notesDeptQuery = "";
let deptIndexPromise = null;
function loadDeptIndex() {
  if (window.DEPT_INDEX) return Promise.resolve(window.DEPT_INDEX);
  if (!deptIndexPromise) {
    deptIndexPromise = new Promise((resolve, reject) => {
      const sc = document.createElement("script");
      sc.src = `${ASSET_BASE}js/departments/index.js`;
      sc.onload = () => (window.DEPT_INDEX ? resolve(window.DEPT_INDEX) : reject());
      sc.onerror = () => {
        deptIndexPromise = null;
        reject();
      };
      document.head.appendChild(sc);
    });
  }
  return deptIndexPromise;
}

function normalizeDeptQuery(s) {
  return String(s || "").replace(/\s+/g, "").toLowerCase();
}

function matchDepts(schoolId, q) {
  const list = (window.DEPT_INDEX || {})[schoolId] || [];
  return list.filter((name) => normalizeDeptQuery(name).includes(q));
}

function showDeptSearchStatus(text) {
  const el = document.getElementById("deptSearchStatus");
  if (!el) return;
  el.textContent = text || "";
  el.hidden = !text;
}

// 펼친 학교의 학과 목록에서 검색어와 일치하는 학과를 강조
function highlightDeptMatches(item) {
  const q = normalizeDeptQuery(notesDeptQuery);
  item.querySelectorAll(".dept-item").forEach((li) => li.classList.toggle("is-match", !!q && normalizeDeptQuery(li.dataset.name).includes(q)));
}

// 지역 필터 + 학과 검색을 함께 적용(상세보기 중에는 건너뜀)
function applyListFilters() {
  if (document.body.classList.contains("detail-mode")) return;
  const q = normalizeDeptQuery(notesDeptQuery);
  const indexed = window.DEPT_INDEX ? Object.keys(window.DEPT_INDEX).length : 0;
  let schoolCount = 0;
  let deptCount = 0;
  document.querySelectorAll("#schoolAccordionList .accordion-item").forEach((item) => {
    const regionOk = notesRegionFilter === "all" || item.dataset.region === notesRegionFilter;
    const matches = q ? matchDepts(item.id, q) : [];
    const show = regionOk && (!q || matches.length > 0);
    item.hidden = !show;
    const box = item.querySelector(".dept-match");
    if (box) {
      box.hidden = !q || !matches.length;
      box.textContent = matches.length ? `학과 · ${matches.slice(0, 4).join(", ")}${matches.length > 4 ? ` 외 ${matches.length - 4}개` : ""}` : "";
    }
    highlightDeptMatches(item);
    if (show) {
      schoolCount += 1;
      deptCount += matches.length;
    }
  });
  if (!q) return showDeptSearchStatus("");
  const where = notesRegionFilter === "all" ? "" : `${notesRegionFilter} 지역 · `;
  showDeptSearchStatus(
    schoolCount
      ? `${where}'${notesDeptQuery}' 학과가 있는 학교 ${schoolCount}곳 · 학과 ${deptCount}개 (학과 정보가 있는 ${indexed}개 학교에서 검색)`
      : `${where}'${notesDeptQuery}'이(가) 들어간 학과를 찾지 못했어요. 더 짧은 단어(예: 컴퓨터, 간호)로 검색해 보세요.`
  );
}

function renderSchoolAccordions() {
  const wrap = document.getElementById("schoolAccordionList");
  if (!wrap) return;
  wrap.innerHTML = SCHOOLS.map(schoolAccordionItemHTML).join("");

  wrap.querySelectorAll("[data-accordion-toggle]").forEach((header) => {
    header.addEventListener("click", () => {
      if (document.body.classList.contains("detail-mode")) return; // 상세보기에서는 항상 펼친 상태 유지
      const item = header.closest(".accordion-item");
      const isOpen = item.classList.toggle("open");
      header.setAttribute("aria-expanded", String(isOpen));
      if (isOpen) fillSchoolDetail(item);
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
  target.querySelector("[data-accordion-toggle]")?.setAttribute("aria-expanded", "true");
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
  applyListFilters();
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
    notesGrade = grade;
    paintDeptCuts();
  });
});
