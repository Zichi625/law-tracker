// 權益工具箱：純計算邏輯（不碰 DOM），方便單獨測試。
// 法規常數集中寫在這裡，之後法規異動只需要改這個檔案。
// 每個函式開頭註明法規依據與查證日期，公式本身非法條逐字規定的地方會特別註記。

const CALCULATORS_LAST_VERIFIED = '2026-12-09';

// ===== 特別休假（勞動基準法第38條、施行細則第24條、第24條之1） =====

const ANNUAL_LEAVE_SOURCE_URL = 'https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=N0030001&flno=38';

// 依民法第121條：以到職日在第N個月之相當日為期間里程碑；
// 若目標月份沒有相當日（例如1/31的6個月後，2月沒有31日），
// 以該月之末日為期間末日，次日才是下一期間的起算日（與勞動部特休試算系統邏輯一致）。
// 不可直接用 Date.setMonth 相加，天數會溢位到下下個月，算出來的里程碑日期會跟官方差好幾天。
function addMonths(date, months) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();
  const targetMonthIndex = month + months;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const daysInTargetMonth = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  if (day <= daysInTargetMonth) {
    return new Date(targetYear, normalizedMonth, day);
  }
  return new Date(targetYear, normalizedMonth, daysInTargetMonth + 1);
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

// 曆年制（每年1/1-12/31）特休比例換算。
// 官方條文（勞基法第38條）只規定「週年制」的天數級距表，沒有逐字規定曆年制跨年度比例換算公式；
// 以下規則是拿 2026-12-04 這天，用 3 組不同年資情境直接在勞動部官方特休試算系統
// （https://calcr2.mol.gov.tw/RestDays）實測比對推回來的，不是憑空假設：
//   1. 若整個曆年度（1/1～12/31）年資級距都沒有跨過門檻，直接用該級距天數，不用按比例換算。
//   2. 若年度中年資跨過門檻（天數增加），抓「跨過門檻那一天」落在這個曆年度第幾個月
//      （月 + 當月已過天數/當月總天數，例如7/14＝第6個月整＋13/31個月），
//      用這個比例把「門檻前天數」和「門檻後天數」混在一起：
//      天數 = 門檻前天數 ×(比例) + 門檻後天數 ×(1-比例)
//   3. 例外：若「門檻前天數」剛好是滿6個月未滿1年的3天──這是法條明定的一次性里程碑，
//      不是逐年累積的年假天數，官方試算系統不會把這3天也打折，是整組3天照算，
//      只有門檻「後」的天數才按比例：天數 = 3 + 門檻後天數 ×(1-比例)
// 四捨五入到小數點後1位。這套規則用3組情境對過都準，但曆年制的組合情境很多，
// 不能保證每一種少見的邊界狀況都跟官方試算系統分毫不差，重要情況仍建議以官方試算或公司人資認定為準。
function monthsElapsedSinceYearStart(date) {
  const year = date.getFullYear();
  const monthIndex = date.getMonth();
  const daysInThisMonth = new Date(year, monthIndex + 1, 0).getDate();
  const dayFraction = (date.getDate() - 1) / daysInThisMonth;
  return monthIndex + dayFraction;
}

function calculateCalendarYearAnnualLeave(hireDate, year) {
  const jan1 = new Date(year, 0, 1);
  const dec31 = new Date(year, 11, 31);
  if (hireDate.getTime() >= jan1.getTime()) return null; // 到職日在當年度內，不滿一整年，不適用此換算

  const monthsAtStart = fullMonthsElapsed(hireDate, jan1);
  const monthsAtEnd = fullMonthsElapsed(hireDate, dec31);
  const tierBefore = getStatutoryAnnualLeaveDays(monthsAtStart);
  const tierAfter = getStatutoryAnnualLeaveDays(monthsAtEnd);

  if (tierBefore === tierAfter) {
    return { days: tierAfter, milestoneDate: null, priorTier: null, nextTier: null };
  }

  let milestoneMonths = monthsAtStart + 1;
  while (getStatutoryAnnualLeaveDays(milestoneMonths) !== tierAfter && milestoneMonths <= monthsAtEnd) {
    milestoneMonths++;
  }
  const priorTier = getStatutoryAnnualLeaveDays(milestoneMonths - 1);
  const milestoneDate = addMonths(hireDate, milestoneMonths);
  const elapsed = monthsElapsedSinceYearStart(milestoneDate);
  const afterFraction = 1 - elapsed / 12;

  const rawDays = priorTier === 3
    ? 3 + tierAfter * afterFraction
    : priorTier * (elapsed / 12) + tierAfter * afterFraction;

  return {
    days: Math.round(rawDays * 10) / 10,
    milestoneDate,
    priorTier,
    nextTier: tierAfter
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
  let statutoryDays = getStatutoryAnnualLeaveDays(seniorityMonths);

  let calendarNote = null;
  let calendarBreakdown = null;
  if (scheme === 'calendar' && !input.isResignation) {
    const yearResult = calculateCalendarYearAnnualLeave(hireDate, asOfDate.getFullYear());
    if (yearResult) {
      calendarBreakdown = yearResult;
      statutoryDays = yearResult.days;
      calendarNote = yearResult.milestoneDate
        ? `曆年制試算：${asOfDate.getFullYear()}年度內你的年資會跨過門檻，從 ${yearResult.priorTier} 天調整到 ${yearResult.nextTier} 天，依跨過門檻那天在年度中的比例混合後，${asOfDate.getFullYear()}年度約可休 ${yearResult.days} 天。此換算邏輯是依官方特休試算系統（calcr2.mol.gov.tw/RestDays）實測結果推算，官方條文沒有逐字公式，數字可能與官方試算結果有約正負0.1天的誤差，重要情況建議以官方試算或貴公司人資認定為準。`
        : `曆年制試算：你在${asOfDate.getFullYear()}年度全年都落在同一個年資級距，直接採用該級距天數，不需要按比例換算。`;
    } else {
      calendarNote = '到職日在試算年度之內（不滿一整年），曆年制比例換算情況較特殊，本站暫以到職日週年制的天數表試算供參考；正式曆年制換算請以貴公司人資或官方資料為準。';
    }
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
    calendarBreakdown,
    resignationNote: '離職結算未休完的特休，不論平常公司採週年制或曆年制，官方規定都要改回到職日週年制重新計算應得天數，未休天數一律要折算工資發給，不能以工作規則規定逾期作廢。',
    sourceUrl: ANNUAL_LEAVE_SOURCE_URL,
    lastVerifiedAt: CALCULATORS_LAST_VERIFIED
  };
}

// ===== 資遣費（勞基法第17條舊制／勞工退休金條例第12條新制／新舊制混合） =====
// 平均工資（勞基法第2條第4款）本站採直接輸入「月平均工資」，不在這裡重新計算，
// 介面上會另外說明官方公式，避免把當月本薪誤當平均工資輸入。
// 本站不處理「適用勞基法前」的年資（各行業適用勞基法的日期不同，官方試算系統有行業別
// 選單處理這段；本站簡化為假設到職日已在事業單位適用勞基法之後）。

const SEVERANCE_SOURCE_URL = 'https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=N0030020&flno=12';
const SEVERANCE_OFFICIAL_CALCULATOR_URL = 'https://calcr2.mol.gov.tw/SeverancePay';
const NEW_SCHEME_START_DATE = '2005-07-01';
const SEVERANCE_NOT_ELIGIBLE_REASONS = ['employer-12', 'voluntary'];

// 以下舊制／新制／新舊制混合的計算規則，不是法規逐字公式，是拿 2026-12-09 這天，
// 用多組年資情境直接在勞動部官方資遣費試算系統（https://calcr2.mol.gov.tw/SeverancePay）
// 實測比對推回來的：
//   1.「勞動契約終止日：指勞動契約起迄期間之末日」——官方試算把終止日當天也算進年資，
//      所以計算到「終止日」為止的年資時，要先把終止日往後多算1天（視為隔天才真正離開），
//      再去算滿幾個月、剩幾天。但新舊制混合情境中的「轉換新制日期」只是會計上的切割點，
//      不是契約終止，所以切割舊制／新制年資時不用多這1天。
//   2. 新制（勞工退休金條例第12條）：每滿1年發1/2個月，剩餘月數+天數/30 併入年資比例，
//      最高封頂6個月；最後金額「無條件進位到元」（不是四捨五入）。
//   3. 舊制（勞基法第17條）：每滿1年發1個月，剩餘不滿1個月的天數「一律當作1個月」
//      （未滿1個月以1個月計），不封頂；最後金額同樣無條件進位到元。
//   4. 新舊制混合：以轉換新制日期切成兩段，各自依上面規則試算後加總。
// 這套規則用多組情境對過都準，但不保證每一種少見邊界狀況都跟官方試算系統分毫不差，
// 重要情況仍建議以官方試算或公司人資認定為準。

function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

// 算出 startDate 到 endDate 之間滿幾年、剩幾個月、剩幾天。
// inclusiveEnd：endDate 是否要視為「當天也算在職」（契約真正的終止日用 true，
// 新舊制混合的轉換日只是切割點，不是終止日，用 false）。
function computeTenureSegment(startDate, endDate, options) {
  const effectiveEnd = options && options.inclusiveEnd ? addDays(endDate, 1) : endDate;
  const wholeMonths = fullMonthsElapsed(startDate, effectiveEnd);
  const monthsAnniversary = addMonths(startDate, wholeMonths);
  const remainderDays = Math.round((effectiveEnd.getTime() - monthsAnniversary.getTime()) / 86400000);
  return {
    wholeYears: Math.floor(wholeMonths / 12),
    remainderMonths: wholeMonths % 12,
    remainderDays
  };
}

// 舊制（勞基法第17條）：剩餘天數只要大於0天，就當作多1個月，不封頂。
function oldSchemeSeveranceMonths(segment) {
  const effectiveRemainderMonths = segment.remainderDays > 0
    ? segment.remainderMonths + 1
    : segment.remainderMonths;
  return segment.wholeYears + effectiveRemainderMonths / 12;
}

// 新制（勞工退休金條例第12條）：剩餘天數併入比例，未封頂前的原始月數（封頂另外處理）。
function newSchemeRawMonths(segment) {
  const yearEquivalent = segment.wholeYears + (segment.remainderMonths + segment.remainderDays / 30) / 12;
  return yearEquivalent * 0.5;
}

/**
 * 計算資遣費（支援勞退新制、舊制、新舊制混合）。
 * @param {Object} input
 * @param {string|Date} input.hireDate 到職日期
 * @param {string|Date} input.terminationDate 勞動契約終止日期
 * @param {string} [input.terminationReason] 終止事由：employer-11／employee-14／employer-12／voluntary／other
 * @param {string} [input.pensionScheme] 'new'（預設）／'old'／'mixed'
 * @param {string|Date} [input.conversionDate] 轉換新制日期（pensionScheme 為 'mixed' 時必填）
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

  const newSchemeStart = new Date(NEW_SCHEME_START_DATE);

  let oldSegment = null;
  let newSegment = null;
  let oldMonths = 0;
  let newMonths = 0;
  let newIsCapped = false;

  if (scheme === 'old') {
    oldSegment = computeTenureSegment(hireDate, terminationDate, { inclusiveEnd: true });
    oldMonths = oldSchemeSeveranceMonths(oldSegment);
  } else if (scheme === 'mixed') {
    if (!input.conversionDate) {
      throw new Error('請輸入轉換新制日期');
    }
    const conversionDate = new Date(input.conversionDate);
    if (Number.isNaN(conversionDate.getTime())) {
      throw new Error('轉換新制日期格式不正確');
    }
    if (conversionDate.getTime() < newSchemeStart.getTime()) {
      throw new Error('轉換新制日期不能早於2005年7月1日（勞退新制上路日）');
    }
    if (conversionDate.getTime() <= hireDate.getTime() || conversionDate.getTime() > terminationDate.getTime()) {
      throw new Error('轉換新制日期必須在到職日期之後、勞動契約終止日期（含）之前');
    }
    oldSegment = computeTenureSegment(hireDate, conversionDate, { inclusiveEnd: false });
    oldMonths = oldSchemeSeveranceMonths(oldSegment);
    newSegment = computeTenureSegment(conversionDate, terminationDate, { inclusiveEnd: true });
    const rawNewMonths = newSchemeRawMonths(newSegment);
    newMonths = Math.min(rawNewMonths, 6);
    newIsCapped = rawNewMonths > 6;
  } else {
    if (hireDate.getTime() < newSchemeStart.getTime()) {
      return {
        supported: false,
        reasonCode: 'pre-2005',
        note: '到職日期早於2005年7月1日（勞退新制上路日），代表你同時有新舊制年資，請改選「新舊制混合」並填寫轉換新制日期。',
        officialUrl: SEVERANCE_OFFICIAL_CALCULATOR_URL
      };
    }
    newSegment = computeTenureSegment(hireDate, terminationDate, { inclusiveEnd: true });
    const rawNewMonths = newSchemeRawMonths(newSegment);
    newMonths = Math.min(rawNewMonths, 6);
    newIsCapped = rawNewMonths > 6;
  }

  // 官方試算結果一律無條件進位到元（不是四捨五入）。
  const oldPay = oldMonths > 0 ? Math.ceil(avgWage * oldMonths) : 0;
  const newPay = newMonths > 0 ? Math.ceil(avgWage * newMonths) : 0;
  const severancePay = oldPay + newPay;

  return {
    supported: true,
    scheme,
    reason,
    averageMonthlyWage: avgWage,
    oldSegment,
    newSegment,
    oldMonths,
    newMonths,
    oldPay,
    newPay,
    isCapped: newIsCapped,
    severancePay,
    sourceUrl: SEVERANCE_SOURCE_URL,
    officialUrl: SEVERANCE_OFFICIAL_CALCULATOR_URL,
    lastVerifiedAt: CALCULATORS_LAST_VERIFIED
  };
}

// ===== 加班費（勞動基準法第24、32、36、39、40條，僅支援一般全時月薪制） =====
// 時薪制、部分工時、責任制（84-1）、彈性工時不適用，本工具不支援。

const OVERTIME_SOURCE_URL = 'https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=N0030001&flno=24';
const MANDATORY_REST_DAY_SOURCE_URL = 'https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=N0030001&flno=40';

// 月薪÷240小時 = 平日每小時工資額。這不是法條逐字規定，是勞動部函釋／官方加班費
// 試算系統（https://calcr2.mol.gov.tw/Monthly）採用的推算方式，介面上要清楚註明來源。
const MONTHLY_HOURLY_RATE_DIVISOR = 240;

// 每月加班時數法定上限（勞基法第32條）：預設46小時，經工會或勞資會議同意可達54小時，
// 但每3個月合計不得超過138小時。本工具只在結果頁提醒，不會因此擋下試算。
const MONTHLY_OVERTIME_CAP_HOURS = 46;

function round0(value) {
  return Math.round(value);
}

// 平日延長工時：前2小時×4/3、第3-4小時×5/3；超過4小時僅限天災事變等特殊情形（第32條第4項），加倍發給。
function calculateWeekdayOvertimeTiers(hourlyWage, hours) {
  const tier1Hours = Math.min(hours, 2);
  const tier2Hours = Math.max(0, Math.min(hours, 4) - 2);
  const disasterHours = Math.max(0, hours - 4);
  const pay = tier1Hours * hourlyWage * (4 / 3)
    + tier2Hours * hourlyWage * (5 / 3)
    + disasterHours * hourlyWage * 2;
  return { tier1Hours, tier2Hours, disasterHours, pay: round0(pay) };
}

// 休息日出勤：條文本身只分「前2小時」「超過2小時」兩段，官方對月薪制勞工的三級距換算
// （1-2hr×4/3、3-8hr×5/3、9-12hr×8/3）是衍生範例，非條文逐字規定，介面上要說明這點。
// 超過12小時部分，同樣僅限天災事變等特殊情形，加倍發給。
function calculateRestDayOvertimeTiers(hourlyWage, hours) {
  const tier1Hours = Math.min(hours, 2);
  const tier2Hours = Math.max(0, Math.min(hours, 8) - 2);
  const tier3Hours = Math.max(0, Math.min(hours, 12) - 8);
  const disasterHours = Math.max(0, hours - 12);
  const pay = tier1Hours * hourlyWage * (4 / 3)
    + tier2Hours * hourlyWage * (5 / 3)
    + tier3Hours * hourlyWage * (8 / 3)
    + disasterHours * hourlyWage * 2;
  return { tier1Hours, tier2Hours, tier3Hours, disasterHours, pay: round0(pay) };
}

// 國定假日／特別休假日出勤：前8小時加發一日工資（雙倍），超過8小時部分比照平日延長工時
// 規定分段計算（勞動部106年3月24日勞動條2字第1060130619號函）。
function calculateHolidayWorkedOvertimeTiers(hourlyWage, hours) {
  const dailyWage = hourlyWage * 8; // 等於月薪 ÷ 30，加發一日工資的基礎
  const within8Hours = Math.min(hours, 8);
  const over8Hours = Math.max(0, hours - 8);
  const over8Tier1Hours = Math.min(over8Hours, 2);
  const over8Tier2Hours = Math.max(0, Math.min(over8Hours, 4) - 2);
  const over8DisasterHours = Math.max(0, over8Hours - 4);
  const over8Pay = over8Tier1Hours * hourlyWage * (4 / 3)
    + over8Tier2Hours * hourlyWage * (5 / 3)
    + over8DisasterHours * hourlyWage * 2;
  const pay = dailyWage + over8Pay;
  return {
    within8Hours,
    dailyWage: round0(dailyWage),
    over8Tier1Hours,
    over8Tier2Hours,
    over8DisasterHours,
    pay: round0(pay)
  };
}

/**
 * 計算一般全時月薪制勞工的加班費。
 * @param {Object} input
 * @param {number} input.monthlySalary 正常工時月薪（用於推算平日每小時工資額）
 * @param {'weekday'|'restday'|'holiday'|'mandatory-rest'} input.dayType 出勤日期類型
 * @param {number} input.hours 當次出勤時數（可為小數，例如2.5小時）
 * @param {number} [input.actualPaid] 公司實際已給付的加班費，用於與試算結果比較
 */
function calculateOvertimePay(input) {
  const monthlySalary = Number(input.monthlySalary);
  if (!monthlySalary || monthlySalary <= 0) {
    throw new Error('請輸入正常工時月薪');
  }
  const hours = Number(input.hours);
  if (Number.isNaN(hours) || hours <= 0) {
    throw new Error('請輸入大於0的工作時數');
  }

  const dayType = input.dayType;

  if (dayType === 'mandatory-rest') {
    return {
      supported: false,
      reasonCode: 'mandatory-rest-day',
      note: '例假日原則上不能安排出勤，只有發生天災、事變或突發事件，且雇主認有繼續工作之必要時才能例外（勞動基準法第40條），此時工資應加倍發給，並於事後補假，雇主應於24小時內報當地主管機關核備。本工具不試算金額，請依個案事實確認是否符合例外要件。',
      sourceUrl: MANDATORY_REST_DAY_SOURCE_URL,
      lastVerifiedAt: CALCULATORS_LAST_VERIFIED
    };
  }

  const hourlyWage = monthlySalary / MONTHLY_HOURLY_RATE_DIVISOR;
  let tiers;
  if (dayType === 'weekday') {
    tiers = calculateWeekdayOvertimeTiers(hourlyWage, hours);
  } else if (dayType === 'restday') {
    tiers = calculateRestDayOvertimeTiers(hourlyWage, hours);
  } else if (dayType === 'holiday') {
    tiers = calculateHolidayWorkedOvertimeTiers(hourlyWage, hours);
  } else {
    throw new Error('請選擇出勤日期類型');
  }

  const actualPaid = input.actualPaid !== undefined && input.actualPaid !== '' && input.actualPaid !== null
    ? Number(input.actualPaid)
    : null;
  const diff = actualPaid !== null ? tiers.pay - actualPaid : null;

  return {
    supported: true,
    dayType,
    hours,
    hourlyWage: Math.round(hourlyWage * 100) / 100,
    ...tiers,
    actualPaid,
    diff,
    monthlyOvertimeCapHours: MONTHLY_OVERTIME_CAP_HOURS,
    sourceUrl: OVERTIME_SOURCE_URL,
    lastVerifiedAt: CALCULATORS_LAST_VERIFIED
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    addMonths,
    fullMonthsElapsed,
    getStatutoryAnnualLeaveDays,
    nextAnnualLeaveMilestone,
    calculateCalendarYearAnnualLeave,
    calculateAnnualLeave,
    computeTenureSegment,
    oldSchemeSeveranceMonths,
    newSchemeRawMonths,
    calculateSeverancePay,
    calculateOvertimePay
  };
}
