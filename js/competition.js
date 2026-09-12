/* ============================================================
   competition.js - competition.html(경쟁률 분석) 전용 렌더 로직
   ============================================================ */

let selectedDeptKeys = [];
const MAX_COMPARE = 4;

function deptKey(d) {
  return `${d.schoolId}__${d.name}`;
}

function renderCompareCheckboxes(depts) {
  const wrap = document.getElementById("deptCheckList");
  if (!wrap) return;
  wrap.innerHTML = depts
    .map((d) => {
      const key = deptKey(d);
      const checked = selectedDeptKeys.includes(key) ? "checked" : "";
      return `
      <label class="dept-check-item" style="display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid var(--color-border);border-radius:8px;">
        <input type="checkbox" data-key="${key}" ${checked} style="width:16px;height:16px;">
        ${schoolRowInlineHTML(d.schoolId, "sm")}
        <span class="text-small" style="font-weight:600;">${d.name}</span>
        <span class="text-tiny" style="margin-left:auto;">${d.cut.toFixed(1)}등급</span>
      </label>`;
    })
    .join("");

  wrap.querySelectorAll("input[type=checkbox]").forEach((box) => {
    box.addEventListener("change", () => {
      const key = box.dataset.key;
      if (box.checked) {
        if (selectedDeptKeys.length >= MAX_COMPARE) {
          box.checked = false;
          alertOnce();
          return;
        }
        selectedDeptKeys.push(key);
      } else {
        selectedDeptKeys = selectedDeptKeys.filter((k) => k !== key);
      }
      updateChartAndLegend(depts);
    });
  });
}

let alertShown = false;
function alertOnce() {
  const note = document.getElementById("compareLimitNote");
  if (note) {
    note.textContent = `최대 ${MAX_COMPARE}개 학과까지 비교할 수 있어요. 다른 항목을 먼저 해제해 주세요.`;
    note.style.color = "var(--color-critical)";
  }
}

function updateChartAndLegend(allDepts) {
  const selected = allDepts.filter((d) => selectedDeptKeys.includes(deptKey(d)));
  const legendInfo = renderCompetitionLineChart("competitionChart", selected) || [];
  const legendWrap = document.getElementById("competitionLegend");
  if (legendWrap) {
    legendWrap.innerHTML = legendInfo
      .map((l) => `<span class="legend-item"><span class="legend-swatch" style="background:${l.color}"></span>${l.label}</span>`)
      .join("");
  }
}

function renderCompetitionTable(depts, grade) {
  const tbody = document.getElementById("competitionTableBody");
  if (!tbody) return;
  const rows = [...depts].sort((a, b) => a.cut - b.cut);
  tbody.innerHTML = rows
    .map((d) => {
      const tier = computeTier(d.cut, grade);
      return `
      <tr>
        <td>${schoolRowHTML(d.schoolId, "sm")}</td>
        <td>${d.name}</td>
        <td>${d.cut.toFixed(1)}등급</td>
        <td>${d.ratio[0]}：1</td>
        <td>${d.ratio[1]}：1</td>
        <td>${d.ratio[2]}：1</td>
        <td>${tierBadgeHTML(tier)}</td>
      </tr>`;
    })
    .join("");
}

function renderCompetitionPage({ track, grade }) {
  const depts = departmentsByTrack(track);

  const withTier = departmentsWithTier(track, grade);
  const defaults = [...withTier].sort((a, b) => Math.abs(a.cut - grade) - Math.abs(b.cut - grade)).slice(0, MAX_COMPARE);
  selectedDeptKeys = defaults.map(deptKey);

  const note = document.getElementById("compareLimitNote");
  if (note) {
    note.style.color = "";
    note.textContent = `내 등급(${grade}등급)에 가까운 학과 ${defaults.length}개가 기본으로 선택되어 있어요. 체크박스로 최대 ${MAX_COMPARE}개까지 자유롭게 비교해 보세요.`;
  }

  renderCompareCheckboxes(depts);
  updateChartAndLegend(depts);
  renderCompetitionTable(depts, grade);

  const label = document.getElementById("currentGradeLabel");
  if (label) label.textContent = `${track} · ${grade}등급`;
}

document.addEventListener("DOMContentLoaded", () => {
  onFilterReady(renderCompetitionPage);
});
