/* ============================================================
   dashboard.js - index.html(대시보드) 전용 렌더 로직
   ============================================================ */

function pickTopByFit(depts, tier, n) {
  return depts
    .filter((d) => d.tier === tier)
    .sort((a, b) => b.pref - a.pref)
    .slice(0, n);
}

function deptPreviewCardHTML(d) {
  const latestRatio = d.ratio[d.ratio.length - 1];
  return `
    <div class="dept-card">
      <div class="dept-card-top">
        ${schoolRowHTML(d.schoolId, "sm")}
        ${tierBadgeHTML(d.tier)}
      </div>
      <div class="dept-meta">
        <span><b>${d.name}</b></span>
        <span>예상 등급컷 <b>${d.cut.toFixed(1)}등급</b></span>
        <span>최근 경쟁률 <b>${latestRatio}：1</b></span>
      </div>
    </div>`;
}

function renderTierPreview(depts) {
  ["상향", "적정", "하향"].forEach((tier) => {
    const target = document.getElementById(`preview-${tier}`);
    if (!target) return;
    const items = pickTopByFit(depts, tier, 2);
    target.innerHTML = items.length
      ? items.map(deptPreviewCardHTML).join("")
      : `<div class="empty-state">해당 조건의 학교 데이터가 아직 없어요.</div>`;
  });
}

function renderStatCounts(depts) {
  ["상향", "적정", "하향"].forEach((tier) => {
    const el = document.getElementById(`count-${tier}`);
    if (el) el.textContent = depts.filter((d) => d.tier === tier).length;
  });
}

function renderUpcomingSchedule() {
  const list = document.getElementById("upcomingScheduleList");
  if (!list) return;
  const events = buildEventList().filter((e) => ddayInfo(e.date).state !== "past").slice(0, 4);
  list.innerHTML = events.length
    ? events
        .map(
          (e) => `
      <div class="timeline-item">
        <div class="timeline-date">${formatDateLabel(e.rangeStr)}<br>${ddayChipHTML(e.date)}</div>
        <div>
          ${schoolRowHTML(e.schoolId, "sm")}
          <div class="timeline-badges">
            <span class="event-tag ${eventTagClass(e)}">${e.label}</span>
          </div>
        </div>
      </div>`
        )
        .join("")
    : `<div class="empty-state">예정된 일정이 없습니다.</div>`;
}

function renderCautionPreview() {
  const wrap = document.getElementById("cautionPreview");
  if (!wrap) return;
  wrap.innerHTML = GENERAL_CAUTIONS.slice(0, 3)
    .map((c) => `<div class="caution-card"><h3>${c.title}</h3><p>${c.body}</p></div>`)
    .join("");
}

function renderDashboard({ track, grade }) {
  const depts = departmentsWithTier(track, grade);
  renderStatCounts(depts);
  renderTierPreview(depts);

  const forTrend = depts
    .filter((d) => d.tier !== undefined)
    .sort((a, b) => Math.abs(a.cut - grade) - Math.abs(b.cut - grade))
    .slice(0, 5);
  renderMiniTrendChart("dashTrendChart", forTrend.length ? forTrend : depts.slice(0, 5));
  renderPreferenceBarChart("dashPrefChart", depts, 5);

  const gradeLabel = document.getElementById("currentGradeLabel");
  if (gradeLabel) gradeLabel.textContent = `${track} · ${grade}등급`;
}

document.addEventListener("DOMContentLoaded", () => {
  renderUpcomingSchedule();
  renderCautionPreview();
  onFilterReady(renderDashboard);
});
