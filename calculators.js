// 權益工具箱：純計算邏輯（不碰 DOM），方便單獨測試。
// 法規常數集中寫在這裡，之後法規異動只需要改這個檔案。
// 每個函式開頭註明法規依據與查證日期，公式本身非法條逐字規定的地方會特別註記。

const CALCULATORS_LAST_VERIFIED = '2026-12-01';

// ===== 特別休假（勞動基準法第38條、施行細則第24條、第24條之1） =====

const ANNUAL_LEAVE_SOURCE_URL = 'https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=N0030001&flno=38';

function addMonths(date, months) {
  const d = new Date(date.getTime());
  d.setMonth(d.getMonth() + months);
  return d;
}

// 逐月往前找，找出到 asOfDate 為止已經滿幾個完整月 —— 用真實 Date 物件相加，
// 不用自己算天數，閏年、月份天數不同都交給 Date 處理，比較不會算錯。
function fullMonthsElapsed(hireDate, asOfDate) {
  let months = 0;
  while (addMonths(hireDate, months + 1).getTime() <= asOfDate.getTime()) {
    months++;
    if (months > 720) break; // 60 年封頂，避免輸入錯誤資料造成無限迴圈
  }
  return months;
}

// 勞動基準法第38條法定特休天數表（依滿幾個月／幾年年資）
function getStatutoryAnnualLeaveDays(seniorityMonths) {
  if (seniorityMonths < 6) return 0;
  if (seniorityMonths < 12) return 3;
  const years = Math.floor(seniorityMonths / 12);
  if (years < 2) return 7;
  if (years < 3) return 10;
  if (years < 5) return 14;
  if (years < 10) return 15;
  return Math.min(15 + (years - 10), 30);
}

// 找下一次天數會增加的里程碑（下次特休取得日期及天數）
function nextAnnualLeaveMilestone(hireDate, seniorityMonths) {
  const current = getStatutoryAnnualLeaveDays(seniorityMonths);
  if (current >= 30) return null;
  let months = seniorityMonths + 1;
  while (getStatutoryAnnualLeaveDays(months) === current && months <= 720) {
    months++;
  }
  if (getStatutoryAnnualLeaveDays(months) === current) return null;
  return {
    months,
    date: addMonths(hireDate, months),
    days: getStatutoryAnnualLeaveDays(months)
  };
}

/**
 * 計算特別休假天數與未休工資試算。
 * @param {Object} input
 * @param {string|Date} input.hireDate 到職日期
 * @param {string|Date} [input.asOfDate] 試算基準日期，預設今天
 * @param {'anniversary'|'calendar'} [input.scheme] 特休制度，預設 anniversary（週年制）
 * @param {number} [input.usedDays] 已使用天數
 * @param {number} [input.extraDays] 公司額外提供天數
 * @param {number} [input.carriedOverDays] 遞延未休天數
 * @param {number} [input.dailyWage] 每日正常工時工資，用於折算未休工資
 * @param {boolean} [input.isResignation] 是否為離職結算（會強制改用到職日週年制計算）
 */
function calculateAnnualLeave(input) {
  const hireDate = new Date(input.hireDate);
  const asOfDate = input.asOfDate ? new Date(input.asOfDate) : new Date();

  if (Number.isNaN(hireDate.getTime())) {
    throw new Error('到職日期格式不正確');
  }
  if (Number.isNaN(asOfDate.getTime())) {
    throw new Error('試算基準日期格式不正確');
  }
  if (asOfDate.getTime() < hireDate.getTime()) {
    throw new Error('試算基準日期不能早於到職日期');
  }

  const scheme = input.scheme === 'calendar' ? 'calendar' : 'anniversary';
  const seniorityMonths = fullMonthsElapsed(hireDate, asOfDate);
  const seniorityYears = Math.floor(seniorityMonths / 12);
  const seniorityRemainMonths = seniorityMonths % 12;

  // 離職結算或週年制：直接用到職日週年制計算當期法定天數。
  // 曆年制僅供在職期間參考，本站採簡化換算，不逐年模擬換曆年度的比例細節。
  const statutoryDays = getStatutoryAnnualLeaveDays(seniorityMonths);

  let calendarNote = null;
  if (scheme === 'calendar' && !input.isResignation) {
    calendarNote = '曆年制跨年度的比例換算規則，官方條文沒有逐字規定進位方式，本站僅以到職日週年制的天數表試算供參考；正式曆年制換算請以貴公司人資或官方資料為準。';
  }

  const extra = Number(input.extraDays) || 0;
  const carried = Number(input.carriedOverDays) || 0;
  const used = Number(input.usedDays) || 0;
  const totalAvailable = statutoryDays + extra + carried;
  const remaining = Math.max(0, totalAvailable - used);

  const milestone = scheme === 'anniversary' || input.isResignation
    ? nextAnnualLeaveMilestone(hireDate, seniorityMonths)
    : null;

  const dailyWage = Number(input.dailyWage) || 0;
  const unpaidLeaveWage = dailyWage > 0 ? Math.round(remaining * dailyWage) : null;

  return {
    scheme,
    seniorityYears,
    seniorityRemainMonths,
    seniorityMonths,
    statutoryDays,
    extraDays: extra,
    carriedOverDays: carried,
    usedDays: used,
    totalAvailable,
    remaining,
    nextMilestone: milestone,
    unpaidLeaveWage,
    calendarNote,
    resignationNote: '離職結算未休完的特休，不論平常公司採週年制或曆年制，官方規定都要改回到職日週年制重新計算應得天數，未休天數一律要折算工資發給，不能以工作規則規定逾期作廢。',
    sourceUrl: ANNUAL_LEAVE_SOURCE_URL,
    lastVerifiedAt: CALCULATORS_LAST_VERIFIED
  };
}

// ===== 資遣費（勞工退休金條例第12條，僅支援勞退新制） =====
// 平均工資（勞基法第2條第4款）本站採直接輸入「月平均工資」，不在這裡重新計算，
// 介面上會另外說明官方公式，避免把當月本薪誤當平均工資輸入。

const SEVERANCE_SOURCE_URL = 'https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=N0030020&flno=12';
const SEVERANCE_OFFICIAL_CALCULATOR_URL = 'https://calcr2.mol.gov.tw/SeverancePay';
const NEW_SCHEME_START_DATE = '2005-07-01';
const SEVERANCE_NOT_ELIGIBLE_REASONS = ['employer-12', 'voluntary'];

/**
 * 計算勞退新制資遣費（僅支援到職日在2005年7月1日（含）之後的新制年資）。
 * @param {Object} input
 * @param {string|Date} input.hireDate 到職日期
 * @param {string|Date} input.terminationDate 勞動契約終止日期
 * @param {string} [input.terminationReason] 終止事由：employer-11／employee-14／employer-12／voluntary／other
 * @param {string} [input.pensionScheme] 'new'（預設，僅支援此項）／'old'／'mixed'
 * @param {number} input.averageMonthlyWage 月平均工資
 */
function calculateSeverancePay(input) {
  const hireDate = new Date(input.hireDate);
  const terminationDate = new Date(input.terminationDate);

  if (Number.isNaN(hireDate.getTime())) {
    throw new Error('到職日期格式不正確');
  }
  if (Number.isNaN(terminationDate.getTime())) {
    throw new Error('勞動契約終止日期格式不正確');
  }
  if (terminationDate.getTime() < hireDate.getTime()) {
    throw new Error('勞動契約終止日期不能早於到職日期');
  }

  const reason = input.terminationReason || 'other';
  const scheme = input.pensionScheme || 'new';

  if (scheme !== 'new') {
    return {
      supported: false,
      reasonCode: 'scheme',
      note: '本站目前只支援勞退新制的資遣費試算。舊制或新舊制混合年資的計算方式較複雜，請改用勞動部官方試算系統。',
      officialUrl: SEVERANCE_OFFICIAL_CALCULATOR_URL
    };
  }

  if (hireDate.getTime() < new Date(NEW_SCHEME_START_DATE).getTime()) {
    return {
      supported: false,
      reasonCode: 'pre-2005',
      note: '到職日期早於2005年7月1日（勞退新制上路日），代表你同時有新舊制年資，計算方式較複雜，本站尚未支援，請改用勞動部官方試算系統。',
      officialUrl: SEVERANCE_OFFICIAL_CALCULATOR_URL
    };
  }

  if (SEVERANCE_NOT_ELIGIBLE_REASONS.includes(reason)) {
    return {
      supported: false,
      reasonCode: 'not-eligible',
      note: reason === 'voluntary'
        ? '勞工自請離職（非被迫辭職）的情況，原則上雇主不須給付資遣費。'
        : '雇主依勞動基準法第12條終止契約（例如嚴重違反工作規則、曠職等情形）時，雇主不須給付資遣費。',
      officialUrl: SEVERANCE_OFFICIAL_CALCULATOR_URL
    };
  }

  const avgWage = Number(input.averageMonthlyWage);
  if (!avgWage || avgWage <= 0) {
    throw new Error('請輸入月平均工資');
  }

  const wholeMonths = fullMonthsElapsed(hireDate, terminationDate);
  const monthsAnniversary = addMonths(hireDate, wholeMonths);
  const remainderDays = Math.round((terminationDate.getTime() - monthsAnniversary.getTime()) / 86400000);
  const wholeYears = Math.floor(wholeMonths / 12);
  const remainderMonths = wholeMonths % 12;

  // 畸零年資換算：官方範例採「月數 + 日數/30」併入年資比例，詳見查證報告。
  const yearEquivalent = wholeYears + (remainderMonths + remainderDays / 30) / 12;
  const rawSeveranceMonths = yearEquivalent * 0.5;
  const severanceMonths = Math.min(rawSeveranceMonths, 6);
  const severancePay = Math.round(avgWage * severanceMonths);

  return {
    supported: true,
    reason,
    wholeYears,
    remainderMonths,
    remainderDays,
    yearEquivalent,
    severanceMonths,
    isCapped: rawSeveranceMonths > 6,
    averageMonthlyWage: avgWage,
    severancePay,
    sourceUrl: SEVERANCE_SOURCE_URL,
    officialUrl: SEVERANCE_OFFICIAL_CALCULATOR_URL,
    lastVerifiedAt: CALCULATORS_LAST_VERIFIED
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    addMonths,
    fullMonthsElapsed,
    getStatutoryAnnualLeaveDays,
    nextAnnualLeaveMilestone,
    calculateAnnualLeave,
    calculateSeverancePay
  };
}
