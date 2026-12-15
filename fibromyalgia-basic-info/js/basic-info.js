(function(){
  const U = window.FormUtils;
  const form = document.getElementById("basicInfoForm");
  const nameInput = document.getElementById("name");
  const nameError = document.getElementById("nameError");
  const idCard = document.getElementById("idCard");
  const idCardError = document.getElementById("idCardError");
  const phone = document.getElementById("phone");
  const phoneError = document.getElementById("phoneError");
  const province = document.getElementById("province");
  const city = document.getElementById("city");
  const visitDate = document.getElementById("visitDate");

  // 常住地：省 → 市 两级联动
  const regionMap = {};
  (window.REGIONS || []).forEach(([p, cities]) => {
    regionMap[p] = cities;
    province.add(new Option(p, p));
  });
  function renderCities(keep){
    const cities = regionMap[province.value] || [];
    const prev = keep !== undefined ? keep : city.value;
    city.length = 1;
    cities.forEach(c => city.add(new Option(c, c)));
    city.disabled = !cities.length;
    city.value = cities.indexOf(prev) !== -1 ? prev : (cities.length === 1 ? cities[0] : "");
  }
  province.addEventListener("change", () => renderCities(""));

  // 条件显示：吸烟史 / 饮酒史 选“经常有”才出现追问
  function checked(name){
    const el = form.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : "";
  }
  function update(){
    U.toggle(document.getElementById("smokingDetail"), checked("smoking") === "经常有");
    U.toggle(document.getElementById("drinkingDetail"), checked("drinking") === "经常有");
    // 是否曾确诊：选「是」才出现确诊时间、确诊医疗机构级别
    // 民族：选「其他」才出现填写框
    U.toggle(document.getElementById("nationOtherWrap"), checked("nationType") === "其他");
    // 饮酒史：每种酒勾选后才出现「每天用量」，取消勾选时清空
    form.querySelectorAll('input[name="drinkType"]').forEach(cb => {
      const amount = document.getElementById(cb.dataset.amount);
      U.toggle(amount && amount.closest(".drink-amount"), cb.checked && !cb.disabled);
    });
    // 月经情况：男性不填（整块隐藏并清空）；「育龄期」才显示经期 / 经色 / 经量 / 痛经
    U.toggle(menstrualField, !isMale());
    U.toggle(document.getElementById("menstrualDetail"), !isMale() && checked("menstrualStage") === "育龄期");
    syncMenstrualParents();
  }
  // 月经情况（2026-12-15 从病史病情页移来）：数据仍存 bsbq 的同名字段
  const menstrualField = document.getElementById("menstrualField");
  const MENSTRUAL_FIELDS = ["menstrualStage", "periodTiming", "periodColor", "periodAmount", "dysmenorrhea"];
  // 性别：本页选的性别；没选时按 18 位身份证第 17 位推出（奇男偶女）
  function isMale(){
    const g = checked("gender");
    if (g) return g === "男";
    const id = idCard.value.trim();
    return /^\d{17}[\dXx]$/.test(id) && Number(id.charAt(16)) % 2 === 1;
  }
  // 经期 / 经色等的标题勾选框只是分组开关：选了组内选项自动勾上；取消标题则清空组内选项
  function syncMenstrualParents(){
    form.querySelectorAll("[data-mgroup]").forEach(g => {
      const parent = g.querySelector("[data-mparent]");
      if (g.querySelector('input[type="radio"]:checked')) parent.checked = true;
      parent.disabled = !!g.closest("[hidden]");
    });
  }
  function menstrualValue(){
    const v = {};
    MENSTRUAL_FIELDS.forEach(k => { v[k] = checked(k); });
    if (v.menstrualStage !== "育龄期") MENSTRUAL_FIELDS.slice(1).forEach(k => { v[k] = ""; });
    return v;
  }
  // 写入草稿的 bsbq（只合并这 5 个字段）；与草稿一致时不写，避免无改动时把病史病情标成待提交
  function storeMenstrual(){
    const cur = FmsCase.get("bsbq") || {}, v = menstrualValue();
    if (MENSTRUAL_FIELDS.every(k => (cur[k] || "") === v[k])) return;
    FmsCase.set("bsbq", v, true);
  }
  form.addEventListener("change", e => {
    if (e.target.dataset && e.target.dataset.mparent !== undefined) {
      const g = e.target.closest("[data-mgroup]");
      if (!e.target.checked) g.querySelectorAll('input[type="radio"]').forEach(r => { r.checked = false; });
    }
    if (["smoking", "drinking", "drinkType", "diagnosed", "nationType", "gender", "menstrualStage", "periodTiming", "periodColor", "periodAmount", "dysmenorrhea"].indexOf(e.target.name) !== -1) update();
  });
  idCard.addEventListener("change", update);

  function validId(value){
    return /^\d{15}$/.test(value) || /^\d{17}[\dXx]$/.test(value);
  }
  idCard.addEventListener("blur", () => {
    const v = idCard.value.trim();
    const ok = !v || validId(v);
    idCardError.hidden = ok;
    idCard.setAttribute("aria-invalid", String(!ok));
  });
  // 手机号：选填，填了就校验 11 位大陆手机号
  function validPhone(value){
    return /^1[3-9]\d{9}$/.test(value);
  }
  phone.addEventListener("input", () => { phone.value = phone.value.replace(/\D/g, "").slice(0, 11); if (!phone.value || validPhone(phone.value)) phoneError.hidden = true; });
  phone.addEventListener("blur", () => {
    const v = phone.value.trim();
    const ok = !v || validPhone(v);
    phoneError.hidden = ok;
    phone.setAttribute("aria-invalid", String(!ok));
  });
  nameInput.addEventListener("input", () => { if (nameInput.value.trim()) nameError.hidden = true; });

  // 子模块入口：显示完成状态（未填写 / 填写中 / 已完成），点击直接跳对应 html
  //   普通子模块：jbxx.<key> 对象，finish=true 为已完成，有其他已填内容为填写中
  //   （2026-11-28「合并药物」入口已在 basic-info.html 中注释掉，相关逻辑保留）
  //   合并疾病 / 合并药物：jbxx.<key> 是数组，完成标记分别为 jbxx.diseaseHistoryFinish / concomitantMedicationFinish；
  //   其「无/有」等附属字段（jbxx 下名称含该 key 的字段，如 hasDiseaseHistory）有值也算填写中
  const rows = document.querySelectorAll(".menu-row");
  function entryState(key){
    const j = FmsCase.get("jbxx") || {};
    if (key === "diseaseHistory" || key === "concomitantMedication") {
      const lower = key.toLowerCase();
      const related = Object.keys(j).filter(k => k !== key + "Finish" && k.toLowerCase().indexOf(lower) !== -1).map(k => j[k]);
      return U.entryState(related, !!j[key + "Finish"]);
    }
    const v = j[key];
    return U.entryState(v, !!(v && typeof v === "object" && v.finish));
  }
  // 已完成数：只统计必填子模块；人体成分分析、SFFQ 为选填（data-optional），不计入
  const requiredRows = Array.prototype.filter.call(rows, btn => !btn.dataset.optional);
  let entriesDone = 0;
  function renderEntries(){
    entriesDone = 0;
    rows.forEach(btn => {
      const state = entryState(btn.dataset.key);
      if (state === "done" && !btn.dataset.optional) entriesDone++;
      U.renderStatus(btn.querySelector(".status"), state);
    });
    const count = document.getElementById("submoduleCount");
    if (count) count.textContent = entriesDone + "/" + requiredRows.length;
  }
  rows.forEach(btn => {
    // 进入子模块前把本页已填内容暂存到草稿（不提交、不改完成状态），返回时能回显
    btn.addEventListener("click", async () => {
      // 进入子模块前先把已手写但未上传的签名传上去，草稿里只存图片 URL
      try { await uploadSignature(); } catch (e) { FmsCase.toast(e.message || "签名上传失败"); return; }
      FmsCase.set("jbxx", collect(), true); storeMenstrual(); NativeBridge.openPage(btn.dataset.page);
    });
  });
  renderEntries();

  // 回显：草稿 jbxx（姓名 / 身份证号由新增患者页带入；就诊时间默认 jbxx.visitDate）
  function toFormData(j){
    j = Object.assign({}, j || {});
    let types = Array.isArray(j.drinkTypes) ? j.drinkTypes : (typeof j.drinkType === "string" && j.drinkType ? j.drinkType.split(/[、,，]/) : []);
    j.drinkType = types;
    delete j.drinkTypes;
    // 民族：后端字段 jbxx.ethnicity（汉族 / 其他）+ jbxx.ethnicityOther（其他时的民族名）；
    // 兼容旧草稿里的 jbxx.nation（「汉族」或具体民族名）
    const eth = typeof j.ethnicity === "string" ? j.ethnicity.trim() : "";
    const nation = typeof j.nation === "string" ? j.nation.trim() : "";
    if (eth) { j.nationType = eth; j.nationOther = eth === "其他" ? String(j.ethnicityOther || "").trim() : ""; }
    else { j.nationType = !nation ? "" : nation === "汉族" ? "汉族" : "其他"; j.nationOther = nation && nation !== "汉族" ? nation : ""; }
    return j;
  }
  const jbxx = FmsCase.get("jbxx") || {};
  const initial = toFormData(jbxx);
  // 月经情况从草稿 bsbq 回显
  const bsbq0 = FmsCase.get("bsbq") || {};
  MENSTRUAL_FIELDS.forEach(k => { initial[k] = bsbq0[k] || ""; });
  U.fill(form, initial);
  if (!visitDate.value) visitDate.value = jbxx.visitDate || (FmsCase.load().visitDate || "");
  update();
  renderCities(initial.city || "");
  // 原生回显（保留兼容）
  window.setFormData = function(data){
    if (typeof data === "string") { try { data = JSON.parse(data); } catch (e) { return; } }
    form.reset();
    const d = toFormData(data);
    U.fill(form, d);
    update();
    renderCities(d.city || "");
    sizeCanvas();
    showSignature(typeof d.signature === "string" && !/^data:/.test(d.signature) ? d.signature : "");
    syncConsent();
    tracker.refresh();
  };

  function num(v){
    if (v === undefined || v === null || String(v).trim() === "") return "";
    const n = Number(v);
    return isNaN(n) ? String(v) : n;
  }

  // 患者知情同意告知与签署：电子签字（canvas 手写 → 上传 /api/upload/image → jbxx.signature 存图片 URL）
  const sigPad = document.getElementById("signaturePad");
  const sigCanvas = document.getElementById("signatureCanvas");
  const sigImg = document.getElementById("signatureImg");
  const sigHolder = document.getElementById("signaturePlaceholder");
  const sigClear = document.getElementById("signatureClear");
  // 旧草稿里的 base64 签名不再使用，需重新签字
  let signature = typeof jbxx.signature === "string" && !/^data:/.test(jbxx.signature) ? jbxx.signature : "";
  let drawing = false, drawn = false, last = null;
  const ctx = sigCanvas.getContext("2d");
  function sizeCanvas(){
    const r = sigPad.getBoundingClientRect(), ratio = window.devicePixelRatio || 1;
    sigCanvas.width = Math.max(1, Math.round(r.width * ratio));
    sigCanvas.height = Math.max(1, Math.round(r.height * ratio));
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#222";
    drawn = false;
  }
  function showSignature(src){
    signature = src || "";
    sigImg.hidden = !signature;
    if (signature) sigImg.src = signature; else sigImg.removeAttribute("src");
    sigHolder.hidden = !!signature;
  }
  function pos(e){ const r = sigCanvas.getBoundingClientRect(); return {x: e.clientX - r.left, y: e.clientY - r.top}; }
  function readonly(){ return !!(window.FmsCase && FmsCase.isViewMode && FmsCase.isViewMode()); }
  // 知情同意：勾选「我已阅读并同意」后才能签字；已有签名视为已同意。
  // 同意状态存 localStorage（fms_consent_agreed = 当前病例 token），与本病例绑定、换病例自动失效；
  // 阅读页点「我已阅读并同意」写入同一个 key。手机 WebView 返回方式各异（bfcache 恢复 / 整页重载 /
  // 阅读页开在另一个 WebView），所以在 加载、pageshow、重新可见、storage 事件 时都重新读取。
  const consentAgree = document.getElementById("consentAgree");
  const CONSENT_KEY = "fms_consent_agreed";
  const caseToken = () => { try { return localStorage.getItem("fms_case_token") || "-"; } catch (e) { return "-"; } };
  const agreedStored = () => { try { return localStorage.getItem(CONSENT_KEY) === caseToken(); } catch (e) { return false; } };
  const storeAgreed = on => { try { if (on) localStorage.setItem(CONSENT_KEY, caseToken()); else localStorage.removeItem(CONSENT_KEY); } catch (e) {} };
  function syncConsent(){
    consentAgree.checked = agreedStored() || !!signature;
    // 不禁用勾选框（禁用会显示成灰色，看起来像没勾）；已签名时取消勾选需确认并清除签名
    consentAgree.disabled = readonly();
    sigPad.classList.toggle("locked", !consentAgree.checked && !signature);
    if (!signature && !drawn) sigHolder.textContent = consentAgree.checked ? "请在此处签字" : "请先勾选「我已阅读并同意」";
  }
  consentAgree.addEventListener("change", () => {
    if (!consentAgree.checked && (signature || drawn)) {
      if (!confirm("取消同意将清除已签的名字，确定取消吗？")) { consentAgree.checked = true; return; }
      showSignature(""); sizeCanvas(); tracker.refresh();
    }
    storeAgreed(consentAgree.checked);
    syncConsent();
  });
  // 去阅读页前先把本页已填内容写入草稿，返回时不丢
  document.getElementById("consentDoc").addEventListener("click", () => { try { FmsCase.set("jbxx", collect(), true); storeMenstrual(); } catch (e) {} });
  sigCanvas.addEventListener("pointerdown", e => {
    if (readonly() || signature) return;
    if (!consentAgree.checked) { e.preventDefault(); FmsCase.toast("请先阅读知情同意书，并勾选「我已阅读并同意」"); return; }
    e.preventDefault();
    drawing = true; last = pos(e);
    try { sigCanvas.setPointerCapture(e.pointerId); } catch (err) {}
    sigHolder.hidden = true;
    ctx.beginPath(); ctx.arc(last.x, last.y, 1.2, 0, Math.PI * 2); ctx.fillStyle = "#222"; ctx.fill();
    drawn = true;
  });
  sigCanvas.addEventListener("pointermove", e => {
    if (!drawing) return;
    e.preventDefault();
    const p = pos(e);
    ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    last = p; drawn = true;
  });
  function endStroke(){ drawing = false; }
  sigCanvas.addEventListener("pointerup", endStroke);
  sigCanvas.addEventListener("pointercancel", endStroke);
  sigClear.addEventListener("click", () => {
    if (readonly()) return;
    showSignature("");
    sizeCanvas();
    syncConsent();
  });
  // 有已保存签名时显示图片（重新签字才清空）；查看模式不可签
  sizeCanvas();
  showSignature(signature);
  syncConsent();
  window.addEventListener("pageshow", syncConsent);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") syncConsent(); });
  window.addEventListener("focus", syncConsent);
  window.addEventListener("storage", e => { if (!e.key || e.key === CONSENT_KEY) syncConsent(); });
  if (readonly()) sigClear.hidden = true;
  // 提交和草稿里只放已上传的签名 URL
  function currentSignature(){ return signature; }
  // 手写了但还没上传时，把画布转成 PNG 上传，成功后显示为图片
  let sigUploading = null;
  function uploadSignature(){
    if (signature || !drawn || readonly()) return Promise.resolve(signature);
    if (!sigUploading) {
      sigUploading = FmsUpload.canvasToBlob(sigCanvas)
        .then(blob => FmsUpload.image(blob, {compress: false, filename: "signature.png"}))
        .then(url => { showSignature(url); drawn = false; tracker.refresh(); return url; })
        .finally(() => { sigUploading = null; });
    }
    return sigUploading;
  }

  // 进度：本页直填字段（可见、可用的题目，含电子签名）+ 已完成的子模块入口
  //   分子 = 已填直填字段 + 已完成入口数；分母 = 当前应填直填字段 + 入口总数
  const tracker = FmsProgress.track(form, {
    extra: () => ({answered: entriesDone + (signature || drawn ? 1 : 0), total: requiredRows.length + 1})
  });
  sigCanvas.addEventListener("pointerup", () => tracker.refresh());
  sigClear.addEventListener("click", () => tracker.refresh());
  // 从子模块返回（含 bfcache 恢复）时刷新入口状态与进度
  window.addEventListener("pageshow", () => { renderEntries(); tracker.refresh(); });

  // 本页字段（不含 finish）
  function collect(){
    const d = U.serialize(form);
    const drinkTypes = Array.isArray(d.drinkType) ? d.drinkType : (d.drinkType ? [d.drinkType] : []);
    // 隐藏区域的字段也显式写空，避免 merge 时残留旧值
    const value = {
      visitDate: d.visitDate || "",
      name: nameInput.value.trim(),
      idCard: idCard.value.trim().toUpperCase(),
      phone: phone.value.trim(),
      gender: d.gender || "",
      // 民族：ethnicity 为「汉族」/「其他」；选其他时 ethnicityOther 为填写的民族名，选汉族时为空串
      ethnicity: d.nationType === "汉族" || d.nationType === "其他" ? d.nationType : "",
      ethnicityOther: d.nationType === "其他" ? String(d.nationOther || "").trim() : "",
      province: d.province || "",
      city: d.city || "",
      marriage: d.marriage || "",
      education: d.education || "",
      workStatus: d.workStatus || "",
      smoking: d.smoking || "",
      smokingYears: num(d.smokingYears),
      smokingAmount: d.smokingAmount || "",
      drinking: d.drinking || "",
      drinkingYears: num(d.drinkingYears),
      drinkType: drinkTypes.join("、"),
      drinkTypes: drinkTypes,
      // 每种酒每天用量（ml），未勾选的酒类为空串
      baijiuAmount: num(d.baijiuAmount),
      beerAmount: num(d.beerAmount),
      wineAmount: num(d.wineAmount),
      drinkAmount: "",
      // 与病史病情页共用的 jbxx 字段；未选「是」时确诊时间、机构级别写空
      painOnsetDate: d.painOnsetDate || "",
      diagnosed: d.diagnosed || "",
      // 确诊时间、确诊医疗机构级别已去掉，提交空串
      diagnosisDate: "",
      hospitalLevel: "",
      signature: currentSignature()
    };
    // drinkAmount（原结构体字段）保留为三种酒每天用量之和，都没填时为空串
    const amounts = [value.baijiuAmount, value.beerAmount, value.wineAmount].filter(v => typeof v === "number");
    if (amounts.length) value.drinkAmount = Math.round(amounts.reduce((a, b) => a + b, 0) * 100) / 100;
    return value;
  }

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const name = nameInput.value.trim();
    const id = idCard.value.trim();
    if (!name) { nameError.hidden = false; nameInput.focus(); FmsCase.toast("请输入姓名"); return; }
    if (!validId(id)) { idCardError.hidden = false; idCard.focus(); FmsCase.toast("请输入正确的身份证号"); return; }
    if (phone.value.trim() && !validPhone(phone.value.trim())) { phoneError.hidden = false; phone.focus(); FmsCase.toast("请输入正确的手机号"); return; }
    if (checked("nationType") === "其他" && !document.getElementById("nationOther").value.trim()) { document.getElementById("nationOther").focus(); FmsCase.toast("请填写民族"); return; }
    const btn = form.querySelector('button[type="submit"]');
    if (drawn && !signature) {
      btn.disabled = true;
      FmsCase.toast("签名上传中…");
      try { await uploadSignature(); }
      catch (err) { FmsCase.toast(err.message || "签名上传失败，请重试"); return; }
      finally { btn.disabled = false; }
    }
    const value = Object.assign(collect(), {finish: true});
    // 月经情况写入 bsbq（同一次保存里一并提交）
    storeMenstrual();
    // merge：保留 jbxx 下各子模块（csi/tpc/fs/work/bodyComposition/tipi/sffq/treatmentHistory/diseaseHistory/concomitantMedication）
    FmsCase.save("jbxx", value, {merge: true, back: "../patient-detail.html", button: form.querySelector('button[type="submit"]')});
  });
})();
