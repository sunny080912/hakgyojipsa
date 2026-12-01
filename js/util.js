/* ============================================================
   util.js
   여러 페이지에서 공통으로 쓰는 헬퍼 함수 모음
   ============================================================ */

// 2027학년도 입시 기준: 2026년 현재 고3 학생의 수시(2026년 9월~12월)·정시(2026년 12월~2027년 2월)
const ACADEMIC_BASE_YEAR = 2026;

// index.html(루트)과 html/*.html(하위 폴더)에서 assets/페이지 경로가 다르므로 자동 감지
const ASSET_BASE = location.pathname.includes("/html/") ? "../" : "";
const PAGE_BASE = location.pathname.includes("/html/") ? "" : "html/";

// 학교 상세정보(학교정보·주의사항 페이지의 해당 학교 아코디언)로 이동하는 링크
function schoolHref(schoolId) {
  return `${PAGE_BASE}notes.html#${schoolId}`;
}
// 학교 로고 파일 확장자를 순서대로 시도 (실제 로고 파일이 있으면 표시, 없으면 이니셜 배지로 대체)
const LOGO_EXT_CHAIN = ["png", "svg", "jpg", "jpeg"];

function getSchoolById(id) {
  return SCHOOLS.find((s) => s.id === id);
}

// 로고 이미지 로드 실패 시 다음 확장자를 시도하고, 모두 실패하면 이니셜 배지로 대체
function handleLogoError(img) {
  const extList = img.dataset.extList.split(",");
  const tryIndex = Number(img.dataset.tryIndex || "0") + 1;
  if (tryIndex < extList.length) {
    img.dataset.tryIndex = String(tryIndex);
    img.src = `${ASSET_BASE}assets/logos/${img.dataset.schoolId}.${extList[tryIndex]}`;
    return;
  }
  img.style.display = "none";
  const badge = img.closest(".school-badge");
  if (!badge) return;
  badge.classList.add("is-fallback");
  const initial = badge.querySelector(".badge-initial");
  if (initial) initial.hidden = false;
}

// 배지 약칭: badge 필드가 있으면 우선 사용(지역명과 겹치거나 중복되는 약칭 구분용), 없으면 short 앞 두 글자
function badgeInitialHTML(school, hidden = false) {
  const text = school.badge || school.short.slice(0, 2);
  const longClass = text.length > 2 ? " is-long" : "";
  return `<span class="badge-initial${longClass}"${hidden ? " hidden" : ""}>${text}</span>`;
}

// 학교 로고 이미지(있으면) + 없으면 이니셜 배지를 함께 렌더링
function schoolBadgeHTML(schoolId, size = "") {
  const school = getSchoolById(schoolId);
  if (!school) return "";
  const color = SCHOOL_COLOR[schoolId] || "var(--color-primary)";
  const sizeClass = size ? ` ${size}` : "";
  // 알려진 확장자를 먼저 시도해 불필요한 404 요청을 줄이고, 나머지 확장자를 안전망으로 이어서 시도한다.
  const knownExt = LOGO_FILE_EXT[schoolId];
  // 로고 파일이 없는 학교는 이미지 요청 없이 바로 약칭 배지로 표시(불필요한 404 방지)
  if (!knownExt) {
    return `<span class="school-badge is-fallback${sizeClass}" style="--badge-color:${color}">
      ${badgeInitialHTML(school)}
    </span>`;
  }
  const extList = knownExt ? [knownExt, ...LOGO_EXT_CHAIN.filter((e) => e !== knownExt)] : LOGO_EXT_CHAIN;
  return `<span class="school-badge${sizeClass}" style="--badge-color:${color}">
      <img src="${ASSET_BASE}assets/logos/${schoolId}.${extList[0]}" data-school-id="${schoolId}" data-ext-list="${extList.join(",")}" data-try-index="0" alt="${school.name} 로고" loading="lazy" onerror="handleLogoError(this)">
      ${badgeInitialHTML(school, true)}
    </span>`;
}

// 학교 배지 + 이름을 클릭하면 학교정보 페이지의 해당 학교로 이동하는 링크형 로우
function schoolRowHTML(schoolId, size = "") {
  const school = getSchoolById(schoolId);
  if (!school) return "";
  return `
    <a class="school-row school-row-link" href="${schoolHref(schoolId)}">
      ${schoolBadgeHTML(schoolId, size)}
      <span>
        <span class="school-name">${school.name}</span>
        <span class="school-region"> · ${school.region}</span>
      </span>
    </a>`;
}

// 체크박스 등 이미 클릭 가능한 컨트롤 안에 넣을 때 쓰는 비링크(순수 표시용) 버전
function schoolRowInlineHTML(schoolId, size = "") {
  const school = getSchoolById(schoolId);
  if (!school) return "";
  return `
    <span class="school-row">
      ${schoolBadgeHTML(schoolId, size)}
      <span>
        <span class="school-name">${school.name}</span>
        <span class="school-region"> · ${school.region}</span>
      </span>
    </span>`;
}

// 상향으로 인정하는 최대 등급 격차. 이보다 등급컷이 낮은(더 우수한) 학교는
// 현실적으로 합격 가능성이 희박하다고 보고 "상향"에서 아예 제외한다.
const REALISTIC_REACH_GAP = 2.0;

// 학과 예상 등급컷과 학생 등급을 비교해 상향/적정/하향 판정
// 현실적으로 도전하기 어려운 상향(격차가 너무 큰 경우)은 null을 반환해 추천에서 제외한다.
function computeTier(cut, grade) {
  if (cut <= grade - 0.5) {
    return cut < grade - REALISTIC_REACH_GAP ? null : "상향";
  }
  if (cut >= grade + 0.5) return "하향";
  return "적정";
}

function tierBadgeHTML(tier) {
  const map = {
    상향: ["tier-up", "▲ 상향"],
    적정: ["tier-match", "● 적정"],
    하향: ["tier-down", "▼ 하향"],
  };
  if (!map[tier]) return `<span class="tier-badge tier-none">− 범위 밖</span>`;
  const [cls, label] = map[tier];
  return `<span class="tier-badge ${cls}">${label}</span>`;
}

// "MM.DD" 또는 "MM.DD ~ MM.DD" 문자열을 Date로 변환 (1~2월은 다음 해로 취급)
function parseAcademicDate(mmdd) {
  const [mm, dd] = mmdd.trim().split(".").map(Number);
  const year = mm <= 2 ? ACADEMIC_BASE_YEAR + 1 : ACADEMIC_BASE_YEAR;
  return new Date(year, mm - 1, dd);
}

function firstDateInRange(rangeStr) {
  const first = rangeStr.split("~")[0];
  return parseAcademicDate(first);
}

function formatDateLabel(rangeStr) {
  const year = firstDateInRange(rangeStr).getFullYear();
  return `${year}.${rangeStr}`;
}

function ddayInfo(date) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  const diff = Math.round((target - today) / 86400000);
  if (diff === 0) return { label: "D-DAY", state: "today" };
  if (diff > 0) return { label: `D-${diff}`, state: "upcoming" };
  return { label: `D+${Math.abs(diff)}`, state: "past" };
}

function ddayChipHTML(date) {
  const { label } = ddayInfo(date);
  return `<span class="dday-chip">${label}</span>`;
}

// 계열(track) 기준으로 학과 목록 필터
function departmentsByTrack(track) {
  return DEPARTMENTS.filter((d) => d.track === track);
}

// 학과 목록에 등급 tier를 붙여서 반환
function departmentsWithTier(track, grade) {
  return departmentsByTrack(track).map((d) => ({ ...d, tier: computeTier(d.cut, grade) }));
}

// 전체 학교 일정을 하나의 이벤트 배열로 평탄화 (대시보드/캘린더 공용)
const EVENT_LABELS = {
  수시원서접수: { label: "수시 원서접수", cls: "susi" },
  수시논술: { label: "수시 논술고사", cls: "susi" },
  수시면접: { label: "수시 면접고사", cls: "susi" },
  수시발표: { label: "수시 합격발표", cls: "susi" },
  정시원서접수: { label: "정시 원서접수", cls: "jeongsi" },
  정시발표: { label: "정시 합격발표", cls: "jeongsi" },
};

// 이벤트 종류에 따른 표시 클래스: 정시(초록) / 수시논술(빨강, 강조) / 그 외 수시(기본)
function eventTagClass(e) {
  if (e.cls === "jeongsi") return "jeongsi";
  if (e.key === "수시논술") return "essay";
  return "";
}

// 일정 값이 계열/전형별로 날짜가 달라 객체({구분: "MM.DD"})로 쪼개진 경우와
// 단일 문자열("MM.DD" 또는 "MM.DD ~ MM.DD")인 경우를 모두 사람이 읽기 좋은 문자열로 변환
function formatScheduleValue(value) {
  if (!value) return "확인 필요";
  if (value && typeof value === "object") {
    return Object.entries(value)
      .map(([subLabel, subValue]) => `${subLabel} ${formatDateLabel(subValue)}`)
      .join(" / ");
  }
  return formatDateLabel(value);
}

function buildEventList() {
  const events = [];
  SCHOOLS.forEach((school) => {
    Object.entries(school.일정).forEach(([key, value]) => {
      const meta = EVENT_LABELS[key];
      if (!meta || !value) return; // 일정이 확인되지 않은(비어 있는) 항목은 건너뜀
      // 계열/전형별로 날짜가 갈리는 경우(예: 인문/자연, 창의형/일반형) 각각 별도 이벤트로 분리
      const entries = value && typeof value === "object" ? Object.entries(value) : [[null, value]];
      entries.forEach(([subLabel, subValue]) => {
        if (!subValue) return;
        events.push({
          schoolId: school.id,
          key,
          label: subLabel ? `${meta.label} (${subLabel})` : meta.label,
          sub: subLabel || "",
          cls: meta.cls,
          rangeStr: subValue,
          date: firstDateInRange(subValue),
        });
      });
    });
  });
  events.sort((a, b) => a.date - b.date);
  return events;
}

function gradeOptionsHTML(selected) {
  let html = "";
  for (let g = 1; g <= 9; g++) {
    html += `<option value="${g}" ${g === selected ? "selected" : ""}>${g}등급</option>`;
  }
  return html;
}


/* ---------- 일정 표(테이블) 공통 헬퍼 ---------- */
// 일정 값의 마지막 날짜(기간이면 종료일)로 지났는지 판단
function lastDateInRange(rangeStr) {
  const parts = rangeStr.split("~");
  return parseAcademicDate(parts[parts.length - 1]);
}

function scheduleStatus(rangeStr) {
  if (!rangeStr) return { label: "확인 필요", state: "unknown" };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = firstDateInRange(rangeStr);
  const end = lastDateInRange(rangeStr);
  if (end < today) return { label: "종료", state: "past" };
  if (start <= today) return { label: "진행 중", state: "today" };
  return { label: ddayInfo(start).label, state: "upcoming" };
}

// 표 셀용: 단일 값은 "MM.DD ~ MM.DD", 구분별 값은 줄바꿈으로 나열. 지난 일정은 흐리게 표시
function scheduleTableCellHTML(value, emptyText = "확인 필요") {
  if (!value) return `<span class="sched-empty">${emptyText}</span>`;
  const entries = typeof value === "object" ? Object.entries(value) : [[null, value]];
  return entries
    .map(([sub, v]) => {
      const st = scheduleStatus(v).state;
      return `<span class="sched-item${st === "past" ? " is-past" : ""}">${sub ? `<span class="sched-sub">${sub}</span> ` : ""}${v}</span>`;
    })
    .join("");
}
