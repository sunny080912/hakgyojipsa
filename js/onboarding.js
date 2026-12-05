/* ============================================================
   onboarding.js
   대시보드 첫 방문 때 한 번 보여 주는 시작 안내(3장)
   1) 학교 정보는 학교집사에게  2) 세 가지 원칙  3) 계열·등급 고르고 시작
   - 다시 보려면 주소 끝에 ?onboarding=1 또는 푸터의 "처음 안내 다시 보기"
   ============================================================ */

const ONBOARDING_KEY = "hj_onboarded";

function hasSeenOnboarding() {
  try {
    return localStorage.getItem(ONBOARDING_KEY) === "1";
  } catch (e) {
    return false;
  }
}

function markOnboardingSeen() {
  try {
    localStorage.setItem(ONBOARDING_KEY, "1");
  } catch (e) {
    /* 저장이 막힌 환경이면 다음 방문에 다시 보일 뿐 */
  }
}

function onboardingHTML(filter) {
  const grades = Array.from({ length: 9 }, (_, i) => i + 1)
    .map((g) => `<button type="button" class="ob-grade${g === filter.grade ? " active" : ""}" data-grade="${g}">${g}</button>`)
    .join("");
  return `
  <div class="ob-sheet" role="dialog" aria-modal="true" aria-labelledby="obTitle1">
    <div class="ob-top">
      <button type="button" class="ob-skip" data-ob="skip">건너뛰기</button>
    </div>
    <div class="ob-viewport">
      <div class="ob-track">
        <section class="ob-slide" aria-roledescription="slide" aria-label="1 / 3">
          <div class="ob-hero" aria-hidden="true">
            <span class="ob-ring ob-ring-1"></span><span class="ob-ring ob-ring-2"></span>
            <span class="ob-logo"><img src="assets/brand/logo-symbol.svg" alt=""></span>
            <span class="ob-chip ob-chip-1"><i class="ob-ic ob-ic-green">✓</i><b>수능 최저</b><small>학교별로 한눈에</small></span>
            <span class="ob-chip ob-chip-2"><i class="ob-ic ob-ic-red">!</i><b>시험일 겹침</b><small>자동으로 확인</small></span>
            <span class="ob-chip ob-chip-3"><i class="ob-ic ob-ic-blue">▲</i><b>예상컷</b><small>상향·적정·하향</small></span>
            <span class="ob-chip ob-chip-4"><i class="ob-ic ob-ic-gold">↗</i><b>원문 링크</b><small>공식 모집요강</small></span>
          </div>
          <p class="ob-eyebrow">SCHOOL BUTLER</p>
          <h2 class="ob-title" id="obTitle1">학교 정보는<br>학교집사에게</h2>
          <p class="ob-desc">학교마다 다른 모집요강을<br>한 화면에서 같은 형식으로 정리해 드려요</p>
        </section>

        <section class="ob-slide" aria-roledescription="slide" aria-label="2 / 3">
          <p class="ob-eyebrow">세 가지 원칙</p>
          <h2 class="ob-title">학교는 달라도,<br>정보는 같은 형식으로</h2>
          <ul class="ob-list">
            <li><i class="ob-ic ob-ic-blue">1</i><span><b>같은 형식</b><small>어느 학교든 일정·수능 최저·전형을 같은 자리에서 봐요</small></span></li>
            <li><i class="ob-ic ob-ic-gold">2</i><span><b>원문이 최종 근거</b><small>모든 항목에 공식 모집요강 링크를 함께 달았어요</small></span></li>
            <li><i class="ob-ic ob-ic-red">3</i><span><b>불확실하면 ‘확인 필요’</b><small>한 번 더 확인할 부분은 따로 표시해 드려요</small></span></li>
          </ul>
        </section>

        <section class="ob-slide" aria-roledescription="slide" aria-label="3 / 3">
          <p class="ob-eyebrow">시작 설정</p>
          <h2 class="ob-title">계열과 등급만<br>알려 주세요</h2>
          <p class="ob-desc">맞춤 추천 학교를 바로 보여 드릴게요.<br>나중에 위쪽 필터에서 언제든 바꿀 수 있어요.</p>
          <div class="ob-field">
            <span class="ob-label">계열</span>
            <div class="ob-seg">
              <button type="button" class="ob-track-btn${filter.track === "이과" ? " active" : ""}" data-track="이과">이과</button>
              <button type="button" class="ob-track-btn${filter.track === "문과" ? " active" : ""}" data-track="문과">문과</button>
            </div>
          </div>
          <div class="ob-field">
            <span class="ob-label">내 등급</span>
            <div class="ob-grades">${grades}</div>
          </div>
        </section>
      </div>
    </div>
    <div class="ob-bottom">
      <div class="ob-dots" aria-hidden="true"><span></span><span></span><span></span></div>
      <button type="button" class="ob-cta" data-ob="next">다음</button>
      <p class="ob-foot">로그인 없이 바로 사용 · 2027학년도 수시</p>
    </div>
  </div>`;
}

function openOnboarding() {
  if (document.querySelector(".ob-overlay")) return;
  const filter = typeof getSavedFilter === "function" ? getSavedFilter() : { track: "이과", grade: 3 };
  const choice = { track: filter.track, grade: filter.grade };

  const overlay = document.createElement("div");
  overlay.className = "ob-overlay";
  overlay.innerHTML = onboardingHTML(filter);
  document.body.appendChild(overlay);
  document.documentElement.classList.add("ob-lock");

  const track = overlay.querySelector(".ob-track");
  const slides = overlay.querySelectorAll(".ob-slide");
  const dots = overlay.querySelectorAll(".ob-dots span");
  const cta = overlay.querySelector(".ob-cta");
  const skip = overlay.querySelector(".ob-skip");
  const last = slides.length - 1;
  let index = 0;

  function go(i) {
    index = Math.max(0, Math.min(last, i));
    track.style.transform = `translateX(${-index * 100}%)`;
    slides.forEach((s, n) => s.setAttribute("aria-hidden", n === index ? "false" : "true"));
    dots.forEach((d, n) => d.classList.toggle("active", n === index));
    cta.textContent = index === last ? "시작하기" : "다음";
    skip.style.visibility = index === last ? "hidden" : "visible";
  }

  // 고른 계열·등급을 상단 필터에 그대로 반영(필터바의 버튼을 눌러 대시보드를 다시 그림)
  function applyChoice() {
    const gradeSelect = document.getElementById("gradeSelect");
    if (gradeSelect) gradeSelect.value = String(choice.grade);
    const btn = document.querySelector(`[data-track-btn="${choice.track}"]`);
    if (btn) btn.click();
    else if (typeof saveFilter === "function") saveFilter(choice.track, choice.grade);
  }

  function close(apply) {
    if (apply) applyChoice();
    markOnboardingSeen();
    overlay.classList.add("ob-leaving");
    document.documentElement.classList.remove("ob-lock");
    document.removeEventListener("keydown", onKey);
    setTimeout(() => overlay.remove(), 260);
  }

  function onKey(e) {
    if (e.key === "Escape") close(false);
    else if (e.key === "ArrowRight") go(index + 1);
    else if (e.key === "ArrowLeft") go(index - 1);
  }

  cta.addEventListener("click", () => (index === last ? close(true) : go(index + 1)));
  skip.addEventListener("click", () => close(false));
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) close(false);
  });
  dots.forEach((d, n) => d.addEventListener("click", () => go(n)));
  document.addEventListener("keydown", onKey);

  overlay.querySelectorAll(".ob-track-btn").forEach((b) =>
    b.addEventListener("click", () => {
      choice.track = b.dataset.track;
      overlay.querySelectorAll(".ob-track-btn").forEach((x) => x.classList.toggle("active", x === b));
    })
  );
  overlay.querySelectorAll(".ob-grade").forEach((b) =>
    b.addEventListener("click", () => {
      choice.grade = Number(b.dataset.grade);
      overlay.querySelectorAll(".ob-grade").forEach((x) => x.classList.toggle("active", x === b));
    })
  );

  // 휴대폰에서는 옆으로 밀어서 넘기기
  let startX = null;
  const viewport = overlay.querySelector(".ob-viewport");
  viewport.addEventListener("touchstart", (e) => (startX = e.touches[0].clientX), { passive: true });
  viewport.addEventListener("touchend", (e) => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
    startX = null;
  });

  go(0);
  requestAnimationFrame(() => overlay.classList.add("ob-show"));
  cta.focus({ preventScroll: true });
}

document.addEventListener("DOMContentLoaded", () => {
  const again = document.getElementById("replayOnboarding");
  if (again) again.addEventListener("click", (e) => {
    e.preventDefault();
    openOnboarding();
  });
  const forced = new URLSearchParams(location.search).has("onboarding");
  if (forced || !hasSeenOnboarding()) openOnboarding();
});
