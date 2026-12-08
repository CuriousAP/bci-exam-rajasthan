/* ============ Interactive learning widgets ============ */
(function () {
  'use strict';
  const S = (en, hi) => `<span class="inline-lang"><span class="l-en">${en}</span><span class="l-hi">${hi}</span></span>`;
  const shell = (el, title, body) => { el.innerHTML = `<div class="widget-h">${title}</div><div class="widget-b">${body}</div>`; return el.querySelector('.widget-b'); };
  const q = (r, s) => r.querySelector(s);
  const wait = ms => new Promise(r => setTimeout(r, ms));

  const W = {};

  // ---------- Number system converter ----------
  W.converter = el => {
    const b = shell(el, S('Try it: Number System Converter', 'अभ्यास करें: संख्या पद्धति परिवर्तक'), `
      <div class="w-row"><input class="w-input" id="cv" value="156" style="flex:1;min-width:140px" aria-label="number">
      <select class="w-select" id="cb"><option value="10">Decimal (10)</option><option value="2">Binary (2)</option><option value="8">Octal (8)</option><option value="16">Hexadecimal (16)</option></select></div>
      <div class="w-msg" id="cm"></div>
      <div class="conv-out" id="co"></div>
      <div class="conv-steps" id="cs"></div>`);
    const run = () => {
      const v = q(b, '#cv').value.trim().toUpperCase(), base = +q(b, '#cb').value;
      const valid = { 2: /^[01]+$/, 8: /^[0-7]+$/, 10: /^\d+$/, 16: /^[0-9A-F]+$/ }[base];
      const m = q(b, '#cm');
      if (!valid.test(v)) { m.className = 'w-msg err'; m.innerHTML = S('Invalid digit for this base.', 'इस आधार के लिए अमान्य अंक।'); q(b, '#co').innerHTML = ''; q(b, '#cs').textContent = ''; return; }
      const n = parseInt(v, base);
      if (n > 1e15) { m.className = 'w-msg err'; m.textContent = 'Too large'; return; }
      m.className = 'w-msg'; m.innerHTML = '';
      const bin = n.toString(2);
      q(b, '#co').innerHTML = [['Binary (2)', bin.replace(/\B(?=(\d{4})+(?!\d))/g, ' ')], ['Octal (8)', n.toString(8)], ['Decimal (10)', n.toString(10)], ['Hexadecimal (16)', n.toString(16).toUpperCase()]]
        .map(([k, x]) => `<div><small>${k}</small><code>${x}</code></div>`).join('') +
        `<div><small>1's complement (8/16-bit)</small><code>${(bin.length <= 8 ? bin.padStart(8, '0') : bin.padStart(16, '0')).replace(/[01]/g, c => c === '0' ? '1' : '0')}</code></div>`;
      // steps
      let st = '';
      if (base === 10) {
        st = `Decimal → Binary (repeated ÷2, read remainders bottom→top)\n`;
        let x = n; if (x === 0) st += '0';
        while (x > 0) { st += `${String(x).padStart(8)} ÷ 2 = ${String(Math.floor(x / 2)).padEnd(8)} remainder ${x % 2}\n`; x = Math.floor(x / 2); }
        st += `\nResult: (${n})₁₀ = (${bin})₂`;
      } else {
        st = `Base ${base} → Decimal (positional weights)\n`;
        const digits = v.split('');
        st += digits.map((d, i) => `${d}×${base}^${digits.length - 1 - i}`).join(' + ') + '\n= ' +
          digits.map((d, i) => parseInt(d, 16) * Math.pow(base, digits.length - 1 - i)).join(' + ') + `\n= (${n})₁₀`;
        if (base === 2) st += `\n\nShortcut: group 3 bits → octal (${n.toString(8)}), 4 bits → hex (${n.toString(16).toUpperCase()})`;
      }
      q(b, '#cs').textContent = st;
    };
    q(b, '#cv').addEventListener('input', run); q(b, '#cb').addEventListener('change', run); run();
  };

  // ---------- Stack ----------
  W.stack = el => {
    const MAX = 6; let s = [];
    const b = shell(el, S('Try it: Stack (LIFO) — size 6', 'अभ्यास करें: स्टैक (LIFO) — आकार 6'), `
      <div class="w-row"><input class="w-input" id="sv" placeholder="value" style="width:110px" value="10">
      <button class="btn sm primary" id="push">PUSH</button><button class="btn sm" id="pop">POP</button><button class="btn sm" id="peek">PEEK</button><button class="btn sm" id="clr">${S('Reset', 'रीसेट')}</button></div>
      <div class="w-msg" id="sm">${S('TOP = -1 (empty stack)', 'TOP = -1 (खाली स्टैक)')}</div>
      <div class="stk" id="stk"></div>`);
    const draw = () => { q(b, '#stk').innerHTML = s.map((v, i) => `<div class="${i === s.length - 1 ? 'top' : ''}">${v}</div>`).join(''); };
    const msg = (h, c) => { const m = q(b, '#sm'); m.className = 'w-msg ' + (c || ''); m.innerHTML = h; };
    q(b, '#push').onclick = () => {
      if (s.length >= MAX) return msg(S('STACK OVERFLOW! (TOP = MAX−1)', 'स्टैक ओवरफ्लो! (TOP = MAX−1)'), 'err');
      const v = q(b, '#sv').value.trim() || String(Math.floor(Math.random() * 90 + 10));
      s.push(v); draw(); msg(`PUSH(${v}) → TOP = ${s.length - 1}`, 'okm');
      q(b, '#sv').value = String(Math.floor(Math.random() * 90 + 10));
    };
    q(b, '#pop').onclick = () => {
      if (!s.length) return msg(S('STACK UNDERFLOW! (TOP = −1)', 'स्टैक अंडरफ्लो! (TOP = −1)'), 'err');
      const v = s.pop(); draw(); msg(`POP() → ${v} · TOP = ${s.length - 1}`);
    };
    q(b, '#peek').onclick = () => msg(s.length ? `PEEK() → ${s[s.length - 1]}` : S('Stack is empty', 'स्टैक खाली है'), s.length ? '' : 'err');
    q(b, '#clr').onclick = () => { s = []; draw(); msg('TOP = -1'); };
    draw();
  };

  // ---------- Circular queue ----------
  W.queue = el => {
    const N = 6; let a = Array(N).fill(null), f = -1, r = -1;
    const b = shell(el, S('Try it: Circular Queue (FIFO) — size 6', 'अभ्यास करें: वृत्ताकार क्यू (FIFO) — आकार 6'), `
      <div class="w-row"><input class="w-input" id="qv" style="width:110px" value="5">
      <button class="btn sm primary" id="enq">ENQUEUE</button><button class="btn sm" id="deq">DEQUEUE</button><button class="btn sm" id="qr">${S('Reset', 'रीसेट')}</button></div>
      <div class="w-msg" id="qm">FRONT = -1, REAR = -1</div>
      <div class="q-cells" id="qc"></div>
      <p class="muted" style="font-size:13px;margin:22px 0 0">REAR = (REAR + 1) % N · ${S('Full when', 'पूर्ण जब')} (REAR + 1) % N == FRONT · ${S('Empty when', 'खाली जब')} FRONT == −1</p>`);
    const draw = () => {
      q(b, '#qc').innerHTML = a.map((v, i) => `<div class="cell ${v != null ? 'full' : ''}">${v != null ? v : ''}
        <span class="ptr">${i === f ? '<span class="ptr f">F</span>' : ''}${i === f && i === r ? ' ' : ''}${i === r ? '<span class="ptr r">R</span>' : ''}</span><span class="idx">[${i}]</span></div>`).join('');
    };
    const msg = (h, c) => { const m = q(b, '#qm'); m.className = 'w-msg ' + (c || ''); m.innerHTML = h + ` · FRONT = ${f}, REAR = ${r}`; };
    q(b, '#enq').onclick = () => {
      if ((r + 1) % N === f) return msg(S('QUEUE FULL (overflow)', 'क्यू पूर्ण (ओवरफ्लो)'), 'err');
      const v = q(b, '#qv').value.trim() || '•';
      if (f === -1) f = 0; r = (r + 1) % N; a[r] = v; draw(); msg(`ENQUEUE(${v})`, 'okm');
      q(b, '#qv').value = String(Math.floor(Math.random() * 90 + 10));
    };
    q(b, '#deq').onclick = () => {
      if (f === -1) return msg(S('QUEUE EMPTY (underflow)', 'क्यू खाली (अंडरफ्लो)'), 'err');
      const v = a[f]; a[f] = null;
      if (f === r) { f = -1; r = -1; } else f = (f + 1) % N;
      draw(); msg(`DEQUEUE() → ${v}`);
    };
    q(b, '#qr').onclick = () => { a = Array(N).fill(null); f = r = -1; draw(); msg('Reset'); };
    draw();
  };

  // ---------- Sorting visualizer ----------
  W.sort = el => {
    const b = shell(el, S('Try it: Sorting Visualizer', 'अभ्यास करें: सॉर्टिंग विज़ुअलाइज़र'), `
      <div class="w-row"><select class="w-select" id="alg"><option value="bubble">Bubble Sort</option><option value="selection">Selection Sort</option><option value="insertion">Insertion Sort</option></select>
      <button class="btn sm primary" id="go">▶ ${S('Run', 'चलाएँ')}</button><button class="btn sm" id="nw">🎲 ${S('New array', 'नया ऐरे')}</button>
      <select class="w-select" id="spd"><option value="500">Slow</option><option value="220" selected>Normal</option><option value="60">Fast</option></select></div>
      <div class="sort-bars" id="bars"></div>
      <div class="w-msg" id="sm" style="margin-top:10px"></div>
      <p class="muted" style="font-size:13px;margin:4px 0 0">🟨 ${S('compare', 'तुलना')} · 🟥 ${S('swap', 'अदला-बदली')} · 🟩 ${S('sorted', 'क्रमबद्ध')}</p>`);
    let arr = [], running = false;
    const gen = () => { arr = Array.from({ length: 10 }, () => Math.floor(Math.random() * 90) + 10); draw(); q(b, '#sm').textContent = arr.join(', '); };
    const draw = (cmp = [], swp = [], done = []) => {
      q(b, '#bars').innerHTML = arr.map((v, i) => `<div class="${done.includes(i) ? 'done' : swp.includes(i) ? 'swp' : cmp.includes(i) ? 'cmp' : ''}" style="height:${v}%">${v}</div>`).join('');
    };
    const sp = () => +q(b, '#spd').value;
    async function run() {
      if (running) return; running = true; q(b, '#go').disabled = true;
      const n = arr.length, alg = q(b, '#alg').value; let comps = 0, swaps = 0, done = [];
      const info = (pass) => q(b, '#sm').innerHTML = `${pass ? 'Pass ' + pass + ' · ' : ''}${S('Comparisons', 'तुलनाएँ')}: ${comps} · ${S('Swaps', 'अदला-बदली')}: ${swaps} · [${arr.join(', ')}]`;
      if (alg === 'bubble') {
        for (let i = 0; i < n - 1; i++) {
          let sw = false;
          for (let j = 0; j < n - 1 - i; j++) {
            comps++; draw([j, j + 1], [], done); info(i + 1); await wait(sp());
            if (arr[j] > arr[j + 1]) { [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]]; swaps++; sw = true; draw([], [j, j + 1], done); await wait(sp()); }
          }
          done.push(n - 1 - i);
          if (!sw) break;
        }
      } else if (alg === 'selection') {
        for (let i = 0; i < n - 1; i++) {
          let m = i;
          for (let j = i + 1; j < n; j++) { comps++; draw([m, j], [], done); info(i + 1); await wait(sp()); if (arr[j] < arr[m]) m = j; }
          if (m !== i) { [arr[i], arr[m]] = [arr[m], arr[i]]; swaps++; draw([], [i, m], done); await wait(sp()); }
          done.push(i);
        }
      } else {
        for (let i = 1; i < n; i++) {
          let j = i;
          while (j > 0) {
            comps++; draw([j - 1, j], [], []); info(i); await wait(sp());
            if (arr[j - 1] > arr[j]) { [arr[j - 1], arr[j]] = [arr[j], arr[j - 1]]; swaps++; draw([], [j - 1, j], []); await wait(sp()); j--; } else break;
          }
        }
      }
      draw([], [], arr.map((_, i) => i)); info(0);
      running = false; q(b, '#go').disabled = false;
    }
    q(b, '#go').onclick = run; q(b, '#nw').onclick = () => { if (!running) gen(); };
    gen();
  };

  // ---------- Binary search ----------
  W.bsearch = el => {
    const arr = [3, 8, 12, 17, 21, 25, 30, 34, 41, 47, 52, 58, 63, 70, 77];
    const b = shell(el, S('Try it: Binary Search (sorted array)', 'अभ्यास करें: बाइनरी सर्च (क्रमबद्ध ऐरे)'), `
      <div class="w-row"><input class="w-input" id="bt" type="number" value="47" style="width:110px"><button class="btn sm primary" id="bs">🔎 ${S('Search step-by-step', 'चरणबद्ध खोजें')}</button></div>
      <div class="bs-arr" id="ba"></div><div class="w-msg" id="bm" style="margin-top:14px"></div>
      <p class="muted" style="font-size:13px;margin:4px 0 0">mid = ⌊(low + high) / 2⌋ · ${S('Worst case', 'सबसे खराब स्थिति')} O(log₂ n) → ${S('at most 4 comparisons for 15 elements', '15 तत्वों हेतु अधिकतम 4 तुलनाएँ')}</p>`);
    const draw = (lo, hi, mid, found) => {
      q(b, '#ba').innerHTML = arr.map((v, i) => `<div class="${i < lo || i > hi ? 'out' : ''} ${i === mid ? (found ? 'found' : 'mid') : ''}">${v}<small>${i}</small>
        ${i === lo && i === hi ? '<span class="tag">L,H</span>' : i === lo ? '<span class="tag">L</span>' : i === hi ? '<span class="tag">H</span>' : ''}</div>`).join('');
    };
    let busy = false;
    q(b, '#bs').onclick = async () => {
      if (busy) return; busy = true;
      const t = +q(b, '#bt').value; let lo = 0, hi = arr.length - 1, step = 0; const m = q(b, '#bm'); m.className = 'w-msg';
      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2); step++;
        draw(lo, hi, mid, arr[mid] === t);
        if (arr[mid] === t) { m.className = 'w-msg okm'; m.innerHTML = `Step ${step}: a[${mid}] = ${arr[mid]} = ${t} → ${S('FOUND at index', 'इंडेक्स पर मिला')} ${mid} (${step} ${S('comparisons', 'तुलनाएँ')})`; busy = false; return; }
        m.innerHTML = `Step ${step}: low=${lo}, high=${hi}, mid=${mid}, a[mid]=${arr[mid]} ${arr[mid] < t ? '< ' + t + ' → low = mid+1' : '> ' + t + ' → high = mid−1'}`;
        await wait(1100);
        if (arr[mid] < t) lo = mid + 1; else hi = mid - 1;
      }
      draw(lo, hi, -1); m.className = 'w-msg err'; m.innerHTML = `${S('NOT FOUND after', 'नहीं मिला,')} ${step} ${S('comparisons (low > high)', 'तुलनाओं के बाद (low > high)')}`; busy = false;
    };
    draw(0, arr.length - 1, -1);
  };

  // ---------- BST ----------
  W.bst = el => {
    let root = null;
    const b = shell(el, S('Try it: Binary Search Tree', 'अभ्यास करें: बाइनरी सर्च ट्री'), `
      <div class="w-row"><input class="w-input" id="tv" type="number" value="50" style="width:100px"><button class="btn sm primary" id="ti">${S('Insert', 'जोड़ें')}</button>
      <button class="btn sm" id="tr">🎲 ${S('Random tree', 'यादृच्छिक ट्री')}</button><button class="btn sm" id="tc">${S('Clear', 'साफ़')}</button></div>
      <svg class="bst-svg" id="tsvg" viewBox="0 0 720 300" preserveAspectRatio="xMidYMid meet"></svg>
      <div class="w-row" style="margin-top:10px"><button class="btn sm" data-o="pre">Preorder (NLR)</button><button class="btn sm" data-o="in">Inorder (LNR)</button><button class="btn sm" data-o="post">Postorder (LRN)</button><button class="btn sm" data-o="level">Level order</button></div>
      <div class="trav-out" id="to">${S('Insert values, then choose a traversal. Inorder of a BST is always sorted!', 'मान जोड़ें, फिर ट्रैवर्सल चुनें। BST का Inorder हमेशा क्रमबद्ध होता है!')}</div>`);
    const ins = v => { const n = { v, l: null, r: null }; if (!root) { root = n; return true; } let c = root; for (;;) { if (v === c.v) return false; const k = v < c.v ? 'l' : 'r'; if (!c[k]) { c[k] = n; return true; } c = c[k]; } };
    const height = n => n ? 1 + Math.max(height(n.l), height(n.r)) : 0;
    let hiSet = new Set();
    const draw = () => {
      const svg = q(b, '#tsvg'); let lines = '', nodes = '';
      const h = height(root); const dy = h > 1 ? Math.min(60, 250 / (h - 1)) : 0;
      const walk = (n, x, y, gap, px, py) => {
        if (!n) return;
        if (px != null) lines += `<line x1="${px}" y1="${py}" x2="${x}" y2="${y}"/>`;
        nodes += `<circle cx="${x}" cy="${y}" r="17" class="${hiSet.has(n) ? 'hi' : ''}"/><text x="${x}" y="${y}">${n.v}</text>`;
        walk(n.l, x - gap, y + dy, gap / 2, x, y); walk(n.r, x + gap, y + dy, gap / 2, x, y);
      };
      walk(root, 360, 25, 170);
      svg.innerHTML = lines + nodes || `<text x="360" y="150">empty</text>`;
    };
    const add = () => { const v = parseInt(q(b, '#tv').value, 10); if (isNaN(v)) return; if (!ins(v)) q(b, '#to').innerHTML = S('Duplicate value — BST keys are unique.', 'डुप्लिकेट मान — BST कुंजियाँ अद्वितीय होती हैं।'); hiSet = new Set(); draw(); q(b, '#tv').value = Math.floor(Math.random() * 99) + 1; };
    q(b, '#ti').onclick = add; q(b, '#tv').addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
    q(b, '#tr').onclick = () => { root = null; [50, 30, 70, 20, 40, 60, 80, 35, 65].forEach(ins); draw(); };
    q(b, '#tc').onclick = () => { root = null; draw(); q(b, '#to').textContent = '—'; };
    b.querySelectorAll('[data-o]').forEach(btn => btn.onclick = async () => {
      const out = [], seq = [];
      const pre = n => { if (!n) return; seq.push(n); pre(n.l); pre(n.r); };
      const ino = n => { if (!n) return; ino(n.l); seq.push(n); ino(n.r); };
      const post = n => { if (!n) return; post(n.l); post(n.r); seq.push(n); };
      const o = btn.dataset.o;
      if (o === 'pre') pre(root); else if (o === 'in') ino(root); else if (o === 'post') post(root);
      else if (root) { const Q = [root]; while (Q.length) { const n = Q.shift(); seq.push(n); n.l && Q.push(n.l); n.r && Q.push(n.r); } }
      hiSet = new Set();
      for (const n of seq) { hiSet.add(n); out.push(n.v); draw(); q(b, '#to').textContent = btn.textContent + ': ' + out.join(' → '); await wait(450); }
    });
    q(b, '#tr').click();
  };

  // ---------- OSI / TCP-IP ----------
  W.osi = el => {
    const L = [
      { n: 7, en: 'Application', hi: 'अनुप्रयोग', c: '#e11d48', pdu: 'Data', f: ['Network services to user applications', 'उपयोगकर्ता अनुप्रयोगों को नेटवर्क सेवाएँ'], p: 'HTTP, HTTPS, FTP, SMTP, POP3, IMAP, DNS, DHCP, Telnet, SSH, SNMP', d: 'Gateway, Firewall (L7)', t: 0 },
      { n: 6, en: 'Presentation', hi: 'प्रस्तुति', c: '#ea580c', pdu: 'Data', f: ['Translation, encryption/decryption, compression', 'अनुवाद, एन्क्रिप्शन/डिक्रिप्शन, संपीड़न'], p: 'SSL/TLS, JPEG, GIF, MPEG, ASCII, EBCDIC', d: '—', t: 0 },
      { n: 5, en: 'Session', hi: 'सत्र', c: '#d97706', pdu: 'Data', f: ['Establish, manage & terminate sessions; dialog control, synchronization (checkpoints)', 'सत्र स्थापित, प्रबंधित व समाप्त करना; संवाद नियंत्रण, सिंक्रोनाइज़ेशन'], p: 'NetBIOS, RPC, PPTP, SQL session', d: '—', t: 0 },
      { n: 4, en: 'Transport', hi: 'परिवहन', c: '#059669', pdu: 'Segment (TCP) / Datagram (UDP)', f: ['End-to-end delivery, port addressing, segmentation, flow & error control', 'एंड-टू-एंड डिलीवरी, पोर्ट एड्रेसिंग, सेगमेंटेशन, प्रवाह व त्रुटि नियंत्रण'], p: 'TCP, UDP, SCTP', d: 'Firewall (L4), Load balancer', t: 1 },
      { n: 3, en: 'Network', hi: 'नेटवर्क', c: '#0284c7', pdu: 'Packet', f: ['Logical (IP) addressing & routing between networks', 'तार्किक (IP) एड्रेसिंग व नेटवर्कों के बीच रूटिंग'], p: 'IPv4, IPv6, ICMP, IGMP, ARP*, RIP, OSPF, BGP', d: 'Router, L3 Switch', t: 2 },
      { n: 2, en: 'Data Link', hi: 'डेटा लिंक', c: '#4f46e5', pdu: 'Frame', f: ['Physical (MAC) addressing, framing, error detection (CRC), access control', 'भौतिक (MAC) एड्रेसिंग, फ्रेमिंग, त्रुटि पहचान (CRC), एक्सेस नियंत्रण'], p: 'Ethernet, PPP, HDLC, Wi-Fi MAC, Sub-layers: LLC + MAC', d: 'Switch, Bridge, NIC', t: 3 },
      { n: 1, en: 'Physical', hi: 'भौतिक', c: '#7c3aed', pdu: 'Bits', f: ['Transmission of raw bits over the medium; voltages, cables, connectors', 'माध्यम पर कच्चे बिट्स का संचरण; वोल्टेज, केबल, कनेक्टर'], p: 'RS-232, DSL, USB (physical), 10BASE-T, Fibre', d: 'Hub, Repeater, Cable, Modem', t: 3 }
    ];
    const TCP = [['Application', 3, '#e11d48'], ['Transport', 1, '#059669'], ['Internet', 1, '#0284c7'], ['Network Access / Link', 2, '#4f46e5']];
    const b = shell(el, S('Explore: OSI vs TCP/IP layers (click a layer)', 'देखें: OSI बनाम TCP/IP परतें (परत पर क्लिक करें)'), `
      <div class="osi-wrap"><div class="osi-col"><h5>OSI (7)</h5>${L.map((l, i) => `<div class="osi-layer" data-i="${i}" style="background:${l.c}"><span>${l.n}. ${S(l.en, l.hi)}</span><small style="opacity:.85;font-weight:500">${l.pdu.split(' ')[0]}</small></div>`).join('')}</div>
      <div class="osi-col"><h5>TCP/IP (4)</h5>${TCP.map(t => `<div class="tcp-layer" style="background:${t[2]};height:${t[1] * 40 + (t[1] - 1) * 4}px">${t[0]}</div>`).join('')}</div>
      <div class="osi-detail" id="od"></div></div>
      <div class="box trick" style="margin-bottom:0"><b>Mnemonic:</b> ${S('7→1 “All People Seem To Need Data Processing” · 1→7 “Please Do Not Throw Sausage Pizza Away”', '7→1 “All People Seem To Need Data Processing” · 1→7 “Please Do Not Throw Sausage Pizza Away”')}</div>`);
    const show = i => {
      const l = L[i];
      b.querySelectorAll('.osi-layer').forEach(x => x.classList.toggle('on', +x.dataset.i === i));
      q(b, '#od').innerHTML = `<h4 style="color:${l.c}">Layer ${l.n}: ${S(l.en, l.hi)}</h4><dl>
        <dt>${S('Function', 'कार्य')}</dt><dd>${S(l.f[0], l.f[1])}</dd>
        <dt>PDU</dt><dd>${l.pdu}</dd><dt>${S('Protocols', 'प्रोटोकॉल')}</dt><dd>${l.p}</dd><dt>${S('Devices', 'उपकरण')}</dt><dd>${l.d}</dd>
        <dt>TCP/IP</dt><dd>${TCP[l.t][0]} layer</dd></dl>`;
    };
    b.querySelectorAll('.osi-layer').forEach(x => x.onclick = () => show(+x.dataset.i));
    show(3);
  };

  // ---------- Logic gates ----------
  W.logic = el => {
    const G = {
      AND: [(a, b) => a & b, 'Y = A · B'], OR: [(a, b) => a | b, 'Y = A + B'], NOT: [a => 1 - a, "Y = A'"],
      NAND: [(a, b) => 1 - (a & b), "Y = (A · B)'"], NOR: [(a, b) => 1 - (a | b), "Y = (A + B)'"],
      XOR: [(a, b) => a ^ b, 'Y = A ⊕ B'], XNOR: [(a, b) => 1 - (a ^ b), "Y = (A ⊕ B)'"]
    };
    let g = 'AND', A = 0, B = 0;
    const b = shell(el, S('Try it: Logic Gates & Truth Tables', 'अभ्यास करें: लॉजिक गेट व सत्य सारणी'), `
      <div class="w-row">${Object.keys(G).map(k => `<button class="btn sm" data-g="${k}">${k}</button>`).join('')}</div>
      <div class="logic-wrap"><div>
        <div class="w-row"><b>A</b><button class="toggle" id="la">0</button><span id="bwrap"><b style="margin-left:14px">B</b> <button class="toggle" id="lb">0</button></span></div>
        <div class="w-row"><b style="font-size:18px" id="expr"></b></div>
        <div class="w-row"><span>${S('Output', 'आउटपुट')} Y:</span><div class="lamp" id="lamp">0</div></div>
        <p class="muted" style="font-size:13px">${S('NAND and NOR are universal gates — any circuit can be built from them alone.', 'NAND व NOR सार्वभौमिक (universal) गेट हैं — केवल इनसे कोई भी परिपथ बनाया जा सकता है।')}</p>
      </div><div id="ttw"></div></div>`);
    const draw = () => {
      const [fn, ex] = G[g], unary = g === 'NOT';
      b.querySelectorAll('[data-g]').forEach(x => x.classList.toggle('primary', x.dataset.g === g));
      q(b, '#bwrap').style.display = unary ? 'none' : '';
      q(b, '#la').textContent = A; q(b, '#la').className = 'toggle ' + (A ? 'on1' : '');
      q(b, '#lb').textContent = B; q(b, '#lb').className = 'toggle ' + (B ? 'on1' : '');
      const y = unary ? fn(A) : fn(A, B);
      q(b, '#lamp').textContent = y; q(b, '#lamp').className = 'lamp ' + (y ? 'lit' : '');
      q(b, '#expr').textContent = g + ':  ' + ex;
      const rows = unary ? [[0], [1]] : [[0, 0], [0, 1], [1, 0], [1, 1]];
      q(b, '#ttw').innerHTML = `<table class="tt"><tr>${unary ? '<th>A</th>' : '<th>A</th><th>B</th>'}<th>Y</th></tr>${rows.map(r => `<tr class="${r[0] === A && (unary || r[1] === B) ? 'cur' : ''}">${r.map(x => `<td>${x}</td>`).join('')}<td>${unary ? fn(r[0]) : fn(r[0], r[1])}</td></tr>`).join('')}</table>`;
    };
    b.querySelectorAll('[data-g]').forEach(x => x.onclick = () => { g = x.dataset.g; draw(); });
    q(b, '#la').onclick = () => { A = 1 - A; draw(); }; q(b, '#lb').onclick = () => { B = 1 - B; draw(); };
    draw();
  };

  // ---------- CPU scheduling engine ----------
  // procs: [{id, at, bt, pr}] · alg: FCFS | SJF | SRTF | PNP | PP | RR · priority: lower number = higher priority
  // Ties: earlier arrival first, then lower process number. RR: processes arriving at the same instant
  // a quantum expires join the ready queue BEFORE the preempted process.
  function schedule(procs, alg, q) {
    const n = procs.length, rem = procs.map(p => p.bt), ct = Array(n).fill(null), first = Array(n).fill(null), gantt = [];
    const push = (i, s, e) => { if (e <= s) return; const l = gantt[gantt.length - 1]; if (l && l.i === i && l.e === s) l.e = e; else gantt.push({ i, s, e }); };
    let t = 0, done = 0;
    if (alg === 'RR') {
      q = Math.max(1, q || 2);
      const order = procs.map((p, i) => i).sort((a, b) => procs[a].at - procs[b].at || a - b);
      const queue = []; let k = 0;
      const admit = time => { while (k < n && procs[order[k]].at <= time) queue.push(order[k++]); };
      admit(t);
      while (done < n) {
        if (!queue.length) { const nt = procs[order[k]].at; push(null, t, nt); t = nt; admit(t); continue; }
        const i = queue.shift(); if (first[i] == null) first[i] = t;
        const run = Math.min(q, rem[i]); push(i, t, t + run); t += run; rem[i] -= run;
        admit(t);
        if (rem[i] > 0) queue.push(i); else { ct[i] = t; done++; }
      }
    } else {
      const pre = alg === 'SRTF' || alg === 'PP';
      const key = i => alg === 'FCFS' ? [procs[i].at, i] : (alg === 'SJF' || alg === 'SRTF') ? [rem[i], procs[i].at, i] : [procs[i].pr, procs[i].at, i];
      const less = (a, b) => { for (let j = 0; j < a.length; j++) if (a[j] !== b[j]) return a[j] < b[j]; return false; };
      let guard = 0;
      while (done < n && guard++ < 10000) {
        const ready = procs.map((p, i) => i).filter(i => rem[i] > 0 && procs[i].at <= t);
        if (!ready.length) { const nt = Math.min(...procs.map((p, i) => rem[i] > 0 ? p.at : Infinity)); push(null, t, nt); t = nt; continue; }
        const i = ready.reduce((a, b) => less(key(b), key(a)) ? b : a);
        if (first[i] == null) first[i] = t;
        let run = rem[i];
        if (pre) { const na = Math.min(...procs.map(p => p.at > t ? p.at : Infinity)); run = Math.min(run, na - t); }
        push(i, t, t + run); t += run; rem[i] -= run;
        if (!rem[i]) { ct[i] = t; done++; }
      }
    }
    const rows = procs.map((p, i) => ({ id: p.id, at: p.at, bt: p.bt, pr: p.pr, ct: ct[i], tat: ct[i] - p.at, wt: ct[i] - p.at - p.bt, rt: first[i] - p.at }));
    const avg = k => Math.round(rows.reduce((s, r) => s + r[k], 0) / n * 100) / 100;
    return { gantt, rows, avg: { tat: avg('tat'), wt: avg('wt'), rt: avg('rt') }, cs: gantt.filter(g => g.i != null).length - 1 };
  }

  const PCOL = ['var(--a1)', 'var(--a2)', 'var(--a3)', 'var(--a4)', 'var(--a5)', '#0284c7', '#65a30d', '#c026d3'];
  const ALGS = {
    FCFS: ['FCFS (First Come First Served)', 'non-preemptive'], SJF: ['SJF (Shortest Job First)', 'non-preemptive'],
    SRTF: ['SRTF (Shortest Remaining Time First)', 'preemptive'], PNP: ['Priority (Non-preemptive)', 'non-preemptive'],
    PP: ['Priority (Preemptive)', 'preemptive'], RR: ['Round Robin (RR)', 'preemptive']
  };
  W.sched = el => {
    let P = [[0, 4, 2], [1, 3, 1], [2, 1, 4], [3, 5, 3], [4, 2, 5]];
    const b = shell(el, S('Try it: CPU Scheduling Simulator (Gantt chart + CT/TAT/WT)', 'अभ्यास करें: CPU शेड्यूलिंग सिम्युलेटर (गैंट चार्ट + CT/TAT/WT)'), `
      <div class="w-row"><select class="w-select" id="alg">${Object.entries(ALGS).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select>
        <label id="qw" style="display:none;align-items:center;gap:6px">${S('Quantum', 'क्वांटम')} q = <input class="w-input" id="qv" type="number" min="1" value="2" style="width:70px"></label>
        <button class="btn sm" id="cmp">📊 ${S('Compare all', 'सभी की तुलना')}</button></div>
      <div style="overflow-x:auto"><table class="tt sch-in"><thead><tr><th>${S('Process', 'प्रोसेस')}</th><th>${S('Arrival (AT)', 'आगमन (AT)')}</th><th>${S('Burst (BT)', 'बर्स्ट (BT)')}</th><th>${S('Priority', 'प्राथमिकता')}</th><th></th></tr></thead><tbody id="pin"></tbody></table></div>
      <div class="w-row" style="margin-top:8px"><button class="btn sm" id="add">＋ ${S('Add process', 'प्रोसेस जोड़ें')}</button>
        <button class="btn sm" id="ex1">${S('Example: all arrive at 0', 'उदाहरण: सभी 0 पर')}</button><button class="btn sm" id="ex2">${S('Example: topic set', 'उदाहरण: पाठ वाला सेट')}</button>
        <button class="btn sm" id="rnd">🎲 ${S('Random', 'यादृच्छिक')}</button></div>
      <p class="muted" style="font-size:12.5px;margin:0 0 10px">${S('Priority: smaller number = higher priority. Ties → earlier arrival, then lower process number.', 'प्राथमिकता: छोटी संख्या = उच्च प्राथमिकता। बराबरी पर → पहले आगमन, फिर छोटा प्रोसेस क्रमांक।')}</p>
      <div id="out"></div>`);
    const alg = q(b, '#alg'), qv = q(b, '#qv');
    const drawInputs = () => {
      q(b, '#pin').innerHTML = P.map((r, i) => `<tr><td><b style="color:${PCOL[i % PCOL.length]}">P${i + 1}</b></td>${r.map((v, j) => `<td><input class="w-input" type="number" min="${j === 1 ? 1 : 0}" value="${v}" data-r="${i}" data-c="${j}" style="width:70px;height:32px"></td>`).join('')}<td>${P.length > 1 ? `<button class="btn sm" data-del="${i}" title="remove">✕</button>` : ''}</td></tr>`).join('');
      b.querySelectorAll('#pin input').forEach(inp => inp.oninput = () => { const v = parseInt(inp.value, 10); P[+inp.dataset.r][+inp.dataset.c] = isNaN(v) ? 0 : Math.max(+inp.dataset.c === 1 ? 1 : 0, Math.min(99, v)); run(); });
      b.querySelectorAll('[data-del]').forEach(x => x.onclick = () => { P.splice(+x.dataset.del, 1); drawInputs(); run(); });
    };
    const procs = () => P.map((r, i) => ({ id: 'P' + (i + 1), at: r[0], bt: Math.max(1, r[1]), pr: r[2] }));
    const ganttHTML = res => {
      const end = res.gantt[res.gantt.length - 1].e;
      return `<div class="gantt">${res.gantt.map(g => `<div class="${g.i == null ? 'idle' : ''}" style="flex:${g.e - g.s};${g.i == null ? '' : 'background:' + PCOL[g.i % PCOL.length]}" title="${g.s}–${g.e}">${g.i == null ? 'idle' : 'P' + (g.i + 1)}</div>`).join('')}</div>
        <div class="gantt-t">${res.gantt.map(g => `<span style="flex:${g.e - g.s}">${g.s}</span>`).join('')}<span class="end">${end}</span></div>`;
    };
    const run = () => {
      const a = alg.value; q(b, '#qw').style.display = a === 'RR' ? 'inline-flex' : 'none';
      const res = schedule(procs(), a, +qv.value || 2);
      const r = res.rows;
      q(b, '#out').innerHTML = `<h4 style="margin:6px 0">${ALGS[a][0]} <span class="pill">${ALGS[a][1]}</span></h4>${ganttHTML(res)}
        <div style="overflow-x:auto"><table class="tt" style="margin-top:12px"><thead><tr><th>${S('Process', 'प्रोसेस')}</th><th>AT</th><th>BT</th>${a[0] === 'P' ? '<th>Pr</th>' : ''}<th>CT</th><th>TAT = CT−AT</th><th>WT = TAT−BT</th><th>RT</th></tr></thead><tbody>
        ${r.map(x => `<tr><td><b>${x.id}</b></td><td>${x.at}</td><td>${x.bt}</td>${a[0] === 'P' ? `<td>${x.pr}</td>` : ''}<td>${x.ct}</td><td>${x.ct}−${x.at} = <b>${x.tat}</b></td><td>${x.tat}−${x.bt} = <b>${x.wt}</b></td><td>${x.rt}</td></tr>`).join('')}
        <tr class="cur"><td colspan="${a[0] === 'P' ? 5 : 4}">${S('Average', 'औसत')}</td><td>${res.avg.tat}</td><td>${res.avg.wt}</td><td>${res.avg.rt}</td></tr></tbody></table></div>
        <p class="muted" style="font-size:13px;margin:8px 0 0">${S('Context switches', 'संदर्भ स्विच')}: ${Math.max(0, res.cs)} · RT = ${S('Response Time (first time on CPU − AT)', 'प्रतिक्रिया समय (पहली बार CPU मिलना − AT)')}</p>`;
    };
    q(b, '#cmp').onclick = () => {
      const ps = procs(); const qq = +qv.value || 2;
      const rs = Object.keys(ALGS).map(k => [k, schedule(ps, k, qq)]);
      const best = Math.min(...rs.map(x => x[1].avg.wt));
      q(b, '#out').innerHTML = `<h4 style="margin:6px 0">${S('Comparison on the same processes', 'समान प्रोसेसों पर तुलना')} (RR q = ${qq})</h4>` +
        rs.map(([k, res]) => `<div style="margin:10px 0 4px;font-weight:700;font-size:13.5px">${ALGS[k][0]} — avg TAT ${res.avg.tat}, avg WT ${res.avg.wt}${res.avg.wt === best ? ' 🏆' : ''}</div>${ganttHTML(res)}`).join('');
    };
    alg.onchange = run; qv.oninput = run;
    q(b, '#add').onclick = () => { if (P.length < 8) { P.push([P.length, 1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 5)]); drawInputs(); run(); } };
    q(b, '#ex1').onclick = () => { P = [[0, 24, 2], [0, 3, 1], [0, 3, 3]]; drawInputs(); run(); };
    q(b, '#ex2').onclick = () => { P = [[0, 4, 2], [1, 3, 1], [2, 1, 4], [3, 5, 3], [4, 2, 5]]; drawInputs(); run(); };
    q(b, '#rnd').onclick = () => { P = Array.from({ length: 4 + Math.floor(Math.random() * 2) }, (_, i) => [i === 0 ? 0 : Math.floor(Math.random() * 8), 1 + Math.floor(Math.random() * 8), 1 + Math.floor(Math.random() * 5)]); drawInputs(); run(); };
    drawInputs(); run();
  };
  W.sched.engine = schedule;

  // ---------- Page replacement engine ----------
  // alg: FIFO | LRU | OPT | LFU | CLOCK. Frames are fixed slots (textbook table layout).
  // Ties (OPT pages never used again, LFU equal counts) → the page loaded earliest is replaced.
  // CLOCK (second chance): reference bit = 1 on load and on every hit; pointer advances after each replacement.
  function pageReplace(ref, nf, alg) {
    const slots = Array(nf).fill(null), loaded = Array(nf).fill(0), last = Array(nf).fill(0), cnt = Array(nf).fill(0), bit = Array(nf).fill(0);
    let hand = 0, faults = 0;
    const steps = ref.map((p, t) => {
      let s = slots.indexOf(p), hit = s >= 0, victim = null;
      if (hit) { last[s] = t; cnt[s]++; bit[s] = 1; }
      else {
        faults++;
        s = slots.indexOf(null);
        if (s < 0) {
          const idx = slots.map((_, i) => i);
          if (alg === 'FIFO') s = idx.reduce((a, b) => loaded[b] < loaded[a] ? b : a);
          else if (alg === 'LRU') s = idx.reduce((a, b) => last[b] < last[a] ? b : a);
          else if (alg === 'LFU') s = idx.reduce((a, b) => (cnt[b] < cnt[a] || (cnt[b] === cnt[a] && loaded[b] < loaded[a])) ? b : a);
          else if (alg === 'OPT') {
            const next = i => { const k = ref.indexOf(slots[i], t + 1); return k < 0 ? Infinity : k; };
            s = idx.reduce((a, b) => (next(b) > next(a) || (next(b) === next(a) && loaded[b] < loaded[a])) ? b : a);
          } else { // CLOCK
            while (bit[hand]) { bit[hand] = 0; hand = (hand + 1) % nf; }
            s = hand; hand = (hand + 1) % nf;
          }
          victim = slots[s];
        }
        slots[s] = p; loaded[s] = t; last[s] = t; cnt[s] = 1; bit[s] = 1;
      }
      return { p, hit, slot: s, victim, frames: slots.slice(), bits: bit.slice() };
    });
    return { steps, faults, hits: ref.length - faults };
  }

  const PR_ALGS = {
    FIFO: ['FIFO (First In First Out)', 'FIFO (पहले आया पहले गया)'], OPT: ['Optimal (OPT / MIN)', 'ऑप्टिमल (OPT / MIN)'],
    LRU: ['LRU (Least Recently Used)', 'LRU (सबसे कम हाल में प्रयुक्त)'], LFU: ['LFU (Least Frequently Used)', 'LFU (सबसे कम बार प्रयुक्त)'],
    CLOCK: ['Second Chance (Clock)', 'सेकंड चांस (क्लॉक)']
  };
  const parseRef = s => s.split(/[\s,;]+/).map(x => x.trim()).filter(Boolean).map(x => isNaN(+x) ? x.toUpperCase() : +x).slice(0, 40);
  W.paging = el => {
    const EX = { std: '7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1', belady: '1 2 3 4 1 2 5 1 2 3 4 5' };
    const b = shell(el, S('Try it: Page Replacement Simulator', 'अभ्यास करें: पेज प्रतिस्थापन सिम्युलेटर'), `
      <div class="w-row"><span style="font-weight:600;font-size:14px">${S('Reference string', 'संदर्भ स्ट्रिंग')}</span>
        <input class="w-input" id="rs" value="${EX.std}" style="flex:1;min-width:200px;font-family:var(--mono)"></div>
      <div class="w-row"><label style="display:inline-flex;align-items:center;gap:6px">${S('Frames', 'फ्रेम')} <input class="w-input" id="nf" type="number" min="1" max="7" value="3" style="width:64px"></label>
        <select class="w-select" id="pa">${Object.entries(PR_ALGS).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select>
        <button class="btn sm primary" id="play">▶ ${S('Step-by-step', 'चरणबद्ध')}</button>
        <button class="btn sm" id="cmp">📊 ${S('Compare all', 'सभी की तुलना')}</button>
        <button class="btn sm" id="bel">🔍 ${S("Belady's anomaly test", 'बेलाडी विसंगति जाँच')}</button></div>
      <div class="w-row"><button class="btn sm" id="e1">${S('Example: textbook string', 'उदाहरण: पाठ्यपुस्तक स्ट्रिंग')}</button><button class="btn sm" id="e2">${S("Example: Belady's string", 'उदाहरण: बेलाडी स्ट्रिंग')}</button><button class="btn sm" id="e3">🎲 ${S('Random', 'यादृच्छिक')}</button></div>
      <div id="pout"></div>`);
    let timer = null;
    const stop = () => { clearInterval(timer); timer = null; };
    const table = (res, nf, alg, upto) => {
      const st = res.steps, n = upto == null ? st.length : upto;
      const cell = (i, f) => {
        if (i >= n) return '<td class="pr-f"></td>';
        const s = st[i], v = s.frames[f];
        const cls = v == null ? '' : (!s.hit && s.slot === f ? 'pr-new' : (s.hit && s.slot === f ? 'pr-hit' : ''));
        return `<td class="pr-f ${cls}">${v == null ? '' : v}${alg === 'CLOCK' && v != null ? `<sup>${s.bits[f]}</sup>` : ''}</td>`;
      };
      const faults = st.slice(0, n).filter(s => !s.hit).length;
      return `<div class="pr-wrap"><table class="tt pr-t"><tr><th>${S('Ref', 'संदर्भ')}</th>${st.map((s, i) => `<th class="${i === n - 1 ? 'pr-cur' : ''}">${s.p}</th>`).join('')}</tr>
        ${Array.from({ length: nf }, (_, f) => `<tr><th>F${f + 1}</th>${st.map((_, i) => cell(i, f)).join('')}</tr>`).join('')}
        <tr><th>${S('Result', 'परिणाम')}</th>${st.map((s, i) => `<td class="pr-r ${i < n ? (s.hit ? 'h' : 'm') : ''}">${i < n ? (s.hit ? 'H' : 'F') : ''}</td>`).join('')}</tr>
        <tr><th>${S('Out', 'बाहर')}</th>${st.map((s, i) => `<td class="pr-out">${i < n && s.victim != null ? s.victim : ''}</td>`).join('')}</tr></table></div>
        <p style="margin:10px 0 0;font-weight:700">${S('Page faults', 'पेज फॉल्ट')}: <span style="color:var(--bad)">${faults}</span> · ${S('Hits', 'हिट')}: <span style="color:var(--ok)">${n - faults}</span>
        · ${S('Hit ratio', 'हिट अनुपात')} = ${n - faults}/${n} = ${n ? Math.round((n - faults) / n * 100) : 0}% · ${S('Miss ratio', 'मिस अनुपात')} = ${n ? Math.round(faults / n * 100) : 0}%</p>
        <p class="muted" style="font-size:12.5px;margin:4px 0 0">F = ${S('page fault (miss)', 'पेज फॉल्ट (मिस)')} · H = ${S('hit', 'हिट')} · ${S('red cell = page just loaded, green = page just hit, “Out” = page replaced', 'लाल खाना = अभी लोड हुआ पेज, हरा = अभी हिट हुआ पेज, “बाहर” = हटाया गया पेज')}${alg === 'CLOCK' ? ' · ' + S('superscript = reference bit', 'सुपरस्क्रिप्ट = रेफरेंस बिट') : ''}</p>`;
    };
    const get = () => { const ref = parseRef(q(b, '#rs').value); const nf = Math.max(1, Math.min(7, parseInt(q(b, '#nf').value, 10) || 3)); return { ref, nf }; };
    const run = () => {
      stop(); const { ref, nf } = get(), alg = q(b, '#pa').value, o = q(b, '#pout');
      if (!ref.length) { o.innerHTML = `<p class="w-msg err">${S('Enter a reference string, e.g. 7 0 1 2 0 3', 'संदर्भ स्ट्रिंग दर्ज करें, जैसे 7 0 1 2 0 3')}</p>`; return; }
      o.innerHTML = `<h4 style="margin:6px 0">${S(PR_ALGS[alg][0], PR_ALGS[alg][1])} · ${nf} ${S('frames', 'फ्रेम')}</h4>` + table(pageReplace(ref, nf, alg), nf, alg);
    };
    q(b, '#play').onclick = () => {
      if (timer) { stop(); run(); return; }
      const { ref, nf } = get(), alg = q(b, '#pa').value, o = q(b, '#pout'); if (!ref.length) return;
      const res = pageReplace(ref, nf, alg); let k = 0;
      const head = `<h4 style="margin:6px 0">${S(PR_ALGS[alg][0], PR_ALGS[alg][1])} · ${nf} ${S('frames', 'फ्रेम')}</h4>`;
      const tick = () => {
        k++; const s = res.steps[k - 1];
        const why = s.hit ? S(`Page ${s.p} is already in memory → HIT`, `पेज ${s.p} पहले से मेमोरी में है → हिट`) : s.victim == null ? S(`Page ${s.p} not in memory → FAULT, loaded into a free frame`, `पेज ${s.p} मेमोरी में नहीं → फॉल्ट, खाली फ्रेम में लोड`) :
          S(`Page ${s.p} not in memory → FAULT, ${alg} replaces page ${s.victim}`, `पेज ${s.p} मेमोरी में नहीं → फॉल्ट, ${alg} पेज ${s.victim} को हटाता है`);
        o.innerHTML = head + `<div class="w-msg ${s.hit ? 'okm' : 'err'}" style="margin-bottom:8px">${S('Step', 'चरण')} ${k}/${ref.length}: ${why}</div>` + table(res, nf, alg, k);
        const cur = o.querySelector('.pr-cur'); if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
        if (k >= ref.length) stop();
      };
      tick(); timer = setInterval(tick, 900);
    };
    q(b, '#cmp').onclick = () => {
      stop(); const { ref, nf } = get(); if (!ref.length) return;
      const rs = Object.keys(PR_ALGS).map(k => [k, pageReplace(ref, nf, k).faults]);
      const mx = Math.max(...rs.map(r => r[1])), mn = Math.min(...rs.map(r => r[1]));
      q(b, '#pout').innerHTML = `<h4 style="margin:6px 0">${S('Page faults with', 'पेज फॉल्ट,')} ${nf} ${S('frames', 'फ्रेम के साथ')} (${ref.length} ${S('references', 'संदर्भ')})</h4>` +
        rs.map(([k, f]) => `<div class="pr-bar"><span>${S(PR_ALGS[k][0], PR_ALGS[k][1])}</span><div class="bar"><i style="width:${f / mx * 100}%;${f === mn ? 'background:var(--ok)' : ''}"></i></div><b>${f}${f === mn ? ' 🏆' : ''}</b></div>`).join('') +
        `<p class="muted" style="font-size:13px;margin:8px 0 0">${S('Optimal always gives the minimum number of faults — it is the benchmark, but needs future knowledge.', 'ऑप्टिमल हमेशा न्यूनतम फॉल्ट देता है — यह मानक है, पर इसके लिए भविष्य का ज्ञान चाहिए।')}</p>`;
    };
    q(b, '#bel').onclick = () => {
      stop(); const { ref } = get(); if (!ref.length) return;
      const algs = ['FIFO', 'LRU', 'OPT'];
      const data = algs.map(a => Array.from({ length: 7 }, (_, i) => pageReplace(ref, i + 1, a).faults));
      const anom = data.map(r => r.some((v, i) => i > 0 && v > r[i - 1]));
      q(b, '#pout').innerHTML = `<h4 style="margin:6px 0">${S('Faults as the number of frames grows', 'फ्रेम बढ़ने पर फॉल्ट')}</h4>
        <div class="pr-wrap"><table class="tt"><tr><th>${S('Frames', 'फ्रेम')} →</th>${[1, 2, 3, 4, 5, 6, 7].map(n => `<th>${n}</th>`).join('')}</tr>
        ${algs.map((a, k) => `<tr><th>${a}</th>${data[k].map((v, i) => `<td class="${i > 0 && v > data[k][i - 1] ? 'pr-new' : ''}">${v}</td>`).join('')}</tr>`).join('')}</table></div>
        <div class="w-msg ${anom[0] ? 'err' : 'okm'}" style="margin-top:10px">${anom[0] ? S("⚠ Belady's anomaly! FIFO gives MORE faults with MORE frames (red cell).", '⚠ बेलाडी विसंगति! FIFO में अधिक फ्रेम पर अधिक फॉल्ट (लाल खाना)।') : S("No anomaly for this string. Try the “Belady's string” example: 1 2 3 4 1 2 5 1 2 3 4 5.", 'इस स्ट्रिंग में विसंगति नहीं। “बेलाडी स्ट्रिंग” उदाहरण आज़माएँ: 1 2 3 4 1 2 5 1 2 3 4 5।')}</div>
        <p class="muted" style="font-size:13px;margin:6px 0 0">${S('LRU and Optimal are stack algorithms — their faults never increase when frames are added.', 'LRU और ऑप्टिमल स्टैक एल्गोरिदम हैं — फ्रेम बढ़ाने पर इनके फॉल्ट कभी नहीं बढ़ते।')}</p>`;
    };
    q(b, '#e1').onclick = () => { q(b, '#rs').value = EX.std; q(b, '#nf').value = 3; run(); };
    q(b, '#e2').onclick = () => { q(b, '#rs').value = EX.belady; q(b, '#nf').value = 3; q(b, '#pa').value = 'FIFO'; run(); };
    q(b, '#e3').onclick = () => { q(b, '#rs').value = Array.from({ length: 14 }, () => Math.floor(Math.random() * 6)).join(' '); run(); };
    q(b, '#rs').oninput = run; q(b, '#nf').oninput = run; q(b, '#pa').onchange = run;
    run();
  };
  W.paging.engine = pageReplace;

  // ---------- Disk scheduling engine ----------
  // alg: FCFS | SSTF | SCAN | CSCAN | LOOK | CLOOK · dir: 'up' (towards higher cylinders) | 'down' · max = last cylinder (e.g. 199)
  // SCAN/C-SCAN travel to the disk end; LOOK/C-LOOK turn at the last request. SSTF ties → the request in the current direction.
  // Returns the visited path; `jump` = length of the C-SCAN/C-LOOK return sweep (some books exclude it from the total).
  function diskSchedule(reqs, head, alg, dir, max) {
    dir = dir || 'up'; max = max || 199;
    const pts = [{ c: head }]; const add = (cs, jump) => cs.forEach((c, i) => pts.push({ c, jump: !!(jump && i === 0) }));
    if (alg === 'FCFS') add(reqs);
    else if (alg === 'SSTF') {
      const left = reqs.slice(); let cur = head, d = dir;
      while (left.length) {
        let bi = 0;
        left.forEach((r, i) => {
          const dr = Math.abs(r - cur), db = Math.abs(left[bi] - cur);
          if (dr < db || (dr === db && (d === 'up' ? r > left[bi] : r < left[bi]))) bi = i;
        });
        const nx = left.splice(bi, 1)[0]; if (nx !== cur) d = nx > cur ? 'up' : 'down'; cur = nx; add([nx]);
      }
    } else {
      const upw = dir === 'up';
      const fwd = reqs.filter(r => upw ? r >= head : r <= head).sort((x, y) => upw ? x - y : y - x);
      const back = reqs.filter(r => upw ? r < head : r > head).sort((x, y) => upw ? y - x : x - y); // nearest first
      const edge = upw ? max : 0, other = upw ? 0 : max;
      add(fwd);
      if (back.length) {
        if (alg === 'SCAN') { add([edge]); add(back); }
        else if (alg === 'LOOK') add(back);
        else if (alg === 'CSCAN') { add([edge]); add([other], true); add(back.slice().reverse()); }
        else if (alg === 'CLOOK') add(back.slice().reverse(), true);
      }
    }
    const path = [], jumpAt = [];
    pts.forEach(p => { if (path.length && path[path.length - 1] === p.c) { if (p.jump) jumpAt[path.length - 1] = true; return; } path.push(p.c); jumpAt.push(!!p.jump); });
    let total = 0, jump = 0; const moves = [];
    for (let i = 1; i < path.length; i++) { const d = Math.abs(path[i] - path[i - 1]); total += d; if (jumpAt[i]) jump += d; moves.push({ from: path[i - 1], to: path[i], d, isJump: jumpAt[i] }); }
    return { path, moves, total, jump, totalNoJump: total - jump };
  }
  // textbook-style head-movement chart (cylinder on x-axis, time downwards)
  function diskSVG(res, max, reqs, upto, uid) {
    const W = 700, L = 40, R = 20, top = 40, step = Math.max(18, Math.min(34, 300 / Math.max(1, res.path.length - 1)));
    const H = top + (res.path.length - 1) * step + 30, X = c => L + c / max * (W - L - R);
    const n = upto == null ? res.path.length : Math.min(upto + 1, res.path.length);
    const marks = Array.from(new Set([0, max, res.path[0]].concat(reqs))).sort((a, b) => a - b);
    let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" xmlns="http://www.w3.org/2000/svg"><defs><marker id="arr-${uid}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="f-a1"/></marker></defs>`;
    s += `<line x1="${L}" y1="${top - 12}" x2="${W - R}" y2="${top - 12}" class="s-line" stroke-width="1.5"/>`;
    let lastX = -99;
    marks.forEach(m => { const x = X(m); s += `<line x1="${x}" y1="${top - 16}" x2="${x}" y2="${top - 8}" class="s-line" stroke-width="1.5"/>`; if (x - lastX > 22 || m === max) { s += `<text x="${x}" y="${top - 20}" text-anchor="middle" font-size="11" class="tx${m === res.path[0] ? ' tx-b' : ' tx-m'}">${m}</text>`; lastX = x; } });
    for (let i = 1; i < n; i++) {
      const a = res.path[i - 1], b = res.path[i], mv = res.moves[i - 1];
      const x1 = X(a), y1 = top + (i - 1) * step, x2 = X(b), y2 = top + i * step, ln = Math.hypot(x2 - x1, y2 - y1) || 1, ex = x2 - (x2 - x1) / ln * 7, ey = y2 - (y2 - y1) / ln * 7;
      s += `<line x1="${x1}" y1="${y1}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" class="${mv && mv.isJump ? 's-a4 s-dash' : 's-a1'}" stroke-width="2.5" marker-end="url(#arr-${uid})"/>`;
    }
    for (let i = 0; i < n; i++) {
      const c = res.path[i], x = X(c), y = top + i * step, isReq = reqs.includes(c) || i === 0;
      s += `<circle cx="${x}" cy="${y}" r="${i === 0 ? 6 : 4.5}" class="${i === 0 ? 'f-a3' : isReq ? 'f-a1' : 'f-bg s-line'}"/>`;
      s += `<text x="${x + (x > W - 70 ? -9 : 9)}" y="${x > W - 70 ? y - 9 : y + 4}" text-anchor="${x > W - 70 ? 'end' : 'start'}" font-size="11" class="tx tx-b">${c}</text>`;
    }
    return s + `</svg>`;
  }
  const DS_ALGS = {
    FCFS: ['FCFS (First Come First Served)', 'FCFS (पहले आओ पहले पाओ)'], SSTF: ['SSTF (Shortest Seek Time First)', 'SSTF (न्यूनतम सीक टाइम पहले)'],
    SCAN: ['SCAN (Elevator)', 'SCAN (एलिवेटर)'], CSCAN: ['C-SCAN (Circular SCAN)', 'C-SCAN (वृत्ताकार SCAN)'],
    LOOK: ['LOOK', 'LOOK'], CLOOK: ['C-LOOK (Circular LOOK)', 'C-LOOK (वृत्ताकार LOOK)']
  };
  let diskUid = 0;
  W.disk = el => {
    const uid = 'dsk' + (++diskUid);
    const EX = { std: ['98 183 37 122 14 124 65 67', 53], two: ['82 170 43 140 24 16 190', 50] };
    const b = shell(el, S('Try it: Disk Scheduling Simulator', 'अभ्यास करें: डिस्क शेड्यूलिंग सिम्युलेटर'), `
      <div class="w-row"><span style="font-weight:600;font-size:14px">${S('Request queue', 'अनुरोध क्यू')}</span>
        <input class="w-input" id="dq" value="${EX.std[0]}" style="flex:1;min-width:200px;font-family:var(--mono)"></div>
      <div class="w-row"><label style="display:inline-flex;align-items:center;gap:6px">${S('Head at', 'हेड')} <input class="w-input" id="dh" type="number" min="0" value="53" style="width:72px"></label>
        <label style="display:inline-flex;align-items:center;gap:6px">${S('Cylinders 0 –', 'सिलेंडर 0 –')} <input class="w-input" id="dm" type="number" min="10" value="199" style="width:78px"></label>
        <select class="w-select" id="dd"><option value="up">${'→ towards higher / बड़े की ओर'}</option><option value="down">${'← towards 0 / 0 की ओर'}</option></select></div>
      <div class="w-row"><select class="w-select" id="da">${Object.entries(DS_ALGS).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select>
        <button class="btn sm primary" id="dp">▶ ${S('Animate', 'एनिमेट')}</button><button class="btn sm" id="dc">📊 ${S('Compare all', 'सभी की तुलना')}</button>
        <button class="btn sm" id="d1">${S('Example 1', 'उदाहरण 1')}</button><button class="btn sm" id="d2">${S('Example 2', 'उदाहरण 2')}</button><button class="btn sm" id="d3">🎲</button></div>
      <div id="dout"></div>`);
    let timer = null; const stop = () => { clearInterval(timer); timer = null; };
    const get = () => {
      const max = Math.max(10, Math.min(9999, parseInt(q(b, '#dm').value, 10) || 199));
      const reqs = q(b, '#dq').value.split(/[\s,;]+/).map(x => parseInt(x, 10)).filter(x => !isNaN(x) && x >= 0 && x <= max).slice(0, 20);
      const head = Math.max(0, Math.min(max, parseInt(q(b, '#dh').value, 10) || 0));
      return { reqs, head, max, dir: q(b, '#dd').value, alg: q(b, '#da').value };
    };
    const render = (upto) => {
      const { reqs, head, max, dir, alg } = get(), o = q(b, '#dout');
      if (!reqs.length) { o.innerHTML = `<p class="w-msg err">${S('Enter cylinder numbers between 0 and the last cylinder.', '0 और अंतिम सिलेंडर के बीच सिलेंडर संख्याएँ दर्ज करें।')}</p>`; return null; }
      const res = diskSchedule(reqs, head, alg, dir, max);
      const n = upto == null ? res.moves.length : upto;
      const shown = res.moves.slice(0, n), sum = shown.reduce((s, m) => s + m.d, 0);
      const circ = alg === 'CSCAN' || alg === 'CLOOK';
      o.innerHTML = `<h4 style="margin:6px 0">${S(DS_ALGS[alg][0], DS_ALGS[alg][1])}${['SCAN', 'CSCAN', 'LOOK', 'CLOOK', 'SSTF'].includes(alg) ? ` · ${dir === 'up' ? S('moving towards higher cylinders', 'बड़े सिलेंडर की ओर') : S('moving towards 0', '0 की ओर')}` : ''}</h4>
        <div class="disk-chart">${diskSVG(res, max, reqs, n, uid)}</div>
        <p style="margin:8px 0 4px;font-weight:700">${S('Order', 'क्रम')}: <span style="font-family:var(--mono);font-weight:600">${res.path.slice(0, n + 1).join(' → ')}</span></p>
        <p style="margin:0;font-weight:700">${S('Total head movement', 'कुल हेड मूवमेंट')} = <span style="color:var(--primary);font-size:1.15em">${sum}</span> ${S('cylinders', 'सिलेंडर')}
        ${circ && n === res.moves.length && res.jump ? `<span class="muted" style="font-weight:500"> (${S('including the return jump of', 'वापसी जंप सहित')} ${res.jump}; ${S('without it', 'इसके बिना')} = ${res.totalNoJump})</span>` : ''}</p>
        <details style="margin-top:8px"><summary style="cursor:pointer;font-size:14px;color:var(--primary);font-weight:600">${S('Show calculation', 'गणना दिखाएँ')}</summary>
        <p style="font-family:var(--mono);font-size:13px;line-height:1.8">${shown.map(m => `|${m.to} − ${m.from}| = ${m.d}${m.isJump ? ' ↩' : ''}`).join(' + ')} = <b>${sum}</b></p></details>
        <p class="muted" style="font-size:12.5px;margin:4px 0 0">● ${S('orange = start position, blue = request, hollow = disk end', 'नारंगी = प्रारंभिक स्थिति, नीला = अनुरोध, खोखला = डिस्क का छोर')}${circ ? ' · ' + S('red dashed = return jump (no requests served)', 'लाल डैश = वापसी जंप (कोई अनुरोध सेवा नहीं)') : ''}</p>`;
      return res;
    };
    const run = () => { stop(); render(); };
    q(b, '#dp').onclick = () => {
      if (timer) { run(); return; }
      const res = render(0); if (!res) return; let k = 0;
      timer = setInterval(() => { k++; render(k); if (k >= res.moves.length) stop(); }, 800);
    };
    q(b, '#dc').onclick = () => {
      stop(); const { reqs, head, max, dir } = get(); if (!reqs.length) return;
      const rs = Object.keys(DS_ALGS).map(k => [k, diskSchedule(reqs, head, k, dir, max)]);
      const mx = Math.max(...rs.map(r => r[1].total)), mn = Math.min(...rs.map(r => r[1].total));
      q(b, '#dout').innerHTML = `<h4 style="margin:6px 0">${S('Total head movement — head at', 'कुल हेड मूवमेंट — हेड')} ${head}, ${dir === 'up' ? '→' : '←'}</h4>` +
        rs.map(([k, r]) => `<div class="pr-bar"><span>${S(DS_ALGS[k][0], DS_ALGS[k][1])}</span><div class="bar"><i style="width:${r.total / mx * 100}%;${r.total === mn ? 'background:var(--ok)' : ''}"></i></div><b>${r.total}${r.total === mn ? ' 🏆' : ''}</b></div>${r.jump ? `<div class="muted" style="font-size:12px;margin:-4px 0 6px">${S('without return jump', 'वापसी जंप के बिना')}: ${r.totalNoJump}</div>` : ''}`).join('');
    };
    const load = ex => { q(b, '#dq').value = ex[0]; q(b, '#dh').value = ex[1]; q(b, '#dm').value = 199; run(); };
    q(b, '#d1').onclick = () => load(EX.std); q(b, '#d2').onclick = () => load(EX.two);
    q(b, '#d3').onclick = () => load([Array.from({ length: 8 }, () => Math.floor(Math.random() * 200)).join(' '), Math.floor(Math.random() * 200)]);
    ['#dq', '#dh', '#dm'].forEach(s => q(b, s).oninput = run); q(b, '#dd').onchange = run; q(b, '#da').onchange = run;
    run();
  };
  W.disk.engine = diskSchedule;
  W.disk.svg = diskSVG;

  window.BCIWidgets = W;
})();
