/* ============================================================
   preference.js - preference.html(학과 선호도) 전용 렌더 로직
   ============================================================ */

function renderPreferenceTable(depts, grade) {
  const tbody = document.getElementById("preferenceTableBody");
  if (!tbody) return;
  const rows = [...depts].sort((a, b) => b.pref - a.pref);
  tbody.innerHTML = rows
    .map((d, i) => {
      const tier = computeTier(d.cut, grade);
      return `
      <tr>
        <td>${i + 1}</td>
        <td>${schoolRowHTML(d.schoolId, "sm")}</td>
        <td>${d.name}</td>
        <td>${d.pref}점</td>
        <td>${d.ratio[d.ratio.length - 1]}：1</td>
        <td>${tierBadgeHTML(tier)}</td>
      </tr>`;
    })
    .join("");
}

function renderPreferencePage({ track, grade }) {
  const depts = departmentsByTrack(track);
  renderPreferenceBarChart("preferenceChart", depts, 10);
  renderPreferenceTable(depts, grade);

  const label = document.getElementById("currentGradeLabel");
  if (label) label.textContent = `${track} · ${grade}등급`;
}

document.addEventListener("DOMContentLoaded", () => {
  onFilterReady(renderPreferencePage);
});
