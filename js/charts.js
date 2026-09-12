/* ============================================================
   charts.js
   Chart.js 기반 공용 차트 렌더 함수
   - 블랙 포인트 컬러를 기본으로 하되, 여러 학교 비교 시에는
     식별성을 위해 검증된 순서의 보조 색상을 함께 사용한다.
   ============================================================ */

const CHART_FONT = "system-ui, -apple-system, 'Segoe UI', 'Malgun Gothic', sans-serif";
// 카테고리 비교(최대 4개)용 색상 순서: blue, orange, aqua, yellow
const CATEGORICAL_COLORS = ["#2a78d6", "#eb6834", "#1baf7a", "#c98500"];
const GRID_COLOR = "#e1e0d9";
const AXIS_TEXT_COLOR = "#898781";

Chart.defaults.font.family = CHART_FONT;
Chart.defaults.font.size = 12;
Chart.defaults.color = AXIS_TEXT_COLOR;

let competitionChartInstance = null;
let preferenceChartInstance = null;
let miniTrendChartInstance = null;

// 최근 3개년 경쟁률 비교 라인 차트 (최대 4개 학과)
function renderCompetitionLineChart(canvasId, depts) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;
  if (competitionChartInstance) competitionChartInstance.destroy();

  const datasets = depts.slice(0, 4).map((d, i) => ({
    label: `${getSchoolById(d.schoolId).short} · ${d.name}`,
    data: d.ratio,
    borderColor: CATEGORICAL_COLORS[i],
    backgroundColor: CATEGORICAL_COLORS[i],
    pointRadius: 4,
    pointHoverRadius: 6,
    borderWidth: 2,
    tension: 0.25,
  }));

  competitionChartInstance = new Chart(ctx, {
    type: "line",
    data: { labels: COMPETITION_YEARS.map((y) => `${y}학년도`), datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (item) => `${item.dataset.label}: ${item.formattedValue} : 1`,
          },
        },
      },
      scales: {
        x: { grid: { display: false } },
        y: {
          title: { display: true, text: "경쟁률 (：1)", color: AXIS_TEXT_COLOR, font: { size: 12 } },
          grid: { color: GRID_COLOR },
          beginAtZero: false,
        },
      },
    },
  });

  return datasets.map((d, i) => ({ label: d.label, color: CATEGORICAL_COLORS[i] }));
}

// 학과 선호도 Top N 가로 막대 차트 (단일 지표 → 블랙 단색)
function renderPreferenceBarChart(canvasId, depts, topN = 10) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;
  if (preferenceChartInstance) preferenceChartInstance.destroy();

  const sorted = [...depts].sort((a, b) => b.pref - a.pref).slice(0, topN);
  const labels = sorted.map((d) => `${getSchoolById(d.schoolId).short} ${d.name}`);
  const colors = sorted.map((_, i) => (i < 3 ? "#000000" : "#3a3a3a"));

  preferenceChartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "선호도 점수",
          data: sorted.map((d) => d.pref),
          backgroundColor: colors,
          borderRadius: 4,
          barThickness: 16,
        },
      ],
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (item) => `선호도 ${item.formattedValue}점` } },
      },
      scales: {
        x: { grid: { color: GRID_COLOR }, min: 0, max: 100 },
        y: { grid: { display: false } },
      },
    },
  });

  return sorted;
}

// 대시보드용 미니 추이 차트 (필터된 학과들의 평균 경쟁률)
function renderMiniTrendChart(canvasId, depts) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;
  if (miniTrendChartInstance) miniTrendChartInstance.destroy();

  const avgByYear = COMPETITION_YEARS.map((_, yi) => {
    const sum = depts.reduce((acc, d) => acc + d.ratio[yi], 0);
    return Math.round((sum / depts.length) * 10) / 10;
  });

  miniTrendChartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels: COMPETITION_YEARS.map((y) => `${y}`),
      datasets: [
        {
          label: "평균 경쟁률",
          data: avgByYear,
          borderColor: "#1a1a1a",
          backgroundColor: "rgba(26,26,26,0.10)",
          fill: true,
          borderWidth: 2,
          pointRadius: 3,
          tension: 0.3,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false } },
        y: { grid: { color: GRID_COLOR }, ticks: { maxTicksLimit: 4 } },
      },
    },
  });
}
