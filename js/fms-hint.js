// 问卷提示语：字号调大；「过去1周 / 过去一个月 / 近1个月 / 过去24小时」等时间提示词加粗并换颜色标注。
// 用法：问卷页在 </body> 前引入 <script src="../js/fms-hint.js"></script>，无需其他改动。
//   提示语：.intro / .subintro / .instruction / .help（各问卷的「说明」「在过去7天里」等）
//   时间词：页面正文里的都会标注（含题干），选项文字（单选 / 复选框的 label）和输入框不处理。
(function () {
  var css = '.intro,.subintro,.instruction,.help{font-size:15px!important;line-height:1.75!important;color:#4b5563!important}' +
    '.time-hint{font-weight:700;color:#e8590c}';
  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  // 过去 / 最近 / 近 + 数量 + 时间单位，如：过去1周、过去一个月、近1个月、过去7天、过去24小时、最近一周、过去12个月、过去一年
  var NUM = '(?:\\d+|[一二两三四五六七八九十]+|半)';
  var RE = new RegExp('(?:过去|最近|近)(?:的)?\\s*' + NUM + '\\s*(?:个)?\\s*(?:周|星期|天|日|月|年|小时)', 'g');
  var SKIP = /^(SCRIPT|STYLE|TEXTAREA|SELECT|OPTION|INPUT|BUTTON)$/;

  function isOptionLabel(el) {
    var label = el.closest && el.closest('label');
    return !!(label && label.querySelector('input[type="radio"],input[type="checkbox"]'));
  }

  function mark(root) {
    if (!root) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentElement;
        if (!p || SKIP.test(p.tagName) || p.closest('.time-hint') || isOptionLabel(p)) return NodeFilter.FILTER_REJECT;
        RE.lastIndex = 0;
        return RE.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (n) {
      var text = n.nodeValue, frag = document.createDocumentFragment(), last = 0, m;
      RE.lastIndex = 0;
      while ((m = RE.exec(text))) {
        if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        var s = document.createElement('strong');
        s.className = 'time-hint';
        s.textContent = m[0];
        frag.appendChild(s);
        last = m.index + m[0].length;
      }
      if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
      n.parentNode.replaceChild(frag, n);
    });
  }

  function run() {
    var root = document.querySelector('main') || document.body;
    mark(root);
    // 部分问卷的题目由脚本渲染：内容变化后再标注一次
    var timer = 0;
    new MutationObserver(function () { clearTimeout(timer); timer = setTimeout(function () { mark(root); }, 50); })
      .observe(root, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
