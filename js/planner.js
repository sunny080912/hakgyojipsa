/* ============================================================
   planner.js - 입시일정 페이지의 "내 수시 6장 플래너"
   · 일반 대학 6칸 + 과학기술원(6회 제한 제외) 칸
   · 학교마다 실제 응시할 고사(논술/면접의 계열·전형)를 골라 날짜 충돌을 자동 확인
   · 선택 내용은 이 브라우저에만 저장(로그인 없음)
   ============================================================ */

// 수시 6회 제한에서 제외되는 특별법 학교(과학기술원). POSTECH은 일반 대학이라 6장에 포함
const SPECIAL_ACT_SCHOOLS = ["kaist", "gist", "dgist", "unist"];
const PLAN_SLOTS = 6;
const SPECIAL_SLOTS = 4;
const WIDE_RANGE_DAYS = 7; // 이보다 긴 기간(예: 09.29 ~ 12.06)은 날짜를 특정할 수 없어 '확인 필요'로 처리
const PLAN_STORAGE_KEY = "univNavigator.myPlan.v1";

let myPlan = loadPlan();
let calendarViewMode = "all"; // all | mine

/* ---------- 저장 ---------- */
function emptyPlan() {
  return {
    slots: Array.from({ length: PLAN_SLOTS }, () => ({ schoolId: "", exam: "" })),
    special: Array.from({ length: SPECIAL_SLOTS }, () => ({ schoolId: "", exam: "" })),
  };
}

function loadPlan() {
  try {
    const raw = localStorage.getItem(PLAN_STORAGE_KEY);
    if (!raw) return emptyPlan();
    const saved = JSON.parse(raw);
    const base = emptyPlan();
    ["slots", "special"].forEach((k) => {
      (saved[k] || []).slice(0, base[k].length).forEach((s, i) => {
        if (s && getSchoolById(s.schoolId)) base[k][i] = { schoolId: s.schoolId, exam: s.exam || "" };
      });
    });
    return base;
  } catch (e) {
    return emptyPlan();
  }
}

function savePlan() {
  try {
    localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(myPlan));
  } catch (e) {
    /* 저장이 막힌 환경(시크릿 모드 등)에서는 화면에서만 유지 */
  }
}

function allPlanEntries() {
  return [
    ...myPlan.slots.map((s, i) => ({ ...s, group: "slots", index: i, no: i + 1 })),
    ...myPlan.special.map((s, i) => ({ ...s, group: "special", index: i, no: `과${i + 1}` })),
  ].filter((e) => e.schoolId);
}

function planSchoolIds() {
  return allPlanEntries().map((e) => e.schoolId);
}

/* ---------- 고사(응시 일정) 선택지 ----------
   한 번의 지원은 하나의 전형이므로 논술·면접 중 실제로 볼 고사 하나를 고른다.
   계열·전형별로 날짜가 갈리는 경우(예: 자연 11.21 / 인문 11.22) 각각을 선택지로 만든다. */
function examOptions(school) {
  const opts = [];
  [["수시논술", "논술"], ["수시면접", "면접"]].forEach(([key, name]) => {
    const v = school.일정 && school.일정[key];
    if (!v) return;
    if (typeof v === "object") {
      Object.entries(v).forEach(([sub, range]) => range && opts.push({ id: `${key}|${sub}`, key, sub, range, label: `${name} · ${sub} (${range})` }));
    } else {
      opts.push({ id: `${key}|`, key, sub: "", range: v, label: `${name} (${v})` });
    }
  });
  opts.push({ id: "none", key: null, sub: "", range: null, label: "고사 없음 (교과·서류 전형)" });
  return opts;
}

function selectedExam(entry) {
  const school = getSchoolById(entry.schoolId);
  if (!school) return null;
  const opts = examOptions(school);
  return opts.find((o) => o.id === entry.exam) || null;
}

// 기간 문자열을 날짜 목록으로 펼침. 너무 긴 기간은 wide=true
function expandRange(range) {
  const start = firstDateInRange(range);
  const end = lastDateInRange(range);
  const days = Math.round((end - start) / 86400000) + 1;
  if (days > WIDE_RANGE_DAYS) return { wide: true, dates: [] };
  const dates = [];
  for (let i = 0; i < days; i++) dates.push(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  return { wide: false, dates };
}

const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];
function dayLabel(d) {
  return `${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}(${WEEKDAY[d.getDay()]})`;
}

/* ---------- 충돌 분석 ----------
   충돌: 서로 다른 학교의 논술·면접이 같은 날
   이동 주의: 하루 차이 + 지역이 다름
   확인 필요: 고사를 아직 안 골랐거나, 날짜가 너무 넓게 잡혀 있음 */
function analyzePlan() {
  const entries = allPlanEntries();
  const byDay = {};
  const status = {}; // key: group-index → { state, notes[] }
  entries.forEach((e) => {
    const k = `${e.group}-${e.index}`;
    status[k] = { state: "ok", notes: [] };
    const school = getSchoolById(e.schoolId);
    const opts = examOptions(school);
    const exam = selectedExam(e);
    if (!exam) {
      status[k] = { state: "pending", notes: [opts.length > 1 ? "응시할 고사를 골라 주세요" : "고사 없음"] };
      if (opts.length === 1) status[k] = { state: "ok", notes: ["고사 없음"] };
      return;
    }
    if (!exam.range) return;
    const { wide, dates } = expandRange(exam.range);
    if (wide) {
      status[k] = { state: "check", notes: [`고사 기간이 넓어요(${exam.range}). 정확한 날짜를 모집요강에서 확인해 주세요`] };
      return;
    }
    dates.forEach((d) => {
      const dk = dateKey(d);
      (byDay[dk] = byDay[dk] || { date: d, items: [] }).items.push({ entry: e, k, school, exam });
    });
  });

  const conflicts = [];
  Object.values(byDay).forEach(({ date, items }) => {
    const schools = [...new Set(items.map((i) => i.entry.schoolId))];
    if (schools.length > 1) {
      conflicts.push({ date, items });
      items.forEach((i) => {
        status[i.k].state = "conflict";
        status[i.k].notes.push(`${dayLabel(date)} ${items.filter((x) => x.k !== i.k).map((x) => x.school.name).join("·")}와(과) 같은 날`);
      });
    }
  });
  conflicts.sort((a, b) => a.date - b.date);

  // 하루 차이 + 지역 다름 → 이동 주의
  const travel = [];
  const days = Object.values(byDay).sort((a, b) => a.date - b.date);
  for (let i = 0; i < days.length - 1; i++) {
    const a = days[i], b = days[i + 1];
    if (Math.round((b.date - a.date) / 86400000) !== 1) continue;
    a.items.forEach((x) =>
      b.items.forEach((y) => {
        if (x.entry.schoolId === y.entry.schoolId || x.school.region === y.school.region) return;
        travel.push({ a: x, b: y, dateA: a.date, dateB: b.date });
        [x, y].forEach((it) => {
          if (status[it.k].state === "ok") status[it.k].state = "travel";
          status[it.k].notes.push(`${dayLabel(a.date)}~${dayLabel(b.date)} 연속 일정(${x.school.region}→${y.school.region}) 이동 주의`);
        });
      })
    );
  }
  return { status, conflicts, travel, conflictDays: new Set(conflicts.map((c) => dateKey(c.date))) };
}

/* ---------- 화면 ---------- */
const STATE_CHIP = {
  ok: ["plan-ok", "확인 완료"],
  conflict: ["plan-conflict", "⚠ 일정 충돌"],
  travel: ["plan-travel", "이동 주의"],
  check: ["plan-check", "확인 필요"],
  pending: ["plan-check", "고사 선택"],
};

let editingSlot = null; // "group-index": 학교 이름을 눌러 다시 검색 중인 칸
let focusSlot = null; // 다시 그린 뒤 커서를 둘 칸

// 자주 쓰는 학교 별칭(검색 편의)
const SCHOOL_ALIASES = {
  kaist: ["카이스트", "KAIST"], gist: ["지스트", "GIST"], dgist: ["디지스트", "DGIST"], unist: ["유니스트", "UNIST"],
  postech: ["포스텍", "포항공대", "POSTECH"], korea: ["고대"], yonsei: ["연대"], skku: ["성대", "성균관"], snu: ["서울대"],
  ewha: ["이대"], sookmyung: ["숙대"], hufs: ["외대", "한국외대"], uos: ["시립대"], seoultech: ["과기대", "서울과기대"],
  koreatech: ["한기대", "코리아텍"], cau: ["중대"], khu: ["경희"], kau: ["항공대"], tukorea: ["한국공대", "산기대"],
  pnu: ["부산대"], knu: ["경북대"], cnu: ["충남대"], cbnu: ["충북대"], jnu: ["전남대"], jbnu: ["전북대"],
  yonsei_mirae: ["연세미래", "원주연세", "연대미래"], korea_sejong: ["고려세종", "고대세종"], gknu: ["안동대", "국립안동대"],
};

// 검색 후보: 띄어쓰기 무시, 학교명·약칭·별칭 일치. 다른 칸에서 이미 고른 학교는 제외
function searchSchools(group, index, query) {
  const q = query.trim().replace(/\s/g, "");
  if (!q) return { list: [], hint: "" };
  const current = myPlan[group][index].schoolId;
  const used = new Set(planSchoolIds().filter((id) => id !== current));
  const ql = q.toLowerCase();
  const match = (s) =>
    s.name.replace(/\s/g, "").includes(q) ||
    s.short.includes(q) ||
    s.id.includes(ql) ||
    (SCHOOL_ALIASES[s.id] || []).some((a) => a.toLowerCase().includes(ql));
  const pool = SCHOOLS.filter(match);
  const list = pool.filter((s) => (group === "special" ? SPECIAL_ACT_SCHOOLS.includes(s.id) : !SPECIAL_ACT_SCHOOLS.includes(s.id)) && !used.has(s.id)).slice(0, 8);
  let hint = "";
  if (group === "slots" && pool.some((s) => SPECIAL_ACT_SCHOOLS.includes(s.id))) hint = "과학기술원은 6장에 포함되지 않아요. 아래 '과학기술원 추가'에 넣어 주세요.";
  else if (pool.some((s) => used.has(s.id)) && !list.length) hint = "이미 다른 칸에 넣은 학교예요.";
  return { list, hint };
}

function searchBoxHTML(group, index, no) {
  return `<div class="plan-search" data-group="${group}" data-index="${index}">
      <input type="search" class="grade-select plan-search-input" placeholder="학교명 검색 (예: 고려대)" autocomplete="off"
        aria-label="${no}번 학교 검색" aria-autocomplete="list" aria-controls="planResults-${group}-${index}">
      <div class="plan-search-results" id="planResults-${group}-${index}" role="listbox" hidden></div>
    </div>`;
}

function slotRowHTML(group, index, entry, analysis) {
  const school = getSchoolById(entry.schoolId);
  const no = group === "special" ? `과${index + 1}` : index + 1;
  if (!school) {
    return `<div class="plan-slot is-empty">
      <span class="plan-no">${no}</span>
      ${searchBoxHTML(group, index, no)}
    </div>`;
  }
  const opts = examOptions(school);
  const st = analysis.status[`${group}-${index}`] || { state: "pending", notes: [] };
  const [chipCls, chipText] = STATE_CHIP[st.state];
  const ilj = school.일정 || {};
  return `<div class="plan-slot is-${st.state}">
      <span class="plan-no">${no}</span>
      <div class="plan-main">
        <div class="plan-row">
          ${
            editingSlot === `${group}-${index}`
              ? searchBoxHTML(group, index, no)
              : `<button type="button" class="plan-school-name" data-group="${group}" data-index="${index}" title="눌러서 다른 학교로 바꾸기">${school.name}<span class="plan-change">변경</span></button>`
          }
          <select class="grade-select plan-exam" data-group="${group}" data-index="${index}" aria-label="${school.name} 응시 고사 선택">
            ${opts.length > 1 ? `<option value="">응시할 고사 선택</option>` : ""}
            ${opts.map((o) => `<option value="${o.id}" ${o.id === entry.exam || (opts.length === 1 && o.id === "none") ? "selected" : ""}>${o.label}</option>`).join("")}
          </select>
          <span class="plan-chip ${chipCls}">${chipText}</span>
          <button type="button" class="plan-remove" data-group="${group}" data-index="${index}" aria-label="${school.name} 빼기">✕</button>
        </div>
        <div class="plan-meta">
          원서접수 ${ilj.수시원서접수 || "확인 필요"} · 최종발표 ${ilj.수시발표 || "확인 필요"} · 수능 최저 ${yesNoTextPlan(school.최저학력기준)}
          · <a href="notes.html#${school.id}">상세보기</a>
        </div>
        ${st.notes.length && st.state !== "ok" ? `<div class="plan-note">${st.notes.map((n) => `<div>${n}</div>`).join("")}</div>` : ""}
        <div class="plan-actions">
          <button type="button" class="btn plan-alt-btn${st.state === "conflict" || st.state === "travel" ? " is-strong" : ""}" data-group="${group}" data-index="${index}" aria-expanded="${altOpen === `${group}-${index}`}">
            ${altOpen === `${group}-${index}` ? "대안 학교 닫기" : st.state === "conflict" ? "⚠ 겹치지 않는 대안 학교 찾기" : "다른 학교 찾기"}
          </button>
        </div>
        ${altOpen === `${group}-${index}` ? altPanelHTML(group, index) : ""}
      </div>
    </div>`;
}


/* ---------- 2차: 대안 학교 추천 ----------
   다른 칸에서 고른 논술·면접 날짜와 겹치지 않는 학교·고사를 찾아준다. */
let altOpen = null; // 대안 패널이 열린 칸 "group-index"
let altFilters = { type: "same", region: "all", noMin: false, sort: "region", limit: 8 };

function examTypeName(key) {
  return key === "수시논술" ? "논술" : key === "수시면접" ? "면접" : "고사 없음";
}

// 다른 칸들이 차지한 날짜(넓은 기간은 판단 불가라 제외)
function occupiedDates(exceptKey) {
  const set = new Set();
  allPlanEntries().forEach((e) => {
    if (`${e.group}-${e.index}` === exceptKey) return;
    const exam = selectedExam(e);
    if (!exam || !exam.range) return;
    const { wide, dates } = expandRange(exam.range);
    if (!wide) dates.forEach((d) => set.add(dateKey(d)));
  });
  return set;
}

function findAlternatives(group, index) {
  const key = `${group}-${index}`;
  const entry = myPlan[group][index];
  const current = getSchoolById(entry.schoolId);
  const curExam = selectedExam({ ...entry });
  const curType = curExam ? curExam.key : null; // null = 고사 없음 또는 미선택
  const curDate = curExam && curExam.range ? firstDateInRange(curExam.range) : null;
  const busy = occupiedDates(key);
  const used = new Set(planSchoolIds());
  const results = [];
  SCHOOLS.forEach((s) => {
    if (used.has(s.id)) return;
    if (group === "special" ? !SPECIAL_ACT_SCHOOLS.includes(s.id) : SPECIAL_ACT_SCHOOLS.includes(s.id)) return;
    if (altFilters.region === "same" && current && s.region !== current.region) return;
    if (altFilters.noMin && s.최저학력기준 !== false) return;
    const ok = examOptions(s).filter((o) => {
      if (altFilters.type === "same" && curExam && (o.key || null) !== curType) return false;
      if (!o.range) return true; // 고사 없음(교과·서류): 날짜 충돌 없음
      const { wide, dates } = expandRange(o.range);
      if (wide) return false; // 날짜를 특정할 수 없는 고사는 추천하지 않음
      return dates.every((d) => !busy.has(dateKey(d)));
    });
    if (!ok.length) return;
    // 같은 유형 중 날짜가 있는 고사 우선
    const best = ok.find((o) => o.range) || ok[0];
    results.push({ school: s, option: best, sameRegion: current && s.region === current.region, date: best.range ? firstDateInRange(best.range) : null });
  });
  const byName = (a, b) => a.school.name.localeCompare(b.school.name, "ko");
  if (altFilters.sort === "date" && curDate) {
    results.sort((a, b) => (a.date ? Math.abs(a.date - curDate) : 9e15) - (b.date ? Math.abs(b.date - curDate) : 9e15) || byName(a, b));
  } else if (altFilters.sort === "name") {
    results.sort(byName);
  } else {
    results.sort((a, b) => (b.sameRegion ? 1 : 0) - (a.sameRegion ? 1 : 0) || byName(a, b));
  }
  return { results, current, curExam };
}

function altPanelHTML(group, index) {
  const { results, current, curExam } = findAlternatives(group, index);
  const shown = results.slice(0, altFilters.limit);
  const f = altFilters;
  return `<div class="plan-alt" data-group="${group}" data-index="${index}">
      <div class="plan-alt-head">
        <b>대안 학교</b>
        <span class="text-small">다른 칸의 논술·면접 날짜와 겹치지 않는 학교만 보여드려요.</span>
      </div>
      <div class="plan-alt-filters">
        <select class="grade-select" data-alt="type" aria-label="고사 유형">
          <option value="same" ${f.type === "same" ? "selected" : ""}>${curExam ? `같은 유형(${examTypeName(curExam.key)})` : "같은 유형"}</option>
          <option value="all" ${f.type === "all" ? "selected" : ""}>모든 유형</option>
        </select>
        <select class="grade-select" data-alt="region" aria-label="지역">
          <option value="all" ${f.region === "all" ? "selected" : ""}>전체 지역</option>
          <option value="same" ${f.region === "same" ? "selected" : ""}>같은 지역(${current ? current.region : "-"})</option>
        </select>
        <select class="grade-select" data-alt="sort" aria-label="정렬">
          <option value="region" ${f.sort === "region" ? "selected" : ""}>같은 지역 먼저</option>
          <option value="date" ${f.sort === "date" ? "selected" : ""}>고사일 가까운 순</option>
          <option value="name" ${f.sort === "name" ? "selected" : ""}>가나다순</option>
        </select>
        <label class="sched-check"><input type="checkbox" data-alt="noMin" ${f.noMin ? "checked" : ""}> 수능 최저 없는 학교만</label>
      </div>
      ${
        shown.length
          ? `<div class="plan-alt-list">${shown
              .map(
                (r) => `<div class="plan-alt-item">
              ${schoolBadgeHTML(r.school.id, "sm")}
              <div class="plan-alt-info">
                <div><b>${r.school.name}</b> <span class="plan-result-meta">· ${r.school.region}</span></div>
                <div class="plan-alt-meta">${examTypeName(r.option.key)}${r.option.sub ? " · " + r.option.sub : ""}${r.option.range ? ` <b>${r.option.range}</b>` : ""}
                  · 수능 최저 ${yesNoTextPlan(r.school.최저학력기준)}${r.school.경쟁률 && r.school.경쟁률["2027"] ? ` · 2027 경쟁률 ${r.school.경쟁률["2027"]}：1` : ""}</div>
              </div>
              <button type="button" class="btn plan-alt-pick" data-id="${r.school.id}" data-exam="${r.option.id}">이 학교로 바꾸기</button>
            </div>`
              )
              .join("")}</div>
            <div class="plan-alt-foot text-small">
              ${results.length}곳 중 ${shown.length}곳 표시
              ${results.length > shown.length ? `<button type="button" class="btn" data-alt-more>더 보기</button>` : ""}
              <button type="button" class="btn" data-alt-close>닫기</button>
            </div>`
          : `<div class="plan-result-empty">조건에 맞는 학교가 없어요. 고사 유형을 '모든 유형'으로 바꾸거나 지역 조건을 풀어 보세요. <button type="button" class="btn" data-alt-close>닫기</button></div>`
      }
    </div>`;
}

function bindAltPanel(wrap) {
  const panel = wrap.querySelector(".plan-alt");
  if (!panel) return;
  const { group } = panel.dataset;
  const index = Number(panel.dataset.index);
  panel.querySelectorAll("[data-alt]").forEach((el) =>
    el.addEventListener("change", () => {
      altFilters[el.dataset.alt] = el.type === "checkbox" ? el.checked : el.value;
      altFilters.limit = 8;
      renderPlanner();
    })
  );
  const more = panel.querySelector("[data-alt-more]");
  if (more) more.addEventListener("click", () => { altFilters.limit += 8; renderPlanner(); });
  panel.querySelectorAll("[data-alt-close]").forEach((b) => b.addEventListener("click", () => { altOpen = null; renderPlanner(); }));
  panel.querySelectorAll(".plan-alt-pick").forEach((b) =>
    b.addEventListener("click", () => {
      myPlan[group][index] = { schoolId: b.dataset.id, exam: b.dataset.exam };
      altOpen = null;
      onPlanChanged();
    })
  );
}

/* ---------- 2차: 내 지원 학교 비교표 ---------- */
function compareTableHTML(analysis) {
  const entries = allPlanEntries();
  if (!entries.length) return "";
  const rows = entries
    .map((e) => {
      const s = getSchoolById(e.schoolId);
      const exam = selectedExam(e);
      const st = analysis.status[`${e.group}-${e.index}`] || { state: "pending" };
      const [chipCls, chipText] = STATE_CHIP[st.state];
      const ilj = s.일정 || {};
      const examText = !exam ? "고사 선택 전" : exam.range ? `${examTypeName(exam.key)}${exam.sub ? "·" + exam.sub : ""} <b>${exam.range}</b>` : "고사 없음(교과·서류)";
      const minText = exam && exam.key === "수시논술" && s.논술최저 ? s.논술최저 : s.최저요약 || "확인 필요";
      const rate = s.경쟁률 && s.경쟁률["2027"] ? `${s.경쟁률["2027"]}：1` : "확인 필요";
      return `<tr class="is-${st.state}">
        <td data-label="순번"><span class="cell">${e.no}</span></td>
        <td data-label="학교"><span class="cell"><a href="notes.html#${s.id}"><b>${s.name}</b></a><div class="plan-result-meta">${s.region}</div></span></td>
        <td data-label="응시 고사"><span class="cell">${examText}</span></td>
        <td data-label="원서접수"><span class="cell">${ilj.수시원서접수 || "확인 필요"}</span></td>
        <td data-label="최종발표"><span class="cell">${ilj.수시발표 || "확인 필요"}</span></td>
        <td data-label="수능 최저" class="plan-cmp-min"><span class="cell">${minText}</span></td>
        <td data-label="2027 경쟁률"><span class="cell">${rate}</span></td>
        <td data-label="상태"><span class="cell"><span class="plan-chip ${chipCls}">${chipText}</span></span></td>
      </tr>`;
    })
    .join("");
  return `<div class="plan-compare-wrap">
      <h3 class="plan-compare-title">내 지원 학교 비교</h3>
      <div class="table-wrap plan-compare">
        <table>
          <thead><tr><th>순번</th><th>학교</th><th>응시 고사</th><th>원서접수</th><th>최종발표</th><th>수능 최저</th><th>2027 경쟁률</th><th>상태</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <p class="text-small" style="margin:6px 0 0;color:var(--color-muted);">수능 최저는 응시 고사가 논술이면 논술전형 기준, 그 외에는 학교 전체 요약이에요. 정확한 기준은 상세보기에서 확인해 주세요.</p>
    </div>`;
}

function yesNoTextPlan(v) {
  return v === true ? "있음" : v === false ? "없음" : "확인 필요";
}

function renderPlanner() {
  const wrap = document.getElementById("planner");
  if (!wrap) return;
  const analysis = analyzePlan();
  const count = myPlan.slots.filter((s) => s.schoolId).length;
  const specialCount = myPlan.special.filter((s) => s.schoolId).length;

  const unresolved = allPlanEntries()
    .filter((e) => ["pending", "check"].includes((analysis.status[`${e.group}-${e.index}`] || {}).state))
    .map((e) => getSchoolById(e.schoolId).name);
  const conflictHTML = analysis.conflicts.length
    ? `<div class="plan-alert is-conflict">
        <b>⚠ 일정이 겹치는 날이 ${analysis.conflicts.length}일 있어요</b>
        <ul>${analysis.conflicts
          .map((c) => `<li><b>${dayLabel(c.date)}</b> ${[...new Set(c.items.map((i) => `${i.school.name}(${i.exam.key === "수시논술" ? "논술" : "면접"}${i.exam.sub ? "·" + i.exam.sub : ""})`))].join(", ")}</li>`)
          .join("")}</ul>
        <p>같은 날 두 학교 고사를 모두 볼 수 없어요. 시험 시간이 오전·오후로 나뉘는지 모집요강에서 확인하거나, 학교를 바꿔 보세요.</p>
      </div>`
    : unresolved.length
    ? `<div class="plan-alert is-travel">아직 확인이 끝나지 않은 학교가 ${unresolved.length}곳 있어요(${unresolved.join(", ")}). 응시할 고사를 고르거나 날짜를 확인하면 충돌 여부를 알려드려요.</div>`
    : count + specialCount > 1
    ? `<div class="plan-alert is-ok">✓ 선택한 학교끼리 논술·면접 날짜가 겹치지 않아요.</div>`
    : "";
  const travelHTML = analysis.travel.length
    ? `<div class="plan-alert is-travel">이동 주의 ${analysis.travel.length}건 · 하루 간격으로 다른 지역 고사가 있어요. 이동 시간을 확인해 주세요.</div>`
    : "";

  wrap.innerHTML = `
    <div class="plan-head">
      <div>
        <h2 class="card-title" style="margin:0;">내 수시 6장 플래너</h2>
        <p class="text-small" style="margin:4px 0 0;">지원할 학교와 응시할 고사를 고르면 날짜 충돌을 바로 확인해 드려요. 이 브라우저에 자동 저장돼요.</p>
      </div>
      <div class="plan-count"><b>${count}</b> / ${PLAN_SLOTS}장${specialCount ? ` <span class="text-small">+ 과학기술원 ${specialCount}</span>` : ""}</div>
    </div>
    ${conflictHTML}${travelHTML}
    <div class="plan-slots">${myPlan.slots.map((s, i) => slotRowHTML("slots", i, s, analysis)).join("")}</div>
    <details class="plan-special" ${specialCount ? "open" : ""}>
      <summary>과학기술원 추가 (KAIST·GIST·DGIST·UNIST, 수시 6회 제한에 포함되지 않아요)</summary>
      <div class="plan-slots">${myPlan.special.map((s, i) => slotRowHTML("special", i, s, analysis)).join("")}</div>
    </details>
    ${compareTableHTML(analysis)}
    <div class="plan-foot">
      <span class="text-small">충돌은 날짜 기준으로 판단해요. 시험 시간은 데이터에 없어서 같은 날 오전·오후 응시 가능 여부는 모집요강에서 확인해 주세요.</span>
      ${count + specialCount ? `<button type="button" class="btn" id="planReset">전체 비우기</button>` : ""}
    </div>`;

  wrap.querySelectorAll(".plan-search").forEach(initSearchBox);
  wrap.querySelectorAll(".plan-alt-btn").forEach((btn) =>
    btn.addEventListener("click", () => {
      const k = `${btn.dataset.group}-${btn.dataset.index}`;
      altOpen = altOpen === k ? null : k;
      altFilters.limit = 8;
      renderPlanner();
    })
  );
  bindAltPanel(wrap);
  wrap.querySelectorAll(".plan-school-name").forEach((btn) =>
    btn.addEventListener("click", () => {
      editingSlot = `${btn.dataset.group}-${btn.dataset.index}`;
      focusSlot = editingSlot;
      renderPlanner();
    })
  );
  wrap.querySelectorAll(".plan-exam").forEach((sel) =>
    sel.addEventListener("change", () => {
      const { group, index } = sel.dataset;
      myPlan[group][index].exam = sel.value;
      onPlanChanged();
    })
  );
  wrap.querySelectorAll(".plan-remove").forEach((btn) =>
    btn.addEventListener("click", () => {
      const { group, index } = btn.dataset;
      myPlan[group][index] = { schoolId: "", exam: "" };
      if (altOpen === `${group}-${index}`) altOpen = null;
      onPlanChanged();
    })
  );
  const reset = document.getElementById("planReset");
  if (reset)
    reset.addEventListener("click", () => {
      if (!window.confirm("선택한 학교를 모두 비울까요?")) return;
      myPlan = emptyPlan();
      onPlanChanged();
    });
  renderViewToggle();
  if (focusSlot) {
    const input = wrap.querySelector(`.plan-search[data-group="${focusSlot.split("-")[0]}"][data-index="${focusSlot.split("-")[1]}"] .plan-search-input`);
    if (input) input.focus();
    focusSlot = null;
  }
}

function setPlanSchool(group, index, id) {
  const school = getSchoolById(id);
  const opts = school ? examOptions(school) : [];
  myPlan[group][index] = { schoolId: id, exam: opts.length === 1 ? "none" : opts.length === 2 ? opts[0].id : "" };
  editingSlot = null;
  onPlanChanged();
  // 다음 빈 칸으로 커서 이동(연속 입력 편의)
  const next = myPlan[group].findIndex((s) => !s.schoolId);
  if (next >= 0) {
    const input = document.querySelector(`.plan-search[data-group="${group}"][data-index="${next}"] .plan-search-input`);
    if (input) input.focus({ preventScroll: true });
  }
}

function initSearchBox(box) {
  const { group } = box.dataset;
  const index = Number(box.dataset.index);
  const input = box.querySelector(".plan-search-input");
  const results = box.querySelector(".plan-search-results");
  let items = [];
  let active = -1;

  function draw() {
    const { list, hint } = searchSchools(group, index, input.value);
    items = list;
    active = list.length ? 0 : -1;
    if (!input.value.trim()) {
      results.hidden = true;
      return;
    }
    results.innerHTML =
      list
        .map(
          (s, i) => `<button type="button" class="plan-result${i === active ? " is-active" : ""}" role="option" data-id="${s.id}">
            ${schoolBadgeHTML(s.id, "sm")}<span><b>${s.name}</b><span class="plan-result-meta"> · ${s.region}${s.논술 ? " · 논술" : ""}</span></span></button>`
        )
        .join("") + (hint || !list.length ? `<div class="plan-result-empty">${hint || "일치하는 학교가 없어요. 학교명을 다시 확인해 주세요."}</div>` : "");
    results.hidden = false;
    results.querySelectorAll(".plan-result").forEach((btn) =>
      btn.addEventListener("mousedown", (e) => {
        e.preventDefault(); // 입력창 blur보다 먼저 선택되도록
        setPlanSchool(group, index, btn.dataset.id);
      })
    );
  }
  function highlight() {
    results.querySelectorAll(".plan-result").forEach((el, i) => el.classList.toggle("is-active", i === active));
  }
  input.addEventListener("input", draw);
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" && items.length) {
      e.preventDefault();
      active = (active + 1) % items.length;
      highlight();
    } else if (e.key === "ArrowUp" && items.length) {
      e.preventDefault();
      active = (active - 1 + items.length) % items.length;
      highlight();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (items[active]) setPlanSchool(group, index, items[active].id);
    } else if (e.key === "Escape") {
      results.hidden = true;
      if (editingSlot) {
        editingSlot = null;
        renderPlanner();
      }
    }
  });
  input.addEventListener("blur", () =>
    setTimeout(() => {
      results.hidden = true;
      if (editingSlot === `${group}-${index}` && document.activeElement !== input) {
        editingSlot = null;
        renderPlanner();
      }
    }, 150)
  );
}

function onPlanChanged() {
  savePlan();
  if (calendarViewMode === "all" && planSchoolIds().length === 1) calendarViewMode = "mine";
  if (!planSchoolIds().length) calendarViewMode = "all";
  renderPlanner();
  if (typeof refreshCalendarViews === "function") refreshCalendarViews();
}

/* ---------- 달력 연동: 내 학교만 보기 ---------- */
function isMyEvent(e) {
  const entry = allPlanEntries().find((x) => x.schoolId === e.schoolId);
  if (!entry) return false;
  if (e.key === "수시논술" || e.key === "수시면접") {
    const exam = selectedExam(entry);
    return !!exam && exam.key === e.key && (exam.sub || "") === (e.sub || "");
  }
  return e.cls === "susi"; // 원서접수·발표는 항상 표시(정시 예시 일정은 제외)
}

function renderViewToggle() {
  const wrap = document.getElementById("calendarViewToggle");
  if (!wrap) return;
  const has = planSchoolIds().length > 0;
  wrap.innerHTML = `
    <button type="button" data-view="all" class="${calendarViewMode === "all" ? "active" : ""}">전체 학교</button>
    <button type="button" data-view="mine" class="${calendarViewMode === "mine" ? "active" : ""}" ${has ? "" : "disabled title=\"플래너에 학교를 먼저 추가해 주세요\""}>내 학교만${has ? ` (${planSchoolIds().length})` : ""}</button>`;
  wrap.querySelectorAll("[data-view]").forEach((b) =>
    b.addEventListener("click", () => {
      if (b.disabled) return;
      calendarViewMode = b.dataset.view;
      renderViewToggle();
      if (typeof refreshCalendarViews === "function") refreshCalendarViews();
    })
  );
}

document.addEventListener("DOMContentLoaded", () => {
  if (planSchoolIds().length) calendarViewMode = "mine";
  renderPlanner();
});
