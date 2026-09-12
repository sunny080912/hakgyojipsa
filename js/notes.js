/* ============================================================
   notes.js - notes.html(학교정보 · 수시 주의사항) 전용 렌더 로직
   ============================================================ */

function renderGeneralCautions() {
  const wrap = document.getElementById("generalCautionList");
  if (!wrap) return;
  wrap.innerHTML = GENERAL_CAUTIONS.map((c) => `<div class="caution-card"><h3>${c.title}</h3><p>${c.body}</p></div>`).join("");
}

function schoolAccordionItemHTML(school) {
  const depts = DEPARTMENTS.filter((d) => d.schoolId === school.id);
  const deptRows = depts
    .map(
      (d) => `
      <tr>
        <td>${d.track}</td>
        <td>${d.name}</td>
        <td>${d.cut.toFixed(1)}등급</td>
        <td>${d.pref}점</td>
        <td>${d.ratio[d.ratio.length - 1]}：1</td>
      </tr>`
    )
    .join("");

  return `
    <div class="accordion-item" id="${school.id}">
      <div class="accordion-header" data-accordion-toggle>
        <span class="school-row">
          ${schoolBadgeHTML(school.id)}
          <span>
            <span class="school-name">${school.name}</span>
            <span class="school-region"> · ${school.region}</span>
          </span>
        </span>
        <svg class="accordion-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="6 9 12 15 18 9"/></svg>
      </div>
      <div class="accordion-body">
        <div class="info-grid">
          <div><div class="info-label">수시 비율</div><div class="info-value">${school.수시비율}%</div></div>
          <div><div class="info-label">정시 비율</div><div class="info-value">${school.정시비율}%</div></div>
          <div><div class="info-label">논술전형</div><div class="info-value">${school.논술 ? "있음" : "없음"}</div></div>
          <div><div class="info-label">수능 최저학력기준</div><div class="info-value">${school.최저학력기준 ? "있음" : "일부 없음"}</div></div>
        </div>
        ${
          school.논술최저
            ? `<div class="caution-card" style="margin-bottom:14px;">
                <h3 style="font-size:var(--font-small);margin:0 0 4px;">📌 논술전형 수능 최저학력기준</h3>
                <p style="margin:0;">${school.논술최저}</p>
              </div>`
            : ""
        }
        <p class="text-small" style="margin:0 0 14px;"><b>특이사항</b> · ${school.특이사항}</p>
        <div class="table-wrap">
          <table>
            <thead><tr><th>계열</th><th>학과</th><th>예상 등급컷</th><th>선호도</th><th>최근 경쟁률</th></tr></thead>
            <tbody>${deptRows}</tbody>
          </table>
        </div>
        <div class="info-grid" style="margin-top:14px;">
          <div><div class="info-label">수시 원서접수</div><div class="info-value">${formatDateLabel(school.일정.수시원서접수)}</div></div>
          ${school.일정.수시논술 ? `<div><div class="info-label">수시 논술고사</div><div class="info-value">${formatScheduleValue(school.일정.수시논술)}</div></div>` : ""}
          <div><div class="info-label">수시 합격발표</div><div class="info-value">${formatDateLabel(school.일정.수시발표)}</div></div>
          <div><div class="info-label">정시 원서접수</div><div class="info-value">${formatDateLabel(school.일정.정시원서접수)}</div></div>
          <div><div class="info-label">정시 합격발표</div><div class="info-value">${formatDateLabel(school.일정.정시발표)}</div></div>
        </div>
      </div>
    </div>`;
}

function renderSchoolAccordions() {
  const wrap = document.getElementById("schoolAccordionList");
  if (!wrap) return;
  wrap.innerHTML = SCHOOLS.map(schoolAccordionItemHTML).join("");

  wrap.querySelectorAll("[data-accordion-toggle]").forEach((header) => {
    header.addEventListener("click", () => {
      header.closest(".accordion-item").classList.toggle("open");
    });
  });

  const hashId = window.location.hash.replace("#", "");
  if (hashId) {
    const target = document.getElementById(hashId);
    if (target) {
      target.classList.add("open");
      setTimeout(() => target.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  renderGeneralCautions();
  renderSchoolAccordions();
  onFilterReady(({ track, grade }) => {
    const label = document.getElementById("currentGradeLabel");
    if (label) label.textContent = `${track} · ${grade}등급`;
  });
});
