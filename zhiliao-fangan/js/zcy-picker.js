/* 本次治疗方案 · 口服中成药：中成药药品库选择器（同 RA 数据库中成药药品库：搜索框 + 按拼音首字母分组的列表 + 右侧 A-Z 索引）
 * 接口（见 swagger fms-patient-case-controller）：
 *   POST /api/fms/patient/xyzcy/dict?drugType=2&searchType=1[&kw=拼音首字母]  → { 首字母: [药品名...] }，约 2300 种
 *   GET  /api/fms/patient/drug/detail?drugType=2&drugName=药品名            → { dosis 剂量, dosisUnit 单位, drugFreq 频次如「每日2次」, drugDelivery 给药方法 }
 * 字典里部分药名前后带空格 / 符号（如「  黄藤素片」），页面显示去掉；查详情时要用原名，所以保留 原名 ↔ 显示名 的对应。
 * 用法：ZcyPicker.open({ common: ['乌灵胶囊', ...], onPick: ({ name, raw, manual }) => {} })；ZcyPicker.detail(name) → Promise<详情|null>
 */
(function () {
  var DICT_API = '/api/fms/patient/xyzcy/dict', DETAIL_API = '/api/fms/patient/drug/detail';
  var clean = function (n) { return String(n || '').replace(/^[^一-鿿A-Za-z0-9]+/, '').trim(); };
  var rawOf = {};           // 显示名 → 字典原名
  var groups = null;        // [{ key, names }]
  var loading = null;
  var collator; try { collator = new Intl.Collator('zh-Hans-CN'); } catch (e) { collator = { compare: function (a, b) { return a < b ? -1 : a > b ? 1 : 0; } }; }

  function dict(params) {
    return FmsApi.post(DICT_API, Object.assign({ drugType: 2, searchType: 1, researchType: 12, doctorId: FmsApi.getDoctorId() }, params || {}))
      .then(function (res) {
        if (!res || res.success === false) throw new Error((res && res.message) || '中成药药品库加载失败');
        return res.data || {};
      });
  }
  function load() {
    if (loading) return loading;
    loading = dict().then(function (data) {
      var map = {};
      Object.keys(data).forEach(function (k) {
        var key = /^[a-z]$/i.test(k) ? k.toUpperCase() : '#';
        (data[k] || []).forEach(function (raw) {
          var n = clean(raw);
          if (!n || rawOf[n]) return;
          rawOf[n] = raw;
          (map[key] = map[key] || []).push(n);
        });
      });
      groups = Object.keys(map).sort(function (a, b) { return a === '#' ? 1 : b === '#' ? -1 : a < b ? -1 : 1; })
        .map(function (k) { return { key: k, names: map[k].sort(collator.compare) }; });
      return groups;
    }).catch(function (e) { loading = null; throw e; });
    return loading;
  }

  var detailCache = {};
  function detail(name) {
    if (!name) return Promise.resolve(null);
    if (detailCache[name]) return detailCache[name];
    var p = load().catch(function () {}).then(function () {
      return FmsApi.get(DETAIL_API, { drugType: 2, drugName: rawOf[name] || name });
    }).then(function (res) { return res && res.success !== false && res.data && typeof res.data === 'object' ? res.data : null; })
      .catch(function () { delete detailCache[name]; return null; });
    detailCache[name] = p;
    return p;
  }

  /* ---------- 界面 ---------- */
  var panel, input, list, index, opts = {}, pyTimer = 0, pyFor = '';
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function build() {
    panel = el('div', 'zcy-picker'); panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', '选择中成药');
    var head = el('div', 'zcy-head');
    var box = el('label', 'zcy-search');
    input = el('input'); input.type = 'search'; input.placeholder = '搜索药品名称（汉字或拼音首字母）'; input.setAttribute('aria-label', '搜索药品名称'); input.autocomplete = 'off';
    box.append(input);
    var cancel = el('button', 'zcy-cancel', '取消'); cancel.type = 'button';
    head.append(box, cancel);
    var body = el('div', 'zcy-body');
    list = el('div', 'zcy-list');
    index = el('nav', 'zcy-index'); index.setAttribute('aria-label', '按首字母定位');
    body.append(list, index);
    panel.append(head, body);
    document.body.appendChild(panel);
    cancel.addEventListener('click', close);
    input.addEventListener('input', function () { render(); });
    list.addEventListener('click', function (e) {
      var b = e.target.closest('[data-name]');
      if (!b) return;
      var n = b.dataset.name;
      close();
      if (opts.onPick) opts.onPick({ name: n, raw: rawOf[n] || n, manual: b.dataset.manual === '1' });
    });
    index.addEventListener('click', function (e) {
      var k = e.target.closest('[data-key]');
      var h = k && list.querySelector('[data-group="' + k.dataset.key + '"]');
      if (h) list.scrollTop = h.offsetTop - list.offsetTop;
    });
  }
  function item(n, manual) {
    var b = el('button', 'zcy-item' + (manual ? ' manual' : ''), manual ? '手动输入：' + n : n);
    b.type = 'button'; b.dataset.name = n; if (manual) b.dataset.manual = '1';
    if (!manual && n === opts.current) b.classList.add('on');
    return b;
  }
  function section(key, title, names) {
    var h = el('div', 'zcy-group', title); h.dataset.group = key;
    list.append(h);
    names.forEach(function (n) { list.append(item(n)); });
  }
  function render() {
    var q = input.value.trim();
    list.replaceChildren(); index.replaceChildren();
    if (!groups) { list.append(el('p', 'zcy-tip', '正在加载药品库…')); return; }
    if (!q) {
      var common = (opts.common || []).filter(Boolean);
      if (common.length) section('common', '常用', common);
      groups.forEach(function (g) { section(g.key, g.key, g.names); });
      [common.length ? { key: 'common', label: '常' } : null].concat(groups.map(function (g) { return { key: g.key, label: g.key }; })).filter(Boolean).forEach(function (g) {
        var a = el('button', '', g.label); a.type = 'button'; a.dataset.key = g.key; index.append(a);
      });
      list.scrollTop = 0;
      return;
    }
    if (/^[a-z]+$/i.test(q)) {
      // 拼音首字母：交给后端检索
      var kw = q.toLowerCase();
      list.append(el('p', 'zcy-tip', '搜索中…'));
      clearTimeout(pyTimer);
      pyTimer = setTimeout(function () {
        pyFor = kw;
        dict({ kw: kw }).then(function (data) {
          if (pyFor !== kw || input.value.trim().toLowerCase() !== kw) return;
          var names = [];
          Object.keys(data).forEach(function (k) { (data[k] || []).forEach(function (raw) { var n = clean(raw); if (n && names.indexOf(n) === -1) { names.push(n); if (!rawOf[n]) rawOf[n] = raw; } }); });
          list.replaceChildren();
          if (names.length) section('result', '搜索结果', names); else list.append(el('p', 'zcy-tip', '未找到，可输入汉字药名后手动输入'));
        }).catch(function () { list.replaceChildren(el('p', 'zcy-tip', '搜索失败，请稍后重试')); });
      }, 250);
      return;
    }
    var all = [];
    groups.forEach(function (g) { g.names.forEach(function (n) { if (n.indexOf(q) !== -1) all.push(n); }); });
    if (all.indexOf(q) === -1) list.append(item(q, true));
    if (all.length) section('result', '搜索结果（' + all.length + '）', all.slice(0, 300));
    else list.append(el('p', 'zcy-tip', '药品库中没有找到，可点上方「手动输入」'));
  }
  function open(o) {
    opts = o || {};
    if (!panel) build();
    input.value = '';
    panel.hidden = false;
    document.documentElement.classList.add('zcy-lock');
    render();
    load().then(render).catch(function (e) { if (!groups) list.replaceChildren(el('p', 'zcy-tip', (e && e.message) || '药品库加载失败，可输入药名后手动输入')); });
  }
  function close() {
    if (!panel) return;
    panel.hidden = true;
    document.documentElement.classList.remove('zcy-lock');
  }
  // 频次：「每日2次」→「日2次」（与页面频次选项一致）
  function freqOf(s) {
    s = String(s || '').replace(/\s/g, '');
    var m = s.match(/^(?:每日|每天|一日|日)(\d+|[一二三四])次$/);
    if (m) return '日' + ({ 一: '1', 二: '2', 三: '3', 四: '4' }[m[1]] || m[1]) + '次';
    if (/^(?:每晚|晚)1?次$/.test(s)) return '晚1次';
    return s;
  }
  window.ZcyPicker = { open: open, close: close, load: load, detail: detail, freqOf: freqOf, clean: clean };
})();
