/* ============================================================
   detailtidy.js - 학교 상세 원문(js/details/*.js)을 화면에 보여줄 때 정리
   원본 자료는 그대로 두고, 불러온 뒤 화면(DOM)에서만 다음을 처리한다.
   ④ 표 칸의 긴 메모(괄호·※)를 칸 밖 각주로 빼고, '확인 필요'는 작은 배지로
   ⑤ 흩어진 '확인 필요' 항목을 요약 아래 "확인할 것" 상자 하나에 모으기(누르면 원래 위치로 이동)
   ⑥ 추가 자료의 경쟁률 상세를 요약의 "경쟁률 자세히"로 옮겨 경쟁률을 한곳에서 보기
   notes.js 다음에 불러온다(esc, DETAIL_SECTIONS 사용).
   ============================================================ */

// 메모로 볼 괄호 내용: 출처·확인·불일치 같은 설명성 단어가 들어간 경우만(날짜·계열 표기 등은 그대로 둔다)
const NOTE_WORDS = /확인|불일치|기준|추출|보도|상이|차이|추정|블로그|신뢰도|미확인|자료|요강은|공지|발표|비공식/;
const CHECK_RE = /['‘’]?확인\s?필요['‘’]?/;
const SLOT_SECTION = { 0: "summary", 1: "susi", 2: "min", 3: "sched", 4: "change", 5: "extra", 6: "source", note: "source" };

function plainText(html) {
  const div = document.createElement("div");
  div.innerHTML = html;
  return div.textContent.replace(/\s+/g, " ").trim();
}

function clip(text, max) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/* ---------- ④ 표 칸 메모 → 각주 / 배지 ---------- */
function splitCellNotes(td) {
  let html = td.innerHTML;
  const notes = [];
  // ※ 뒤는 통째로 메모(앞에 내용이 있을 때만). 읽는 순서대로 번호가 붙도록 괄호 메모 뒤에 넣는다
  let starNote = "";
  const star = html.indexOf("※");
  if (star > 0 && plainText(html.slice(0, star))) {
    starNote = plainText(html.slice(star + 1));
    html = html.slice(0, star);
  }
  // 설명성 괄호 → 짧은 '확인 필요'류는 배지, 나머지는 각주
  html = html.replace(/\s*\(([^()]{2,})\)/g, (whole, inner) => {
    const t = plainText(inner).replace(/['‘’]/g, "");
    if (!NOTE_WORDS.test(t)) return whole;
    if (CHECK_RE.test(t) && t.length <= 14) return ` <span class="chk-badge">${esc(t)}</span>`;
    notes.push(t);
    return "";
  });
  if (starNote) notes.push(starNote);
  if (!notes.length && html === td.innerHTML) return [];
  if (!notes.length) {
    td.innerHTML = html.trim(); // 배지만 바뀐 경우
    return [];
  }
  // 메모를 빼고 나면 칸이 비는 경우는 원래대로 둔다
  if (!plainText(html)) return [];
  td.innerHTML = html.trim();
  return notes;
}

function tidyTables(item) {
  item.querySelectorAll(".md-slot .md-table").forEach((wrap) => {
    if (wrap.dataset.tidy) return;
    wrap.dataset.tidy = "1";
    const footnotes = [];
    wrap.querySelectorAll("tbody td").forEach((td) => {
      splitCellNotes(td).forEach((note) => {
        footnotes.push({ label: td.getAttribute("data-label") || "", row: td.parentElement.children[0]?.textContent.trim() || "", note });
        const sup = document.createElement("sup");
        sup.className = "fn-ref";
        sup.textContent = footnotes.length;
        td.appendChild(sup);
      });
    });
    if (!footnotes.length) return;
    const ol = document.createElement("ol");
    ol.className = "tbl-notes";
    ol.innerHTML = footnotes
      .map((f, i) => `<li data-fn="${i + 1}"><span class="fn-no">${i + 1}</span><span>${f.row && f.label ? `<b>${esc(f.row)} · ${esc(f.label)}</b> ` : ""}${esc(f.note)}</span></li>`)
      .join("");
    wrap.after(ol);
  });
}

// 본문의 '확인 필요' 글자를 배지로(이미 배지인 곳·각주는 제외)
function badgeCheckText(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      /확인\s?필요/.test(n.nodeValue) && !n.parentElement.closest(".chk-badge, summary, .check-box, a")
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT,
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((node) => {
    const parts = node.nodeValue.split(/(['‘]?확인\s?필요['’]?)/);
    const frag = document.createDocumentFragment();
    parts.forEach((p) => {
      if (!p) return;
      if (/확인\s?필요/.test(p)) {
        const s = document.createElement("span");
        s.className = "chk-badge";
        s.textContent = "확인 필요";
        frag.appendChild(s);
      } else frag.appendChild(document.createTextNode(p));
    });
    node.replaceWith(frag);
  });
}

/* ---------- ⑥ 경쟁률 상세를 요약으로 ---------- */
function isSubHeading(el) {
  if (el.tagName === "H4") return true;
  return el.tagName === "P" && el.firstElementChild?.tagName === "STRONG" && el.textContent.trim().startsWith(el.firstElementChild.textContent.trim());
}

function moveRateBlock(item) {
  const target = item.querySelector(".rate-more-slot");
  const extra = item.querySelector('.md-slot[data-sec="5"]');
  if (!target || !extra || target.dataset.moved) return;
  const heads = [...extra.children].filter((el) => isSubHeading(el) && /경쟁률/.test(el.textContent));
  if (!heads.length) {
    // 목록 항목형(<li><strong>2027 수시 경쟁률:</strong> …</li>)
    const lis = [...extra.querySelectorAll(":scope > ul > li")].filter((li) => li.firstElementChild?.tagName === "STRONG" && /경쟁률/.test(li.firstElementChild.textContent));
    if (!lis.length) return;
    target.dataset.moved = "1";
    const ul = document.createElement("ul");
    lis.forEach((li) => ul.appendChild(li));
    target.appendChild(ul);
    target.closest("details").hidden = false;
    return;
  }
  target.dataset.moved = "1";
  heads.forEach((head) => {
    const block = [head];
    let next = head.nextElementSibling;
    // 인라인형(<p><strong>경쟁률</strong>: 값</p>)은 그 문단만, 제목형은 다음 소제목 전까지
    const inline = head.tagName === "P" && plainText(head.innerHTML).length > head.firstElementChild.textContent.trim().length + 2;
    while (!inline && next && !isSubHeading(next)) {
      block.push(next);
      next = next.nextElementSibling;
    }
    block.forEach((el) => target.appendChild(el));
  });
  target.closest("details").hidden = false;
}

/* ---------- ⑤ 확인할 것 모으기 ---------- */
function sectionKeyOf(el) {
  if (el.closest(".rate-more-slot")) return "summary";
  const slot = el.closest(".md-slot");
  return slot ? SLOT_SECTION[slot.dataset.sec] || "extra" : "summary";
}

function collectChecks(item, school) {
  const items = [];
  let n = 0;
  const mark = (el) => {
    if (!el.id) el.id = `${item.id}-chk-${++n}`;
    return el.id;
  };
  // 각주 번호를 뺀 글자
  const textOf = (el) => {
    const c = el.cloneNode(true);
    c.querySelectorAll(".fn-ref, .fn-no").forEach((x) => x.remove());
    return c.textContent.replace(/\s+/g, " ").trim();
  };
  // 표 각주(출처만 밝힌 메모는 빼고, 확인·불일치 성격만)
  item.querySelectorAll(".tbl-notes li").forEach((li) => {
    const t = textOf(li);
    if (/확인|불일치|상이|차이|미확인|추정|신뢰도|비공식/.test(t)) items.push({ sec: sectionKeyOf(li), text: t, ref: mark(li) });
  });
  // 표 칸의 확인 필요
  item.querySelectorAll(".md-slot td").forEach((td) => {
    if (!td.querySelector(".chk-badge")) return;
    const row = td.parentElement.children[0];
    const label = td.getAttribute("data-label") || "";
    const head = row && row !== td ? `${row.textContent.trim()} · ${label}` : label;
    items.push({ sec: sectionKeyOf(td), text: `${head ? `${head}: ` : ""}${textOf(td)}`, ref: mark(td) });
  });
  // 본문 문장(가장 안쪽 항목만)
  item.querySelectorAll(".md-slot li, .md-slot p, .rate-more-slot li, .rate-more-slot p").forEach((el) => {
    if (el.closest("table, .tbl-notes") || !el.querySelector(".chk-badge")) return;
    if (el.querySelector("li")) return;
    items.push({ sec: sectionKeyOf(el), text: textOf(el), ref: mark(el) });
  });
  // data.js의 확인 필요 목록(원문 위치 없음)
  (school.확인필요 || []).forEach((t) => items.push({ sec: "source", text: t, ref: "" }));
  // 같은 문장 중복 제거
  const seen = new Set();
  return items.filter((it) => {
    const k = it.text.replace(/\s+/g, "");
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function renderCheckBox(item, school) {
  const box = item.querySelector(".check-box");
  if (!box) return;
  const items = collectChecks(item, school);
  if (!items.length) {
    box.hidden = true;
    return;
  }
  const groups = DETAIL_SECTIONS.map(([key, label]) => [key, label, items.filter((it) => it.sec === key)]).filter(([, , list]) => list.length);
  box.hidden = false;
  box.querySelector(".check-count").textContent = items.length;
  box.querySelector(".check-body").innerHTML = groups
    .map(
      ([key, label, list]) => `<div class="check-group">
        <div class="check-group-title">${esc(label)} <span class="text-muted">${list.length}</span></div>
        <ul>${list
          .map((it) => `<li>${it.ref ? `<a href="#${it.ref}" data-chk-ref="${it.ref}">${esc(clip(it.text, 160))}</a>` : esc(clip(it.text, 160))}</li>`)
          .join("")}</ul>
      </div>`
    )
    .join("");
}

// 확인할 것 항목을 누르면 원래 위치로(접힌 곳은 펼치고 잠깐 강조)
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-chk-ref]");
  if (!a) return;
  e.preventDefault();
  const el = document.getElementById(a.dataset.chkRef);
  if (!el) return;
  for (let d = el.closest("details"); d; d = d.parentElement.closest("details")) d.open = true;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.remove("chk-flash");
  void el.offsetWidth;
  el.classList.add("chk-flash");
});

// 원문을 불러온 뒤 한 번만 실행
function tidySchoolDetail(item, school) {
  if (item.dataset.tidied) return;
  item.dataset.tidied = "1";
  moveRateBlock(item);
  tidyTables(item);
  item.querySelectorAll(".md-slot, .rate-more-slot").forEach(badgeCheckText);
  renderCheckBox(item, school);
}
