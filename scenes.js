/**
 * 思图佳安全学院 · 会议室大屏视觉锚点渲染引擎 (`v3/scenes.js`)
 *
 * 严格遵循正式授课终稿视觉规范：
 * 1. 画面只承担“大屏视觉锚点”职责：每个信息框仅保留 1 个大标题 + 1 句 ≤14 字短语结论，后排一眼看清。
 * 2. 讲到哪里，画面就变化到哪里：结合归一化时间 p 与当前配音自然段序号 activeParaIdx 精确同步高亮与位移。
 * 3. 第 12–14 节办公室全景隐藏右侧常驻讲师公仔（防双公仔同框），按实测网格坐标精确锁定工位，说明面板独立置于右侧绝不遮挡人物。
 * 4. 全站示例手机号统一为 `138 0000 0000` 或 `138****0000`；第 04 节统一使用“固定换算规则”。
 */

(function () {
  'use strict';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function subP(p, start, end) {
    if (end <= start) return p >= end ? 1 : 0;
    return clamp01((p - start) / (end - start));
  }

  function easeOut(t) {
    var x = clamp01(t);
    return 1 - Math.pow(1 - x, 3);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function dashOffset(len, progress) {
    return Math.round(len * (1 - clamp01(progress)));
  }

  /* 非办公室页通用大画幅舞台（右侧预留 388px 给 40% 画布高的讲师公仔，零遮挡） */
  function stageWrap(svgInner) {
    return (
      '<div style="width:100%;height:100%;padding:20px 388px 20px 36px;">' +
      '<svg viewBox="0 0 1368 556" width="100%" height="100%" style="display:block;overflow:visible;">' +
      svgInner +
      '</svg>' +
      '</div>'
    );
  }

  /* 大屏通用极简锚点卡片（严格：1 个大标题 + 1 句 ≤14 字短语） */
  function anchorCard(x, y, w, h, title, phrase, tone, active, scaleVal) {
    var palette = {
      green: { bg: '#EEF6F1', border: '#2F7A52', title: '#2F7A52', sub: '#233B2F' },
      red: { bg: '#FCF0EE', border: '#C03A2B', title: '#C03A2B', sub: '#233B2F' },
      blue: { bg: '#EEF3FA', border: '#25569A', title: '#25569A', sub: '#233B2F' },
      amber: { bg: '#FFF8EB', border: '#D97706', title: '#B45309', sub: '#233B2F' },
      dark: { bg: '#233B2F', border: '#233B2F', title: '#FFFFFF', sub: '#DCE8FA' },
      neutral: { bg: '#F6F3EC', border: '#DED6C6', title: '#233B2F', sub: '#586B61' },
    };
    var c = palette[tone] || palette.neutral;
    var op = active === false ? '0.38' : '1';
    var sc = scaleVal && scaleVal !== 1 ? scaleVal : 1;
    var cx = x + w / 2;
    var cy = y + h / 2;
    var tf =
      sc !== 1
        ? ' transform="translate(' +
          cx.toFixed(1) +
          ',' +
          cy.toFixed(1) +
          ') scale(' +
          sc.toFixed(3) +
          ') translate(' +
          (-cx).toFixed(1) +
          ',' +
          (-cy).toFixed(1) +
          ')"'
        : '';

    return (
      '<g opacity="' +
      op +
      '"' +
      tf +
      '>' +
      '<rect x="' +
      x +
      '" y="' +
      y +
      '" width="' +
      w +
      '" height="' +
      h +
      '" rx="24" fill="' +
      c.bg +
      '" stroke="' +
      c.border +
      '" stroke-width="' +
      (active ? '4.5' : '3') +
      '"/>' +
      '<text x="' +
      Math.round(x + w / 2) +
      '" y="' +
      Math.round(y + h * 0.44) +
      '" text-anchor="middle" font-size="38" font-weight="800" fill="' +
      c.title +
      '">' +
      esc(title) +
      '</text>' +
      '<text x="' +
      Math.round(x + w / 2) +
      '" y="' +
      Math.round(y + h * 0.76) +
      '" text-anchor="middle" font-size="' +
      (w <= 325 && String(phrase).length >= 11 ? 23 : 28) +
      '" font-weight="700" fill="' +
      c.sub +
      '">' +
      esc(phrase) +
      '</text>' +
      '</g>'
    );
  }

  /* ==================== 01 每一条信息，都值得被保护。 ==================== */
  function renderOpeningStory(seg, p, paraIdx) {
    // 第1-2段（0.00s..22.00s）：日常四环节防线，严格按真实语音自然段切换
    if (paraIdx <= 1) {
      var roles = [
        { t: '产品写需求', s: '禁加无关字段', tone: 'blue' },
        { t: '研发改代码', s: '严查访问权限', tone: 'green' },
        { t: '售后发截图', s: '先去敏感信息', tone: 'amber' },
        { t: '运营导报表', s: '严控患者明细', tone: 'red' },
      ];
      var svg0 =
        '<text x="684" y="72" text-anchor="middle" font-size="36" font-weight="800" fill="#25569A">真正的安全防线，藏在日常四个工作细节里</text>' +
        roles
          .map(function (r, i) {
            var active = paraIdx === 0 || p >= 0.23 + i * 0.06;
            return anchorCard(24 + i * 336, 138, 312, 290, r.t, r.s, paraIdx === 1 ? r.tone : 'blue', active, 1);
          })
          .join('');
      return stageWrap(svg0);
    }

    // 第3段（22.45s..34.65s）：周女士失眠门诊预约记录外流危害
    if (paraIdx === 2) {
      var flowT = easeOut(subP(p, 0.50, 0.66));
      var svg1 =
        '<rect x="24" y="68" width="500" height="420" rx="28" fill="#FAF7F0" stroke="#C03A2B" stroke-width="4.5"/>' +
        '<rect x="24" y="68" width="500" height="88" rx="24" fill="#C03A2B"/>' +
        '<text x="274" y="124" text-anchor="middle" font-size="34" font-weight="800" fill="#FFFFFF">失眠门诊预约记录</text>' +
        '<text x="274" y="230" text-anchor="middle" font-size="40" font-weight="800" fill="#233B2F">周女士</text>' +
        '<text x="274" y="300" text-anchor="middle" font-size="34" font-weight="700" fill="#586B61">138****0000</text>' +
        '<rect x="84" y="346" width="380" height="78" rx="16" fill="#FCF0EE" stroke="#C03A2B" stroke-width="3"/>' +
        '<text x="274" y="396" text-anchor="middle" font-size="32" font-weight="800" fill="#C03A2B">暴露医疗健康状况</text>' +
        '<path d="M524 230 C630 230, 650 156, 760 156" fill="none" stroke="#C03A2B" stroke-width="7" stroke-dasharray="280" stroke-dashoffset="' +
        dashOffset(280, flowT) +
        '"/>' +
        '<path d="M524 320 C630 320, 650 398, 760 398" fill="none" stroke="#C03A2B" stroke-width="7" stroke-dasharray="280" stroke-dashoffset="' +
        dashOffset(280, flowT) +
        '"/>' +
        anchorCard(764, 68, 576, 184, '推销产品骚扰', '私人生活安宁受损', 'red', true, 1) +
        anchorCard(764, 304, 576, 184, '熟人知晓就医', '个人尊严严重困扰', 'red', flowT > 0.4, 1);
      return stageWrap(svg1);
    }

    // 第4段：全生命周期六环节把关
    var links = ['收集', '查看', '使用', '保存', '传递', '删除'];
    var svg2 =
      '<text x="684" y="88" text-anchor="middle" font-size="40" font-weight="800" fill="#2F7A52">不只是防黑客 · 全流程六道环节层层把关</text>' +
      '<line x1="110" y1="268" x2="1258" y2="268" stroke="#2F7A52" stroke-width="8"/>' +
      links
        .map(function (lb, i) {
          var x = 28 + i * 222;
          return (
            '<g>' +
            '<rect x="' +
            x +
            '" y="176" width="196" height="184" rx="24" fill="#EEF6F1" stroke="#2F7A52" stroke-width="4"/>' +
            '<text x="' +
            (x + 98) +
            '" y="256" text-anchor="middle" font-size="42" font-weight="800" fill="#233B2F">' +
            lb +
            '</text>' +
            '<text x="' +
            (x + 98) +
            '" y="318" text-anchor="middle" font-size="24" font-weight="800" fill="#2F7A52">✓ 有人把关</text>' +
            '</g>'
          );
        })
        .join('') +
      '<rect x="334" y="418" width="700" height="86" rx="43" fill="#233B2F"/>' +
      '<text x="684" y="473" text-anchor="middle" font-size="32" font-weight="800" fill="#FFFFFF">每一个经手信息的人，都是安全守门人</text>';
    return stageWrap(svg2);
  }

  /* ==================== 02 保护信息，是每个人的责任（极简大字三级阶梯） ==================== */
  function renderResponsibilityTiers(seg, p, paraIdx) {
    var activeStep = paraIdx === 0 ? 0 : paraIdx === 1 ? 1 : paraIdx === 2 ? 2 : 3;

    var svg =
      /* 左侧：第51、59条事前制度防线 */
      '<rect x="18" y="64" width="308" height="390" rx="24" fill="' +
      (activeStep === 0 || paraIdx >= 4 ? '#EEF6F1' : '#F6F3EC') +
      '" stroke="#2F7A52" stroke-width="4.5"/>' +
      '<text x="172" y="168" text-anchor="middle" font-size="36" font-weight="800" fill="#2F7A52">事前安全防线</text>' +
      '<text x="172" y="244" text-anchor="middle" font-size="28" font-weight="700" fill="#233B2F">建制度 · 分权限</text>' +
      '<text x="172" y="294" text-anchor="middle" font-size="28" font-weight="700" fill="#233B2F">重技术 · 常培训</text>' +
      '<rect x="48" y="346" width="248" height="68" rx="16" fill="#2F7A52"/>' +
      '<text x="172" y="390" text-anchor="middle" font-size="26" font-weight="800" fill="#FFFFFF">提前发现风险</text>' +
      /* 右侧三级阶梯大卡片（每框仅 1 大标题 + 1 句 ≤14 字短语） */
      '<line x1="350" y1="454" x2="1352" y2="454" stroke="#233B2F" stroke-width="5"/>' +
      anchorCard(
        362,
        244,
        308,
        210,
        '一般违法',
        '整改警告·可暂停服务',
        'amber',
        activeStep >= 1,
        activeStep === 1 ? 1.04 : 1
      ) +
      anchorCard(
        694,
        154,
        316,
        300,
        '拒不改正',
        '单位百万以下·个人1-10万',
        'red',
        activeStep >= 1,
        activeStep === 1 ? 1.02 : 1
      ) +
      anchorCard(
        1034,
        58,
        316,
        396,
        '情节严重',
        '五千万或5%以下·可吊照',
        'red',
        activeStep >= 2,
        activeStep === 2 ? 1.04 : 1
      ) +
      /* 底部侵权与预防横条 */
      '<rect x="18" y="478" width="1332" height="66" rx="18" fill="' +
      (paraIdx >= 3 ? '#EEF3FA' : '#F6F3EC') +
      '" stroke="#25569A" stroke-width="3"/>' +
      '<text x="684" y="522" text-anchor="middle" font-size="28" font-weight="800" fill="#25569A">' +
      (paraIdx === 3
        ? '造成损害不能证明无过错须担侵权责任 · 构成违法犯罪依法追责'
        : '关键不在事后天价罚单，而在设计开发与服务时提前守住边界') +
      '</text>';

    return stageWrap(svg);
  }

  /* ==================== 03 哪些信息需要保护？（大字二分法 + 场景关联对比） ==================== */
  function renderInfoSpectrum(seg, p, paraIdx) {
    if (paraIdx <= 2) {
      var sensActive = paraIdx >= 2;
      var svg1 =
        anchorCard(20, 148, 420, 260, '可识别自然人', '匿名化后信息除外', 'dark', true, 1) +
        '<path d="M440 235 C530 235, 550 148, 645 148" fill="none" stroke="#25569A" stroke-width="7"/>' +
        '<path d="M440 315 C530 315, 550 408, 645 408" fill="none" stroke="' +
        (sensActive ? '#C03A2B' : '#DED6C6') +
        '" stroke-width="7"/>' +
        anchorCard(
          650,
          44,
          698,
          208,
          '一般个人信息',
          '姓名 · 联系方式 · 账号',
          'blue',
          true,
          !sensActive ? 1.03 : 0.98
        ) +
        anchorCard(
          650,
          298,
          698,
          214,
          '敏感个人信息',
          '医疗健康·不满14周岁儿童',
          'red',
          sensActive,
          sensActive ? 1.04 : 1
        );
      return stageWrap(svg1);
    }

    // 第4-5段：同一预约时间在结合身份与具体诊疗项目前后的性质变化
    var svg2 =
      '<text x="684" y="70" text-anchor="middle" font-size="36" font-weight="800" fill="#233B2F">判断信息性质，必须结合实际内容与使用场景</text>' +
      anchorCard(28, 128, 616, 360, '单独看预约时间', '周三 15:00（难认出是谁）', 'blue', true, 1) +
      '<text x="684" y="322" text-anchor="middle" font-size="54" font-weight="800" fill="#C03A2B">→</text>' +
      anchorCard(724, 128, 620, 360, '关联身份与诊疗项', '揭示健康情况·按敏感保护', 'red', true, 1.03);
    return stageWrap(svg2);
  }

  /* ==================== 04 删掉姓名，就安全了吗？（组合识别 -> 固定换算规则 -> 去标识化/匿名化） ==================== */
  function renderComboIdent(seg, p, paraIdx) {
    // 第一幕（第1-2段）：四条线索叠加锁定单人
    if (paraIdx <= 1) {
      var clues = ['清溪镇分馆', '周三 15:30', '27岁小学音乐老师', '产后调理'];
      var litCount = paraIdx === 0 ? 3 : 4;
      var dots = [];
      for (var d = 0; d < 12; d++) {
        var col = d % 4;
        var row = Math.floor(d / 4);
        var dx = 885 + col * 105;
        var dy = 185 + row * 92;
        var isTarget = d === 5;
        var activeDot = litCount < 4 ? d < 4 || isTarget : isTarget;
        dots.push(
          '<circle cx="' +
            dx +
            '" cy="' +
            dy +
            '" r="' +
            (isTarget && litCount === 4 ? 34 : 24) +
            '" fill="' +
            (isTarget && litCount === 4 ? '#C03A2B' : activeDot ? '#25569A' : '#E3DDD1') +
            '" opacity="' +
            (activeDot ? '1' : '0.32') +
            '"/>' +
            (isTarget && litCount === 4
              ? '<circle cx="' + dx + '" cy="' + dy + '" r="48" fill="none" stroke="#C03A2B" stroke-width="4.5"/>'
              : '')
        );
      }

      var svg1 =
        '<rect x="28" y="24" width="490" height="66" rx="16" fill="#EFEAE0" stroke="#25569A" stroke-width="3" stroke-dasharray="10 6"/>' +
        '<text x="273" y="68" text-anchor="middle" font-size="28" font-weight="800" fill="#25569A">✂ 已删去患者姓名</text>' +
        clues
          .map(function (c, i) {
            var y = 114 + i * 104;
            return (
              '<g>' +
              '<rect x="28" y="' +
              y +
              '" width="490" height="84" rx="18" fill="#FCF0EE" stroke="#C03A2B" stroke-width="3.5"/>' +
              '<text x="273" y="' +
              (y + 54) +
              '" text-anchor="middle" font-size="33" font-weight="800" fill="#233B2F">' +
              c +
              '</text>' +
              '<line x1="518" y1="' +
              (y + 42) +
              '" x2="775" y2="276" stroke="#C03A2B" stroke-width="4.5" stroke-dasharray="10 8"/>' +
              '</g>'
            );
          })
          .join('') +
        '<rect x="778" y="54" width="566" height="462" rx="28" fill="#FAF7F0" stroke="#C03A2B" stroke-width="4.5"/>' +
        '<text x="1061" y="118" text-anchor="middle" font-size="34" font-weight="800" fill="#233B2F">组合线索锁定本人</text>' +
        dots.join('') +
        '<text x="1061" y="472" text-anchor="middle" font-size="31" font-weight="800" fill="#C03A2B">熟人结合条件仍能认出是谁</text>';
      return stageWrap(svg1);
    }

    // 第二幕（第3段）：138 0000 0000 -> 固定换算规则 -> 比对反推原号
    if (paraIdx === 2) {
      var svg2 =
        '<rect x="24" y="54" width="1320" height="448" rx="28" fill="#FAF7F0" stroke="#C03A2B" stroke-width="4.5"/>' +
        '<text x="684" y="124" text-anchor="middle" font-size="38" font-weight="800" fill="#C03A2B">手机号换成固定代码 ≠ 无法识别</text>' +
        anchorCard(52, 178, 352, 156, '138 0000 0000', '原始手机号码', 'neutral', true, 1) +
        '<path d="M404 256 L584 256" stroke="#25569A" stroke-width="6"/>' +
        '<text x="494" y="236" text-anchor="middle" font-size="23" font-weight="800" fill="#25569A">固定换算规则</text>' +
        anchorCard(584, 178, 336, 156, '9F3A - 77C1', '表面固定代码', 'blue', true, 1) +
        anchorCard(964, 178, 348, 156, '号段逐一比对', '反推出对应号码', 'red', true, 1.03) +
        '<path d="M1138 334 C900 456, 480 456, 228 334" fill="none" stroke="#C03A2B" stroke-width="7" stroke-dasharray="14 8"/>' +
        '<text x="684" y="458" text-anchor="middle" font-size="31" font-weight="800" fill="#C03A2B">固定代码仍可能被比对识别</text>';
      return stageWrap(svg2);
    }

    // 第三幕（第4-6段）：去标识化 vs 匿名化 极简双卡对比
    var anonFocus = paraIdx >= 4;
    var svg3 =
      anchorCard(
        28,
        56,
        1312,
        204,
        '去标识化（仍需依法保护）',
        '结合其他资料仍可能识别本人',
        'red',
        true,
        !anonFocus ? 1.02 : 0.98
      ) +
      anchorCard(
        28,
        298,
        1312,
        204,
        '匿名化（不属于个人信息）',
        '既不能识别个人，也不能复原',
        'green',
        true,
        anonFocus ? 1.03 : 0.98
      );
    return stageWrap(svg3);
  }

  /* ==================== 05 预约真的需要这么多信息？（表单减法 + 三大场景核验） ==================== */
  function renderFormTrim(seg, p, paraIdx) {
    if (paraIdx <= 2) {
      var cutDone = paraIdx >= 1 || p >= 0.25;
      var keep = ['就诊人称呼', '138****0000', '预约时间'];
      var extra = ['工作单位', '家庭详细住址', '居民身份证号', '三年住院病史'];

      var svg1 =
        '<rect x="28" y="28" width="560" height="500" rx="34" fill="#FFFFFF" stroke="#233B2F" stroke-width="6"/>' +
        '<rect x="56" y="54" width="504" height="72" rx="18" fill="#2F7A52"/>' +
        '<text x="308" y="102" text-anchor="middle" font-size="31" font-weight="800" fill="#FFFFFF">普通肩颈推拿预约单</text>' +
        keep
          .map(function (k, i) {
            var y = 152 + i * 98;
            return (
              '<g>' +
              '<rect x="64" y="' +
              y +
              '" width="488" height="78" rx="16" fill="#EEF6F1" stroke="#2F7A52" stroke-width="3"/>' +
              '<text x="96" y="' +
              (y + 50) +
              '" font-size="31" font-weight="800" fill="#233B2F">✓ ' +
              k +
              '</text>' +
              '<text x="524" y="' +
              (y + 50) +
              '" text-anchor="end" font-size="25" font-weight="800" fill="#2F7A52">必要保留</text>' +
              '</g>'
            );
          })
          .join('') +
        '<rect x="648" y="28" width="696" height="500" rx="28" fill="#FCF0EE" stroke="#C03A2B" stroke-width="4" stroke-dasharray="12 8"/>' +
        '<text x="996" y="92" text-anchor="middle" font-size="35" font-weight="800" fill="#C03A2B">超出最小必要 · 不设必填</text>' +
        extra
          .map(function (ex, idx) {
            var y = 128 + idx * 92;
            return (
              '<g opacity="' +
              (cutDone ? '0.88' : '1') +
              '">' +
              '<rect x="688" y="' +
              y +
              '" width="616" height="72" rx="16" fill="#FFFFFF" stroke="#C03A2B" stroke-width="3"/>' +
              '<text x="722" y="' +
              (y + 47) +
              '" font-size="30" font-weight="800" fill="#C03A2B" text-decoration="' +
              (cutDone ? 'line-through' : 'none') +
              '">✂ ' +
              ex +
              '</text>' +
              '<text x="1272" y="' +
              (y + 47) +
              '" text-anchor="end" font-size="25" font-weight="800" fill="#C03A2B">无合理用途移除</text>' +
              '</g>'
            );
          })
          .join('');
      return stageWrap(svg1);
    }

    // 第4-5段：最小必要不是固定黑名单，按真实场景判断
    var svg2 =
      '<text x="684" y="76" text-anchor="middle" font-size="38" font-weight="800" fill="#25569A">最小必要并非固定黑名单 · 依真实场景判断</text>' +
      anchorCard(24, 138, 424, 280, '法定实名核验', '依法可收身份信息', 'blue', true, 1) +
      anchorCard(472, 138, 424, 280, '中药代煎配送', '履约可收收件地址', 'green', true, 1) +
      anchorCard(920, 138, 424, 280, '医生开展诊疗', '看诊可问相关病史', 'amber', true, 1) +
      '<rect x="184" y="454" width="1000" height="74" rx="37" fill="#233B2F"/>' +
      '<text x="684" y="502" text-anchor="middle" font-size="30" font-weight="800" fill="#FFFFFF">新增字段先问：用途 · 合法依据 · 是否必须 · 如何保护</text>';
    return stageWrap(svg2);
  }

  /* ==================== 06 同意，不是万能通行证（极简三幕视觉锚点） ==================== */
  function renderConsentBoundaries(seg, p, paraIdx) {
    if (paraIdx <= 1) {
      var svg1 =
        '<text x="684" y="72" text-anchor="middle" font-size="36" font-weight="800" fill="#233B2F">第13条：合法依据不止同意，但商业合同不等于个人授权</text>' +
        anchorCard(28, 128, 630, 360, '本人履约 / 法定义务', '法定依据无需重复同意', 'green', true, 1.02) +
        anchorCard(710, 128, 630, 360, '企业间商业合同', '不能当随意使用理由', 'red', true, 1.02);
      return stageWrap(svg1);
    }

    if (paraIdx <= 4) {
      var svg2 =
        '<rect x="28" y="42" width="580" height="472" rx="34" fill="#FFFFFF" stroke="#233B2F" stroke-width="6"/>' +
        '<text x="318" y="112" text-anchor="middle" font-size="34" font-weight="800" fill="#25569A">预约授权界面规范</text>' +
        '<rect x="68" y="152" width="500" height="122" rx="18" fill="#FFF8EB" stroke="#D97706" stroke-width="3.5"/>' +
        '<rect x="98" y="192" width="42" height="42" rx="8" fill="#FFFFFF" stroke="#233B2F" stroke-width="4"/>' +
        '<text x="162" y="225" font-size="30" font-weight="800" fill="#233B2F">商业促销授权（不默认勾）</text>' +
        '<rect x="68" y="316" width="500" height="142" rx="22" fill="#2F7A52"/>' +
        '<text x="318" y="378" text-anchor="middle" font-size="33" font-weight="800" fill="#FFFFFF">拒绝促销仍可正常预约</text>' +
        '<text x="318" y="426" text-anchor="middle" font-size="25" font-weight="700" fill="#DCE8FA">知情 · 自愿 · 明确 · 便捷撤回</text>' +
        anchorCard(656, 54, 688, 206, '事先清晰告知', '谁处理·收什么·存多久', 'blue', true, 1) +
        anchorCard(656, 298, 688, 206, '目的变更重取同意', '禁捆绑拒绝核心预约服务', 'green', true, 1);
      return stageWrap(svg2);
    }

    var svg3 =
      anchorCard(28, 88, 632, 380, '医疗健康敏感信息', '充分必要·严格保护', 'red', true, 1.02) +
      anchorCard(708, 88, 632, 380, '不满14周岁儿童', '父母同意 + 专门规则', 'blue', true, 1.02);
    return stageWrap(svg3);
  }

  /* ==================== 07 看不见，不代表拿不到（严格：左=用户看见的页面，右=手机收到的数据） ==================== */
  function renderUiVsPayload(seg, p, paraIdx) {
    var fixed = paraIdx >= 3;

    var svg =
      /* 左：用户看见的手机页面 */
      '<rect x="28" y="36" width="520" height="484" rx="38" fill="#FFFFFF" stroke="#233B2F" stroke-width="6"/>' +
      '<rect x="62" y="72" width="452" height="76" rx="18" fill="#25569A"/>' +
      '<text x="288" y="122" text-anchor="middle" font-size="31" font-weight="800" fill="#FFFFFF">左边：用户看见的页面</text>' +
      '<rect x="62" y="184" width="452" height="284" rx="22" fill="#EEF3FA" stroke="#25569A" stroke-width="3.5"/>' +
      '<text x="288" y="278" text-anchor="middle" font-size="44" font-weight="800" fill="#233B2F">周某某</text>' +
      '<text x="288" y="352" text-anchor="middle" font-size="38" font-weight="800" fill="#25569A">138****0000</text>' +
      '<text x="288" y="424" text-anchor="middle" font-size="26" font-weight="700" fill="#586B61">仅屏幕表面打星号遮挡</text>' +
      /* 中间连接与服务端裁剪门 */
      '<line x1="548" y1="278" x2="684" y2="278" stroke="' +
      (fixed ? '#2F7A52' : '#C03A2B') +
      '" stroke-width="9" stroke-dasharray="14 10"/>' +
      (fixed
        ? '<rect x="586" y="128" width="66" height="300" rx="16" fill="#2F7A52"/>' +
          '<text x="619" y="256" text-anchor="middle" font-size="26" font-weight="800" fill="#FFFFFF">核权</text>' +
          '<text x="619" y="298" text-anchor="middle" font-size="26" font-weight="800" fill="#FFFFFF">裁剪</text>'
        : '') +
      /* 右：手机真正收到的数据 */
      '<rect x="688" y="36" width="656" height="484" rx="30" fill="' +
      (fixed ? '#EEF6F1' : '#FCF0EE') +
      '" stroke="' +
      (fixed ? '#2F7A52' : '#C03A2B') +
      '" stroke-width="5"/>' +
      '<text x="1016" y="114" text-anchor="middle" font-size="35" font-weight="800" fill="' +
      (fixed ? '#2F7A52' : '#C03A2B') +
      '">' +
      (fixed ? '右边：按需裁剪后返回的数据' : '右边：手机真正收到的数据') +
      '</text>' +
      (fixed
        ? '<rect x="738" y="168" width="556" height="210" rx="20" fill="#FFFFFF" stroke="#2F7A52" stroke-width="3.5"/>' +
          '<text x="1016" y="252" text-anchor="middle" font-size="38" font-weight="800" fill="#2F7A52">周某某 · 138****0000</text>' +
          '<text x="1016" y="324" text-anchor="middle" font-size="28" font-weight="700" fill="#233B2F">不向客户端发送多余原文</text>' +
          '<text x="1016" y="452" text-anchor="middle" font-size="30" font-weight="800" fill="#2F7A52">✓ 服务端验权 + 数据最小化</text>'
        : '<rect x="738" y="156" width="556" height="236" rx="20" fill="#FFFFFF" stroke="#C03A2B" stroke-width="3.5"/>' +
          '<text x="1016" y="226" text-anchor="middle" font-size="34" font-weight="800" fill="#C03A2B">完整姓名 · 138 0000 0000</text>' +
          '<text x="1016" y="288" text-anchor="middle" font-size="34" font-weight="800" fill="#C03A2B">完整身份证号 · 病情备注</text>' +
          '<text x="1016" y="352" text-anchor="middle" font-size="26" font-weight="700" fill="#233B2F">接口返回与本地缓存均可读取</text>' +
          '<text x="1016" y="456" text-anchor="middle" font-size="30" font-weight="800" fill="#C03A2B">⚠ 表面打星号并未让原文消失</text>');

    return stageWrap(svg);
  }

  /* ==================== 08 为什么能看到别人的资料？（双医馆隔离与服务端门禁） ==================== */
  function renderClinicAbGate(seg, p, paraIdx) {
    var verified = paraIdx >= 3;
    var items = [
      { t: '改复杂编号', s: '不能代替权限校验' },
      { t: '隐藏导出按钮', s: '后台未拦仍会泄露' },
      { t: '持管理员账号', s: '无权看遍所有医馆' },
    ];

    var svg =
      items
        .map(function (it, i) {
          var y = 44 + i * 164;
          return (
            anchorCard(18, y, 420, 138, it.t, it.s, 'red', true, 1) +
            '<line x1="438" y1="' +
            (y + 69) +
            '" x2="546" y2="' +
            (y + 69) +
            '" stroke="#C03A2B" stroke-width="7" stroke-dasharray="12 8"/>' +
            '<circle cx="554" cy="' +
            (y + 69) +
            '" r="22" fill="#C03A2B"/>' +
            '<text x="554" y="' +
            (y + 78) +
            '" text-anchor="middle" font-size="26" font-weight="800" fill="#FFFFFF">✕</text>'
          );
        })
        .join('') +
      /* 中央服务端真门禁 */
      '<rect x="592" y="36" width="236" height="484" rx="28" fill="#25569A"/>' +
      '<text x="710" y="128" text-anchor="middle" font-size="34" font-weight="800" fill="#FFFFFF">服务端门禁</text>' +
      '<rect x="618" y="176" width="184" height="72" rx="14" fill="' +
      (verified ? '#2F7A52' : '#1B4278') +
      '"/>' +
      '<text x="710" y="222" text-anchor="middle" font-size="26" font-weight="800" fill="#FFFFFF">核访问身份</text>' +
      '<rect x="618" y="268" width="184" height="72" rx="14" fill="' +
      (verified ? '#2F7A52' : '#1B4278') +
      '"/>' +
      '<text x="710" y="314" text-anchor="middle" font-size="26" font-weight="800" fill="#FFFFFF">核所属机构</text>' +
      '<rect x="618" y="360" width="184" height="72" rx="14" fill="' +
      (verified ? '#2F7A52' : '#1B4278') +
      '"/>' +
      '<text x="710" y="406" text-anchor="middle" font-size="26" font-weight="800" fill="#FFFFFF">核记录归属</text>' +
      '<line x1="828" y1="154" x2="892" y2="154" stroke="#2F7A52" stroke-width="9"/>' +
      anchorCard(896, 44, 452, 214, '杏林春医馆', '本馆授权按职责访问', 'green', true, verified ? 1.03 : 1) +
      anchorCard(896, 302, 452, 214, '仁和堂（独立机构）', '跨馆未授权一律阻断', 'red', true, 1);

    return stageWrap(svg);
  }

  /* ==================== 09 数据应该怎样保护？（重点重做：横向 5 枚大号图标卡片逐项放大高亮） ==================== */
  function renderFiveProtections(seg, p, paraIdx, cueText) {
    var items = [
      { title: '权限控制', sub: '解决谁能看', icon: 'shield' },
      { title: '展示遮挡', sub: '减少屏幕暴露', icon: 'mask' },
      { title: '去标识化', sub: '降低直接识别', icon: 'split' },
      { title: '加密存储', sub: '无密钥难读懂', icon: 'lock' },
      { title: '匿名化', sub: '不可识别复原', icon: 'spark' },
    ];

    function drawIcon(kind, cx, cy, col) {
      if (kind === 'shield') {
        return (
          '<path d="M' +
          cx +
          ' ' +
          (cy - 38) +
          ' L' +
          (cx + 34) +
          ' ' +
          (cy - 22) +
          ' V' +
          (cy + 8) +
          ' C' +
          (cx + 34) +
          ' ' +
          (cy + 28) +
          ' ' +
          cx +
          ' ' +
          (cy + 42) +
          ' ' +
          cx +
          ' ' +
          (cy + 42) +
          ' C' +
          cx +
          ' ' +
          (cy + 42) +
          ' ' +
          (cx - 34) +
          ' ' +
          (cy + 28) +
          ' ' +
          (cx - 34) +
          ' ' +
          (cy + 8) +
          ' V' +
          (cy - 22) +
          ' Z" fill="none" stroke="' +
          col +
          '" stroke-width="5"/>'
        );
      }
      if (kind === 'mask') {
        return (
          '<rect x="' +
          (cx - 40) +
          '" y="' +
          (cy - 22) +
          '" width="80" height="44" rx="22" fill="none" stroke="' +
          col +
          '" stroke-width="5"/>' +
          '<text x="' +
          cx +
          '" y="' +
          (cy + 10) +
          '" text-anchor="middle" font-size="32" font-weight="800" fill="' +
          col +
          '">***</text>'
        );
      }
      if (kind === 'split') {
        return (
          '<rect x="' +
          (cx - 38) +
          '" y="' +
          (cy - 26) +
          '" width="32" height="52" rx="8" fill="none" stroke="' +
          col +
          '" stroke-width="5"/>' +
          '<rect x="' +
          (cx + 6) +
          '" y="' +
          (cy - 26) +
          '" width="32" height="52" rx="8" fill="none" stroke="' +
          col +
          '" stroke-width="5" stroke-dasharray="8 5"/>'
        );
      }
      if (kind === 'lock') {
        return (
          '<rect x="' +
          (cx - 30) +
          '" y="' +
          (cy - 6) +
          '" width="60" height="44" rx="10" fill="none" stroke="' +
          col +
          '" stroke-width="5"/>' +
          '<path d="M' +
          (cx - 18) +
          ' ' +
          (cy - 6) +
          ' V' +
          (cy - 20) +
          ' A18 18 0 0 1 ' +
          (cx + 18) +
          ' ' +
          (cy - 20) +
          ' V' +
          (cy - 6) +
          '" fill="none" stroke="' +
          col +
          '" stroke-width="5"/>'
        );
      }
      return (
        '<circle cx="' +
        (cx - 16) +
        '" cy="' +
        (cy - 10) +
        '" r="12" fill="' +
        col +
        '"/>' +
        '<circle cx="' +
        (cx + 18) +
        '" cy="' +
        (cy - 10) +
        '" r="12" fill="' +
        col +
        '"/>' +
        '<circle cx="' +
        cx +
        '" cy="' +
        (cy + 18) +
        '" r="12" fill="' +
        col +
        '"/>'
      );
    }

    // 前半段（第1-3段）：横向 5 枚大号图标卡片，严格按当前口播分句精确放大高亮对应项
    if (paraIdx <= 2) {
      var cTxt = String(cueText || '');
      var focusIdx = -1;
      if (paraIdx === 1) {
        if (cTxt.indexOf('权限控制') >= 0) {
          focusIdx = 0;
        } else if (cTxt.indexOf('展示遮挡') >= 0) {
          focusIdx = 1;
        } else if (cTxt.indexOf('去标识化') >= 0) {
          focusIdx = 2;
        } else if (cTxt.indexOf('加密') >= 0) {
          focusIdx = 3;
        } else if (cTxt.indexOf('匿名化') >= 0) {
          focusIdx = 4;
        } else {
          focusIdx = Math.min(4, Math.floor(subP(p, 0.05, 0.34) * 5));
        }
      } else if (paraIdx === 2) {
        focusIdx = -2;
      }

      var svg1 =
        items
          .map(function (it, idx) {
            var x = 18 + idx * 270;
            var y = 86;
            var w = 252;
            var h = 384;
            var isFocused = focusIdx < 0 ? true : focusIdx === idx;
            var isAnon = idx === 4;
            var col = isAnon ? '#2F7A52' : '#25569A';
            var bg = isFocused ? (isAnon ? '#EEF6F1' : '#EEF3FA') : '#F6F3EC';
            var sc = focusIdx === idx ? 1.07 : 1;
            var op = focusIdx >= 0 && !isFocused ? '0.40' : '1';
            var cx = x + w / 2;
            var cy = y + h / 2;

            return (
              '<g opacity="' +
              op +
              '" transform="translate(' +
              cx +
              ',' +
              cy +
              ') scale(' +
              sc +
              ') translate(' +
              -cx +
              ',' +
              -cy +
              ')">' +
              '<rect x="' +
              x +
              '" y="' +
              y +
              '" width="' +
              w +
              '" height="' +
              h +
              '" rx="28" fill="' +
              bg +
              '" stroke="' +
              (isFocused ? col : '#DED6C6') +
              '" stroke-width="' +
              (focusIdx === idx ? '5.5' : '3.5') +
              '"/>' +
              '<circle cx="' +
              cx +
              '" cy="' +
              (y + 116) +
              '" r="62" fill="#FFFFFF" stroke="' +
              col +
              '" stroke-width="3"/>' +
              drawIcon(it.icon, cx, y + 116, col) +
              '<text x="' +
              cx +
              '" y="' +
              (y + 252) +
              '" text-anchor="middle" font-size="36" font-weight="800" fill="#233B2F">' +
              it.title +
              '</text>' +
              '<text x="' +
              cx +
              '" y="' +
              (y + 314) +
              '" text-anchor="middle" font-size="25" font-weight="700" fill="' +
              col +
              '">' +
              it.sub +
              '</text>' +
              '</g>'
            );
          })
          .join('');
      return stageWrap(svg1);
    }

    // 后半段（第4-7段）：保存期限、主动删除与停止其他处理大字对比
    var stopMode = paraIdx >= 5;
    var svg2 =
      '<text x="684" y="74" text-anchor="middle" font-size="38" font-weight="800" fill="#233B2F">保存期限以实现目的所必需为限（第19、47条）</text>' +
      anchorCard(
        28,
        134,
        632,
        356,
        '达到法定删除条件',
        '目的实现或撤回主动删',
        'green',
        true,
        !stopMode ? 1.03 : 0.98
      ) +
      anchorCard(
        708,
        134,
        632,
        356,
        '法定期未满或难删',
        '仅存储保护·停其他处理',
        'blue',
        true,
        stopMode ? 1.03 : 0.98
      );
    return stageWrap(svg2);
  }

  /* ==================== 10 数据交给别人，责任还在吗？（极简双路分叉） ==================== */
  function renderEntrustVsProvide(seg, p, paraIdx) {
    var provideFocus = paraIdx >= 3;
    var svg =
      anchorCard(18, 152, 370, 252, '谁定目的方式', '按实际角色判责任', 'dark', true, 1) +
      '<path d="M388 238 C465 238, 475 142, 556 142" fill="none" stroke="#25569A" stroke-width="7"/>' +
      '<path d="M388 318 C465 318, 475 414, 556 414" fill="none" stroke="' +
      (provideFocus ? '#C03A2B' : '#DED6C6') +
      '" stroke-width="7"/>' +
      anchorCard(
        560,
        36,
        784,
        212,
        '委托处理（技术服务）',
        '按约处理·不得擅自转委托',
        'blue',
        true,
        !provideFocus ? 1.02 : 0.98
      ) +
      anchorCard(
        560,
        308,
        784,
        212,
        '向其他处理者提供',
        '核实用途·依法履行义务',
        'red',
        provideFocus || paraIdx >= 2,
        provideFocus ? 1.03 : 1
      );
    return stageWrap(svg);
  }

  /* ==================== 11 一份资料的失控之旅（三路外溢 -> 外发前必查三件事） ==================== */
  function renderRunawayJourney(seg, p, paraIdx) {
    if (paraIdx <= 1) {
      var svg1 =
        anchorCard(18, 158, 340, 240, '排班患者资料', '原本仅限内部排班', 'green', true, 1) +
        '<path d="M358 230 L512 108" stroke="#C03A2B" stroke-width="6" stroke-dasharray="12 8"/>' +
        '<path d="M358 278 L512 278" stroke="#C03A2B" stroke-width="6" stroke-dasharray="12 8"/>' +
        '<path d="M358 326 L512 448" stroke="#C03A2B" stroke-width="6" stroke-dasharray="12 8"/>' +
        anchorCard(518, 28, 824, 150, '完整截图发微信群', '复制转发风险失控', 'red', true, 1) +
        anchorCard(518, 204, 824, 150, '交给外部AI工具润色', '真实隐私脱离受控', 'red', true, 1) +
        anchorCard(518, 380, 824, 150, '导出名单给推广团队', '擅自超出原有目的', 'red', true, 1);
      return stageWrap(svg1);
    }

    var svg2 =
      '<text x="684" y="72" text-anchor="middle" font-size="38" font-weight="800" fill="#25569A">发送或导出前，先核实三件事</text>' +
      anchorCard(24, 126, 424, 276, '01 核接收权限', '代运营不自动获权', 'blue', true, 1) +
      anchorCard(472, 126, 424, 276, '02 核必需字段', '宣传教程用虚构数据', 'green', true, 1) +
      anchorCard(920, 126, 424, 276, '03 核合法依据', '外发与出境先交评审', 'amber', true, 1) +
      '<rect x="154" y="446" width="1060" height="76" rx="38" fill="#233B2F"/>' +
      '<text x="684" y="495" text-anchor="middle" font-size="30" font-weight="800" fill="#FFFFFF">严禁把真实患者信息、敏感日志或生产截图喂给未授权外部AI</text>';
    return stageWrap(svg2);
  }

  /* ==================== 12–14 办公室岗位聚焦（10x10 实测网格精确坐标 + 零双公仔 + 右侧独立不挡人面板） ==================== */
  var OFFICE_ROLE_MAP = {
    'seg-12': [
      // 0: 产品 -> 右下角戴眼镜男
      {
        role: '产品岗位',
        posDesc: '右下角工位',
        box: { x: 63.0, y: 65.5, w: 24.5, h: 30.0 },
        risk: '未明用途设病史必填',
        action: '审字段必要·做事前评估',
      },
      // 1: 设计 -> 左下角女生
      {
        role: '设计岗位',
        posDesc: '左下角工位',
        box: { x: 8.5, y: 65.5, w: 24.0, h: 30.0 },
        risk: '真截图带入设计工具',
        action: '全用虚构账号与数据',
      },
      // 2: 前端 -> 左上角前端1 / 前端2
      {
        role: '前端岗位',
        posDesc: '左上角 前端1 · 前端2',
        box: { x: 7.2, y: 10.0, w: 27.0, h: 29.5 },
        risk: '默认勾选或缓存留原文',
        action: '分开授权·严查返回缓存',
      },
      // 3: 后端 -> 右上角后端1 / 后端2
      {
        role: '后端岗位',
        posDesc: '右上角 后端1 · 后端2',
        box: { x: 66.2, y: 10.0, w: 28.0, h: 29.5 },
        risk: '漏归属校验或日志留敏',
        action: '服务端验权·双向测拦截',
      },
    ],
    'seg-13': [
      {
        role: '运营一 · 数据分析',
        posDesc: '中排右侧工位 1',
        box: { x: 57.5, y: 39.8, w: 13.8, h: 26.2 },
        risk: '个人电脑存完整明细',
        action: '用汇总数据·合并小样本',
      },
      {
        role: '运营二 · 视频内容',
        posDesc: '中排右侧工位 2',
        box: { x: 71.5, y: 39.8, w: 13.5, h: 26.2 },
        risk: '真账号录屏弹窗漏隐私',
        action: '用虚构号·发布前五检',
      },
      {
        role: '运营三 · 增长触达',
        posDesc: '中排最右工位 3',
        box: { x: 85.2, y: 39.8, w: 13.8, h: 26.2 },
        risk: '预约提醒混发商业促销',
        action: '确认依据·提供便捷拒绝',
      },
    ],
    'seg-14': [
      {
        role: '销售岗位',
        posDesc: '中排左一工位',
        box: { x: 2.8, y: 39.8, w: 17.2, h: 26.2 },
        risk: '客户催促直导名单外推',
        action: '核权限用途·走审批流程',
      },
      {
        role: '售后岗位 · 故障排查',
        posDesc: '中排左二工位',
        box: { x: 20.8, y: 39.8, w: 16.5, h: 26.2 },
        risk: '含隐私截图直转研发群',
        action: '报错号复现·走受控工单',
      },
      {
        role: '售后岗位 · 行权响应',
        posDesc: '中排左二工位',
        box: { x: 20.8, y: 39.8, w: 16.5, h: 26.2 },
        risk: '未核身份直交自称家属',
        action: '验身份与代理·按责办理',
      },
    ],
  };

  function updateOfficeFocusInPlace(containerEl, seg, p, paraIdx) {
    var list = OFFICE_ROLE_MAP[seg.id] || OFFICE_ROLE_MAP['seg-12'];
    var idx = Math.max(0, Math.min(list.length - 1, typeof paraIdx === 'number' ? paraIdx : 0));
    var cur = list[idx];
    var b = cur.box;

    // 左侧 1016×572 为精确 16:9 完整无裁切课堂全景，右侧 724×572 为独立大字岗位卡（零遮挡任何工位人物！）
    var root = containerEl.querySelector('.office-split-stage');
    if (!root || root.getAttribute('data-seg-id') !== seg.id) {
      containerEl.innerHTML =
        '<div class="office-split-stage" data-seg-id="' +
        esc(seg.id) +
        '" style="width:100%;height:100%;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;gap:22px;background:#F6F3EC;">' +
        '<div style="position:relative;width:1016px;height:572px;border-radius:22px;overflow:hidden;border:3px solid #DED6C6;flex:0 0 auto;background:#EFE8DA;">' +
        '<img src="./assets/classroom-scene.webp" alt="思图佳课堂岗位全景" style="width:100%;height:100%;object-fit:fill;display:block;" draggable="false"/>' +
        '<svg class="office-mask-svg" viewBox="0 0 1016 572" width="1016" height="572" style="position:absolute;inset:0;pointer-events:none;"></svg>' +
        '</div>' +
        '<div class="office-side-card" style="flex:1 1 auto;height:572px;display:flex;flex-direction:column;justify-content:center;gap:22px;padding:10px 8px;"></div>' +
        '</div>';
    }

    var rx = Math.round((b.x / 100) * 1016);
    var ry = Math.round((b.y / 100) * 572);
    var rw = Math.round((b.w / 100) * 1016);
    var rh = Math.round((b.h / 100) * 572);

    var svgOverlay = containerEl.querySelector('.office-mask-svg');
    var sideCard = containerEl.querySelector('.office-side-card');
    var stopSig = seg.id + ':' + idx;
    if (sideCard.getAttribute('data-stop-sig') === stopSig) {
      return;
    }
    sideCard.setAttribute('data-stop-sig', stopSig);

    // 聚光遮罩挖空当前工位 + 醒目蓝色高亮框，不遮挡角色与黄色铭牌分毫
    var maskId = 'spot-' + seg.id + '-' + idx;
    svgOverlay.innerHTML =
      '<defs>' +
      '<mask id="' +
      maskId +
      '">' +
      '<rect x="0" y="0" width="1016" height="572" fill="white"/>' +
      '<rect x="' +
      rx +
      '" y="' +
      ry +
      '" width="' +
      rw +
      '" height="' +
      rh +
      '" rx="20" fill="black"/>' +
      '</mask>' +
      '</defs>' +
      '<rect x="0" y="0" width="1016" height="572" fill="rgba(20,32,26,0.42)" mask="url(#' +
      maskId +
      ')"/>' +
      '<rect x="' +
      rx +
      '" y="' +
      ry +
      '" width="' +
      rw +
      '" height="' +
      rh +
      '" rx="20" fill="none" stroke="#25569A" stroke-width="5"/>' +
      '<rect x="' +
      (rx - 3) +
      '" y="' +
      (ry - 3) +
      '" width="' +
      (rw + 6) +
      '" height="' +
      (rh + 6) +
      '" rx="22" fill="none" stroke="#FFFFFF" stroke-width="2.5" opacity="0.85"/>';

    sideCard.innerHTML =
      '<div style="background:#FFFFFF;border:3px solid #25569A;border-radius:24px;padding:24px 28px;">' +
      '<div style="font-size:22px;font-weight:800;color:#25569A;margin-bottom:6px;">岗位聚焦 · ' +
      esc(cur.posDesc) +
      '</div>' +
      '<div style="font-size:44px;font-weight:800;color:#233B2F;line-height:1.2;">' +
      esc(cur.role) +
      '</div>' +
      '</div>' +
      '<div style="background:#FCF0EE;border:3.5px solid #C03A2B;border-radius:24px;padding:24px 28px;">' +
      '<div style="font-size:32px;font-weight:800;color:#C03A2B;margin-bottom:8px;">警惕风险</div>' +
      '<div style="font-size:30px;font-weight:700;color:#233B2F;">' +
      esc(cur.risk) +
      '</div>' +
      '</div>' +
      '<div style="background:#EEF6F1;border:3.5px solid #2F7A52;border-radius:24px;padding:24px 28px;">' +
      '<div style="font-size:32px;font-weight:800;color:#2F7A52;margin-bottom:8px;">工作要求</div>' +
      '<div style="font-size:30px;font-weight:700;color:#233B2F;">✓ ' +
      esc(cur.action) +
      '</div>' +
      '</div>';
  }

  /* ==================== 15 信息发错了，怎么办？（重点重做：超清晰 2×2 四步大卡片） ==================== */
  function renderIncidentResponse(seg, p, paraIdx) {
    // 对应终稿自然段：0=引子，1=01立即止损，2=02立即上报，3=03必要留证，4+=04依法处置
    var activeIdx = paraIdx <= 1 ? 0 : paraIdx === 2 ? 1 : paraIdx === 3 ? 2 : 3;

    var steps = [
      { no: '01 立即止损', act: '通知停传删除·关闭共享权限', tone: 'red', x: 20, y: 36 },
      { no: '02 立即上报', act: '同步报告负责人·不隐瞒拖延', tone: 'blue', x: 700, y: 36 },
      { no: '03 必要留证', act: '记录经过范围·禁二次转原表', tone: 'amber', x: 20, y: 298 },
      { no: '04 依法处置', act: '组织评估补救·依法履行通知', tone: 'green', x: 700, y: 298 },
    ];

    var svg = steps
      .map(function (st, i) {
        var reached = paraIdx === 0 ? true : i <= activeIdx;
        var focused = paraIdx > 0 && i === activeIdx;
        return anchorCard(st.x, st.y, 648, 224, st.no, st.act, st.tone, reached, focused ? 1.03 : 1);
      })
      .join('');

    return stageWrap(svg);
  }

  /* ==================== 16 三不一报告（重点重做：苹果发布会级收尾大金句屏） ==================== */
  function renderClosingPledge(seg, p, paraIdx) {
    var rules = ['不该收的不收', '不该看的不看', '不该发的不发', '发生问题立即报告'];
    var showHeroStamp = paraIdx >= 4 || p >= 0.84;

    return (
      '<div style="width:100%;height:100%;background:linear-gradient(135deg,#FAF8F3 0%,#F1ECE1 100%);padding:34px 64px 34px 520px;display:flex;flex-direction:column;justify-content:center;">' +
      '<div style="display:flex;flex-direction:column;gap:24px;">' +
      rules
        .map(function (line, idx) {
          var lit = paraIdx >= idx || showHeroStamp;
          var current = !showHeroStamp && paraIdx === idx;
          return (
            '<div style="display:flex;align-items:center;gap:24px;opacity:' +
            (lit ? '1' : '0.24') +
            ';transform:translateX(' +
            (current ? '10px' : '0px') +
            ');transition:all 0.3s ease;">' +
            '<span style="width:18px;height:18px;border-radius:999px;background:' +
            (lit ? '#2F7A52' : '#C5BCAE') +
            ';flex:0 0 auto;"></span>' +
            '<span style="font-size:50px;font-weight:800;line-height:1.18;color:' +
            (current ? '#2F7A52' : '#233B2F') +
            ';">' +
            esc(line) +
            '</span>' +
            '</div>'
          );
        })
        .join('') +
      '</div>' +
      '<div style="margin-top:34px;padding-top:22px;border-top:3px solid #DED6C6;display:flex;align-items:baseline;justify-content:space-between;opacity:' +
      (showHeroStamp ? '1' : '0.18') +
      ';transition:opacity 0.4s ease;">' +
      '<span style="font-size:58px;font-weight:900;letter-spacing:0.02em;color:#233B2F;">三不一报告</span>' +
      '<span style="font-size:28px;font-weight:800;color:#2F7A52;">每一条信息，都值得被保护。</span>' +
      '</div>' +
      '</div>'
    );
  }

  window.SceneRendererV3 = {
    render: function (containerEl, seg, currentTimeSec, durationSec, activeParaIdx, activeCueText) {
      var p = durationSec > 0 ? clamp01(currentTimeSec / durationSec) : 0;
      var pIdx = typeof activeParaIdx === 'number' ? activeParaIdx : 0;
      var cText = String(activeCueText || '');

      if (seg.sceneType === 'office_focus') {
        var officeSig = seg.id + ':office:' + pIdx;
        if (containerEl.getAttribute('data-render-sig') === officeSig) {
          return;
        }
        containerEl.setAttribute('data-render-sig', officeSig);
        updateOfficeFocusInPlace(containerEl, seg, p, pIdx);
        return;
      }

      var keyBucket = Math.floor(p * 200);
      var renderSig = seg.id + ':' + pIdx + ':' + keyBucket + ':' + (seg.sceneType === 'five_protections' ? cText : '');
      if (containerEl.getAttribute('data-render-sig') === renderSig) {
        return;
      }
      containerEl.setAttribute('data-render-sig', renderSig);

      var html = '';
      switch (seg.sceneType) {
        case 'opening_story':
          html = renderOpeningStory(seg, p, pIdx);
          break;
        case 'responsibility_tiers':
          html = renderResponsibilityTiers(seg, p, pIdx);
          break;
        case 'info_spectrum':
          html = renderInfoSpectrum(seg, p, pIdx);
          break;
        case 'combo_ident':
          html = renderComboIdent(seg, p, pIdx);
          break;
        case 'form_trim':
          html = renderFormTrim(seg, p, pIdx);
          break;
        case 'consent_boundaries':
          html = renderConsentBoundaries(seg, p, pIdx);
          break;
        case 'ui_vs_payload':
          html = renderUiVsPayload(seg, p, pIdx);
          break;
        case 'clinic_ab_gate':
          html = renderClinicAbGate(seg, p, pIdx);
          break;
        case 'five_protections':
          html = renderFiveProtections(seg, p, pIdx, cText);
          break;
        case 'entrust_vs_provide':
          html = renderEntrustVsProvide(seg, p, pIdx);
          break;
        case 'runaway_journey':
          html = renderRunawayJourney(seg, p, pIdx);
          break;
        case 'incident_response':
          html = renderIncidentResponse(seg, p, pIdx);
          break;
        case 'closing_pledge':
          html = renderClosingPledge(seg, p, pIdx);
          break;
        default:
          html = renderOpeningStory(seg, p, pIdx);
      }
      containerEl.innerHTML = html;
    },
  };
})();
