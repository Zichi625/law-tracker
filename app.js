function trackEvent(name, params) {
  if (typeof gtag === 'function') gtag('event', name, params || {});
}

function updatePageMeta(title, description) {
  if (title) document.title = title;
  if (!description) return;
  const trimmed = description.length > 140 ? `${description.slice(0, 139)}…` : description;
  [
    'meta[name="description"]',
    'meta[property="og:description"]',
    'meta[name="twitter:description"]'
  ].forEach(selector => {
    const el = document.querySelector(selector);
    if (el) el.content = trimmed;
  });
  if (title) {
    ['meta[property="og:title"]', 'meta[name="twitter:title"]'].forEach(selector => {
      const el = document.querySelector(selector);
      if (el) el.content = title;
    });
  }
}

const NAV_ITEMS = [
  { label: '首頁', href: 'index.html', matchesPage: page => page === 'overview' },
  { label: '職場情境查詢', href: 'index.html#scenario-query', matchesPage: page => ['category', 'scenario', 'guide', 'group'].includes(page) },
  { label: '職場法律迷思', href: 'myths.html', matchesPage: page => page === 'myths' },
  { label: '權益工具箱', href: 'tools.html', matchesPage: page => page === 'tools' || (page || '').startsWith('tool-') },
  { label: '最新法規更新', href: 'index.html#latest-updates', matchesPage: () => false },
  { label: '關於本站', href: 'index.html#about', matchesPage: () => false }
];

function renderNavbar(containerEl) {
  if (!containerEl) return;
  containerEl.innerHTML = '';
  containerEl.className = 'site-navbar';

  const currentPage = document.body.dataset.page;

  const inner = document.createElement('div');
  inner.className = 'site-navbar-inner';

  const brand = document.createElement('a');
  brand.className = 'site-navbar-brand';
  brand.href = 'index.html';

  const brandLogo = document.createElement('img');
  brandLogo.className = 'site-navbar-logo';
  brandLogo.src = 'images/homepage-v2/logo-symbol.png';
  brandLogo.alt = '';
  brandLogo.setAttribute('aria-hidden', 'true');
  brand.appendChild(brandLogo);

  const brandText = document.createElement('span');
  brandText.className = 'site-navbar-brand-text';

  const brandCompany = document.createElement('span');
  brandCompany.className = 'site-navbar-brand-company';
  brandCompany.textContent = '多角人才 Multi Talent';
  brandText.appendChild(brandCompany);

  const brandName = document.createElement('span');
  brandName.className = 'site-navbar-brand-name';
  brandName.textContent = '職場勞基法情境速查';
  brandText.appendChild(brandName);

  brand.appendChild(brandText);
  inner.appendChild(brand);

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'site-navbar-toggle';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', 'site-navbar-menu');
  toggle.setAttribute('aria-label', '開啟選單');
  toggle.textContent = '☰';
  inner.appendChild(toggle);

  const menu = document.createElement('ul');
  menu.id = 'site-navbar-menu';
  menu.className = 'site-navbar-menu';

  NAV_ITEMS.forEach(item => {
    const li = document.createElement('li');
    const link = document.createElement('a');
    link.href = item.href;
    link.textContent = item.label;
    if (item.matchesPage(currentPage)) {
      link.classList.add('active');
      link.setAttribute('aria-current', 'page');
    }
    link.addEventListener('click', () => {
      menu.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    });
    li.appendChild(link);
    menu.appendChild(li);
  });

  inner.appendChild(menu);

  toggle.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });

  containerEl.appendChild(inner);
}

const IDENTITY_STORAGE_KEY = 'lt_identity';
const IDENTITY_OPTIONS = [
  { id: 'employer', label: '我是雇主／HR' },
  { id: 'employee', label: '我是勞工' },
  { id: 'all', label: '先瀏覽全部' }
];

function getIdentity() {
  try {
    const stored = localStorage.getItem(IDENTITY_STORAGE_KEY);
    return IDENTITY_OPTIONS.some(opt => opt.id === stored) ? stored : 'all';
  } catch (err) {
    return 'all';
  }
}

function setIdentity(id) {
  try {
    localStorage.setItem(IDENTITY_STORAGE_KEY, id);
  } catch (err) {
    // localStorage 不可用時靜默忽略，身分只是當次瀏覽排序用
  }
  identityChangeListeners.forEach(cb => cb(id));
}

const identityChangeListeners = [];
function onIdentityChange(callback) {
  identityChangeListeners.push(callback);
}

function renderIdentityBar(containerEl) {
  if (!containerEl) return;
  containerEl.innerHTML = '';
  containerEl.className = 'identity-bar';

  const label = document.createElement('span');
  label.className = 'identity-bar-label';
  label.textContent = '你的身分：';
  containerEl.appendChild(label);

  const current = getIdentity();
  IDENTITY_OPTIONS.forEach(opt => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'identity-button';
    if (opt.id === current) {
      button.classList.add('active');
    }
    button.textContent = opt.label;
    button.addEventListener('click', () => {
      setIdentity(opt.id);
      containerEl.querySelectorAll('.identity-button').forEach(btn => btn.classList.remove('active'));
      button.classList.add('active');
    });
    containerEl.appendChild(button);
  });
}

async function loadLawData() {
  try {
    const response = await fetch('data/laws.json');
    if (!response.ok) {
      throw new Error(`Failed to fetch data/laws.json: ${response.status}`);
    }
    const data = await response.json();
    if (!data || !Array.isArray(data.categories) || !Array.isArray(data.items)) {
      return { lastRefreshedAt: null, categories: [], items: [] };
    }
    return data;
  } catch (err) {
    return { lastRefreshedAt: null, categories: [], items: [] };
  }
}

function getCategoryById(categories, categoryId) {
  return categories.find(category => category.id === categoryId) || null;
}

function sortItemsByDateDesc(items) {
  return [...items].sort((a, b) => b.date.localeCompare(a.date));
}

function createSourceLinks(sources, prefixText = '參考來源：') {
  const wrapper = document.createElement('p');
  wrapper.className = 'item-sources';
  if (prefixText) {
    wrapper.appendChild(document.createTextNode(prefixText));
  }

  sources.forEach((source, index) => {
    if (index > 0) {
      wrapper.appendChild(document.createTextNode('、'));
    }
    const link = document.createElement('a');
    link.href = source.url;
    link.textContent = source.label;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    wrapper.appendChild(link);
  });

  return wrapper;
}

function createQALabel(iconType, iconChar, text) {
  const label = document.createElement('div');
  label.className = 'qa-label';
  const iconEl = document.createElement('span');
  iconEl.className = `qa-icon qa-icon--${iconType}`;
  iconEl.textContent = iconChar;
  iconEl.setAttribute('aria-hidden', 'true');
  label.appendChild(iconEl);
  label.appendChild(document.createTextNode(text));
  return label;
}

function createQABlock(qa) {
  const block = document.createElement('div');
  block.className = 'qa-block';

  block.appendChild(createQALabel('question', '?', '問題'));

  const question = document.createElement('p');
  question.className = 'qa-question';
  question.textContent = qa.q;
  block.appendChild(question);

  block.appendChild(createQALabel('answer', '✓', '答案'));

  const answer = document.createElement('p');
  answer.className = 'qa-answer';
  answer.textContent = qa.a;
  block.appendChild(answer);

  const lawBlock = document.createElement('div');
  lawBlock.className = 'qa-law-block';
  lawBlock.appendChild(createQALabel('law', '§', '相關法規'));
  const law = document.createElement('p');
  law.className = 'qa-law-text';
  law.textContent = qa.law;
  lawBlock.appendChild(law);
  block.appendChild(lawBlock);

  block.appendChild(createQALabel('source', '↗', '官方來源'));
  block.appendChild(createSourceLinks(qa.sources, ''));

  if (qa.courtOpinion) {
    const courtBlock = document.createElement('div');
    courtBlock.className = 'qa-court-block';
    courtBlock.appendChild(createQALabel('court', '⚖', '法院見解'));
    const court = document.createElement('p');
    court.className = 'qa-court-text';
    court.textContent = qa.courtOpinion;
    courtBlock.appendChild(court);
    block.appendChild(courtBlock);
  }

  return block;
}

function renderScenarioPage(data) {
  renderIdentityBar(document.getElementById('identity-bar'));
  const params = new URLSearchParams(window.location.search);
  const scenarioId = params.get('id');
  const scenario = (data.scenarios || []).find(s => s.id === scenarioId);

  if (!scenario) {
    document.getElementById('scenario-title').textContent = '找不到這個情境';
    document.getElementById('scenario-notfound').hidden = false;
    return;
  }

  document.getElementById('scenario-title').textContent = scenario.question;
  trackEvent('scenario_view', { scenario_id: scenario.id, scenario_label: scenario.question });
  updatePageMeta(
    `${scenario.question}｜職場勞基法情境速查`,
    (scenario.qa && scenario.qa[0] && scenario.qa[0].a) || scenario.question
  );

  const container = document.getElementById('scenario-body');
  container.innerHTML = '';
  scenario.qa.forEach(qa => container.appendChild(createQABlock(qa)));

  const category = getCategoryById(data.categories, scenario.categoryId);
  const link = document.createElement('a');
  link.className = 'scenario-full-list-link';
  link.href = `category.html?cat=${encodeURIComponent(scenario.categoryId)}`;
  link.textContent = category ? `查看『${category.name}』完整消息列表 →` : '查看完整消息列表 →';
  container.appendChild(link);
}

const BIG_GROUP_VISUALS = {
  leave: {
    color: '#5e7350',
    soft: '#e5e9e3',
    icon: '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M8 13h.01"/><path d="M12 13h.01"/><path d="M16 13h.01"/><path d="M8 17h.01"/><path d="M12 17h.01"/><path d="M16 17h.01"/>'
  },
  'pay-hours': {
    color: '#5e7493',
    soft: '#e5e9ee',
    icon: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>'
  },
  'insurance-pension': {
    color: '#7d6a89',
    soft: '#eae7ec',
    icon: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>'
  },
  'contract-termination': {
    color: '#8f6a4d',
    soft: '#ede7e3',
    icon: '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>'
  },
  'workplace-rights': {
    color: '#99647a',
    soft: '#efe6ea',
    icon: '<path d="M12 3v18"/><path d="m19 8 3 8a5 5 0 0 1-6 0zV7"/><path d="M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1"/><path d="m5 8 3 8a5 5 0 0 1-6 0zV7"/><path d="M7 21h10"/>'
  },
  'hiring-special': {
    color: '#71699b',
    soft: '#e8e7ef',
    icon: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>'
  }
};

function applyGroupColors(el, bigGroupId) {
  const visuals = BIG_GROUP_VISUALS[bigGroupId];
  if (!visuals) return;
  el.style.setProperty('--group-color', visuals.color);
  el.style.setProperty('--group-color-soft', visuals.soft);
}

function createGroupIcon(bigGroupId) {
  const visuals = BIG_GROUP_VISUALS[bigGroupId];
  const wrapper = document.createElement('span');
  wrapper.className = 'group-icon';
  if (visuals) {
    wrapper.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${visuals.icon}</svg>`;
  }
  return wrapper;
}

const TOOLBOX_TOOLS = [
  {
    id: 'overtime',
    name: '加班費試算',
    desc: '一般全時月薪制：平日、休息日、國定假日加班費試算',
    href: 'tools-overtime.html',
    available: true,
    color: '#8f6a4d',
    soft: '#ede7e3',
    icon: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>'
  },
  {
    id: 'annual-leave',
    name: '特休天數試算',
    desc: '依到職日試算目前特休天數、已休剩餘天數與未休工資',
    href: 'tools-annual-leave.html',
    available: true,
    color: '#5e7350',
    soft: '#e5e9e3',
    icon: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="m9 16 2 2 4-4"/>'
  },
  {
    id: 'severance',
    name: '資遣費試算',
    desc: '勞退新制資遣費試算，附平均工資白話說明',
    href: 'tools-severance.html',
    available: true,
    color: '#5e7493',
    soft: '#e5e9ee',
    icon: '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01"/><path d="M18 12h.01"/>'
  },
  {
    id: 'checkup',
    name: '權益自我健檢',
    desc: '7 大分類互動問答，檢視自己的勞動權益現況',
    href: 'tools-checkup.html',
    available: true,
    color: '#7d6a89',
    soft: '#eae7ec',
    icon: '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>'
  }
];

function renderToolCards(containerEl) {
  if (!containerEl) return;
  containerEl.innerHTML = '';

  TOOLBOX_TOOLS.forEach(tool => {
    const el = document.createElement(tool.available ? 'a' : 'div');
    el.className = `nav-card tool-card${tool.available ? '' : ' tool-card--disabled'}`;
    if (tool.available) {
      el.href = tool.href;
    } else {
      el.setAttribute('aria-disabled', 'true');
    }
    el.style.setProperty('--group-color', tool.color);
    el.style.setProperty('--group-color-soft', tool.soft);

    const icon = document.createElement('span');
    icon.className = 'group-icon';
    icon.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${tool.icon}</svg>`;
    el.appendChild(icon);

    const text = document.createElement('span');
    text.className = 'nav-card-text';
    const title = document.createElement('span');
    title.className = 'nav-card-title';
    title.textContent = tool.name;
    text.appendChild(title);
    const desc = document.createElement('span');
    desc.className = 'nav-card-desc';
    desc.textContent = tool.desc;
    text.appendChild(desc);
    el.appendChild(text);

    if (tool.available) {
      el.appendChild(createCardArrow());
    } else {
      const badge = document.createElement('span');
      badge.className = 'tool-card-badge';
      badge.textContent = '即將推出';
      el.appendChild(badge);
    }

    containerEl.appendChild(el);
  });
}

function renderToolsPage() {
  updatePageMeta(
    '我的權益工具箱｜職場勞基法情境速查',
    '加班費、特休天數、資遣費試算，以及勞工權益自我健檢，依現行勞動法規與官方試算系統公式計算。'
  );
  renderToolCards(document.getElementById('toolbox-cards'));
}

function formatDateYMD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function renderAnnualLeaveToolPage() {
  updatePageMeta(
    '特休天數試算｜職場勞基法情境速查',
    '依到職日期試算目前特別休假天數、已休與剩餘天數，並試算未休特休的工資，附勞動基準法第38條法規依據。'
  );

  const verifiedDateEl = document.getElementById('al-verified-date');
  if (verifiedDateEl) verifiedDateEl.textContent = CALCULATORS_LAST_VERIFIED;

  const form = document.getElementById('annual-leave-form');
  const resultPanel = document.getElementById('al-result');
  if (!form || !resultPanel) return;

  const asOfInput = document.getElementById('al-as-of-date');
  if (asOfInput && !asOfInput.value) {
    asOfInput.value = formatDateYMD(new Date());
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const hireDateValue = document.getElementById('al-hire-date').value;
    if (!hireDateValue) return;

    let result;
    try {
      result = calculateAnnualLeave({
        hireDate: hireDateValue,
        asOfDate: asOfInput.value || undefined,
        scheme: document.getElementById('al-scheme').value,
        isResignation: document.getElementById('al-is-resignation').checked,
        usedDays: document.getElementById('al-used-days').value,
        extraDays: document.getElementById('al-extra-days').value,
        carriedOverDays: document.getElementById('al-carried-days').value,
        dailyWage: document.getElementById('al-daily-wage').value
      });
    } catch (err) {
      resultPanel.hidden = false;
      resultPanel.innerHTML = `<p class="tool-error">${err.message}</p>`;
      return;
    }

    renderAnnualLeaveResult(resultPanel, result);
    trackEvent('tool_use', { tool_name: 'annual_leave' });
  });
}

function renderAnnualLeaveResult(container, r) {
  container.hidden = false;
  container.innerHTML = '';

  const summary = document.createElement('div');
  summary.className = 'tool-result-summary';
  const figure = document.createElement('p');
  figure.className = 'tool-result-figure';
  figure.innerHTML = `${r.remaining} 天<span>目前剩餘特休</span>`;
  summary.appendChild(figure);
  const sub = document.createElement('p');
  sub.className = 'tool-result-sub';
  sub.textContent = `年資 ${r.seniorityYears} 年 ${r.seniorityRemainMonths} 個月，法定特休 ${r.statutoryDays} 天`;
  summary.appendChild(sub);
  container.appendChild(summary);

  const detail = document.createElement('div');
  detail.className = 'tool-result-detail';
  [
    ['法定特休天數', `${r.statutoryDays} 天`],
    ['公司額外提供', `${r.extraDays} 天`],
    ['遞延未休天數', `${r.carriedOverDays} 天`],
    ['已使用天數', `${r.usedDays} 天`],
    ['總可用天數', `${r.totalAvailable} 天`],
    ['剩餘天數', `${r.remaining} 天`]
  ].forEach(([label, value]) => {
    const row = document.createElement('p');
    row.className = 'tool-result-row';
    row.innerHTML = `<span>${label}</span><strong>${value}</strong>`;
    detail.appendChild(row);
  });
  container.appendChild(detail);

  if (r.nextMilestone) {
    const milestone = document.createElement('p');
    milestone.className = 'tool-result-note';
    milestone.textContent = `下次特休天數增加：${formatDateYMD(r.nextMilestone.date)} 起為 ${r.nextMilestone.days} 天`;
    container.appendChild(milestone);
  }

  if (r.unpaidLeaveWage !== null) {
    const wage = document.createElement('p');
    wage.className = 'tool-result-note';
    wage.textContent = `剩餘天數未休工資試算：約 ${r.unpaidLeaveWage.toLocaleString('zh-TW')} 元`;
    container.appendChild(wage);
  }

  if (r.calendarNote) {
    const note = document.createElement('p');
    note.className = 'tool-caveat';
    note.textContent = r.calendarNote;
    container.appendChild(note);
  }

  const resignNote = document.createElement('p');
  resignNote.className = 'tool-caveat';
  resignNote.textContent = r.resignationNote;
  container.appendChild(resignNote);

  const source = document.createElement('a');
  source.className = 'myth-link';
  source.href = r.sourceUrl;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.textContent = '查看全國法規資料庫原文（勞動基準法第38條）→';
  container.appendChild(source);
}

function renderSeveranceToolPage() {
  updatePageMeta(
    '資遣費試算｜職場勞基法情境速查',
    '依到職日期、契約終止日期與月平均工資，試算勞退新制／舊制／新舊制混合資遣費，並說明平均工資的官方計算方式與相關離職權益。'
  );

  const verifiedDateEl = document.getElementById('sv-verified-date');
  if (verifiedDateEl) verifiedDateEl.textContent = CALCULATORS_LAST_VERIFIED;

  const form = document.getElementById('severance-form');
  const resultPanel = document.getElementById('sv-result');
  const schemeSelect = document.getElementById('sv-scheme');
  const conversionField = document.getElementById('sv-conversion-field');
  if (!form || !resultPanel) return;

  const toggleConversionField = () => {
    if (!schemeSelect || !conversionField) return;
    conversionField.hidden = schemeSelect.value !== 'mixed';
  };
  if (schemeSelect) {
    schemeSelect.addEventListener('change', toggleConversionField);
    toggleConversionField();
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const hireDateValue = document.getElementById('sv-hire-date').value;
    const terminationDateValue = document.getElementById('sv-termination-date').value;
    if (!hireDateValue || !terminationDateValue) return;

    const scheme = document.getElementById('sv-scheme').value;
    const conversionDateValue = document.getElementById('sv-conversion-date').value;

    let result;
    try {
      result = calculateSeverancePay({
        hireDate: hireDateValue,
        terminationDate: terminationDateValue,
        pensionScheme: scheme,
        conversionDate: scheme === 'mixed' ? conversionDateValue : undefined,
        terminationReason: document.getElementById('sv-reason').value,
        averageMonthlyWage: document.getElementById('sv-avg-wage').value
      });
    } catch (err) {
      resultPanel.hidden = false;
      resultPanel.innerHTML = `<p class="tool-error">${err.message}</p>`;
      return;
    }

    renderSeveranceResult(resultPanel, result);
    trackEvent('tool_use', { tool_name: 'severance' });
  });
}

function formatTenureSegment(segment) {
  return `${segment.wholeYears} 年 ${segment.remainderMonths} 個月 ${segment.remainderDays} 天`;
}

function renderSeveranceResult(container, r) {
  container.hidden = false;
  container.innerHTML = '';

  if (!r.supported) {
    const note = document.createElement('p');
    note.className = 'tool-caveat';
    note.textContent = r.note;
    container.appendChild(note);

    const link = document.createElement('a');
    link.className = 'myth-link';
    link.href = r.officialUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = '前往勞動部資遣費試算系統 →';
    container.appendChild(link);
    return;
  }

  const summary = document.createElement('div');
  summary.className = 'tool-result-summary';
  const figure = document.createElement('p');
  figure.className = 'tool-result-figure';
  figure.innerHTML = `約 ${r.severancePay.toLocaleString('zh-TW')} 元<span>預估資遣費金額</span>`;
  summary.appendChild(figure);
  container.appendChild(summary);

  const detail = document.createElement('div');
  detail.className = 'tool-result-detail';
  const rows = [['月平均工資', `${r.averageMonthlyWage.toLocaleString('zh-TW')} 元`]];
  if (r.oldSegment) {
    rows.push(['舊制年資', formatTenureSegment(r.oldSegment)]);
    rows.push(['舊制資遣費基數（月）', r.oldMonths.toFixed(4)]);
    rows.push(['舊制資遣費', `${r.oldPay.toLocaleString('zh-TW')} 元`]);
  }
  if (r.newSegment) {
    rows.push(['新制年資', formatTenureSegment(r.newSegment)]);
    rows.push(['新制資遣費基數（月）', r.newMonths.toFixed(4)]);
    rows.push(['新制資遣費', `${r.newPay.toLocaleString('zh-TW')} 元`]);
  }
  rows.push(['預估資遣費合計', `${r.severancePay.toLocaleString('zh-TW')} 元`]);
  rows.forEach(([label, value]) => {
    const row = document.createElement('p');
    row.className = 'tool-result-row';
    row.innerHTML = `<span>${label}</span><strong>${value}</strong>`;
    detail.appendChild(row);
  });
  container.appendChild(detail);

  if (r.isCapped) {
    const capNote = document.createElement('p');
    capNote.className = 'tool-result-note';
    capNote.textContent = '新制年資換算已超過12年，新制部分的資遣費基數依法封頂在6個月，不會再往上增加。';
    container.appendChild(capNote);
  }

  const reasonNote = document.createElement('p');
  reasonNote.className = 'tool-caveat';
  reasonNote.textContent = '試算金額僅供參考，不代表雇主終止契約一定合法或違法；實際是否符合資遣要件，須以終止契約的事由是否符合勞動基準法規定為準，雇主應於終止契約後30日內發給資遣費。';
  container.appendChild(reasonNote);

  const source = document.createElement('a');
  source.className = 'myth-link';
  source.href = r.sourceUrl;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.textContent = '查看全國法規資料庫原文（勞工退休金條例第12條）→';
  container.appendChild(source);
}

const OVERTIME_DAY_TYPE_LABELS = {
  weekday: '平日延長工時',
  restday: '休息日出勤',
  holiday: '國定假日／特別休假日出勤'
};

function renderOvertimeToolPage() {
  updatePageMeta(
    '加班費試算｜職場勞基法情境速查',
    '一般全時月薪制：平日延長工時、休息日出勤、國定假日及特休日出勤的加班費試算，附計算明細與勞動基準法第24條法規依據。'
  );

  const verifiedDateEl = document.getElementById('ot-verified-date');
  if (verifiedDateEl) verifiedDateEl.textContent = CALCULATORS_LAST_VERIFIED;

  const form = document.getElementById('overtime-form');
  const resultPanel = document.getElementById('ot-result');
  if (!form || !resultPanel) return;

  form.addEventListener('submit', event => {
    event.preventDefault();
    const hoursValue = Number(document.getElementById('ot-hours').value) || 0;
    const minutesValue = Number(document.getElementById('ot-minutes').value) || 0;
    const totalHours = hoursValue + minutesValue / 60;

    let result;
    try {
      result = calculateOvertimePay({
        monthlySalary: document.getElementById('ot-monthly-salary').value,
        dayType: document.getElementById('ot-day-type').value,
        hours: totalHours,
        actualPaid: document.getElementById('ot-actual-paid').value
      });
    } catch (err) {
      resultPanel.hidden = false;
      resultPanel.innerHTML = `<p class="tool-error">${err.message}</p>`;
      return;
    }

    renderOvertimeResult(resultPanel, result);
    trackEvent('tool_use', { tool_name: 'overtime' });
  });
}

function renderOvertimeResult(container, r) {
  container.hidden = false;
  container.innerHTML = '';

  if (!r.supported) {
    const note = document.createElement('p');
    note.className = 'tool-caveat';
    note.textContent = r.note;
    container.appendChild(note);

    const source = document.createElement('a');
    source.className = 'myth-link';
    source.href = r.sourceUrl;
    source.target = '_blank';
    source.rel = 'noopener noreferrer';
    source.textContent = '查看全國法規資料庫原文（勞動基準法第40條）→';
    container.appendChild(source);
    return;
  }

  const summary = document.createElement('div');
  summary.className = 'tool-result-summary';
  const figure = document.createElement('p');
  figure.className = 'tool-result-figure';
  figure.innerHTML = `${r.pay.toLocaleString('zh-TW')} 元<span>預估應額外給付的加班費</span>`;
  summary.appendChild(figure);
  const sub = document.createElement('p');
  sub.className = 'tool-result-sub';
  sub.textContent = `${OVERTIME_DAY_TYPE_LABELS[r.dayType]}，共 ${r.hours} 小時，平日每小時工資額約 ${r.hourlyWage} 元`;
  summary.appendChild(sub);
  container.appendChild(summary);

  const detail = document.createElement('div');
  detail.className = 'tool-result-detail';
  const rows = [];

  if (r.dayType === 'weekday') {
    if (r.tier1Hours > 0) rows.push(['前2小時（×4/3）', `${r.tier1Hours} 小時`]);
    if (r.tier2Hours > 0) rows.push(['第3-4小時（×5/3）', `${r.tier2Hours} 小時`]);
    if (r.disasterHours > 0) rows.push(['超過4小時部分（×2，限天災事變等特殊情形）', `${r.disasterHours} 小時`]);
  } else if (r.dayType === 'restday') {
    if (r.tier1Hours > 0) rows.push(['第1-2小時（×4/3）', `${r.tier1Hours} 小時`]);
    if (r.tier2Hours > 0) rows.push(['第3-8小時（×5/3）', `${r.tier2Hours} 小時`]);
    if (r.tier3Hours > 0) rows.push(['第9-12小時（×8/3）', `${r.tier3Hours} 小時`]);
    if (r.disasterHours > 0) rows.push(['超過12小時部分（×2，限天災事變等特殊情形）', `${r.disasterHours} 小時`]);
  } else if (r.dayType === 'holiday') {
    rows.push(['前8小時加發一日工資', `${r.within8Hours} 小時，${r.dailyWage.toLocaleString('zh-TW')} 元`]);
    if (r.over8Tier1Hours > 0) rows.push(['超過8小時後的前2小時（×4/3）', `${r.over8Tier1Hours} 小時`]);
    if (r.over8Tier2Hours > 0) rows.push(['超過8小時後的第3-4小時（×5/3）', `${r.over8Tier2Hours} 小時`]);
    if (r.over8DisasterHours > 0) rows.push(['超過8小時後再超過4小時部分（×2，限特殊情形）', `${r.over8DisasterHours} 小時`]);
  }
  rows.push(['預估應額外給付的加班費', `${r.pay.toLocaleString('zh-TW')} 元`]);

  rows.forEach(([label, value]) => {
    const row = document.createElement('p');
    row.className = 'tool-result-row';
    row.innerHTML = `<span>${label}</span><strong>${value}</strong>`;
    detail.appendChild(row);
  });
  container.appendChild(detail);

  if (r.diff !== null) {
    const diffNote = document.createElement('p');
    diffNote.className = 'tool-result-note';
    if (r.diff > 0) {
      diffNote.textContent = `公司實際給付 ${r.actualPaid.toLocaleString('zh-TW')} 元，比試算金額少約 ${r.diff.toLocaleString('zh-TW')} 元，不代表雇主一定違法，建議先確認雙方計算方式是否一致。`;
    } else if (r.diff < 0) {
      diffNote.textContent = `公司實際給付 ${r.actualPaid.toLocaleString('zh-TW')} 元，比試算金額多約 ${Math.abs(r.diff).toLocaleString('zh-TW')} 元。`;
    } else {
      diffNote.textContent = '公司實際給付金額與試算結果一致。';
    }
    container.appendChild(diffNote);
  }

  const methodNote = document.createElement('p');
  methodNote.className = 'tool-caveat';
  methodNote.textContent = r.dayType === 'restday'
    ? '休息日「1-2小時／3-8小時／9-12小時」三級距是官方對月薪制勞工的換算範例，不是條文逐字規定的倍率；平日每小時工資額（月薪÷240小時）也是勞動部函釋與官方試算系統採用的推算方式。'
    : '平日每小時工資額（月薪÷240小時）是勞動部函釋與官方試算系統採用的推算方式，非條文逐字規定。';
  container.appendChild(methodNote);

  const capNote = document.createElement('p');
  capNote.className = 'tool-result-note';
  capNote.textContent = `提醒：每月延長工時合計原則上不得超過${r.monthlyOvertimeCapHours}小時（經工會或勞資會議同意可達54小時，但每3個月不得超過138小時），請自行確認當月累計時數。`;
  container.appendChild(capNote);

  const source = document.createElement('a');
  source.className = 'myth-link';
  source.href = r.sourceUrl;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.textContent = '查看全國法規資料庫原文（勞動基準法第24條）→';
  container.appendChild(source);
}

const CHECKUP_OPTIONS = [
  ['yes', '是'],
  ['no', '否'],
  ['unsure', '不確定'],
  ['na', '不適用']
];

function renderCheckupToolPage(siteData) {
  updatePageMeta(
    '權益自我健檢｜職場勞基法情境速查',
    '7大分類、14題互動問答，檢視自己的勞動權益現況，不做違法判定，提供白話說明與法條依據。'
  );

  const verifiedDateEl = document.getElementById('checkup-verified-date');
  if (verifiedDateEl) verifiedDateEl.textContent = CALCULATORS_LAST_VERIFIED;

  const checkupData = window.LAW_CHECKUP_DATA;
  const questionsContainer = document.getElementById('checkup-questions');
  const form = document.getElementById('checkup-form');
  const resultPanel = document.getElementById('checkup-result');
  if (!checkupData || !questionsContainer || !form || !resultPanel) return;

  renderCheckupQuestions(questionsContainer, checkupData);

  form.addEventListener('submit', event => {
    event.preventDefault();
    const answers = {};
    checkupData.questions.forEach(q => {
      const checked = form.querySelector(`input[name="${q.id}"]:checked`);
      answers[q.id] = checked ? checked.value : null;
    });
    const unanswered = checkupData.questions.filter(q => !answers[q.id]);
    if (unanswered.length > 0) {
      resultPanel.hidden = false;
      resultPanel.innerHTML = `<p class="tool-error">還有 ${unanswered.length} 題尚未作答，請完成所有題目後再查看結果。</p>`;
      resultPanel.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    renderCheckupResult(resultPanel, checkupData, answers, siteData.categories);
    resultPanel.scrollIntoView({ behavior: 'smooth' });
    trackEvent('tool_use', { tool_name: 'checkup' });
  });
}

function renderCheckupQuestions(container, checkupData) {
  container.innerHTML = '';
  checkupData.categories.forEach(cat => {
    const questions = checkupData.questions.filter(q => q.categoryId === cat.id);
    if (questions.length === 0) return;

    const section = document.createElement('div');
    section.className = 'checkup-category';

    const heading = document.createElement('h2');
    heading.className = 'checkup-category-title';
    heading.textContent = cat.name;
    section.appendChild(heading);

    questions.forEach(q => section.appendChild(createCheckupQuestionField(q)));
    container.appendChild(section);
  });
}

function createCheckupQuestionField(q) {
  const wrapper = document.createElement('fieldset');
  wrapper.className = 'checkup-question';

  const legend = document.createElement('legend');
  legend.className = 'checkup-question-text';
  legend.textContent = q.question;
  wrapper.appendChild(legend);

  const options = document.createElement('div');
  options.className = 'checkup-options';
  CHECKUP_OPTIONS.forEach(([value, label]) => {
    const optLabel = document.createElement('label');
    optLabel.className = 'checkup-option';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = q.id;
    input.value = value;
    optLabel.appendChild(input);
    optLabel.appendChild(document.createTextNode(label));
    options.appendChild(optLabel);
  });
  wrapper.appendChild(options);

  return wrapper;
}

function getCheckupBucket(question, answer) {
  if (answer === question.goodAnswer) return 'confirmed';
  if (answer === 'na') return 'learnMore';
  return 'needsCheck';
}

function renderCheckupResult(container, checkupData, answers, categories) {
  container.hidden = false;
  container.innerHTML = '';

  const buckets = { confirmed: [], needsCheck: [], learnMore: [] };
  checkupData.questions.forEach(q => {
    buckets[getCheckupBucket(q, answers[q.id])].push(q);
  });

  const summary = document.createElement('p');
  summary.className = 'tool-result-sub';
  summary.textContent = `已確認 ${buckets.confirmed.length} 項、需要進一步確認 ${buckets.needsCheck.length} 項、建議了解 ${buckets.learnMore.length} 項。這份結果僅供自我檢視參考，不代表公司一定合法或違法。`;
  container.appendChild(summary);

  appendCheckupBucket(container, '已確認的權益項目', buckets.confirmed, categories, false);
  appendCheckupBucket(container, '需要進一步確認的項目', buckets.needsCheck, categories, true);
  appendCheckupBucket(container, '建議了解的權益項目', buckets.learnMore, categories, true);

  const officialNote = document.createElement('p');
  officialNote.className = 'tool-caveat';
  officialNote.textContent = '需要申訴或諮詢，可撥打勞動部1955勞工諮詢申訴專線（24小時），或洽工作所在地的縣市政府勞工局；涉及性別平等案件，也可洽地方政府性別工作平等會。';
  container.appendChild(officialNote);
}

function appendCheckupBucket(container, title, questions, categories, showDetail) {
  if (questions.length === 0) return;

  const heading = document.createElement('h2');
  heading.className = 'section-title';
  heading.textContent = `${title}（${questions.length}）`;
  container.appendChild(heading);

  questions.forEach(q => {
    const card = document.createElement('article');
    card.className = 'item-card checkup-result-card';

    const text = document.createElement('p');
    text.className = 'myth-claim-text';
    text.textContent = q.question;
    card.appendChild(text);

    if (showDetail) {
      const explanation = document.createElement('p');
      explanation.className = 'myth-explanation';
      explanation.textContent = q.explanation;
      card.appendChild(explanation);

      const law = document.createElement('p');
      law.className = 'myth-law';
      law.textContent = `相關法條：${q.lawRefs}`;
      card.appendChild(law);

      const docs = document.createElement('p');
      docs.className = 'myth-law';
      docs.textContent = `建議確認的文件或紀錄：${q.docsToCheck}`;
      card.appendChild(docs);

      if (q.relatedCategoryId) {
        const category = getCategoryById(categories, q.relatedCategoryId);
        if (category) {
          const link = document.createElement('a');
          link.className = 'myth-link';
          link.href = `category.html?cat=${encodeURIComponent(q.relatedCategoryId)}`;
          link.textContent = `查看完整「${category.name}」整理 →`;
          card.appendChild(link);
        }
      }
    }

    container.appendChild(card);
  });
}

function createCardArrow() {
  const arrow = document.createElement('span');
  arrow.className = 'nav-card-arrow';
  arrow.textContent = '→';
  arrow.setAttribute('aria-hidden', 'true');
  return arrow;
}

function getGuideBigGroupId(guide, categories) {
  const firstCategoryId = (guide.categoryIds || [])[0];
  const category = getCategoryById(categories, firstCategoryId);
  return category ? category.bigGroupId : null;
}

function renderHotGuides(guides, categories) {
  const container = document.getElementById('hot-guides');
  if (!container) return;
  container.innerHTML = '';

  (guides || []).forEach(guide => {
    const bigGroupId = getGuideBigGroupId(guide, categories);
    const link = document.createElement('a');
    link.className = 'nav-card hot-guide-card';
    link.href = `guide.html?id=${encodeURIComponent(guide.id)}`;
    applyGroupColors(link, bigGroupId);

    link.appendChild(createGroupIcon(bigGroupId));

    const text = document.createElement('span');
    text.className = 'nav-card-text';

    const title = document.createElement('span');
    title.className = 'nav-card-title';
    title.textContent = guide.title;
    text.appendChild(title);

    if (guide.cardHint) {
      const hint = document.createElement('span');
      hint.className = 'nav-card-desc';
      hint.textContent = guide.cardHint;
      text.appendChild(hint);
    }
    link.appendChild(text);

    link.appendChild(createCardArrow());
    container.appendChild(link);
  });
}

function renderMythsPage(data) {
  updatePageMeta('職場法律迷思｜職場勞基法情境速查', '試用期保障、離職核准、月薪制加班費、扣薪、工作規則效力、特休歸零——6個常見職場法律迷思，白話解釋適用條件與例外，附相關法條。');
  renderMythFilters(document.getElementById('myths-filters'), data.myths);
  renderMyths(data.myths, data.categories);
}

function renderMythFilters(container, myths) {
  if (!container) return;
  container.innerHTML = '';

  const topics = [];
  (myths || []).forEach(myth => {
    if (myth.topicCategory && !topics.includes(myth.topicCategory)) {
      topics.push(myth.topicCategory);
    }
  });
  if (topics.length === 0) return;

  const group = document.createElement('div');
  group.className = 'chip-group';

  ['全部', ...topics].forEach(label => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    if (label === '全部') chip.classList.add('active');
    chip.textContent = label;
    chip.addEventListener('click', () => {
      group.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      document.querySelectorAll('#myths-grid .myth-card').forEach(card => {
        card.hidden = label !== '全部' && card.dataset.topic !== label;
      });
      trackEvent('myth_filter', { topic: label });
    });
    group.appendChild(chip);
  });

  container.appendChild(group);
}

function renderMyths(myths, categories) {
  const container = document.getElementById('myths-grid');
  if (!container) return;
  container.innerHTML = '';

  (myths || []).forEach(myth => {
    const card = document.createElement('article');
    card.className = 'item-card myth-card';
    card.dataset.topic = myth.topicCategory || '';

    const relatedLinks = (myth.relatedCategoryIds && myth.relatedCategoryIds.length
      ? myth.relatedCategoryIds
      : (myth.relatedCategoryId ? [{ categoryId: myth.relatedCategoryId, label: myth.relatedLabel }] : [])
    ).map(ref => ({ ...ref, category: getCategoryById(categories, ref.categoryId) }))
      .filter(ref => ref.category);

    const top = document.createElement('div');
    top.className = 'myth-card-top';

    const topicLabel = document.createElement('p');
    topicLabel.className = 'myth-topic-label';
    topicLabel.textContent = (relatedLinks[0] && relatedLinks[0].category.name) || myth.topicCategory || '';
    top.appendChild(topicLabel);

    const claimRow = document.createElement('div');
    claimRow.className = 'myth-claim-row';
    const badge = document.createElement('span');
    badge.className = 'myth-claim-badge';
    badge.textContent = '✕';
    badge.setAttribute('aria-hidden', 'true');
    claimRow.appendChild(badge);
    const claimText = document.createElement('span');
    claimText.className = 'myth-claim-text';
    claimText.textContent = myth.claim;
    claimRow.appendChild(claimText);
    top.appendChild(claimRow);

    if (myth.truthShort) {
      const truth = document.createElement('div');
      truth.className = 'myth-truth-preview';
      const truthIcon = document.createElement('span');
      truthIcon.className = 'myth-truth-icon';
      truthIcon.textContent = '✓';
      truthIcon.setAttribute('aria-hidden', 'true');
      truth.appendChild(truthIcon);
      const truthBody = document.createElement('div');
      const truthLabel = document.createElement('p');
      truthLabel.className = 'myth-truth-label';
      truthLabel.textContent = '法律真相';
      truthBody.appendChild(truthLabel);
      const truthText = document.createElement('p');
      truthText.className = 'myth-truth-text';
      truthText.textContent = myth.truthShort;
      truthBody.appendChild(truthText);
      truth.appendChild(truthBody);
      top.appendChild(truth);
    }

    card.appendChild(top);

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'toggle-btn myth-toggle';
    toggleBtn.setAttribute('aria-expanded', 'false');

    const lawPreview = document.createElement('span');
    lawPreview.className = 'myth-law-preview';
    lawPreview.textContent = myth.lawRefs || '查看詳細說明';
    toggleBtn.appendChild(lawPreview);

    const toggleIcon = document.createElement('span');
    toggleIcon.className = 'toggle-icon myth-toggle-icon';
    toggleIcon.textContent = '▸';
    toggleIcon.setAttribute('aria-hidden', 'true');
    toggleBtn.appendChild(toggleIcon);

    toggleBtn.addEventListener('click', () => {
      const open = card.classList.toggle('open');
      toggleBtn.setAttribute('aria-expanded', String(open));
    });
    card.appendChild(toggleBtn);

    const detail = document.createElement('div');
    detail.className = 'detail';

    const explanation = document.createElement('p');
    explanation.className = 'myth-explanation';
    explanation.textContent = myth.explanation;
    detail.appendChild(explanation);

    if (myth.exceptionsNote) {
      const exceptions = document.createElement('p');
      exceptions.className = 'myth-exceptions';
      exceptions.textContent = `適用條件與例外：${myth.exceptionsNote}`;
      detail.appendChild(exceptions);
    }

    if (myth.lawRefs) {
      const law = document.createElement('p');
      law.className = 'myth-law';
      law.textContent = `相關法條：${myth.lawRefs}`;
      detail.appendChild(law);
    }

    if (myth.officialSourceUrl) {
      const sourceLink = document.createElement('a');
      sourceLink.className = 'myth-link';
      sourceLink.href = myth.officialSourceUrl;
      sourceLink.target = '_blank';
      sourceLink.rel = 'noopener noreferrer';
      sourceLink.textContent = '查看全國法規資料庫原文 →';
      detail.appendChild(sourceLink);
    }

    relatedLinks.forEach(ref => {
      const link = document.createElement('a');
      link.className = 'myth-link';
      link.href = `category.html?cat=${encodeURIComponent(ref.categoryId)}`;
      link.textContent = ref.label || `查看完整「${ref.category.name}」整理 →`;
      detail.appendChild(link);
    });

    if (myth.lastVerifiedAt) {
      const verified = document.createElement('p');
      verified.className = 'myth-verified';
      verified.textContent = `最後查證日期：${myth.lastVerifiedAt}`;
      detail.appendChild(verified);
    }

    card.appendChild(detail);
    container.appendChild(card);
  });
}

const MYTH_HIGHLIGHT_COUNT = 3;

function renderMythHighlights(containerEl, myths, categories) {
  if (!containerEl) return;
  containerEl.innerHTML = '';

  (myths || []).slice(0, MYTH_HIGHLIGHT_COUNT).forEach(myth => {
    const relatedLinks = (myth.relatedCategoryIds && myth.relatedCategoryIds.length
      ? myth.relatedCategoryIds
      : (myth.relatedCategoryId ? [{ categoryId: myth.relatedCategoryId, label: myth.relatedLabel }] : [])
    ).map(ref => ({ ...ref, category: getCategoryById(categories, ref.categoryId) }))
      .filter(ref => ref.category);

    const card = document.createElement('a');
    card.className = 'myth-highlight-card';
    card.href = 'myths.html';

    const topicLabel = document.createElement('p');
    topicLabel.className = 'myth-topic-label';
    topicLabel.textContent = (relatedLinks[0] && relatedLinks[0].category.name) || myth.topicCategory || '';
    card.appendChild(topicLabel);

    const claimRow = document.createElement('div');
    claimRow.className = 'myth-claim-row';
    const badge = document.createElement('span');
    badge.className = 'myth-claim-badge';
    badge.textContent = '✕';
    badge.setAttribute('aria-hidden', 'true');
    claimRow.appendChild(badge);
    const claimText = document.createElement('span');
    claimText.className = 'myth-claim-text';
    claimText.textContent = myth.claim;
    claimRow.appendChild(claimText);
    card.appendChild(claimRow);

    if (myth.truthShort) {
      const truth = document.createElement('div');
      truth.className = 'myth-truth-preview';
      const truthIcon = document.createElement('span');
      truthIcon.className = 'myth-truth-icon';
      truthIcon.textContent = '✓';
      truthIcon.setAttribute('aria-hidden', 'true');
      truth.appendChild(truthIcon);
      const truthBody = document.createElement('div');
      const truthLabel = document.createElement('p');
      truthLabel.className = 'myth-truth-label';
      truthLabel.textContent = '法律真相';
      truthBody.appendChild(truthLabel);
      const truthText = document.createElement('p');
      truthText.className = 'myth-truth-text';
      truthText.textContent = myth.truthShort;
      truthBody.appendChild(truthText);
      truth.appendChild(truthBody);
      card.appendChild(truth);
    }

    const link = document.createElement('span');
    link.className = 'myth-highlight-link';
    link.textContent = '查看完整說明 →';
    card.appendChild(link);

    containerEl.appendChild(card);
  });
}

function getVisibleQuestions(guide, answers) {
  return guide.questions.filter(q => !q.showIf || q.showIf(answers));
}

function createGuideProgress(container, currentStep, totalSteps) {
  container.innerHTML = '';
  container.className = 'guide-progress';
  for (let i = 1; i <= totalSteps; i++) {
    const dot = document.createElement('span');
    dot.className = 'guide-progress-dot';
    if (i < currentStep) dot.classList.add('done');
    if (i === currentStep) dot.classList.add('active');
    container.appendChild(dot);
  }
  const label = document.createElement('span');
  label.className = 'guide-progress-label';
  label.textContent = currentStep > totalSteps ? '結果' : `第 ${currentStep} / ${totalSteps} 題`;
  container.appendChild(label);
}

function createAnswerSummary(guide, answers, questionsAsked) {
  const wrap = document.createElement('div');
  wrap.className = 'guide-answer-summary';
  const title = document.createElement('p');
  title.className = 'guide-answer-summary-title';
  title.textContent = '你填寫的條件：';
  wrap.appendChild(title);

  const list = document.createElement('ul');
  questionsAsked.forEach(q => {
    const answerValue = answers[q.id];
    const option = q.options.find(opt => opt.value === answerValue);
    const li = document.createElement('li');
    li.textContent = `${q.text}：${option ? option.label : (answerValue === 'unsure' ? '不確定' : '（未作答）')}`;
    list.appendChild(li);
  });
  wrap.appendChild(list);

  const editButton = document.createElement('button');
  editButton.type = 'button';
  editButton.className = 'guide-edit-button';
  editButton.textContent = '返回修改答案';
  wrap.appendChild(editButton);

  return { el: wrap, editButton };
}

const REFERENCE_TYPE_LABELS = {
  law: '法規規定',
  administrative: '行政說明',
  court: '法院見解',
  advice: '本站實務建議'
};

function createReferenceList(references) {
  const wrap = document.createElement('div');
  wrap.className = 'guide-reference-list';
  references.forEach(ref => {
    const block = document.createElement('div');
    block.className = `guide-reference guide-reference--${ref.type}`;
    const tag = document.createElement('span');
    tag.className = 'guide-reference-tag';
    tag.textContent = REFERENCE_TYPE_LABELS[ref.type] || '說明';
    block.appendChild(tag);
    const text = document.createElement('p');
    text.className = 'guide-reference-text';
    text.textContent = ref.text;
    block.appendChild(text);
    if (ref.detail) {
      const detail = document.createElement('p');
      detail.className = 'guide-reference-detail';
      detail.textContent = ref.detail;
      block.appendChild(detail);
    }
    wrap.appendChild(block);
  });
  return wrap;
}

function createChecklistFromOutcome(outcome, identity) {
  const steps = identity === 'employee'
    ? [...outcome.employeeSteps, ...outcome.employerSteps]
    : [...outcome.employerSteps, ...outcome.employeeSteps];

  const wrap = document.createElement('div');
  wrap.className = 'guide-checklist';
  steps.forEach((step, index) => {
    const row = document.createElement('label');
    row.className = 'guide-checklist-row';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = `guide-checklist-${index}`;
    row.appendChild(checkbox);
    const text = document.createElement('span');
    text.textContent = step;
    row.appendChild(text);
    wrap.appendChild(row);
  });
  return wrap;
}

function renderGuideResult(container, guide, answers, questionsAsked) {
  container.innerHTML = '';
  const outcome = guide.resolve(answers);
  const identity = getIdentity();

  if (outcome.demo) {
    const demoTag = document.createElement('p');
    demoTag.className = 'guide-demo-tag';
    demoTag.textContent = '示範內容，非正式法律答案';
    container.appendChild(demoTag);
  }

  const summaryBlock = createAnswerSummary(guide, answers, questionsAsked);
  container.appendChild(summaryBlock.el);
  summaryBlock.editButton.addEventListener('click', () => {
    renderGuideFlow(guide, { ...answers }, 0);
  });

  const section1 = document.createElement('section');
  section1.className = 'guide-result-section';
  const h1 = document.createElement('h3');
  h1.textContent = '重點說明';
  section1.appendChild(h1);
  const summaryText = document.createElement('p');
  summaryText.textContent = outcome.summary;
  section1.appendChild(summaryText);
  if (outcome.conditions.length) {
    const condList = document.createElement('ul');
    outcome.conditions.forEach(c => {
      const li = document.createElement('li');
      li.textContent = c;
      condList.appendChild(li);
    });
    section1.appendChild(condList);
  }
  container.appendChild(section1);

  if (outcome.missingInfo.length) {
    const section2 = document.createElement('section');
    section2.className = 'guide-result-section guide-result-section--missing';
    const h2 = document.createElement('h3');
    h2.textContent = '還需要確認的事項';
    section2.appendChild(h2);
    const missingList = document.createElement('ul');
    outcome.missingInfo.forEach(m => {
      const li = document.createElement('li');
      li.textContent = m;
      missingList.appendChild(li);
    });
    section2.appendChild(missingList);
    container.appendChild(section2);
  }

  function buildStepsSection(title, steps, modifier) {
    if (!steps.length) return null;
    const section = document.createElement('section');
    section.className = `guide-result-section notes-block--${modifier}`;
    const h3 = document.createElement('h3');
    h3.textContent = title;
    section.appendChild(h3);
    const list = document.createElement('ul');
    steps.forEach(s => {
      const li = document.createElement('li');
      li.textContent = s;
      list.appendChild(li);
    });
    section.appendChild(list);
    return section;
  }

  const employerSection = buildStepsSection('雇主／HR 處理建議', outcome.employerSteps, 'employer');
  const employeeSection = buildStepsSection('勞工處理建議', outcome.employeeSteps, 'employee');
  const stepSections = identity === 'employee'
    ? [employeeSection, employerSection]
    : [employerSection, employeeSection];
  stepSections.forEach(section => { if (section) container.appendChild(section); });

  if (outcome.misconceptions.length) {
    const section5 = document.createElement('section');
    section5.className = 'guide-result-section';
    const h5 = document.createElement('h3');
    h5.textContent = '常見誤解';
    section5.appendChild(h5);
    const list = document.createElement('ul');
    outcome.misconceptions.forEach(m => {
      const li = document.createElement('li');
      li.textContent = m;
      list.appendChild(li);
    });
    section5.appendChild(list);
    container.appendChild(section5);
  }

  const section6 = document.createElement('section');
  section6.className = 'guide-result-section';
  const h6 = document.createElement('h3');
  h6.textContent = '法規與官方來源';
  section6.appendChild(h6);
  section6.appendChild(createReferenceList(outcome.references));
  if (outcome.sources.length) {
    section6.appendChild(createSourceLinks(outcome.sources));
  }
  const verifiedNote = document.createElement('p');
  verifiedNote.className = 'guide-verified-note';
  verifiedNote.textContent = `內容查核日期：${outcome.verifiedAt}`;
  section6.appendChild(verifiedNote);
  container.appendChild(section6);

  const section7 = document.createElement('section');
  section7.className = 'guide-result-section guide-print-section';
  const h7 = document.createElement('h3');
  h7.textContent = '處理清單';
  section7.appendChild(h7);
  section7.appendChild(createChecklistFromOutcome(outcome, identity));
  const printButton = document.createElement('button');
  printButton.type = 'button';
  printButton.className = 'guide-print-button no-print';
  printButton.textContent = '列印這份結果';
  printButton.addEventListener('click', () => window.print());
  section7.appendChild(printButton);
  container.appendChild(section7);

  const printMeta = document.createElement('div');
  printMeta.className = 'guide-print-meta print-only';
  printMeta.textContent = `列印時間：${new Date().toISOString().slice(0, 10)}｜適用條件：${outcome.conditions.join('；') || '無特別條件'}｜內容查核日期：${outcome.verifiedAt}`;
  container.appendChild(printMeta);
}

function renderGuideFlow(guide, answers, stepIndex) {
  const bodyContainer = document.getElementById('guide-body');
  const progressContainer = document.getElementById('guide-progress');
  const visibleQuestions = getVisibleQuestions(guide, answers);

  if (stepIndex >= visibleQuestions.length) {
    createGuideProgress(progressContainer, visibleQuestions.length + 1, visibleQuestions.length);
    renderGuideResult(bodyContainer, guide, answers, visibleQuestions);
    trackEvent('guide_complete', { guide_id: guide.id, guide_title: guide.title });
    return;
  }

  createGuideProgress(progressContainer, stepIndex + 1, visibleQuestions.length);

  bodyContainer.innerHTML = '';
  const question = visibleQuestions[stepIndex];

  const questionEl = document.createElement('p');
  questionEl.className = 'guide-question-text';
  questionEl.textContent = question.text;
  bodyContainer.appendChild(questionEl);

  const optionsWrap = document.createElement('div');
  optionsWrap.className = 'guide-options';
  const allOptions = question.allowUnsure
    ? [...question.options, { value: 'unsure', label: '不確定／之後再確認' }]
    : question.options;

  allOptions.forEach(opt => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'guide-option-button';
    if (opt.value === 'unsure') button.classList.add('guide-option-button--unsure');
    button.textContent = opt.label;
    button.addEventListener('click', () => {
      const nextAnswers = { ...answers, [question.id]: opt.value };
      const nextVisible = getVisibleQuestions(guide, nextAnswers);
      const nextIndex = nextVisible.findIndex(q => !(q.id in nextAnswers));
      renderGuideFlow(guide, nextAnswers, nextIndex === -1 ? nextVisible.length : nextIndex);
    });
    optionsWrap.appendChild(button);
  });
  bodyContainer.appendChild(optionsWrap);

  if (stepIndex > 0) {
    const backButton = document.createElement('button');
    backButton.type = 'button';
    backButton.className = 'guide-back-button';
    backButton.textContent = '← 上一題';
    backButton.addEventListener('click', () => {
      const prevAnswers = { ...answers };
      delete prevAnswers[question.id];
      renderGuideFlow(guide, prevAnswers, stepIndex - 1);
    });
    bodyContainer.appendChild(backButton);
  }
}

function renderGuidePage(data) {
  renderIdentityBar(document.getElementById('identity-bar'));

  const params = new URLSearchParams(window.location.search);
  const guideId = params.get('id');
  const guideData = window.LAW_GUIDE_DATA || { guides: [] };
  const guide = guideData.guides.find(g => g.id === guideId);

  if (!guide) {
    document.getElementById('guide-title').textContent = '找不到這個情境問答';
    document.getElementById('guide-notfound').hidden = false;
    return;
  }

  document.getElementById('guide-title').textContent = guide.title;
  updatePageMeta(`${guide.title}｜職場勞基法情境速查`, guide.cardHint || guide.intro);

  renderGuideFlow(guide, {}, 0);
}

const STATUS_DETAIL_LABELS = {
  study: '研議中',
  prenotice: '草案預告',
  review: '立法院審議中',
  passed: '已三讀，尚未公布',
  gazetted: '已公布，尚未施行',
  effective: '已施行',
  suspended: '暫緩／未生效',
  policy: '政策公告'
};

// 舊版4值 status 的備援對照：新資料請直接填 statusDetail，這組只是讓還沒補欄位的資料不會顯示錯誤
const STATUS_DETAIL_FALLBACK = { effective: 'effective', announced: 'gazetted', draft: 'review', expired: 'suspended' };

// 這幾種狀態代表「法規還沒正式生效」，用來判斷「尚未生效」篩選與預設的持續關注分級
const PENDING_STATUS_DETAILS = ['study', 'prenotice', 'review', 'passed', 'gazetted', 'suspended'];

function getStatusDetail(item) {
  return item.statusDetail || STATUS_DETAIL_FALLBACK[item.status] || 'study';
}

const IMPACT_LABELS = { action: '需要處理', watch: '持續關注', fyi: '僅供參考' };

function getHrImpact(item, statusDetail) {
  if (item.hrImpact) return item.hrImpact;
  return PENDING_STATUS_DETAILS.includes(statusDetail) ? 'watch' : 'action';
}

function createStatusBadge(statusDetail) {
  const label = STATUS_DETAIL_LABELS[statusDetail];
  if (!label) return null;
  const badge = document.createElement('span');
  badge.className = `status-badge status-badge--${statusDetail}`;
  badge.textContent = label;
  return badge;
}

function truncateText(text, maxLen) {
  if (!text) return '';
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen).trim()}…`;
}

function getSummaryShort(item) {
  return item.summaryShort || truncateText(item.summary, 92);
}

function getImpactLine(item, identity) {
  const primary = identity === 'employee' ? item.employeeNotes : item.employerNotes;
  const fallback = identity === 'employee' ? item.employerNotes : item.employeeNotes;
  const text = primary || fallback;
  return text ? truncateText(text, 58) : '目前無新增企業法定作業義務，僅供參考。';
}

function getSourceType(url) {
  if (/ly\.gov\.tw/i.test(url)) return 'legislative';
  if (/\.gov\.tw/i.test(url)) return 'official';
  return 'news';
}

const SOURCE_TYPE_GROUPS = [
  ['official', '官方法規與主管機關公告'],
  ['legislative', '立法院審議進度'],
  ['news', '新聞報導（補充參考，非正式法律效力證明）']
];

function createGroupedSourcesSection(sources) {
  const section = document.createElement('div');
  section.className = 'detail-section';
  const heading = document.createElement('div');
  heading.className = 'detail-heading';
  heading.textContent = '法規與來源';
  section.appendChild(heading);

  const buckets = { official: [], legislative: [], news: [] };
  (sources || []).forEach(s => buckets[getSourceType(s.url)].push(s));

  SOURCE_TYPE_GROUPS.forEach(([key, label]) => {
    if (!buckets[key].length) return;
    const group = document.createElement('div');
    group.className = 'source-group';
    const groupLabel = document.createElement('div');
    groupLabel.className = 'source-group-label';
    groupLabel.textContent = label;
    group.appendChild(groupLabel);
    buckets[key].forEach(s => {
      const a = document.createElement('a');
      a.className = 'source-link';
      a.href = s.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = s.label;
      group.appendChild(a);
    });
    section.appendChild(group);
  });

  return section;
}

function createDetailSection(headingText, bodyText) {
  if (!bodyText) return null;
  const section = document.createElement('div');
  section.className = 'detail-section';
  const heading = document.createElement('div');
  heading.className = 'detail-heading';
  heading.textContent = headingText;
  section.appendChild(heading);
  const body = document.createElement('p');
  body.className = 'detail-body';
  body.textContent = bodyText;
  section.appendChild(body);
  return section;
}

function createListDetailSection(headingText, items) {
  if (!items || !items.length) return null;
  const section = document.createElement('div');
  section.className = 'detail-section';
  const heading = document.createElement('div');
  heading.className = 'detail-heading';
  heading.textContent = headingText;
  section.appendChild(heading);
  const list = document.createElement('ul');
  list.className = 'detail-list';
  items.forEach(text => {
    const li = document.createElement('li');
    li.textContent = text;
    list.appendChild(li);
  });
  section.appendChild(list);
  return section;
}

function createDatesSection(item, statusDetail) {
  const section = document.createElement('div');
  section.className = 'detail-section';
  const heading = document.createElement('div');
  heading.className = 'detail-heading';
  heading.textContent = '時程';
  section.appendChild(heading);

  const grid = document.createElement('dl');
  grid.className = 'timeline-grid';
  const effectiveLabel = (statusDetail === 'effective' || statusDetail === 'policy') ? '施行日期' : '預定施行日期';
  const rows = [
    ['事件／審議日期', item.date],
    ['公布日期', item.announcedAt],
    [effectiveLabel, item.effectiveAt],
    ['本站查核日期', item.addedAt]
  ];
  rows.forEach(([label, value]) => {
    const dt = document.createElement('dt');
    dt.textContent = label;
    grid.appendChild(dt);
    const dd = document.createElement('dd');
    if (value) {
      dd.textContent = value;
    } else {
      dd.textContent = '尚未確定';
      dd.classList.add('unknown');
    }
    grid.appendChild(dd);
  });
  section.appendChild(grid);
  return section;
}

function createHistorySection(item, allItemsById) {
  if (!item.relatedIds || !item.relatedIds.length) return null;
  const stages = [...item.relatedIds, item.id]
    .map(id => allItemsById.get(id))
    .filter(Boolean)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (stages.length < 2) return null;

  const section = document.createElement('div');
  section.className = 'detail-section';
  const heading = document.createElement('div');
  heading.className = 'detail-heading';
  heading.textContent = '歷程追蹤';
  section.appendChild(heading);

  const list = document.createElement('div');
  list.className = 'history-list';
  stages.forEach(stage => {
    const row = document.createElement('div');
    row.className = 'history-item';
    const dot = document.createElement('span');
    dot.className = 'history-dot';
    row.appendChild(dot);
    const body = document.createElement('span');
    body.className = 'history-body';
    const dateEl = document.createElement('span');
    dateEl.className = 'history-date';
    dateEl.textContent = stage.date;
    body.appendChild(dateEl);
    body.appendChild(document.createTextNode(stage.summaryShort || truncateText(stage.summary, 60)));
    row.appendChild(body);
    list.appendChild(row);
  });
  section.appendChild(list);
  return section;
}

function createItemCard(item, category, identity = 'all', allItemsById = new Map()) {
  const statusDetail = getStatusDetail(item);
  const hrImpact = getHrImpact(item, statusDetail);

  const card = document.createElement('article');
  card.className = 'item-card';

  const topRow = document.createElement('div');
  topRow.className = 'item-top-row';

  if (category) {
    const groupTag = document.createElement('span');
    groupTag.className = 'tag-group';
    groupTag.textContent = category.name;
    const visuals = BIG_GROUP_VISUALS[category.bigGroupId];
    if (visuals) groupTag.style.background = visuals.color;
    topRow.appendChild(groupTag);
  }

  const statusBadge = createStatusBadge(statusDetail);
  if (statusBadge) topRow.appendChild(statusBadge);

  if (item.isNew) {
    const badge = document.createElement('span');
    badge.className = 'new-badge';
    badge.textContent = 'NEW';
    topRow.appendChild(badge);
  }

  const dateTag = document.createElement('span');
  dateTag.className = 'tag-date';
  dateTag.textContent = `更新 ${item.addedAt}`;
  topRow.appendChild(dateTag);

  card.appendChild(topRow);

  const title = document.createElement('h3');
  title.className = 'item-title';
  title.textContent = item.title;
  card.appendChild(title);

  const summary = document.createElement('p');
  summary.className = 'item-summary';
  summary.textContent = getSummaryShort(item);
  card.appendChild(summary);

  const impactRow = document.createElement('div');
  impactRow.className = 'impact-row';
  const impactPill = document.createElement('span');
  impactPill.className = `impact-pill impact-pill--${hrImpact}`;
  impactPill.textContent = IMPACT_LABELS[hrImpact];
  impactRow.appendChild(impactPill);
  const impactText = document.createElement('span');
  impactText.className = 'impact-text';
  impactText.textContent = getImpactLine(item, identity);
  impactRow.appendChild(impactText);
  card.appendChild(impactRow);

  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'toggle-btn';
  toggleBtn.setAttribute('aria-expanded', 'false');
  const toggleIcon = document.createElement('span');
  toggleIcon.className = 'toggle-icon';
  toggleIcon.textContent = '▸';
  toggleIcon.setAttribute('aria-hidden', 'true');
  const toggleLabel = document.createElement('span');
  toggleLabel.className = 'toggle-label';
  toggleLabel.textContent = '查看詳細內容';
  toggleBtn.appendChild(toggleIcon);
  toggleBtn.appendChild(toggleLabel);
  toggleBtn.addEventListener('click', () => {
    const open = card.classList.toggle('open');
    toggleLabel.textContent = open ? '收合內容' : '查看詳細內容';
    toggleBtn.setAttribute('aria-expanded', String(open));
  });
  const footerRow = document.createElement('div');
  footerRow.className = 'item-footer-row';
  footerRow.appendChild(toggleBtn);
  footerRow.appendChild(createCardActions(item));
  card.appendChild(footerRow);

  const detail = document.createElement('div');
  detail.className = 'detail';

  const appliesToSection = createDetailSection('適用對象', item.appliesTo);
  if (appliesToSection) detail.appendChild(appliesToSection);

  const exceptionsSection = createListDetailSection('例外情況', item.exceptions);
  if (exceptionsSection) detail.appendChild(exceptionsSection);

  const commonScenariosSection = createListDetailSection('常見職場情境', item.commonScenarios);
  if (commonScenariosSection) detail.appendChild(commonScenariosSection);

  const fullSummarySection = createDetailSection('完整背景與變動內容', item.summary);
  if (fullSummarySection) detail.appendChild(fullSummarySection);

  detail.appendChild(createDatesSection(item, statusDetail));

  const historySection = createHistorySection(item, allItemsById);
  if (historySection) detail.appendChild(historySection);

  function buildNotesSection(label, text, modifier) {
    const section = document.createElement('div');
    section.className = `detail-section notes-block notes-block--${modifier}`;
    const tag = document.createElement('span');
    tag.className = 'notes-tag';
    tag.textContent = label;
    section.appendChild(tag);
    const body = document.createElement('p');
    body.className = 'notes-text';
    body.textContent = text || '目前無新增企業法定作業義務。';
    section.appendChild(body);
    return section;
  }

  const employerSection = buildNotesSection('雇主／HR 注意事項', item.employerNotes, 'employer');
  const employeeSection = item.employeeNotes ? buildNotesSection('勞工／一般民眾注意事項', item.employeeNotes, 'employee') : null;
  const noteSections = identity === 'employee' ? [employeeSection, employerSection] : [employerSection, employeeSection];
  noteSections.forEach(section => { if (section) detail.appendChild(section); });

  const followUpSection = createDetailSection('後續追蹤事項', item.followUp);
  if (followUpSection) detail.appendChild(followUpSection);

  const penaltySection = createDetailSection('罰則', item.penalty);
  if (penaltySection) detail.appendChild(penaltySection);

  detail.appendChild(createGroupedSourcesSection(item.sources));

  card.appendChild(detail);

  return card;
}

function getBigGroupById(bigGroups, bigGroupId) {
  return (bigGroups || []).find(g => g.id === bigGroupId) || null;
}

function renderBigGroupCards(bigGroups, containerEl) {
  if (!containerEl) return;
  containerEl.innerHTML = '';

  (bigGroups || []).forEach(group => {
    const link = document.createElement('a');
    link.className = 'nav-card big-group-card';
    link.href = `group.html?id=${encodeURIComponent(group.id)}`;
    applyGroupColors(link, group.id);

    link.appendChild(createGroupIcon(group.id));

    const text = document.createElement('span');
    text.className = 'nav-card-text';

    const title = document.createElement('span');
    title.className = 'nav-card-title';
    title.textContent = group.name;
    text.appendChild(title);

    const desc = document.createElement('span');
    desc.className = 'nav-card-desc';
    desc.textContent = group.description;
    text.appendChild(desc);

    link.appendChild(text);
    link.appendChild(createCardArrow());

    containerEl.appendChild(link);
  });
}

function renderCategoryBreadcrumb(containerEl, bigGroup) {
  if (!containerEl) return;
  containerEl.innerHTML = '';

  const homeLink = document.createElement('a');
  homeLink.href = 'index.html';
  homeLink.textContent = '首頁';
  containerEl.appendChild(homeLink);

  if (bigGroup) {
    const separator = document.createElement('span');
    separator.className = 'breadcrumb-separator';
    separator.textContent = '／';
    containerEl.appendChild(separator);

    const groupLink = document.createElement('a');
    groupLink.href = `group.html?id=${encodeURIComponent(bigGroup.id)}`;
    groupLink.textContent = bigGroup.name;
    groupLink.className = 'breadcrumb-group-link';
    applyGroupColors(groupLink, bigGroup.id);
    containerEl.appendChild(groupLink);
  }
}

function renderGroupPage(data) {
  renderIdentityBar(document.getElementById('identity-bar'));

  const params = new URLSearchParams(window.location.search);
  const groupId = params.get('id');
  const bigGroup = getBigGroupById(data.bigGroups, groupId);

  if (!bigGroup) {
    document.getElementById('group-title').textContent = '找不到這個分類';
    document.getElementById('group-notfound').hidden = false;
    return;
  }

  document.getElementById('group-title').textContent = bigGroup.name;
  document.getElementById('group-description').textContent = bigGroup.description;
  updatePageMeta(`${bigGroup.name}｜職場勞基法情境速查`, bigGroup.description);

  const iconSlot = document.getElementById('group-icon-slot');
  iconSlot.innerHTML = '';
  applyGroupColors(iconSlot, bigGroup.id);
  iconSlot.appendChild(createGroupIcon(bigGroup.id));

  const subcategories = data.categories.filter(c => c.bigGroupId === bigGroup.id);
  const listEl = document.getElementById('subcategory-list');
  listEl.innerHTML = '';
  applyGroupColors(listEl, bigGroup.id);

  subcategories.forEach(category => {
    const link = document.createElement('a');
    link.className = 'subcategory-row';
    link.href = `category.html?cat=${encodeURIComponent(category.id)}`;

    const text = document.createElement('span');
    text.className = 'subcategory-row-text';

    const name = document.createElement('span');
    name.className = 'subcategory-row-name';
    name.textContent = category.name;
    text.appendChild(name);

    if (category.shortDesc) {
      const desc = document.createElement('span');
      desc.className = 'subcategory-row-desc';
      desc.textContent = category.shortDesc;
      text.appendChild(desc);
    }

    link.appendChild(text);

    const arrow = document.createElement('span');
    arrow.className = 'subcategory-row-arrow';
    arrow.textContent = '→';
    arrow.setAttribute('aria-hidden', 'true');
    link.appendChild(arrow);

    listEl.appendChild(link);
  });
}

// 「法規資料檢核至 2026 年 11 月」：月份跟著每天刷新的資料日期自動變，不寫死
function formatLastRefreshed(dateStr) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr || '');
  if (!match) return '尚未執行過刷新';
  return `法規資料檢核至 ${match[1]} 年 ${Number(match[2])} 月`;
}

// 搜尋前統一格式：全形轉半形、去空白、英文小寫，「第10條之1」與「第10-1條」視為同一條
function normalizeKeywordText(text) {
  return String(text || '')
    .replace(/[！-～]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
    .replace(/\s+/g, '')
    .replace(/第(\d+)條之(\d+)/g, '第$1-$2條')
    .toLowerCase();
}

function itemMatchesKeyword(item, category, keyword) {
  if (!keyword) return true;
  const haystack = normalizeKeywordText([
    item.title, item.summary, item.summaryShort, item.employerNotes, item.employeeNotes,
    item.appliesTo, item.penalty, item.followUp, category && category.name,
    ...(item.sources || []).map(source => source.label)
  ].filter(Boolean).join(' '));
  // 空格分開的多個關鍵字要全部符合，例如「資遣費 罰則」
  return keyword.split(/[\s　]+/).filter(Boolean)
    .every(word => haystack.includes(normalizeKeywordText(word)));
}

const SITE_NAME = '職場勞基法情境速查';
const SITE_URL = 'https://zichilab.com/';

function copyTextToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text);
  }
  // 舊瀏覽器或非 https 環境的備用做法
  return new Promise((resolve, reject) => {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    textarea.remove();
    ok ? resolve() : reject(new Error('copy failed'));
  });
}

function createCardActions(item) {
  const title = item.title;
  const summary = getSummaryShort(item);

  const actions = document.createElement('div');
  actions.className = 'card-actions';

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'card-action-btn';
  copyBtn.textContent = '複製重點';
  let resetTimer = null;
  copyBtn.addEventListener('click', () => {
    const text = `【${title}】${summary}（資料來源：${SITE_NAME} ${SITE_URL}）`;
    copyTextToClipboard(text).then(() => {
      copyBtn.textContent = '已複製 ✓';
      copyBtn.classList.add('is-done');
    }).catch(() => {
      copyBtn.textContent = '複製失敗，請再試一次';
    }).finally(() => {
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        copyBtn.textContent = '複製重點';
        copyBtn.classList.remove('is-done');
      }, 2000);
    });
  });

  const lineLink = document.createElement('a');
  lineLink.className = 'card-action-btn card-action-btn--line';
  lineLink.textContent = '分享到 LINE';
  lineLink.target = '_blank';
  lineLink.rel = 'noopener noreferrer';
  lineLink.href = 'https://line.me/R/msg/text/?' +
    encodeURIComponent(`【${title}】\n${summary}\n\n👉 完整法規速查：${SITE_URL}`);

  actions.appendChild(copyBtn);
  actions.appendChild(lineLink);
  return actions;
}

const LATEST_PAGE_SIZE = 6;

function renderPaginationControls(container, totalItems, currentPage, onPageChange) {
  container.innerHTML = '';
  const totalPages = Math.ceil(totalItems / LATEST_PAGE_SIZE);
  if (totalPages <= 1) return;

  for (let page = 1; page <= totalPages; page++) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'page-button';
    if (page === currentPage) {
      button.classList.add('active');
    }
    button.textContent = String(page);
    button.addEventListener('click', () => onPageChange(page));
    container.appendChild(button);
  }
}

// 這些舊版情境已經被首頁的「熱門情境」引導式問答取代，避免兩邊重複列出同一個主題
const SCENARIOS_SUPERSEDED_BY_GUIDES = ['overtime-calc', 'severance', 'probation-end', 'annual-leave-scenario', 'contractor'];

function renderScenarioNav(scenarios) {
  const container = document.getElementById('scenario-nav');
  if (!container) return;
  container.innerHTML = '';

  (scenarios || [])
    .filter(scenario => !SCENARIOS_SUPERSEDED_BY_GUIDES.includes(scenario.id))
    .forEach(scenario => {
      const link = document.createElement('a');
      link.className = 'scenario-link';
      link.href = `scenario.html?id=${encodeURIComponent(scenario.id)}`;
      link.textContent = scenario.question;
      container.appendChild(link);
    });
}

const SCENARIO_SEARCH_THRESHOLD = 0.28;
const SCENARIO_SEARCH_MAX_RESULTS = 3;

// 口語用字 → 資料庫裡實際使用的用字，比對前先統一，讓不同講法也能配對到同一個情境
const SEARCH_SYNONYMS = [
  ['老闆', '雇主'],
  ['頭家', '雇主'],
  ['開除', '資遣'],
  ['裁員', '資遣'],
  ['辭退', '資遣'],
  ['炒魷魚', '資遣'],
  ['外包', '承攬'],
  ['接案', '承攬'],
  ['發包', '承攬'],
  ['line', '通訊軟體'],
  ['whatsapp', '通訊軟體'],
  ['傳訊息', '通訊軟體'],
  ['被欺負', '霸凌'],
  ['被排擠', '霸凌'],
  ['排擠', '霸凌'],
  ['被孤立', '霸凌'],
  ['孤立', '霸凌'],
  ['被羞辱', '霸凌'],
  ['被辱罵', '霸凌'],
  ['冷暴力', '霸凌'],
  ['穿小鞋', '霸凌'],
  ['針對我', '霸凌'],
  ['毛手毛腳', '性騷擾'],
  ['開黃腔', '性騷擾'],
  ['吃豆腐', '性騷擾'],
  ['性暗示', '性騷擾'],
  ['最低薪資', '基本工資'],
  ['最低工資', '基本工資'],
  ['基本薪資', '基本工資'],
  ['特休', '特別休假'],
  ['年假', '特別休假'],
  ['職災', '職業災害'],
  ['工傷', '職業災害'],
  ['被離職', '非自願離職'],
  ['失業金', '失業給付'],
  ['失業補助', '失業給付'],
  ['育嬰假', '育嬰留職停薪'],
  ['留職停薪', '育嬰留職停薪'],
  ['外勞', '移工'],
  ['亂扣錢', '工資'],
  ['扣我薪水', '工資'],
  ['亂扣薪水', '工資'],
  ['下班傳訊息', '加班'],
  ['下班回訊息', '加班'],
  ['下班回line', '加班'],
  ['不給請假', '請假'],
  ['不准請假', '請假'],
  ['特休沒休完', '特別休假'],
  ['特休會不會不見', '特別休假'],
  ['不給加班費', '加班費'],
  ['試用期開除', '試用期'],
  ['試用期資遣', '試用期'],
  ['競業條款', '競業禁止'],
  ['離職要找工作', '謀職假'],
  ['被騷擾', '性騷擾'],
  ['被性騷擾', '性騷擾'],
  ['約聘', '定期契約'],
  ['兼職', '部分工時']
];

// 每個口語用字最後統一成的「標準詞」，用來做關鍵字強配對（見 findClosestMatches）
const SEARCH_SYNONYM_TERMS = [...new Set(SEARCH_SYNONYMS.map(([, to]) => to))];

// 命中標準詞時給的最低分數，確保用口語打的長句子（例如「主管一直針對我」）
// 不會因為整句字組重疊率被稀釋而被門檻擋掉
const SYNONYM_MATCH_BOOST = 0.5;

function normalizeForMatching(text) {
  // 先轉小寫，避免英文字大小寫不同（例如 LINE／line）被當成不同字比對不到
  let normalized = (text || '').toLowerCase();
  SEARCH_SYNONYMS.forEach(([from, to]) => {
    normalized = normalized.split(from).join(to);
  });
  return normalized;
}

function toBigrams(text) {
  const clean = normalizeForMatching(text).replace(/\s+/g, '');
  const grams = new Set();
  for (let i = 0; i < clean.length - 1; i++) {
    grams.add(clean.slice(i, i + 2));
  }
  return grams;
}

function bigramOverlapScore(gramsA, gramsB) {
  if (gramsA.size === 0 || gramsB.size === 0) return 0;
  let overlap = 0;
  gramsA.forEach(gram => {
    if (gramsB.has(gram)) overlap++;
  });
  return overlap / Math.min(gramsA.size, gramsB.size);
}

function buildScenarioSearchIndex(data) {
  const index = [];
  (data.scenarios || []).forEach(scenario => {
    // 除了情境標題本身，也把底下每則Q&A的實際提問文字一起收進比對範圍，
    // 因為使用者打字通常比較接近這些口語化的提問，而不是標題那句精簡的話。
    const searchableText = [scenario.question, ...(scenario.qa || []).map(qa => qa.q)]
      .filter(Boolean)
      .join('　');
    index.push({
      type: 'scenario',
      id: scenario.id,
      label: scenario.question,
      grams: toBigrams(searchableText)
    });
  });
  ((window.LAW_GUIDE_DATA || {}).guides || []).forEach(guide => {
    const searchableText = [guide.title, guide.cardHint, guide.intro].filter(Boolean).join('　');
    index.push({
      type: 'guide',
      id: guide.id,
      label: guide.title,
      grams: toBigrams(searchableText)
    });
  });
  (data.categories || []).forEach(category => {
    index.push({
      type: 'category',
      id: category.id,
      label: category.name,
      grams: toBigrams(category.name)
    });
  });
  return index;
}

function findClosestMatches(query, index, maxResults) {
  const queryGrams = toBigrams(query);
  const normalizedQuery = normalizeForMatching(query);
  const matchedTerms = SEARCH_SYNONYM_TERMS.filter(term => normalizedQuery.includes(term));

  return index
    .map(entry => {
      let score = bigramOverlapScore(queryGrams, entry.grams);
      if (matchedTerms.some(term => entry.label.includes(term))) {
        score = Math.max(score, SYNONYM_MATCH_BOOST);
      }
      return { entry, score };
    })
    .filter(scored => scored.score >= SCENARIO_SEARCH_THRESHOLD)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxResults)
    .map(scored => scored.entry);
}

function renderScenarioSearchResults(container, matches) {
  container.innerHTML = '';

  if (matches.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'scenario-search-empty';
    empty.textContent = '沒有直接對應的相關情境，請到下方瀏覽分類，或用下方的「搜尋關鍵字」功能查詢。';
    container.appendChild(empty);
    return;
  }

  matches.forEach(entry => {
    const link = document.createElement('a');
    link.className = 'scenario-search-result';
    if (entry.type === 'guide') {
      link.href = `guide.html?id=${encodeURIComponent(entry.id)}`;
      link.textContent = `相關情境：${entry.label}`;
    } else if (entry.type === 'scenario') {
      link.href = `scenario.html?id=${encodeURIComponent(entry.id)}`;
      link.textContent = `相關情境：${entry.label}`;
    } else {
      link.href = `category.html?cat=${encodeURIComponent(entry.id)}`;
      link.textContent = `相關分類：${entry.label}`;
    }
    link.addEventListener('click', () => {
      trackEvent('search_result_click', { result_type: entry.type, result_id: entry.id, result_label: entry.label });
    });
    container.appendChild(link);
  });
}

function renderLatestFilters(containerEl, bigGroups, state, onChange) {
  if (!containerEl) return;
  containerEl.innerHTML = '';

  function buildRow(labelText, filterKey, options) {
    const row = document.createElement('div');
    row.className = 'filter-row';
    const label = document.createElement('span');
    label.className = 'filter-row-label';
    label.textContent = labelText;
    row.appendChild(label);
    const group = document.createElement('div');
    group.className = 'chip-group';
    options.forEach(opt => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip';
      if (state[filterKey] === opt.value) chip.classList.add('active');
      chip.textContent = opt.label;
      chip.addEventListener('click', () => {
        state[filterKey] = opt.value;
        group.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        onChange();
      });
      group.appendChild(chip);
    });
    row.appendChild(group);
    return row;
  }

  containerEl.appendChild(buildRow('內容類型', 'group', [
    { value: 'all', label: '全部' },
    ...(bigGroups || []).map(g => ({ value: g.id, label: g.name }))
  ]));
  containerEl.appendChild(buildRow('法規狀態', 'stage', [
    { value: 'all', label: '全部' },
    { value: 'pending', label: '尚未生效' },
    { value: 'effective', label: '已生效' },
    { value: 'watching', label: '持續追蹤' }
  ]));
  containerEl.appendChild(buildRow('我的身分', 'role', [
    { value: 'all', label: '全部' },
    { value: 'employer', label: '雇主／HR' },
    { value: 'employee', label: '勞工／一般民眾' }
  ]));
}

function itemMatchesFilters(item, category, state) {
  if (state.group !== 'all' && (!category || category.bigGroupId !== state.group)) return false;
  const statusDetail = getStatusDetail(item);
  const isEffectiveLike = statusDetail === 'effective' || statusDetail === 'policy';
  if (state.stage === 'pending' && isEffectiveLike) return false;
  if (state.stage === 'effective' && !isEffectiveLike) return false;
  if (state.stage === 'watching' && getHrImpact(item, statusDetail) !== 'watch') return false;
  if (state.role === 'employer' && getHrImpact(item, statusDetail) === 'fyi') return false;
  return true;
}

const HOME_HOT_TOPICS = [
  { name: '薪資與工時', desc: '加班費、薪資、工時、扣薪', href: 'group.html?id=pay-hours', img: 'images/homepage-v2/topic-salary.png', alt: '薪資單與時鐘插畫，代表薪資與工時主題' },
  { name: '請假與休假', desc: '特休、病假、事假、國定假日', href: 'group.html?id=leave', img: 'images/homepage-v2/topic-leave.png', alt: '月曆與沙灘椅插畫，代表請假與休假主題' },
  { name: '勞動契約', desc: '求職、試用期、契約、工作條件', href: 'category.html?cat=labor-contract-probation', img: 'images/homepage-v2/topic-contract.png', alt: '勞動契約文件插畫，代表勞動契約主題' },
  { name: '離職與資遣', desc: '離職預告、資遣費、非自願離職', href: 'category.html?cat=severance-pay', img: 'images/homepage-v2/topic-severance.png', alt: '紙箱與識別證插畫，代表離職與資遣主題' }
];

function renderHomeHotTopics(containerEl) {
  if (!containerEl) return;
  containerEl.innerHTML = '';
  HOME_HOT_TOPICS.forEach(topic => {
    const link = document.createElement('a');
    link.className = 'pf-topic-item';
    link.href = topic.href;

    const illus = document.createElement('span');
    illus.className = 'pf-topic-illus';
    const img = document.createElement('img');
    img.src = topic.img;
    img.alt = topic.alt || topic.name;
    img.loading = 'lazy';
    illus.appendChild(img);
    link.appendChild(illus);

    const name = document.createElement('span');
    name.className = 'pf-topic-name';
    name.textContent = topic.name;
    link.appendChild(name);

    const desc = document.createElement('span');
    desc.className = 'pf-topic-desc';
    desc.textContent = topic.desc;
    link.appendChild(desc);

    containerEl.appendChild(link);
  });
}

const HOME_TOOL_ICON_IMG = {
  overtime: 'images/homepage-v2/tool-overtime.png',
  'annual-leave': 'images/homepage-v2/tool-leave.png',
  severance: 'images/homepage-v2/tool-severance.png',
  checkup: 'images/homepage-v2/tool-check.png'
};

function renderHomeToolRow(containerEl) {
  if (!containerEl) return;
  containerEl.innerHTML = '';
  TOOLBOX_TOOLS.forEach(tool => {
    const el = document.createElement('a');
    el.className = 'pf-tool-item';
    el.href = tool.href;

    const icon = document.createElement('span');
    icon.className = 'pf-tool-icon';
    const img = document.createElement('img');
    img.src = HOME_TOOL_ICON_IMG[tool.id];
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    img.loading = 'lazy';
    icon.appendChild(img);
    el.appendChild(icon);

    const name = document.createElement('span');
    name.className = 'pf-tool-name';
    name.textContent = tool.name;
    el.appendChild(name);

    containerEl.appendChild(el);
  });
}

function renderOverviewPage(data) {
  renderIdentityBar(document.getElementById('identity-bar'));
  renderHotGuides((window.LAW_GUIDE_DATA || { guides: [] }).guides, data.categories);
  renderToolCards(document.getElementById('toolbox-cards'));
  renderScenarioNav(data.scenarios);
  renderBigGroupCards(data.bigGroups, document.getElementById('big-groups'));
  renderMythHighlights(document.getElementById('myth-highlights'), data.myths, data.categories);
  renderHomeHotTopics(document.getElementById('pf-hot-topics'));
  renderHomeToolRow(document.getElementById('pf-tool-row'));

  const scenarioSearchInput = document.getElementById('scenario-search-input');
  const scenarioSearchResults = document.getElementById('scenario-search-results');
  if (scenarioSearchInput && scenarioSearchResults) {
    const scenarioSearchIndex = buildScenarioSearchIndex(data);
    let searchTrackTimer = null;
    const runScenarioSearch = () => {
      const query = scenarioSearchInput.value.trim();
      if (!query) {
        scenarioSearchResults.innerHTML = '';
        scenarioSearchResults.hidden = true;
        return;
      }
      scenarioSearchResults.hidden = false;
      const matches = findClosestMatches(query, scenarioSearchIndex, SCENARIO_SEARCH_MAX_RESULTS);
      renderScenarioSearchResults(scenarioSearchResults, matches);
      if (query.length >= 2) {
        clearTimeout(searchTrackTimer);
        searchTrackTimer = setTimeout(() => {
          trackEvent('search', { search_term: query, result_count: matches.length });
        }, 800);
      }
    };
    scenarioSearchInput.addEventListener('input', runScenarioSearch);

    document.querySelectorAll('.quick-keyword-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        scenarioSearchInput.value = btn.dataset.keyword || '';
        scenarioSearchInput.focus();
        runScenarioSearch();
      });
    });
  }

  document.getElementById('last-refreshed').textContent = formatLastRefreshed(data.lastRefreshedAt);

  const allItemsById = new Map(data.items.map(item => [item.id, item]));
  const sortedItems = sortItemsByDateDesc(data.items);
  const container = document.getElementById('latest-body');
  const emptyMessage = document.getElementById('latest-empty-message');
  const paginationContainer = document.getElementById('latest-pagination');
  const filtersContainer = document.getElementById('latest-filters');
  const searchInput = document.getElementById('search-input');
  let currentPage = 1;
  const filterState = { group: 'all', stage: 'all', role: 'all' };

  function renderList(keyword) {
    container.innerHTML = '';
    const filtered = sortedItems.filter(item => {
      const category = getCategoryById(data.categories, item.categoryId);
      return itemMatchesKeyword(item, category, keyword) && itemMatchesFilters(item, category, filterState);
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / LATEST_PAGE_SIZE));
    if (currentPage > totalPages) {
      currentPage = totalPages;
    }
    const pageItems = filtered.slice((currentPage - 1) * LATEST_PAGE_SIZE, currentPage * LATEST_PAGE_SIZE);

    pageItems.forEach(item => {
      const category = getCategoryById(data.categories, item.categoryId);
      container.appendChild(createItemCard(item, category, getIdentity(), allItemsById));
    });

    if (paginationContainer) {
      renderPaginationControls(paginationContainer, filtered.length, currentPage, page => {
        currentPage = page;
        renderList(keyword);
        container.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    if (sortedItems.length === 0) {
      emptyMessage.textContent = '目前暫無最新法規異動公告，請參考上方情境速查';
      emptyMessage.hidden = false;
    } else if (filtered.length === 0) {
      const filtersActive = filterState.group !== 'all' || filterState.stage !== 'all' || filterState.role !== 'all';
      emptyMessage.textContent = keyword
        ? `找不到和「${keyword}」有關的法規卡片 🙏 可以試試換個說法（例如「資遣」改成「解僱」）${filtersActive ? '，或把下方篩選改回「全部」' : ''}，也可以到上方「熱門情境」找找看。`
        : '沒有符合的篩選條件，換個條件試試';
      emptyMessage.hidden = false;
    } else {
      emptyMessage.hidden = true;
    }

    const resultCount = document.getElementById('search-result-count');
    if (resultCount) {
      resultCount.hidden = !keyword || filtered.length === 0;
      resultCount.textContent = keyword ? `找到 ${filtered.length} 則和「${keyword}」有關的法規` : '';
    }
  }

  renderLatestFilters(filtersContainer, data.bigGroups, filterState, () => {
    currentPage = 1;
    renderList(searchInput ? searchInput.value.trim() : '');
  });

  renderList('');
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      currentPage = 1;
      renderList(searchInput.value.trim());
    });
  }
  onIdentityChange(() => renderList(searchInput ? searchInput.value.trim() : ''));
}

function renderCategoryPage(data) {
  renderIdentityBar(document.getElementById('identity-bar'));
  const params = new URLSearchParams(window.location.search);
  const categoryId = params.get('cat');
  const category = getCategoryById(data.categories, categoryId);

  if (!category) {
    renderCategoryBreadcrumb(document.getElementById('breadcrumb'), null);
    document.getElementById('category-title').textContent = '找不到這個分類';
    document.getElementById('category-notfound').hidden = false;
    return;
  }

  renderCategoryBreadcrumb(document.getElementById('breadcrumb'), getBigGroupById(data.bigGroups, category.bigGroupId));
  document.getElementById('category-title').textContent = category.name;
  updatePageMeta(
    `${category.name}｜職場勞基法情境速查`,
    category.shortDesc ? `${category.name}：${category.shortDesc}。整理台灣勞基法與最新修法，一查就懂。` : category.name
  );

  const allItemsById = new Map(data.items.map(it => [it.id, it]));
  const items = sortItemsByDateDesc(data.items.filter(item => item.categoryId === categoryId));
  const container = document.getElementById('category-body');
  const emptyMessage = document.getElementById('category-empty-message');
  const searchInput = document.getElementById('search-input');

  function renderList(keyword) {
    container.innerHTML = '';
    const filtered = items.filter(item => itemMatchesKeyword(item, category, keyword));
    filtered.forEach(item => container.appendChild(createItemCard(item, category, getIdentity(), allItemsById)));

    if (items.length === 0) {
      emptyMessage.textContent = '這個分類尚未有資料';
      emptyMessage.hidden = false;
    } else if (filtered.length === 0) {
      emptyMessage.textContent = '沒有符合的搜尋結果，換個關鍵字試試';
      emptyMessage.hidden = false;
    } else {
      emptyMessage.hidden = true;
    }
  }

  renderList('');
  if (searchInput) {
    searchInput.addEventListener('input', () => renderList(searchInput.value.trim()));
  }
  onIdentityChange(() => renderList(searchInput ? searchInput.value.trim() : ''));
}

async function init() {
  const page = document.body.dataset.page;
  renderNavbar(document.getElementById('site-navbar'));
  const data = await loadLawData();
  if (page === 'overview') {
    renderOverviewPage(data);
  } else if (page === 'category') {
    renderCategoryPage(data);
  } else if (page === 'scenario') {
    renderScenarioPage(data);
  } else if (page === 'guide') {
    renderGuidePage(data);
  } else if (page === 'group') {
    renderGroupPage(data);
  } else if (page === 'myths') {
    renderMythsPage(data);
  } else if (page === 'tools') {
    renderToolsPage();
  } else if (page === 'tool-annual-leave') {
    renderAnnualLeaveToolPage();
  } else if (page === 'tool-severance') {
    renderSeveranceToolPage();
  } else if (page === 'tool-overtime') {
    renderOvertimeToolPage();
  } else if (page === 'tool-checkup') {
    renderCheckupToolPage(data);
  }

  if (location.hash) {
    const target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
  }
}

document.addEventListener('DOMContentLoaded', init);
