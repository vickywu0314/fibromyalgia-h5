// 查看随诊病历：把本次记录（病例草稿，由随访列表打开时从 case/detail 加载）各模块的数据汇总成只读页面。
const c = FmsCase.load();
const isBaseline = c.visitType !== '随诊';
document.title = isBaseline ? '基线访问病历' : '随诊病历';
cvName.textContent = c.jbxx.name || '患者';
cvMeta.textContent = [isBaseline ? '基线访问' : '随诊', c.visitDate].filter(Boolean).join(' · ');
// 底部「导出病历」：生成 PDF，交给 App 保存 / 转发（见 case-export.js）；返回由 App 导航栏负责
exportBtn.onclick = () => window.FmsCaseExport && FmsCaseExport.run(exportBtn);

// ---------- 取值与格式 ----------
const has = v => v != null && v !== '' && !(Array.isArray(v) && !v.length) && !(typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length);
const join = v => Array.isArray(v) ? v.filter(has).join('、') : (v == null ? '' : String(v));
const withUnit = (v, u) => has(v) ? v + u : '';
const scoreText = s => s && s.finish ? [has(s.score) ? s.score + ' 分' : '', s.result ? '（' + s.result + '）' : ''].join('') || '已完成' : '';

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
let TARGET = null; // 当前渲染到的容器（页面上是 #cvBody；导出时是离屏容器）
function section(title) { const s = el('section', 'card cv-sec'); s.append(el('h2', '', title)); TARGET.append(s); return s; }
function sub(sec, title) { sec.append(el('div', 'cv-sub', title)); }
// 行：[标签, 值]，值为空的行不显示；返回是否显示了内容
function rows(sec, list) {
  let n = 0;
  list.forEach(([k, v]) => {
    const text = join(v);
    if (!has(text)) return;
    const r = el('div', 'cv-row'); r.append(el('span', 'k', k), el('span', 'v', text)); sec.append(r); n++;
  });
  return n;
}
function empty(sec, text) { sec.append(el('div', 'cv-empty', text || '未填写')); }
function images(sec, title, list) {
  const srcs = (list || []).filter(has);
  if (!srcs.length) return;
  sub(sec, title);
  const box = el('div', 'cv-imgs');
  srcs.forEach(src => { const i = el('img'); i.src = src; i.alt = title; box.append(i); });
  sec.append(box);
}
function records(sec, title, list, fmt) {
  if (!Array.isArray(list) || !list.length) return 0;
  sub(sec, title);
  rows(sec, list.map((r, i) => [String(i + 1), fmt(r)]));
  return list.length;
}
const stopText = r => r.ongoing === '否' ? ['已停用', withUnit(r.endDate, ''), r.reason].filter(has).join('，') : (r.ongoing === '是' ? '沿用至今' : '');
const drugLine = r => [r.name, [r.dose, r.unit].filter(has).join(''), r.frequency, r.route, has(r.startDate) ? r.startDate + ' 开始' : '', stopText(r)].filter(has).join('，');

// 把一条病例渲染到 target（各模块 section）；查看页和导出病历共用
function renderCase(c, target) {
  TARGET = target;
  const isBaseline = c.visitType !== '随诊';
  // 月经情况（数据存 bsbq；2026-12-15 填写入口移到基本信息页）
  const menstrualText = q => q.periodTiming || q.periodColor || q.periodAmount || q.dysmenorrhea ? [q.menstrualStage, q.periodTiming && '经期 ' + q.periodTiming, q.periodColor && '经色 ' + q.periodColor, q.periodAmount && '经量 ' + q.periodAmount, q.dysmenorrhea && '痛经 ' + q.dysmenorrhea].filter(has).join('，') : q.menstrualStage;
  // ---------- 基本信息（基线访问） ----------
  const j = c.jbxx || {};
  if (isBaseline) {
    const s = section('基本信息');
    let n = rows(s, [
      ['就诊时间', j.visitDate], ['姓名', j.name], ['身份证号', j.idCard], /* ['人群分类', j.populationType], 暂不做先屏蔽 */ ['手机号', j.phone], ['性别', j.gender], ['民族', j.ethnicity === '其他' ? (j.ethnicityOther || '其他') : (j.ethnicity || j.nation)],
      ['常住地', [j.province, j.city && j.city !== j.province ? j.city : ''].filter(has).join(' ')],
      ['婚姻', j.marriage], ['教育程度', j.education], ['工作情况', j.workStatus],
      ['吸烟史', j.smoking === '经常有' ? ['经常有', withUnit(j.smokingYears, '年'), j.smokingAmount ? '每日' + j.smokingAmount : ''].filter(has).join('，') : j.smoking],
      ['饮酒史', j.drinking === '经常有' ? ['经常有', withUnit(j.drinkingYears, '年'), ...(has(j.baijiuAmount) || has(j.beerAmount) || has(j.wineAmount)
        ? [['白酒', j.baijiuAmount], ['啤酒', j.beerAmount], ['红酒', j.wineAmount]].filter(([t]) => (j.drinkTypes || []).includes(t)).map(([t, v]) => has(v) ? t + ' ' + v + 'ml/天' : t)
        : [join(j.drinkTypes || j.drinkType), withUnit(j.drinkAmount, 'ml/天')])].filter(has).join('，') : j.drinking],
      ['月经情况', menstrualText(c.bsbq || {})],
      ['周身疼痛发病时间', j.painOnsetDate], ['是否曾确诊', j.diagnosed],
      ['电子签字', j.signature ? '已签字' : '']
    ]);
    const fs = j.fs || {}, w = j.work || {}, b = j.bodyComposition || {}, t = j.tipi || {};
    sub(s, '一般情况与病史');
    n += rows(s, [
      ['间接成本评估', w.finish ? ['缺勤率 ' + withUnit(w.absenteeism, '%'), '第5题 ' + ((w.answers || {}).q5 || ''), '第6题 ' + ((w.answers || {}).q6 || '')].filter(x => !/ $/.test(x)).join('，') || '已完成' : ''],
      ['TIPI-C', t.finish ? ['外向性 ' + (t.extraversion ?? ''), '宜人性 ' + (t.agreeableness ?? ''), '尽责性 ' + (t.conscientiousness ?? ''), '情绪稳定性 ' + (t.emotionalStability ?? ''), '开放性 ' + (t.openness ?? '')].join('，') : ''],
      ['SFFQ', j.sffq?.finish ? '已完成' : '']
    ]);
    if (b.finish) {
      sub(s, '人体成分分析');
      n += rows(s, [['体脂百分比', withUnit(b.bodyFatPercentage, '%')], ['体脂量', withUnit(b.bodyFatMass, 'Kg')], ['骨骼肌量', withUnit(b.skeletalMuscleMass, 'Kg')],
        ['骨骼肌指数', withUnit(b.skeletalMuscleIndex, 'Kg')], ['去脂体重', withUnit(b.leanBodyMass, 'Kg')], ['内脏脂肪等级', b.visceralFatLevel], ['腰臀比', b.waistHipRatio]]);
      images(s, '检验报告', b.reportImages);
    }
    const th = j.treatmentHistory || {};
    n += records(s, '本病治疗史 · 西药', th.xiyao, drugLine);
    n += records(s, '本病治疗史 · 中药汤剂', th.zhongyaoTangji, r => [r.name, has(r.startDate) ? r.startDate + ' 开始' : '', stopText(r)].filter(has).join('，'));
    n += records(s, '本病治疗史 · 非药物疗法', th.feiYaowuLiaofa, r => [r.name, withUnit(r.duration, '分钟/次'), r.frequency, has(r.startDate) ? r.startDate + ' 开始' : '', stopText(r)].filter(has).join('，'));
    n += records(s, '本病治疗史 · 中成药', th.zhongchengyao, drugLine);
    n += records(s, '既往疾病史', j.diseaseHistory, r => [r.categoryLabel, r.name, withUnit(r.years, '年'), r.longTermMedication && '长期用药干预：' + r.longTermMedication, r.surgery && '手术：' + r.surgery, r.radioChemotherapy && '放疗/化疗：' + r.radioChemotherapy, has(r.diagnosisDate) ? '诊断 ' + r.diagnosisDate : ''].filter(has).join('，'));
    // n += records(s, '合并药物', j.concomitantMedication, drugLine); // 2026-11-28 已去掉「合并药物」模块，不再显示
    if (!n) empty(s);
  }

  // ---------- 病史病情 ----------
  {
    const s = section('病史病情'), q = c.bsbq || {};
    const n = rows(s, [
      ['发病诱因', q.onsetTriggers], ['加重诱因', q.aggravatingTriggers], ['肌肉疼痛性质', q.painNature],
      ['大便', q.stool], ['小便', q.urine], ['舌色', q.tongueColor], ['舌形', q.tongueShape], ['苔色', q.coatColor], ['苔质', q.coatShape],
      // 月经情况已移到基本信息页：基线病历在「基本信息」里显示；随诊（旧数据）仍在这里显示
      ...(isBaseline ? [] : [['月经情况', menstrualText(q)]])
    ]);
    if (!n) empty(s);
  }

  // ---------- 证候判断 ----------
  {
    const s = section('证候判断'), z = c.zhpd || {};
    // 相应症状（原病史病情-全身症状，存 bsbq.systemic）
    if (!rows(s, [['主证', z.mainSyndrome], ['是否有兼证', z.hasSecondary], ['兼证', z.secondarySyndrome || z.secondarySyndromes], ['相应症状', (c.bsbq || {}).systemic]])) empty(s);
  }

  // ---------- 辅助检查 ----------
  {
    const s = section('辅助检查'), f = c.fzjc || {};
    const lab = (label, key, unit) => [label, f[key + '_status'] === '未查' ? '未查' : withUnit(f[key + '_value'], ' ' + unit)];
    // 便常规白细胞/红细胞：正常/数值/未查；生化：未查/正常/异常（异常填值）；血脂：值或未查
    const stoolCell = (label, key) => [label, f[key + '_status'] === '数值' ? withUnit(f[key + '_value'], ' /ul') : f[key + '_status']];
    const bio = (label, key, unit) => [label, f[key + '_status'] === '异常' ? '异常 ' + withUnit(f[key + '_value'], ' ' + unit) : f[key + '_status']];
    const lipid = (label, key, unit) => [label, f[key + '_status'] === '未查' ? '未查' : withUnit(f[key], ' ' + unit)];
    let n = 0;
    // 2026-11-28 改版：每组 未查 / 大致正常 / 异常（<组>_status）；异常时列出填写的项目
    const groups = [
      ['血常规', f.cbc_status, [lab('白细胞', 'cbc_wbc', '×10^9/L'), lab('红细胞', 'cbc_rbc', '×10^12/L'), lab('血红蛋白', 'cbc_hgb', 'g/L'), lab('血小板', 'cbc_plt', '×10^9/L')]],
      ['尿常规', f.urine_status, [lab('白细胞', 'urine_wbc', 'leu/uL'), lab('红细胞', 'urine_rbc', '/uL'), lab('尿蛋白', 'urine_protein', 'g/L'), lab('尿潜血', 'urine_occult', 'ery/uL')]],
      ['便常规+潜血', f.stool_status, [['便外观性', f.stool_appearance], stoolCell('白细胞', 'stool_wbc'), stoolCell('红细胞', 'stool_rbc'), ['便潜血', f.stool_occult]]],
      ['肝功能', f.liver_status, [bio('ALT', 'alt', 'U/L'), bio('AST', 'ast', 'U/L')]],
      ['肾功能', f.kidney_status, [bio('BUN', 'bun', 'mmol/L'), bio('Cr', 'cr', 'umol/L')]],
      ['血脂', f.lipid_status, [lipid('胆固醇', 'cholesterol', 'mmol/L'), lipid('甘油三酯', 'triglyceride', 'mmol/L'), lipid('低密度脂蛋白胆固醇', 'ldl', 'mmol/L'), lipid('高密度脂蛋白胆固醇', 'hdl', 'mmol/L')]],
      ['心电图', '', [['结果', f.ecg]]]
    ].map(([title, status, list]) => {
      if (status === '未查' || status === '大致正常') return [title, [['结果', status]]];
      if (status === '异常') return [title, [['结果', '异常']].concat(list.filter(([, v]) => has(v) && !['已查', '正常', '阴性', '未查'].includes(v)))];
      return [title, list]; // 旧数据：按原有项目显示
    });
    groups.forEach(([title, list]) => { if (list.some(([, v]) => has(v))) { sub(s, title); n += rows(s, list); } });
    images(s, '检验报告', [].concat(f.labReportImages || [], f.lab_report_url || []));
    images(s, '心电图报告', [].concat(f.ecgReportImages || [], f.ecg_report_url || []));
    if (!n && !(f.labReportImages || []).length && !(f.ecgReportImages || []).length) empty(s);
  }

  // ---------- 病情评估 ----------
  {
    const s = section('病情评估'), p = c.bqpg || {};
    const names = { vas: '疼痛评估 VAS', fiqr: '整体病情评估 FIQR', pcs: '疼痛灾难化 PCS', mfi20: '疲劳评估 MFI-20', psqi: '睡眠评估 PSQI', had: '焦虑抑郁 HAD', sf12: '生活质量 SF-12', painDetect: '神经病理性疼痛 painDETECT', cfq: '认知评估：认知问卷', promis29: 'PROMIS-29+2' };
    // CSI / TPC / FS 排在 9 个量表之前（数据在 bqpg 下；旧记录在 jbxx 下）
    const q = { csi: p.csi || j.csi, tpc: p.tpc || j.tpc }, fs = p.fs || j.fs || {};
    const n = rows(s, [
      ['CSI-9', scoreText(q.csi)],
      ['压痛点 TPC', scoreText(q.tpc)],
      ['FS', fs.finish ? scoreText(fs) + '（WPI ' + (fs.wpi?.score ?? '') + '，SSS ' + (fs.sss?.score ?? '') + '）' : [fs.wpi?.finish ? 'WPI ' + fs.wpi.score : '', fs.sss?.finish ? 'SSS ' + fs.sss.score : ''].filter(has).join('，')],
    ].concat(FmsCase.BQPG_SCALES.map(k => {
      const v = p[k];
      let text = scoreText(v) || (v && v.answered > 0 ? '已填 ' + v.answered + '/' + v.total + '（未完成）' : '');
      if (k === 'had' && v && v.finish) text += '（焦虑 ' + (v.anxietyScore ?? '') + '，抑郁 ' + (v.depressionScore ?? '') + '）';
      return [names[k], text];
    })));
    if (!n) empty(s);
  }

  // ---------- 本次治疗方案 ----------
  {
    const s = section('本次治疗方案'), z = c.zlfa || {};
    const adj = a => a && a.adjust ? (a.adjust === '是' ? '是，' + [a.adjustment, a.reason].filter(has).join('，') : a.adjust) : '';
    let n = 0;
    if (z.hasXiyao === '无') n += rows(s, [['口服西药', '无']]);
    // 西药按分类显示，每类附该类的「是否调整西药」；旧数据无分类时按原样显示
    const cats = [...new Set((z.xiyao || []).map(r => r.category || '其他'))];
    if (z.xiyaoCategoryAdjust && cats.length) {
      cats.forEach(cat => {
        n += records(s, '西药 · ' + cat, z.xiyao.filter(r => (r.category || '其他') === cat), r => [r.name, [r.dose, r.unit].filter(has).join(''), r.frequency].filter(has).join('，'));
        n += rows(s, [['是否调整西药', adj(z.xiyaoCategoryAdjust[cat])]]);
      });
    } else {
      n += records(s, '口服西药', z.xiyao, r => [r.name, [r.dose, r.unit].filter(has).join(''), r.frequency, r.route].filter(has).join('，'));
      n += rows(s, [['是否调整西药', adj(z.xiyaoAdjust)]]);
    }
    if (z.hasZhongyaoYinpian === '无') n += rows(s, [['中药汤剂', '无']]);
    n += records(s, '中药汤剂', z.zhongyaoYinpian, r => [r.syndrome, r.recipe, join(r.composition), has(r.prescription) ? '补充：' + r.prescription : ''].filter(has).join('，'));
    images(s, '处方照片', (z.zhongyaoYinpian || []).map(r => r.image));
    if (z.hasZhongchengyao === '无') n += rows(s, [['口服中成药', '无']]);
    n += records(s, '口服中成药', z.zhongchengyao, r => [r.name, r.instructions === '用量同说明书' ? '用量同说明书' : '', [r.dose, r.unit].filter(has).join(''), r.frequency].filter(has).join('，'));
    n += rows(s, [['是否调整中成药', adj(z.zhongchengyaoAdjust)]]);
    if (z.hasFeiYaowu === '无') n += rows(s, [['非药物疗法', '无']]);
    n += records(s, '非药物疗法', z.feiYaowu, r => [r.name, withUnit(r.duration, '分钟/次'), r.frequency].filter(has).join('，'));
    n += rows(s, [['是否调整非药物疗法', adj(z.feiYaowuAdjust)]]);
    if (!n) empty(s);
  }

  // ---------- 不良反应 ----------
  {
    const s = section('不良反应'), a = c.blsj || {};
    const n = a.hasAdverseEvent === '无' ? rows(s, [['不良反应', '无']]) : rows(s, [
      ['不良反应', a.hasAdverseEvent], ['症状', (a.adverseEvents || []).map(x => x === '其他' && has(a.adverseEventOther) ? '其他（' + a.adverseEventOther + '）' : x)], ['发生日期', a.startDate], ['结束日期', a.endDate],
      /* ['SAE 类别', a.saeCategory], SAE类别模块已注释隐藏 */ ['相关措施', a.drugMeasure], ['其他措施', a.otherMeasures], ['不良事件详情', a.adverseEventDetails]
    ]);
    if (!n) empty(s);
  }
}
renderCase(c, cvBody);
window.FmsCaseView = { render: renderCase };
