# 新增病例提交接口：JSON 字段说明

- 接口：`POST /api/fms/patient/case/add`，`Content-Type: application/json`
- 完整示例：[`case-add-payload.example.json`](./case-add-payload.example.json)。这是前端把全部页面自动填完、点「完成本次资料录入」时实际发出的请求体，值是自动填的测试值。
- 前端代码：`js/fms-case.js`（草稿与提交），各模块页面负责写入自己那一段。

## 一、提交时机与顶层字段

| 字段 | 说明 |
|---|---|
| `id` | 病例 id。第一次提交为 `null`。前端从响应的 `data`（数字），或 `data.id` / `data.caseId` 取 id，之后每次提交都带上。**请后端确认：没有 id 就新增、有 id 就更新，并在响应里返回 id。** |
| `patientId` | 查重（`/api/fms/patient/get/cardno`）查到已有患者时，取该患者的 `id` / `patientId`；新患者为 `null`，前端会从响应 `data.patientId` 回填。 |
| `doctorId` | App 端用 `WenwenClass.getUserId()`，本地开发用 5065。 |
| `researchType` | 固定 12。 |
| `visitType` | **新增**。患者的第一条记录为基线访问，之后的都是随诊：`"基线"`：新增患者时的病例（含基本信息模块）；`"随诊"`：从患者的随访记录页「新增随访记录」创建，挂在该患者 `patientId` 下，不含基本信息模块，`visitDate` 为随诊日期。后端如果按记录先后自行判断，可忽略此字段。 |
| `visitDate` | 本次就诊时间，同 `jbxx.visitDate`，默认当天。 |
| `page` | 固定 1。 |
| `part` | 本次提交的模块：`jbxx` / `bsbq` / `zhpd` / `fzjc` / `bqpg` / `zlfa` / `blsj`（子模块按所属顶层模块，例如 CSI、TPC 都是 `jbxx`）。每个模块点保存时提交一次；同一次保存顺带写到别的模块时，会再按那个模块的 part 提交一次。「完成本次资料录入」不再用汇总的 part，只把还有未提交改动的模块按各自的 part 补交。 |

每次提交都是**整份结构体**，没填的模块也会带上，只是数据为空。

各模块都有 `finish`（布尔），表示该模块已保存。`bqpg.finish` 在 9 个量表都完成时才为 `true`。

## 二、新增的字段（结构体里原来没有）

### jbxx 基本信息
| 字段 | 类型 | 说明 |
|---|---|---|
| `city` | string | 常住地「市」，与 `province` 联动 |
| `drinkTypes` | string[] | 酒类多选，可选白酒、啤酒、红酒。`drinkType` 仍保留，是用「、」拼接的字符串 |
| `baijiuAmount / beerAmount / wineAmount` | number | 按 PDF 每种酒分别填写「每天用量」（ml），只有勾选了该酒类才有值，否则为空串。原来的 `drinkAmount` 保留，值为三者之和（ml/天），都没填时为空串 |
| `signature` | string | 患者知情同意告知与签署：电子签字，页面手写后上传 `/api/upload/image`，存返回的图片 URL；未签为空串（结构体原有字段，PDF 新版要求后重新提交） |
| `diseaseHistoryFinish` | bool | 合并疾病列表已保存 |
| `concomitantMedicationFinish` | bool | 合并药物列表已保存 |
| `csi/work/tipi/sffq/tpc.answers` | object | 各问卷的原始作答 |
| `sffq.answers` 键 | string | 油：`oil_type`、`oil_daily`（选「其他用量（g）」时 `oil_extra`）；第 2~10 组食物 `s{组}_{条目}_freq`（9 档，含「从不」）/ `s{组}_{条目}_amt`，选「5两以上（请填入两数）」「4个以上（请填入个数）」「大于500ml（请填入ml数）」时填 `s{组}_{条目}_extra`；鱼油/DHA：`dha_used`（无/有），有时 `dha_brand`（爱维乐/VIVA/WHC小千金/Swisse/汤臣倍健/金凯撒/其他，其他时 `dha_other` 名称）、`dha_dose`（无/1粒/天/2粒/天/3粒/天/4粒/天/其他剂量(粒/天)，其他时 `dha_dose_extra`）；其他食物：`other_food_used`（无/有），有时 `other_food_{1-5}_name` / `other_food_{1-5}_weight`（两，1两=25g）。`dha_dose`、`dha_dose_extra` 为新增 |
| `work.absenteeism` | string | WPAI 缺勤率（%），= Q2/(Q2+Q4)，仅 Q1=是 时计算 |
| `work.answers.q5 / q6` | string | 按 PDF 只有两个选项，值为选项文字：q5「健康问题对我的工作没有影响（0-4分）」/「健康问题使我完全无法工作（5-10分）」；q6「健康问题对我的日常活动没有影响（0-4分）」/「健康问题使我完全无法进行日常活动（5-10分）」。跳过的题为空串。原来的 `q5Score / q6Score`（0~10 分值）及据此计算的 `presenteeism / workImpairment / activityImpairment` 已删除 |
| `tipi.extraversion / agreeableness / conscientiousness / emotionalStability / openness` | string | TIPI 五个维度分，范围 1~7 |
| `fs.score / fs.result / fs.finish` | | FS = WPI + SSS；`result` 按 2016 标准判定，WPI≥7 且 SSS≥5，或 WPI 4~6 且 SSS≥9 时为「是」 |
| `fs.wpi.answers / fs.sss.answers` | object | 原始作答 |
| `diseaseHistory[]` | object[] | 既往疾病史（原合并疾病），每条 `{category, categoryLabel, name, years}`。`years` 为该病病程（年，0~120 整数，**必填，新增提交**）；选「其他」时 `name` 为填写的疾病名称。风湿性疾病选项：类风湿性关节炎、干燥综合征、强直性脊柱炎、系统性红斑狼疮、痛风、骨关节炎、其他 |
| `concomitantMedication[]` | object[] | 每条只有 `{name}`（药物名称），与新版 PDF 一致 |
| `treatmentHistory.hasXiyao / hasZhongyaoTangji / hasFeiYaowuLiaofa / hasZhongchengyao` | string | 各类治疗史的「无/有」 |
| `treatmentHistory.xiyao[]` | object[] | 口服西药（原「西药」）：`{category, name, medication, frequency, dose, unit, startDate, ongoing, endDate, reason}`。与本次治疗方案西药相同：`category` 为药物分类（改善纤维肌痛综合征病情药物 / 改善焦虑、抑郁药物 / 助眠药 / 非甾体抗炎类药物 / 肌松药 / 其他），药品、剂量（mg，氟哌噻吨美利曲片为片）、频次按目录选择；非甾体抗炎类药物只有药名，`dose / unit / frequency` 为空串；「其他」时 `name` 为手填药品名称、`dose` 为手填用量、`unit` 为 mg。`medication` 同 `name`。旧记录（无 `category`，用量单位为片/粒）原样保留 |
| `treatmentHistory.zhongchengyao[]` | object[] | 口服中成药（原「中成药」）：`{name, frequency, dose, unit, startDate, endDate}`。频次：日1次/日2次/日3次；用量 `dose`：`"1"`~`"5"`，`unit` 固定「片/粒」；`startDate / endDate` 为 PDF 的「开始时间 / 结束时间」，没有是否沿用至今、停用原因。`name` 可从药品库（RA 中成药 15 种）中选择，也可手动输入库外的中成药名称 |
| `treatmentHistory.feiYaowuLiaofa[]` | object[] | `{name, duration, durationUnit, frequency, startDate, ongoing, endDate, reason}`。`duration` 为单次时长 `"5"`~`"60"`（步长 5），`durationUnit` 固定「分钟」；频次 14 档（日1次…每月3次）；选「其他」时 `name` 为填写的名称（具体治疗） |

### bsbq 病史病情
| 字段 | 类型 | 说明 |
|---|---|---|
| `onsetTriggers` | string[] | 发病诱因。**产品原型已去掉，页面不再填写**；已有数据原样保留提交 |
| `aggravatingTriggers` | string[] | 加重诱因。**产品原型已去掉，页面不再填写**；已有数据原样保留提交 |
| `painNature` | string[] | 肌肉疼痛性质。**产品原型已去掉，页面不再填写**；已有数据原样保留提交 |
| `menstrualStage` | string | 月经情况分期，单选：绝经期、围绝经期、育龄期 |
| `periodTiming / periodColor / periodAmount / dysmenorrhea` | string | 经期（月经先期/月经后期/月经先后不定期/经期延长/正常）、经色（淡红/深红/紫暗/正常）、经量（月经过多/月经过少/正常）、痛经（有/无）。**只有 `menstrualStage` 为「育龄期」时才填**（按产品原型，原来是围绝经期），其他分期为空串 |

`bsbq` 里还有几点：
- `coatShape` 现在存的是「苔质」（厚、薄、润、滑、燥、腐、腻、剥、无）。
- 病史病情页按产品原型只保留：全身症状、二便、舌象、月经情况。月经情况为「分期 + 育龄期子问题」，原来的 `menstrualItems`（9 项多选）不再提交。全身症状的证型（肝郁气滞等）和月经的经期/经色/经量/痛经前面的勾选框只是分组开关，不单独提交。
- 「周身疼痛发病时间、是否确诊、确诊时间、确诊医疗机构级别」存在 `jbxx.painOnsetDate / diagnosed / diagnosisDate / hospitalLevel`。按产品原型只在基本信息页（饮酒史后面）填写，病史病情页已去掉，随访记录里不再填写。`diagnosed` 不是「是」时，`diagnosisDate / hospitalLevel` 为空串。
- 人体成分分析（`jbxx.bodyComposition`，选填）：新增提交 `height`（身高 cm，最多 3 位整数）、`weight`（体重 Kg，最多 3 位整数 1 位小数）；`bodyFatPercentage / bodyFatMass / skeletalMuscleMass / skeletalMuscleIndex` 为最多 2 位整数 1 位小数（如 `"23.5"`）；`waistHipRatio` 为 `"0.xy"`（页面「0.」后两个空直接输入）。去脂体重 `leanBodyMass`、内脏脂肪等级 `visceralFatLevel` 页面已删除，旧数据原样保留提交。
- **CSI-9、压痛点 TPC、纤维肌痛症状量表 FS 移到病情评估前 3 位，数据改存 `bqpg.csi / bqpg.tpc / bqpg.fs`**（结构与原 `jbxx.csi / tpc / fs` 相同，FS 下仍含 `wpi / sss`），随病情评估以 `part: "bqpg"` 提交，随诊记录同样填写。`bqpg.finish` 改为这 3 项 + 10 个量表（含 PROMIS-29+2）共 13 项都完成才为 `true`。旧数据：读取时若 `bqpg` 下没有而 `jbxx` 下有，前端自动复制到 `bqpg` 下，`jbxx` 下的原样保留。
- 间接成本评估（工作生产力及活动受损问卷，`jbxx.work`）按需求去掉页面入口，代码保留。
- `jbxx.ethnicity`：民族，`"汉族"` / `"其他"`，未选为空串。
- `jbxx.ethnicityOther`：选「其他」时填写的民族名（如 `"回族"`），选汉族时为空串。（后端已按此字段名增加；旧版前端用过的 `jbxx.nation` 已不再提交，读取时仍兼容。）
- `jbxx.phone`：手机号，基本信息页填写（身份证号下面），选填，填了须为 11 位大陆手机号。

### zhpd 证候判断
| 字段 | 类型 | 说明 |
|---|---|---|
| `hasSecondary` | string | 是否有兼证：`是` / `否`，按产品原型由用户选择（原来由前端自动计算） |
| `secondarySyndrome` | string | 兼证，**单选**（按产品原型，原来是多选），不能与主证相同；`hasSecondary` 为「否」时为空串 |
| `secondarySyndromes` | string[] | 保留兼容，现在最多 1 项，与 `secondarySyndrome` 一致 |

### fzjc 辅助检查
| 字段 | 类型 | 说明 |
|---|---|---|
| `cbc_plt_value / cbc_plt_status` | string | **新增**：血常规「血小板」（×10^9/L），与白细胞、红细胞、血红蛋白相同：`_value` 为数值，`_status` 为 已查/未查（血常规整组「未查」时为未查、值为空） |
| `stool_appearance` | string | 便外观性，单选：黏液便、脓血便、黑便、鲜红血便、陶土样便、正常、未查 |
| `stool_wbc_status / stool_rbc_status` | string | 便常规白细胞、红细胞：正常 / 数值 / 未查 |
| `stool_wbc_value / stool_rbc_value` | string | 选「数值」时填写（/ul），否则为空 |
| `cholesterol / triglyceride / ldl / hdl` | string | 胆固醇、甘油三酯、低密度/高密度脂蛋白胆固醇（mmol/L） |
| `apob / apoa` | string | 载脂蛋白B、载脂蛋白A（g/L） |
| `cholesterol_status` 等 6 个 `<血脂key>_status` | string | 该项勾选「未查」为「未查」（值为空），填了值为「已查」，没填为空串 |

- 血常规、尿常规各 `*_status`：该组勾选「未查」时为「未查」，此时 `*_value` 为空；填了值时为「已查」；没填为空串。
- 生化 `alt / ast / bun / cr` 的 `*_status` 改为单选：未查 / 正常 / 异常；只有「异常」时才有 `*_value`（ALT、AST 为 U/L，BUN 为 mmol/L，Cr 为 umol/L）。
- `stool_occult` 便潜血：阴性 / 阳性 / 未查。

`ecg` 增加选项「未查」。

### blsj 不良反应
| 字段 | 类型 | 说明 |
|---|---|---|
| `adverseEventOther` | string | 不良反应勾选「其他」时填写的名称；`adverseEvents` 里仍是「其他」 |

`adverseEvents` 存选项名称（不带百分比）。

### bqpg 病情评估（每个量表都有 `finish / score / result / answers`）
| 量表 | 额外字段 | score / result 规则 |
|---|---|---|
| vas | — | score：VAS 0~10，**0.1 一档**（如 `"7.3"`）；result：0 无痛、0.1~3 轻度、3.1~6.9 中度、7~9.9 重度、10 剧痛。`answers.pain1`~`pain4`（疼痛评估 1~4 题）同样 0~10、0.1 一档 |
| fiqr | `functionScore, impactScore, symptomScore, severity` | 各条目 0~10，**0.1 一档**（answers 里如 `"6.5"`）；总分 0~100，各分项和总分保留 1 位小数；result 为空，`severity` 为轻/中/重度 |
| pcs | `rumination, magnification, helplessness` | 0~52；≥30 为「是」 |
| mfi20 | `generalFatigue, physicalFatigue, reducedActivity, reducedMotivation, mentalFatigue` | 20~100；result 为空 |
| psqi | `components{sleepQuality, sleepLatency, sleepDuration, sleepEfficiency, sleepDisturbance, sleepMedication, daytimeDysfunction}`（数字 0~3） | 0~21；>7 为「是」 |
| had | `anxietyScore, depressionScore, anxietyResult, depressionResult` | score 为焦虑与抑郁之和；任一 ≥8 为「是」 |
| sf12 | — | 未计分，score 和 result 都为空，只存 answers |
| painDetect | — | -1~38；result：阴性 / 不确定 / 阳性 |
| cfq | — | 0~100；result 为空 |

`bqpg` 里还有几点：
- 每个量表新增 `answered`、`total`（数字）：已作答题数 / 应答题数，用于「已填 x/N」进度显示。量表页边填边暂存到草稿：没答完时只有 `finish: false, answered, total, answers`，没有计分字段；答完后 `finish: true` 并带计分。点「保存并返回」或「完成本次资料录入」时随 `part: "bqpg"` 提交，所以后端可能收到 `finish: false` 的半填量表。`bqpg.finish` 仍只在 9 个量表都完成时为 `true`。
- 滑块题（VAS、FIQR、painDETECT 第 3~5 题）只有被拖动/点过才算作答，没作答的在 `answers` 里是空串。
- vas：`answers.painNature`（string[]）新增，肌肉疼痛性质多选：酸痛、胀痛、冷痛、刺痛、钝痛、灼痛、窜痛（选填，不计入进度）。
- fiqr：症状第 10 题的四个细项改为 `fiqr_3_10_1`~`fiqr_3_10_4`（噪音/明亮光线/异味/寒冷，原 `fiqr_3_11`~`fiqr_3_14`），不计分。
- mfi20：`answers.mfi1`~`mfi20` 的值改为 1~5（1 不符合 … 5 完全符合，原为 0~4），计分规则不变。
- psqi：上床/起床时间改为「时」「分」下拉，新增 `bedtimeHour, bedtimeMinute, waketimeHour, waketimeMinute`（不补零的数字字符串）；`bedtime / waketime` 仍保留，由前端合成 "HH:MM"。`hours` 改为 0~24 整数下拉。5j「其它影响睡眠的事情」的说明 `psqi5_10_note` 已按需求删除，不再提交。
- painDetect：第 1 题人体图选区 `painRegions` 选填，不计入进度。

### zlfa 本次治疗方案
| 字段 | 类型 | 说明 |
|---|---|---|
| `hasXiyao / hasZhongchengyao / hasFeiYaowu` | string | 「无/有」。选「无」时对应列表为空 |
| `xiyao[].category` | string | 药物分类：纤维肌痛药物（普瑞巴林、度洛西汀、阿米替林）/ 心理科药物 / 睡眠科药物 / 其他。分类「其他」或心理科、睡眠科里选药品「其他」时，`name` 为手填药品名称、`dose` 为手填用量、`unit` 为 mg。旧分类名（改善纤维肌痛综合征病情药物 / 改善焦虑、抑郁药物 / 助眠药）前端自动映射到新分类，非甾体抗炎类药物、肌松药归入「其他」 |
| `xiyao[].dose / unit / frequency` | string | 剂量、单位（mg；氟哌噻吨美利曲片为「片」）、频次。非甾体抗炎类药物 PDF 只有药名，三者为空串 |
| `xiyaoCategoryAdjust` | `{[药物分类]: {adjust, adjustment, reason}}` | 西药按药物分类各回答一次「是否调整西药」（只含有药品的分类）。同样的值复制到该分类每条记录的 `adjust / adjustment / reason` 上 |
| `xiyaoAdjust` | `{adjust, adjustment, reason}` | 西药各分类的汇总：任一分类「是」即为「是」，全部「否」为「否」；`adjustment / reason` 为各「是」分类的「分类：值」，以「；」分隔 |
| `zhongchengyaoAdjust / feiYaowuAdjust` | `{adjust, adjustment, reason}` | 页面按类别回答一次「是否调整」。同样的值也复制到该类每条记录的 `adjust / adjustment / reason` 上 |
| `zhongchengyao[].spec / route` | string | 规格、给药方式（页面无输入，传空串） |
| `zhongchengyao[].name / dose / unit / frequency` | string | 药物取自 RA 中成药药品库（15 种）。其中通络开痹片、元胡止痛滴丸、金匮肾气丸、大活络丸、舒眠胶囊：`dose` 为 `"1"`~`"5"`，`unit` 为「片/粒」，`frequency` 可选 日1次/日2次/日3次；其余按原规格 |
| `zhongchengyao[].customName` | string | **新增**：口服中成药选「其他」时填写的药物名称；此时 `name` 也是这个名称，用量 1~5 片/粒、频次日1~3次（非「其他」为空串） |
| `feiYaowu[].customName` | string | 非药物疗法选「其他」时填写的名称；此时 `name` 也是这个名称 |
| `zhongyaoYinpian[]` | object | 中药汤剂（key 沿用 zhongyaoYinpian，`name` 固定为「中药汤剂」）。`syndrome` 主要中医证型，`recipe` 方剂名（可多选，多个用「、」连接），`composition` 药物组成（string[]，按证型统一列出，医生勾选），`prescription` 补充药物（分号隔开），`image` 拍照上传的图片 |

## 三、结构体里有、但现在不提交的字段

按需求 PDF 页面已删除，或页面上没有对应输入：

| 字段 | 原因 |
|---|---|
| `jbxx.work.answers.q5Score / q6Score`、`jbxx.work.presenteeism / workImpairment / activityImpairment` | WPAI 第5、6题按 PDF 改为两个选项，没有 0~10 分值，无法计算这三项 |
| `jbxx.bodyComposition.bmi, waist, hip, ratio1, ratio2` | 人体成分页面只填身高、体重、体脂百分比、体脂肪、骨骼肌量、骨骼肌指数（SMI）、腰臀比和上传检验 |
| `jbxx.diseaseHistory[].months / diagnosisDate` | 既往疾病史只填疾病名称和病程（年），不再有月数、诊断时间 |
| `jbxx.concomitantMedication[].dose / unit / frequency / startDate / ongoing / endDate / reason` | 新版 PDF 合并药物只有药物名称 |
| `treatmentHistory.xiyao[].spec / route`、`zhongchengyao[].ongoing / reason` | 新版 PDF 西药没有规格、给药方式；中成药只有开始时间、结束时间 |
| `bsbq.menstrualItems` | 月经情况改为分期（`menstrualStage`）+ 育龄期子问题，不再提交 |
| `fzjc.glucose_value, glucose_status` | 新版 PDF 生化没有血糖 |
| `fzjc.stool_status` | 新版 PDF 便常规各项分别有「未查」，不再有整组状态 |
| `treatmentHistory.*[].medication` 等 | 只有西药同时写 `medication`（等于 `name`）。中药汤剂只有开始日期、是否沿用至今、结束日期、停用原因；非药物疗法没有 `dose / unit`；中成药没有 `ongoing / reason`；各类都没有 `duration`（非药物的 `duration` 是单次时长） |
| `zlfa.*[].instructions`、`zlfa.zhongchengyao[].category` | 页面没有对应输入，西药和中成药传空串 |
| `zlfa.xiyao[].spec / route` | 新版 PDF 西药没有规格、给药方式，不再提交 |
| `zlfa.xiyao[] / zhongchengyao[].duration`、`zlfa.feiYaowu[].dose` | 页面没有对应输入，不传 |

## 四、其他请后端注意

1. **图片**：沿用老前端做法，选图后前端直接 `POST /api/upload/image`（`multipart/form-data`，只有一个字段 `file`，不带鉴权头，靠同域 Cookie），拿到返回的图片 URL 后写进表单数据，随 `case/add` 一起提交：
   - 人体成分 `bodyComposition.reportImages[]`（同时写 `imageUrl`）
   - 辅助检查 `fzjc.labReportImages[] / ecgReportImages[]`（同时写 `lab_report_url / ecg_report_url`）
   - 中药汤剂 `zlfa.zhongyaoYinpian[].image`
   - 电子签字 `jbxx.signature`（手写签名转 PNG 上传，保存基本信息或进入子模块前上传）

   上传返回值兼容 `data` 为字符串，或 `data.url / data.path / data.src / data.fileUrl` 等写法；请后端确认实际返回格式。普通图片上传前压缩为最长边 1600px 的 JPEG，单张不超过 5M。
2. **数值类型**：大部分数值以字符串传，与原结构体一致，例如化验值 `"5.2"`、分数 `"22"`。`smokingYears / drinkingYears / drinkAmount / baijiuAmount / beerAmount / wineAmount` 为数字，没填时为空串；`psqi.components` 里是数字。
3. **answers 内的取值**：answers 里的值是页面选项的 value。有的是数字字符串，比如 CSI 的 `"0"~"4"`；有的是选项文字，比如 SSS 的 `"0（没有）"`。后端以 `score / result` 为准即可。
4. **日期格式**：一律 `yyyy-MM-dd`。时间（PSQI 上床/起床）格式为 `HH:mm`。

## 五、随访记录

流程：患者列表 → 点患者 → 随访记录（`follow-up-list.html?patientId=&name=&cardno=`）→「新增随访记录」→ 资料页（病史病情、证候判断、辅助检查、病情评估、本次治疗方案、不良反应，顶部可改随访日期）→ 各模块保存同样调用 `case/add`，请求里 `patientId` 为该患者 id、`visitType: "随诊"`、第一次无 `id`，后续带返回的 `id`。

- 患者列表接口返回的每个患者需有 `id`（或 `patientId`），前端据此把随访挂到该患者下。
- 随访记录列表：`GET /api/fms/patient/followup/list?pageNo=1&pageSize=100&patientId=&doctorId=&researchType=12`。前端从 `data` / `data.list` / `data.records` 取数组；每条用 `caseId`（或 `id`）作为病例 id，用 `visitDate`（或 `followupDate` / `createTime`）作为日期；有 `visitType` 用后端的，否则日期最早的一条显示为「基线访问」，其余为「随诊」。**请后端确认列表每条的 id 和日期字段名。**
- 打开某条记录：`GET /api/fms/patient/case/detail?patientId=&doctorId=&caseId=&parts=jbxx,bsbq,zhpd,fzjc,bqpg,zlfa,blsj`，返回的 `data` 按提交结构体回填到各页面；之后保存仍调 `case/add`，带 `id = caseId` 即为更新。
- 删除记录：`GET /api/fms/patient/del/followuphistory?id=<caseId>`，`success` 为 false 或 `data` 为 false 视为失败。
- 患者 id 统一用 `patientId`（患者列表、查重结果优先取 `patientId`，没有再取 `id`）。

## 六、模块从属（页面层级）

- 基本信息（`jbxx`）及其子模块：CSI-9（`csi`）、压痛点 TPC（`tpc`）、纤维肌痛症状量表 FS（`fs`，下含 WPI `fs.wpi`、SSS `fs.sss`）、间接成本评估（`work`）、人体成分分析（`bodyComposition`）、TIPI-C（`tipi`）、SFFQ（`sffq`）、本病治疗史（`treatmentHistory`）、既往疾病史（`diseaseHistory`，原名合并疾病）、合并药物（`concomitantMedication`）
- 病史病情（`bsbq`）：无子模块；页内第 1、2 题「周身疼痛发病时间」「是否曾确诊（确诊时间）」写入 `jbxx`
- 证候判断（`zhpd`）、辅助检查（`fzjc`）：无子模块
- 病情评估（`bqpg`）：9 个量表
- 本次治疗方案（`zlfa`）：西药、中药汤剂、中成药、非药物疗法、查看开药汇总
- 不良反应（`blsj`）

## 七、查看 / 编辑已有记录

- 患者列表 → 点患者 → 随访记录列表 → 点某条记录：调 `case/detail` 取整份数据，进入该记录的模块页（基线访问 7 个模块，随诊 6 个），**默认查看**。
- 点某个模块：模块页只读（输入锁定，隐藏保存/添加/删除），底部「返回」「编辑」。点「编辑」只放开当前模块（含其子页面），保存时调 `case/add`，带该记录的 `id`（= caseId），`part` 为该模块，即更新这一条记录；保存后回到模块列表，恢复只读。
- 模块列表底部「查看随诊病历」（基线为「查看病历」）：进入 `case-view.html`，把本条记录各模块的数据汇总成只读病历页。

### bqpg.promis29（PROMIS-29+2，新增，字段按后端样例）

病情评估列表最后一项。结构与其他量表相同：`finish`、`answered`、`total`（31）、`answers`，另有空的 `score`、`result`（本量表无总分及判定）。

`answers` 内：
- 题目：`pf1–pf4`（身体功能）、`anx1–anx4`（焦虑）、`dep1–dep4`（沮丧）、`fat1–fat4`（疲劳）、`sleep1–sleep4`（睡眠困扰）、`soc1–soc4`（社会角色）、`pain1–pain4`（疼痛干扰）、`cog1–cog2`（认知功能）、`painIntensity`（疼痛强度 0–10，滑块，拖动过才算作答）。值为问卷选项上的分值（已按正/反向计分写好）。
  - 2026-10-30 按新原型调整题目/选项文字；睡眠 `sleep3`、`sleep4` 改为「5 根本不 … 1 非常多」（与原来方向相反），`sleep1`、`sleep2` 不变。
- 维度原始分（该维度题目全部作答才有值，否则空串）：`physicalFunction`、`anxiety`、`depression`、`fatigue`、`sleepDisturbance`、`socialRoles`、`painInterference`、`cognitiveFunction`，为对应题目分值之和。

### bsbq.urine（小便，改为多选）

页面改为多选，「正常」与其他选项互斥。字段类型不变，仍是字符串：多项用「、」连接，如 `"黄、夜尿频"`；只选一项时与原来相同（如 `"正常"`）。后端如需改为数组，再通知前端。

### jbxx.diseaseHistory：新增类别「其他」

既往疾病史选择类别列表最后新增「其他」（`category: "qita"`，`categoryLabel: "其他"`），手动输入疾病名称（`name`）和病程（`years`，整数年）。结构与其他类别的记录相同。

### zlfa.zhongchengyao[].instructions（口服中成药用法用量）

本次治疗方案-口服中成药：选药后先选「用法用量」。选「用量同说明书」时 `instructions: "用量同说明书"`，`dose` / `unit` / `frequency` 为空串；选「其他」时 `instructions: "其他"`，并填写 `dose`、`unit`、`frequency`。旧记录没有该字段，有剂量 / 频次的按「其他」显示。

### 病情评估滑块步长

FIQR 各条目、疼痛评估（VAS、pain1–pain4）滑块步长由 0.1 改为 0.5（0、0.5、1 … 10）。字段与取值格式不变。

### zlfa：中药汤剂「有/无」、方剂组成勾选、调整原因「其他」、首次就诊不填是否调整

- `zlfa.hasZhongyaoYinpian`：**新增，需后端在「纤维肌痛-治疗方案」结构中增加该字段**。`"无"` / `"有"` / 空串，含义同 `hasXiyao`、`hasZhongchengyao`。选「无」时 `zhongyaoYinpian` 为空数组。
- `zlfa.zhongyaoYinpian[].composition`：改为医生勾选的药物（默认全选，可取消勾选做加减）；原来固定为方剂的全部药物。字段类型不变（字符串数组）。
- 调整原因 `reason`（`xiyaoAdjust` / `xiyaoCategoryAdjust` / `zhongchengyaoAdjust` / `feiYaowuAdjust` 及各条记录上的 `reason`）：选「其他」并填写时存为 `"其他：填写内容"`；字段不变。
- 首次就诊（基线）页面不显示「是否调整」，`adjust` / `adjustment` / `reason` 为空串；随诊才填写。

### 基本信息：去掉确诊时间、确诊医疗机构级别；本病治疗史简化（2026-11-27）

- `jbxx.diagnosisDate`、`jbxx.hospitalLevel`：页面已去掉，始终提交空串；`jbxx.diagnosed`（是/否）保留。
- `jbxx.treatmentHistory`（本病治疗史），字段不变，只是填写的内容减少：
  - 口服西药 `xiyao[]`：药品只有「普瑞巴林 / 度洛西汀 / 阿米替林」（`name`、`medication` 为这三个名称之一），仍有 `dose`、`unit`、`frequency`、`startDate`、`ongoing`、`endDate`、`reason`，`category` 为该药在目录中的分类。
  - 中药汤剂：只填 `hasZhongyaoTangji`（有/无），`zhongyaoTangji` 为空数组。
  - 非药物疗法 `feiYaowuLiaofa[]`、口服中成药 `zhongchengyao[]`：每条只有 `name`。

### jbxx.diseaseHistory[]：既往疾病史改版（2026-11-28）

页面改为一页填写：风湿性疾病 / 其他系统疾病（下拉选系统）→ 疾病 → 病程（年）→ 是否长期用药干预（肿瘤为是否手术、是否放疗/化疗）。

每条记录：

| 字段 | 类型 | 说明 |
|---|---|---|
| `category` | string | 分类编码：`fengshi` 风湿性疾病、`xinnao` 心脑血管/呼吸系统疾病、`xiaohua` 消化系统疾病、`neifenmi` 内分泌和代谢性疾病、`jingshen` 精神疾病、`miniao` 泌尿与生殖系统、`shenjing` 神经系统疾病、`zhongliu` 肿瘤、`qita` 其他（旧编码 huxi/xunhuan/xinli/shengzhi/shen/guke/tengtong 的老数据仍可读） |
| `categoryLabel` | string | 分类名称 |
| `name` | string | 疾病名称；选「其他」或肿瘤/其他分类时为手动输入的名称（肿瘤为「肿瘤名称/部位」） |
| `years` | integer | 病程（年） |
| `longTermMedication` | string | **新增，需后端在「纤维肌痛-既往疾病史条目」中增加**。是否长期用药干预：`"是"` / `"否"`；肿瘤为空串 |
| `surgery` | string | **新增，需后端增加**。是否手术（仅肿瘤）：`"是"` / `"否"`；其他分类为空串 |
| `radioChemotherapy` | string | **新增，需后端增加**。是否放疗/化疗（仅肿瘤）：`"是"` / `"否"`；其他分类为空串 |

- `jbxx.populationType`（新增，string，必填）：人群分类，新增患者页单选，取值 FM患者 / RA中枢敏化高危患者 / RA中枢敏化确诊患者；只在基线访问的 jbxx 里提交。
