/* ============================================================
   deptcut.js - 학과(모집단위) 예상 등급컷 추정
   · DEPARTMENTS(data.js)에 있는 학과는 그 예시 수치를 그대로 쓴다.
   · 나머지 학과는 "학교 기준컷 + 학과 유형 보정"으로 추정한다.
     실제 입결이 아니라 비교용 참고치이므로 화면에 항상 '추정'으로 표시한다.
   ============================================================ */

// 학교 기준컷(학생부교과 기준 대략적인 수준, 학습용 추정치).
// DEPARTMENTS에 예시 학과가 있는 학교는 그 평균을 우선 쓰고, 여기 값은 나머지 학교용이다.
const SCHOOL_BASE_CUT = {
  catholic: 4.3, seoultech: 3.9, sungshin: 5.0, dongduk: 5.6, swu: 5.5, duksung: 5.6, hansung: 6.0,
  syu: 5.6, skuniv: 6.3, kau: 4.6, inu: 4.8, kyonggi: 5.6, tukorea: 5.5, suwon: 6.6, kangnam: 6.6,
  hanshin: 6.9, anyang: 7.0, daejin: 7.0, eulji: 5.4, cha: 4.5, hknu: 6.8, ptu: 7.4, uhs: 7.3,
  yongin: 6.5, ginue: 2.6, kaist: 1.3, postech: 1.3, unist: 1.6, dgist: 1.6, gist: 1.6,
  pnu: 3.4, knu: 3.6, jnu: 4.2, cnu: 4.3, cbnu: 4.4, jbnu: 4.4, gnu: 5.3, knue: 2.8, handong: 4.6,
  yonsei_mirae: 5.6, korea_sejong: 5.4, kmu: 5.7, yu: 5.2, donga: 5.6, pknu: 4.9, ulsan: 5.0,
  chosun: 6.4, hallym: 5.6, sch: 5.9, koreatech: 5.3, inje: 6.2, wku: 6.6, kongju: 6.0, hanbat: 6.2,
  kumoh: 5.6, changwon: 6.6, scnu: 7.0, kmou: 6.0, gknu: 7.4, cku: 7.1, daegu: 7.0, cu: 6.8,
  kyungnam: 7.3, deu: 6.9, silla: 7.8, hoseo: 7.0, konyang: 6.6, wsu: 7.4, pcu: 7.5, hannam: 6.9,
  dju: 7.2, mokwon: 7.6,
};

// 텍스트를 HTML에 넣기 전에 특수문자 이스케이프(notes.js와 같은 함수)
function esc(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const DEPT_TRACK_LABEL ={ 인: "인문", 자: "자연", 예: "예체능", 통: "통합" };

function schoolBaseCut(schoolId) {
  const sample = DEPARTMENTS.filter((d) => d.schoolId === schoolId);
  if (sample.length) return sample.reduce((a, d) => a + d.cut, 0) / sample.length;
  return SCHOOL_BASE_CUT[schoolId] ?? null;
}

// 학과 유형별 보정. 위에서부터 처음 맞는 규칙 하나만 적용한다.
const DEPT_CUT_RULES = [
  // 학과명 앞부분으로만 판정(식물의학과·스포츠의학과·바이오의약학과 등이 의·약대로 잡히지 않도록)
  { re: /^(치의|한의|수의|약학|제약학과)/, label: "치·한·수의·약학", fn: (b) => 1.0 + (b - 1) * 0.12 },
  { re: /^(의예|의학)/, label: "의학", fn: (b) => 1.0 + (b - 1) * 0.07 },
  { re: /간호/, label: "간호", fn: (b) => b * 0.82 },
  { re: /교육과|교육학|초등교육/, label: "사범·교육", fn: (b) => b - 0.25 },
  { re: /컴퓨터|소프트웨어|인공지능|AI|반도체|전기전자|전자공학|데이터/, label: "IT·반도체", fn: (b) => b - 0.25 },
  { re: /경영|경제|회계|금융/, label: "상경", fn: (b) => b - 0.1 },
  { re: /자유전공|자율전공|무전공|전공자율|광역/, label: "자유·무전공", fn: (b) => b - 0.15 },
  { re: /농|산림|축산|해양|수산|원예|식물/, label: "농림·해양", fn: (b) => b + 0.25 },
  { re: /어문|문학|어과|언어|철학|사학|역사|종교|신학/, label: "어문·인문", fn: (b) => b + 0.2 },
];

// { cut, estimated, basis, artNote } 반환. 추정 불가면 null
function estimateDeptCut(schoolId, name, trackCode) {
  const exact = DEPARTMENTS.find((d) => d.schoolId === schoolId && d.name === name);
  if (exact) return { cut: exact.cut, estimated: false, basis: "예시 데이터" };
  const base = schoolBaseCut(schoolId);
  if (base == null) return null;
  const rule = DEPT_CUT_RULES.find((r) => r.re.test(name));
  const raw = rule ? rule.fn(base) : base;
  const cut = Math.round(Math.min(9, Math.max(1, raw)) * 10) / 10;
  return {
    cut,
    estimated: true,
    basis: rule ? `학교 기준 ${base.toFixed(1)} · ${rule.label} 보정` : `학교 기준 ${base.toFixed(1)}`,
    artNote: trackCode === "예" ? "실기 비중이 커서 등급컷만으로 판단하기 어려워요" : "",
  };
}
