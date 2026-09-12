/* ============================================================
   schools.js - schools.html(등급별 추천학교) 전용 렌더 로직
   ============================================================ */

function fullDeptCardHTML(d) {
  const school = getSchoolById(d.schoolId);
  const latestRatio = d.ratio[d.ratio.length - 1];
  return `
    <div class="dept-card">
      <div class="dept-card-top">
        ${schoolRowHTML(d.schoolId)}
        ${tierBadgeHTML(d.tier)}
      </div>
      <div class="dept-meta">
        <span><b>${d.name}</b></span>
        <span>예상 등급컷 <b>${d.cut.toFixed(1)}등급</b></span>
        <span>최근 경쟁률 <b>${latestRatio}：1</b></span>
        <span>수시 <b>${school.수시비율}%</b> · 정시 <b>${school.정시비율}%</b></span>
        <span>논술 <b>${school.논술 ? "있음" : "없음"}</b></span>
      </div>
      <div>
        <a class="link-more" href="notes.html#${d.schoolId}">학교 상세정보 보기 →</a>
      </div>
    </div>`;
}

function renderSchoolsPage({ track, grade }) {
  const depts = departmentsWithTier(track, grade);
  ["상향", "적정", "하향"].forEach((tier) => {
    const list = depts.filter((d) => d.tier === tier).sort((a, b) => a.cut - b.cut);
    const countEl = document.getElementById(`count-${tier}`);
    if (countEl) countEl.textContent = list.length;
    const container = document.getElementById(`list-${tier}`);
    if (!container) return;
    container.innerHTML = list.length
      ? list.map(fullDeptCardHTML).join("")
      : `<div class="empty-state">해당 조건에 맞는 학교 데이터가 아직 없어요.<br>등급 또는 계열을 조정해 보세요.</div>`;
  });

  const label = document.getElementById("currentGradeLabel");
  if (label) label.textContent = `${track} · ${grade}등급`;
}

document.addEventListener("DOMContentLoaded", () => {
  onFilterReady(renderSchoolsPage);
});
