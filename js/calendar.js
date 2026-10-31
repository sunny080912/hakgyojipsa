/* ============================================================
   calendar.js - calendar.html(2027학년도 입시일정 캘린더) 전용 렌더 로직
   일정은 학교 단위로 진행되어 계열(이과/문과) 필터의 영향을 받지 않는다.
   ============================================================ */

let calendarTypeFilter = "all";

// 2027학년도 입시 캘린더 범위: 2026년 9월(수시 원서접수) ~ 2027년 2월(정시 합격발표)
const CALENDAR_MONTHS = [
  { year: 2026, month: 8 }, // 9월 (month은 0-based)
  { year: 2026, month: 9 },
  { year: 2026, month: 10 },
  { year: 2026, month: 11 },
  { year: 2027, month: 0 },
  { year: 2027, month: 1 },
];

function findDefaultMonthIndex() {
  const today = new Date();
  const idx = CALENDAR_MONTHS.findIndex((m) => m.year === today.getFullYear() && m.month === today.getMonth());
  return idx >= 0 ? idx : 0;
}

let currentMonthIndex = findDefaultMonthIndex();
let selectedDateKey = dateKey(new Date());

function dateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getFilteredEvents() {
  const mine = typeof calendarViewMode !== "undefined" && calendarViewMode === "mine";
  return buildEventList().filter((e) => {
    if (mine && !isMyEvent(e)) return false;
    if (calendarTypeFilter === "all") return true;
    if (calendarTypeFilter === "essay") return e.key === "수시논술";
    return e.cls === calendarTypeFilter;
  });
}

function eventsByDateKey() {
  const map = {};
  getFilteredEvents().forEach((e) => {
    const key = dateKey(e.date);
    if (!map[key]) map[key] = [];
    map[key].push(e);
  });
  return map;
}

function renderCalendarGrid() {
  const { year, month } = CALENDAR_MONTHS[currentMonthIndex];
  const label = document.getElementById("calMonthLabel");
  if (label) label.textContent = `${year}년 ${month + 1}월`;

  document.getElementById("calPrevBtn").disabled = currentMonthIndex === 0;
  document.getElementById("calNextBtn").disabled = currentMonthIndex === CALENDAR_MONTHS.length - 1;

  const grid = document.getElementById("calendarGrid");
  if (!grid) return;

  const firstDay = new Date(year, month, 1);
  const startOffset = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const evMap = eventsByDateKey();
  const todayKey = dateKey(new Date());
  const conflictDays = typeof analyzePlan === "function" ? analyzePlan().conflictDays : new Set();

  let cells = "";
  for (let i = 0; i < startOffset; i++) {
    cells += `<div class="cal-cell cal-cell-empty"></div>`;
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const cellDate = new Date(year, month, d);
    const key = dateKey(cellDate);
    const dayEvents = evMap[key] || [];
    const isToday = key === todayKey;
    const isSelected = key === selectedDateKey;
    const dots = dayEvents
      .slice(0, 3)
      .map((e) => `<span class="cal-dot ${eventTagClass(e)}${typeof isMyEvent === "function" && isMyEvent(e) ? " mine" : ""}"></span>`)
      .join("");
    cells += `
      <button type="button" class="cal-cell${isToday ? " is-today" : ""}${isSelected ? " is-selected" : ""}${dayEvents.length ? " has-event" : ""}${conflictDays.has(key) ? " has-conflict" : ""}" data-date-key="${key}"${conflictDays.has(key) ? ' title="내 학교 일정 충돌"' : ""}>
        <span class="cal-day-num">${d}</span>
        <span class="cal-dots">${dots}</span>
      </button>`;
  }

  grid.innerHTML = cells;
  grid.querySelectorAll("[data-date-key]").forEach((cell) => {
    cell.addEventListener("click", () => {
      selectedDateKey = cell.dataset.dateKey;
      renderCalendarGrid();
      renderSelectedDateEvents();
    });
  });
}

function eventRowHTML(e) {
  return `
    <div class="timeline-item">
      <div class="timeline-date">${formatDateLabel(e.rangeStr)}<br>${ddayChipHTML(e.date)}</div>
      <div>
        ${schoolRowHTML(e.schoolId, "sm")}
        <div class="timeline-badges">
          <span class="event-tag ${eventTagClass(e)}">${e.label}</span>
          ${typeof isMyEvent === "function" && isMyEvent(e) ? `<span class="event-tag mine">내 지원</span>` : ""}
        </div>
      </div>
    </div>`;
}

function renderSelectedDateEvents() {
  const [y, m, d] = selectedDateKey.split("-").map(Number);
  const label = document.getElementById("selectedDateLabel");
  if (label) label.textContent = `${y}.${String(m).padStart(2, "0")}.${String(d).padStart(2, "0")} 일정`;

  const events = getFilteredEvents().filter((e) => dateKey(e.date) === selectedDateKey);
  const wrap = document.getElementById("selectedDateEvents");
  if (!wrap) return;
  wrap.innerHTML = events.length ? events.map(eventRowHTML).join("") : `<div class="empty-state">이 날짜에는 예정된 일정이 없어요.</div>`;
}

function renderAllUpcoming() {
  const wrap = document.getElementById("upcomingEvents");
  if (!wrap) return;
  const events = getFilteredEvents()
    .filter((e) => ddayInfo(e.date).state !== "past")
    .slice(0, 6);
  wrap.innerHTML = events.length ? events.map(eventRowHTML).join("") : `<div class="empty-state">예정된 일정이 없습니다.</div>`;
}

function initCalendarNav() {
  document.getElementById("calPrevBtn").addEventListener("click", () => {
    if (currentMonthIndex > 0) {
      currentMonthIndex--;
      renderCalendarGrid();
    }
  });
  document.getElementById("calNextBtn").addEventListener("click", () => {
    if (currentMonthIndex < CALENDAR_MONTHS.length - 1) {
      currentMonthIndex++;
      renderCalendarGrid();
    }
  });
}

function initCalendarTypeToggle() {
  const buttons = document.querySelectorAll("[data-type-btn]");
  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      calendarTypeFilter = btn.dataset.typeBtn;
      buttons.forEach((b) => b.classList.toggle("active", b === btn));
      renderCalendarGrid();
      renderSelectedDateEvents();
      renderAllUpcoming();
    });
  });
}


// 플래너가 바뀌면 달력·선택 날짜·다가오는 일정을 다시 그림
function refreshCalendarViews() {
  renderCalendarGrid();
  renderSelectedDateEvents();
  renderAllUpcoming();
}

document.addEventListener("DOMContentLoaded", () => {
  initCalendarNav();
  initCalendarTypeToggle();
  renderCalendarGrid();
  renderSelectedDateEvents();
  renderAllUpcoming();
  onFilterReady(({ track, grade }) => {
    const label = document.getElementById("currentGradeLabel");
    if (label) label.textContent = `${track} · ${grade}등급`;
  });
});
