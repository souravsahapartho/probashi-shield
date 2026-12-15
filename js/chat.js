(function(){
  var PS = window.PS;
  if(!PS || document.getElementById("chatFab")) return;
  var KEY = "ps_chat_v1";
  var log = [];
  try{ log = JSON.parse(localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || "[]") || []; }catch(e){ log = []; }
  var busy = false, opener = null, rec = null, typing = null, player = null, clips = {}, speakId = 0;
  var SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";

  var ICON = {
    chat:'<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg>',
    close:'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    send:'<svg viewBox="0 0 24 24"><path d="M4 12l16-8-6 16-3-7z"/></svg>',
    mic:'<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    fresh:'<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v5h5"/></svg>',
    sound:'<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6"/></svg>'
  };

  function T(bn, en){ return PS.L(bn, en); }
  document.addEventListener("pschat", function(){ try{ log = JSON.parse(localStorage.getItem(KEY) || "[]") || []; }catch(e){} draw(); sugg(); });
  function save(){ try{ localStorage.setItem(KEY, JSON.stringify(log.slice(-40).map(function(m){ var c = {}; for(var k in m) if(k !== "fresh") c[k] = m[k]; return c; }))); sessionStorage.removeItem(KEY); }catch(e){} }

  var fab = document.createElement("button");
  fab.type = "button"; fab.id = "chatFab"; fab.className = "chatfab";
  fab.setAttribute("aria-haspopup", "dialog"); fab.setAttribute("aria-controls", "chatBox");
  fab.innerHTML = ICON.chat + '<span class="chatfab-t"></span>';

  var box = document.createElement("section");
  box.id = "chatBox"; box.className = "chat"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", "chatTitle"); box.hidden = true;
  box.innerHTML =
    '<header class="chat-h"><span class="chat-av" aria-hidden="true">' + ICON.chat + '</span><div><h2 id="chatTitle"></h2><p class="chat-sub"></p></div>' +
    '<button type="button" class="chat-ib" data-a="fresh">' + ICON.fresh + '</button><button type="button" class="chat-ib" data-a="close">' + ICON.close + '</button></header>' +
    '<div class="chat-log" role="log" aria-live="polite" tabindex="0"></div>' +
    '<form class="chat-f"><p class="chat-note"></p><div class="chat-sug" role="group"></div><div class="chat-in"><label class="sr" for="chatText"></label><textarea id="chatText" rows="1" maxlength="1200" autocomplete="off"></textarea>' +
    '<button type="button" class="chat-ib chat-mic" data-a="mic" hidden>' + ICON.mic + '</button><button type="submit" class="chat-send">' + ICON.send + '</button></div></form>';

  var logEl = box.querySelector(".chat-log"), form = box.querySelector("form"), ta = box.querySelector("textarea");
  var micBtn = box.querySelector(".chat-mic"), sendBtn = box.querySelector(".chat-send"), sugEl = box.querySelector(".chat-sug");
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(SR) micBtn.hidden = false;

  function labels(){
    fab.querySelector(".chatfab-t").textContent = T("প্রশ্ন করুন", "Ask");
    fab.setAttribute("aria-label", T("সহকারীকে প্রশ্ন করুন", "Ask the helper"));
    box.querySelector("#chatTitle").textContent = T("প্রবাসী সহকারী", "Probashi helper");
    box.querySelector(".chat-sub").textContent = T("বাংলা বা ইংরেজিতে, যেভাবে সহজ লাগে লিখুন", "Write in Bangla or English, whichever is easier");
    box.querySelector('[data-a="fresh"]').setAttribute("aria-label", T("নতুন করে শুরু", "Start over"));
    box.querySelector('[data-a="close"]').setAttribute("aria-label", T("বন্ধ করুন", "Close"));
    box.querySelector(".chat-note").textContent = T("পাসপোর্ট নম্বর, ব্যাংক তথ্য, পাসওয়ার্ড বা ওটিপি এখানে লিখবেন না।", "Don't type your passport number, bank details, password or OTP here.");
    box.querySelector('label[for="chatText"]').textContent = T("আপনার প্রশ্ন", "Your question");
    ta.placeholder = T("যেমন: সৌদি যেতে কত টাকা লাগে?", "e.g. How much does it cost to go to Saudi Arabia?");
    micBtn.setAttribute("aria-label", T("বলে লিখুন", "Speak your question"));
    sendBtn.setAttribute("aria-label", T("পাঠান", "Send"));
    sugEl.setAttribute("aria-label", T("যা জিজ্ঞেস করতে পারেন", "Things you can ask"));
    draw(); sugg();
  }

  var POOL = [
    ["এজেন্ট আসল কিনা কীভাবে বুঝব?", "How do I know if an agent is real?", "agent scam"],
    ["আরএল নম্বর দিয়ে এজেন্সি কীভাবে যাচাই করব?", "How do I check an agency by its RL number?", "agent"],
    ["দালাল বেশি টাকা চাইলে কী করব?", "What should I do if a middleman asks for too much?", "agent cost scam"],
    ["{c} যেতে সরকারি খরচ কত?", "What is the official cost to go to {c}?", "cost country"],
    ["{l} কাজের ভিসা পেতে কী কী কাগজ লাগে?", "What papers do I need for a work visa to {c}?", "visa country"],
    ["{l} বাংলাদেশ দূতাবাসের ফোন নম্বর কী?", "What is the Bangladesh embassy number in {c}?", "safety country"],
    ["{l} কাজের বেতন সাধারণত কত হয়?", "What is the usual pay for work in {c}?", "work country"],
    ["অফারের চিঠি ভুয়া কিনা কীভাবে বুঝব?", "How can I tell if an offer letter is fake?", "scam visa"],
    ["ভিসা আসল কিনা অনলাইনে কীভাবে দেখব?", "How do I check online if a visa is real?", "visa scam"],
    ["বিএমইটি স্মার্ট কার্ড কী, কীভাবে পাব?", "What is the BMET smart card and how do I get it?", "bmet"],
    ["আমি প্রবাসী অ্যাপে কীভাবে নিবন্ধন করব?", "How do I register on the Ami Probashi app?", "bmet"],
    ["বিদেশ যাওয়ার আগে কোন প্রশিক্ষণ লাগে?", "What training do I need before going abroad?", "train bmet"],
    ["মেডিকেল টেস্ট কোথায় করাতে হয়?", "Where do I do the medical test?", "train visa"],
    ["এজেন্টকে টাকা দিলে কোন রসিদ নেব?", "What receipt should I get when I pay an agent?", "pay agent"],
    ["নগদ টাকা দেওয়া কেন ঝুঁকির?", "Why is paying in cash risky?", "pay scam"],
    ["বিকাশে টাকা দিলে কী প্রমাণ রাখব?", "What proof should I keep when I pay by bKash?", "pay"],
    ["চুক্তিপত্রে কী কী দেখে সই করব?", "What should I check before signing the contract?", "visa work"],
    ["বিদেশে বিপদে পড়লে কোথায় ফোন করব?", "Who do I call if I'm in trouble abroad?", "safety"],
    ["মালিক পাসপোর্ট রেখে দিলে কী করব?", "What do I do if the employer keeps my passport?", "safety work"],
    ["বেতন না দিলে কোথায় অভিযোগ করব?", "Where do I complain if I'm not paid?", "work safety scam"],
    ["প্রতারিত হলে কোথায় অভিযোগ জানাব?", "Where do I report if I was cheated?", "scam"],
    ["প্রবাসী কল্যাণ বোর্ডে কী সুবিধা পাওয়া যায়?", "What help does the Wage Earners' Welfare Board give?", "money safety"],
    ["দেশে টাকা পাঠানোর নিরাপদ উপায় কী?", "What is the safe way to send money home?", "money"],
    ["হুন্ডিতে টাকা পাঠালে কী সমস্যা?", "What is the problem with sending money by hundi?", "money scam"],
    ["ধাপ ট্র্যাকারে কীভাবে অগ্রগতি রাখব?", "How do I keep my progress in the step tracker?", "bmet site"],
    ["রসিদ খাতা কীভাবে ব্যবহার করব?", "How do I use the receipt book?", "pay site"],
    ["অফার স্ক্যান কীভাবে কাজ করে?", "How does the offer scan work?", "scam site"],
    ["ফ্রি ভিসা বলে কিছু আছে কি?", "Is there really such a thing as a free visa?", "visa scam cost"],
    ["ভিসার জন্য অগ্রিম টাকা চাইলে দেব কি?", "Should I pay in advance for a visa?", "visa pay scam cost"]
  ];
  var TOPIC = {
    cost:/খরচ|টাকা|কত|দাম|ফি|cost|fee|price|taka|khoroch|koto|dam/i,
    agent:/এজেন্ট|এজেন্সি|দালাল|লাইসেন্স|আরএল|agent|agency|dalal|licen|\brl\b/i,
    scam:/প্রতারণা|প্রতারিত|ঠক|ভুয়া|ভুয়া|নকল|অভিযোগ|scam|fake|cheat|fraud|protar|thok|vuya|bhuya|nokol|ovijog/i,
    visa:/ভিসা|পাসপোর্ট|কাগজ|চুক্তি|অফার|visa|passport|paper|kagoj|contract|chukti|offer/i,
    bmet:/বিএমইটি|স্মার্ট কার্ড|নিবন্ধন|রেজিস্ট্রেশন|আমি প্রবাসী|ধাপ|bmet|smart ?card|regist|ami probashi|dhap/i,
    safety:/বিপদ|জরুরি|দূতাবাস|পুলিশ|আটক|মারধর|সাহায্য|embassy|emergency|danger|police|dutabas|bipod|help|shahajjo/i,
    pay:/রসিদ|বিকাশ|নগদ|ব্যাংক|পেমেন্ট|জমা|receipt|bkash|nagad|bank|payment|cash|rosid|joma/i,
    work:/বেতন|কাজ|চাকরি|মালিক|ছুটি|ওভারটাইম|salary|job|work|employer|beton|kaj|chakri|malik/i,
    train:/প্রশিক্ষণ|ট্রেনিং|ভাষা|মেডিকেল|ফিট|training|language|medical|proshikkhon/i,
    money:/রেমিট|পাঠা|হুন্ডি|কল্যাণ|বীমা|remit|send money|hundi|welfare|insurance|pathabo|pathano/i
  };
  var LANDS = [
    ["সৌদি আরব", "সৌদি আরবে", "Saudi Arabia", /সৌদি|saudi|soudi/i], ["মালয়েশিয়া", "মালয়েশিয়ায়", "Malaysia", /মালয়েশিয়া|মালয়েশিয়া|malay/i],
    ["কাতার", "কাতারে", "Qatar", /কাতার|qatar|katar/i], ["সংযুক্ত আরব আমিরাত", "আমিরাতে", "the UAE", /আমিরাত|দুবাই|uae|dubai|emirat/i],
    ["কুয়েত", "কুয়েতে", "Kuwait", /কুয়েত|কুয়েত|kuwait|kuwet/i], ["ওমান", "ওমানে", "Oman", /ওমান|oman/i],
    ["সিঙ্গাপুর", "সিঙ্গাপুরে", "Singapore", /সিঙ্গাপুর|singapo|singapur/i], ["বাহরাইন", "বাহরাইনে", "Bahrain", /বাহরাইন|bahrain|bahrin/i]
  ];
  var PAGE = {agent:"agent", agents:"agent", agency:"agent", cost:"cost", scan:"scam", report:"scam", tracker:"bmet visa", vault:"pay", embassies:"safety", learn:"bmet train", pricing:"agent", impact:"scam"};
  var shown = [], sugT = 0, luck = [], spot = 0, drawn = "";
  function roll(){ luck = POOL.map(function(){ return Math.random() * 1.5; }); spot = Math.floor(Math.random() * LANDS.length); }
  roll();
  function topics(text){ var t = {}; for(var k in TOPIC) if(TOPIC[k].test(text)) t[k] = 1; return t; }
  function land(text){ for(var i = 0; i < LANDS.length; i++) if(LANDS[i][3].test(text)) return LANDS[i]; return null; }
  function fill(q, c){ return {bn:q[0].replace("{c}", c[0]).replace("{l}", c[1]), en:q[1].replace(/\{[cl]\}/g, c[2])}; }
  function pick(typed){
    var mine = log.filter(function(m){ return m.role === "user"; }).slice(-3).map(function(m){ return m.text; });
    var now = typed || "", recent = now || mine.join(" ");
    var want = topics(now), past = topics(mine.join(" ")), page = (PAGE[document.body.getAttribute("data-page")] || "").split(" ");
    var c = land(recent) || land(mine.join(" ")) || LANDS[spot];
    var asked = {}; log.forEach(function(m){ if(m.role === "user") asked[m.text.trim()] = 1; });
    var any = Object.keys(want).length > 0;
    var list = POOL.map(function(q, i){
      var f = q[2].split(" "), score = luck[i];
      f.forEach(function(t){ if(want[t]) score += 5; if(past[t]) score += 2; if(page.indexOf(t) > -1) score += 1.5; if(t === "country" && land(recent)) score += 3; });
      return {q:fill(q, c), score:score, hit:f.some(function(t){ return want[t]; }), first:f[0]};
    }).filter(function(x){ return !asked[x.q.bn] && !asked[x.q.en] && (!any || x.hit); });
    list.sort(function(a, b){ return b.score - a.score; });
    var out = [], seen = {};
    list.forEach(function(x){ if(out.length < 4 && !seen[x.first]){ seen[x.first] = 1; out.push(x.q); } });
    list.forEach(function(x){ if(out.length < 4 && out.indexOf(x.q) < 0) out.push(x.q); });
    return out;
  }
  function sugg(typed){
    shown = pick(typed);
    var bn = /[ঀ-৿]/.test(typed || "") || PS.lang === "bn";
    shown.forEach(function(q){ q.say = bn ? q.bn : q.en; });
    var html = shown.map(function(q, i){ return '<button type="button" class="chip" data-q="' + i + '"' + (busy ? " disabled" : "") + ">" + PS.esc(q.say) + "</button>"; }).join("");
    if(html === drawn) return;
    drawn = html;
    sugEl.innerHTML = html;
    sugEl.hidden = !shown.length;
    sugEl.scrollLeft = 0;
  }

  function inline(s){
    s = PS.esc(s);
    s = s.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
    s = s.replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+|\/[a-z0-9\-\/?=&;#]*)\)/g, function(_, t, u){ return link(u, t); });
    s = s.replace(/(^|[\s(])(https:\/\/[^\s<)\u0964]+[^\s<).,;!?:\u0964])/g, function(_, p, u){ return p + link(u, short(u)); });
    s = s.replace(/(^|[\s(])(\/(?:check-agent|cost-check|scan-offer|tracker|vault|embassies|learn|report|agents|about)\b[a-z0-9\-]*)/g, function(_, p, u){ return p + link(u, u); });
    return s;
  }
  function short(u){ try{ var x = new URL(u.replace(/&amp;/g, "&")); return x.hostname.replace(/^www\./, "") + (x.pathname.length > 1 ? x.pathname.slice(0, 24) : ""); }catch(e){ return u; } }
  function link(u, t){
    var ext = u.indexOf("https://") === 0 && u.indexOf(location.origin) !== 0;
    return '<a href="' + u + '"' + (ext ? ' target="_blank" rel="noopener noreferrer"' : "") + ">" + t + "</a>";
  }
  function rich(text){
    var out = [], list = null;
    String(text).split(/\n/).forEach(function(line){
      var m = line.match(/^\s*(?:[-*•]|\d+[.)]|[০-৯]+[.)])\s+(.*)$/);
      if(m){
        var kind = /^\s*[-*•]/.test(line) ? "ul" : "ol";
        if(!list || list.k !== kind){ list = {k:kind, items:[]}; out.push(list); }
        list.items.push(inline(m[1]));
        return;
      }
      list = null;
      if(line.trim()) out.push("<p>" + inline(line.trim()) + "</p>");
    });
    return out.map(function(x){ return typeof x === "string" ? x : "<" + x.k + ">" + x.items.map(function(i){ return "<li>" + i + "</li>"; }).join("") + "</" + x.k + ">"; }).join("");
  }

  function bubble(m, i){
    if(m.role === "user") return '<div class="msg me"><div class="bub">' + PS.esc(m.text).replace(/\n/g, "<br>") + "</div></div>";
    var src = (m.sources || []).filter(function(s){ return s && /^(https:\/\/|\/)/.test(s.url); }).slice(0, 5);
    var foot = src.length ? '<details class="msg-src"><summary>' + (m.lang === "en" ? "Sources" : "তথ্যের উৎস") + " (" + (m.lang === "en" ? src.length : PS.n(src.length)) + ")</summary><ul>" +
      src.map(function(s){ return "<li>" + link(PS.esc(s.url), PS.esc(s.title || short(s.url))) + "</li>"; }).join("") + "</ul></details>" : "";
    var tools = '<div class="msg-t"><button type="button" class="chat-say" data-i="' + i + '" aria-label="' + (m.lang === "en" ? "Read aloud" : "শুনুন") + '">' + ICON.sound + "<span>" + (m.lang === "en" ? "Listen" : "শুনুন") + "</span></button></div>";
    return '<div class="msg bot" data-m="' + i + '"><div class="bub" lang="' + (m.lang === "en" ? "en" : "bn") + '">' + rich(m.text) + foot + tools + "</div></div>";
  }

  function draw(){
    if(typing){ clearTimeout(typing.t); typing = null; logEl.removeAttribute("aria-busy"); }
    var hello = '<div class="msg bot"><div class="bub"><p>' + T("আসসালামু আলাইকুম! আমি বিদেশে কাজে যাওয়ার খরচ, এজেন্ট যাচাই, কাগজপত্র, দূতাবাস আর বিপদের সময় কী করবেন, এসব নিয়ে সহজ ভাষায় সাহায্য করি।", "Hello! I help in simple words with costs of working abroad, checking agents, papers, embassies and what to do in trouble.") + "</p></div></div>";
    logEl.innerHTML = hello + log.map(bubble).join("") + (busy ? '<div class="msg bot"><div class="bub dots" aria-label="' + T("উত্তর লেখা হচ্ছে", "Writing an answer") + '"><i></i><i></i><i></i></div></div>' : "");
    logEl.scrollTop = logEl.scrollHeight;
  }

  function part(full, n){
    var t = full.slice(0, n);
    var cut = t.lastIndexOf("[");
    if(cut > -1 && t.indexOf(")", cut) === -1) t = t.slice(0, cut);
    t = t.replace(/https?:\/\/\S*$/, "");
    if((t.match(/\*\*/g) || []).length % 2) t += "**";
    return t;
  }
  function type(i){
    var m = log[i], full = String(m.text);
    var node = logEl.querySelector('[data-m="' + i + '"] .bub');
    if(!node || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var extra = node.querySelectorAll(".msg-src,.msg-t");
    extra.forEach(function(x){ x.hidden = true; });
    var body = document.createElement("div"); node.insertBefore(body, node.firstChild);
    Array.prototype.slice.call(node.children).forEach(function(x){ if(x !== body && !x.classList.contains("msg-src") && !x.classList.contains("msg-t")) x.remove(); });
    var n = 0, step = Math.max(2, Math.ceil(full.length / 110));
    logEl.setAttribute("aria-busy", "true");
    typing = {};
    (function tick(){
      var near = logEl.scrollHeight - logEl.scrollTop - logEl.clientHeight < 60;
      n = Math.min(full.length, n + step);
      var h = rich(part(full, n));
      if(n < full.length){ var c = '<span class="caret" aria-hidden="true"></span>'; h = /<\/(p|li)>(<\/[uo]l>)?$/.test(h) ? h.replace(/<\/(p|li)>(<\/[uo]l>)?$/, function(x){ return c + x; }) : h + c; }
      body.innerHTML = h;
      if(near) logEl.scrollTop = logEl.scrollHeight;
      if(n < full.length){ typing.t = setTimeout(tick, 22); return; }
      typing = null; logEl.removeAttribute("aria-busy");
      body.outerHTML = rich(full);
      extra.forEach(function(x){ x.hidden = false; });
      if(near) logEl.scrollTop = logEl.scrollHeight;
    })();
  }

  function grow(){ ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 132) + "px"; ta.style.overflowY = ta.scrollHeight > 132 ? "auto" : "hidden"; }

  function stopVoice(){
    speakId++;
    if(player){ try{ player.pause(); }catch(e){} player = null; }
    if("speechSynthesis" in window) window.speechSynthesis.cancel();
    box.querySelectorAll(".chat-say.wait").forEach(function(b){ b.classList.remove("wait"); b.removeAttribute("aria-busy"); });
    box.querySelectorAll(".chat-say.on").forEach(function(b){ b.classList.remove("on"); });
    if(rec){ try{ rec.abort(); }catch(e){} rec = null; micBtn.classList.remove("on"); }
  }

  function plainText(m){
    return m.text.replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/https?:\/\/\S+/g, "").replace(/^\s*[-*•]\s+/gm, "");
  }
  function local(m, btn){
    if(!("speechSynthesis" in window)) return false;
    var bn = m.lang !== "en";
    var v = window.speechSynthesis.getVoices().filter(function(x){ return x.lang.toLowerCase().indexOf(bn ? "bn" : "en") === 0; })[0];
    if(!v) return false;
    var u = new SpeechSynthesisUtterance(plainText(m));
    u.lang = v.lang; u.voice = v;
    u.onend = u.onerror = function(){ btn.classList.remove("on"); };
    btn.classList.add("on");
    window.speechSynthesis.speak(u);
    return true;
  }
  function play(url, btn){
    player.src = url;
    player.onended = player.onerror = function(){ btn.classList.remove("on"); };
    btn.classList.add("on");
    var p = player.play();
    if(p && p.catch) p.catch(function(){ btn.classList.remove("on"); PS.toast(T("আবার চাপুন, শোনা যাবে।", "Tap again to listen.")); });
  }
  function say(i, btn){
    var m = log[i]; if(!m) return;
    var was = btn.classList.contains("on") || btn.classList.contains("wait");
    stopVoice(); if(was) return;
    var key = (m.lang === "en" ? "en:" : "bn:") + m.text;
    player = new Audio();
    if(clips[key]){ play(clips[key], btn); return; }
    player.src = SILENT; var warm = player.play(); if(warm && warm.catch) warm.catch(function(){});
    var id = speakId, me = player;
    btn.classList.add("wait"); btn.setAttribute("aria-busy", "true");
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = ctl ? setTimeout(function(){ ctl.abort(); }, 45000) : 0;
    fetch(PS.API + "/chat/speak", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({text:plainText(m).slice(0, 2900), lang:m.lang === "en" ? "en" : "bn"}), signal:ctl ? ctl.signal : undefined})
      .then(function(r){ clearTimeout(timer); if(!r.ok) throw r.status; return r.blob(); })
      .then(function(b){
        if(!b || b.size < 1000) throw 0;
        clips[key] = URL.createObjectURL(b);
        if(id !== speakId || player !== me) return;
        btn.classList.remove("wait"); btn.removeAttribute("aria-busy");
        play(clips[key], btn);
      }, function(code){
        if(id !== speakId) return;
        btn.classList.remove("wait"); btn.removeAttribute("aria-busy");
        player = null;
        if(!local(m, btn)) PS.toast(code === 429 ? T("অল্প সময়ে অনেকবার চাপা হয়েছে। এক মিনিট পরে আবার শুনুন।", "Too many in a short time. Try again in a minute.") : T("এখন শোনানো যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।", "Can't play the voice right now. Please try again shortly."));
      });
  }

  function listen(){
    if(rec){ stopVoice(); return; }
    stopVoice();
    rec = new SR();
    rec.lang = PS.lang === "bn" ? "bn-BD" : "en-US";
    rec.interimResults = true; rec.maxAlternatives = 1;
    var base = ta.value ? ta.value.replace(/\s*$/, " ") : "";
    rec.onresult = function(e){
      var t = "";
      for(var k = 0; k < e.results.length; k++) t += e.results[k][0].transcript;
      ta.value = base + t; grow();
    };
    rec.onerror = function(e){
      if(e.error === "not-allowed" || e.error === "service-not-allowed") PS.toast(T("মাইক্রোফোনের অনুমতি দিন, তারপর আবার চাপুন।", "Allow the microphone, then tap again."));
      else if(e.error !== "aborted" && e.error !== "no-speech") PS.toast(T("কথা বোঝা গেল না, আবার চেষ্টা করুন।", "Couldn't catch that, please try again."));
    };
    rec.onend = function(){ rec = null; micBtn.classList.remove("on"); micBtn.setAttribute("aria-pressed", "false"); ta.focus(); };
    try{ rec.start(); micBtn.classList.add("on"); micBtn.setAttribute("aria-pressed", "true"); }catch(e){ rec = null; }
  }

  function post(history){
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = ctl ? setTimeout(function(){ ctl.abort(); }, 45000) : 0;
    return fetch(PS.API + "/chat", {method:"POST", headers:{"Content-Type":"application/json", "Accept":"application/json"}, body:JSON.stringify({messages:history, page:location.pathname.toLowerCase().replace(/[^a-z0-9\-\/]/g, "").slice(0, 80) || "/", lang:PS.lang}), signal:ctl ? ctl.signal : undefined})
      .then(function(r){ clearTimeout(timer); if(!r.ok) throw r.status; return r.json(); });
  }

  function ask(text){
    text = String(text || "").trim().slice(0, 1200);
    if(!text || busy) return;
    stopVoice();
    var lost = !box.contains(document.activeElement) || document.activeElement.classList.contains("chip");
    roll(); log.push({role:"user", text:text}); busy = true; save(); draw(); sugg();
    if(lost) (window.matchMedia("(min-width:761px)").matches ? ta : logEl).focus({preventScroll:true});
    ta.value = ""; grow(); sendBtn.disabled = true;
    var history = log.slice(-10).map(function(m){ return {role:m.role, text:String(m.text).slice(0, 1500)}; });
    post(history).then(function(r){
      log.push({role:"bot", text:r.text || "", lang:r.lang === "en" ? "en" : "bn", sources:r.sources || [], fresh:true});
    }, function(code){
      var en = /[a-z]/i.test(text) && !/[ঀ-৿]/.test(text) && PS.lang === "en";
      log.push({role:"bot", lang:en ? "en" : "bn", sources:[], err:true, text:navigator.onLine === false ?
        (en ? "You're offline. When the internet is back, ask again. The guides and cost check still work." : "আপনি অফলাইনে আছেন। ইন্টারনেট ফিরলে আবার প্রশ্ন করুন। গাইড আর খরচ যাচাই এখনো চলবে।") :
        (code === 429 ? (en ? "Too many questions in a short time. Please wait a minute and ask again." : "অল্প সময়ে অনেক প্রশ্ন এসেছে। এক মিনিট পরে আবার জিজ্ঞেস করুন।") :
        (en ? "Sorry, I couldn't answer just now. Please try again in a moment." : "দুঃখিত, এখন উত্তর দিতে পারছি না। একটু পরে আবার চেষ্টা করুন।"))});
    }).then(function(){
      busy = false; sendBtn.disabled = false;
      log = log.filter(function(m, i){ return !m.err || i === log.length - 1; });
      var last = log.length - 1, fresh = log[last] && log[last].fresh;
      if(fresh) delete log[last].fresh;
      save(); draw(); sugg();
      if(fresh) type(last);
    });
  }

  function trap(e){
    if(e.key !== "Tab") return;
    var f = Array.prototype.filter.call(box.querySelectorAll("button,textarea,a[href],summary,[tabindex='0']"), function(x){ return !x.hidden && !x.disabled && x.offsetParent !== null; });
    if(!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
    else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
  }

  function open(){
    if(!box.hidden) return;
    opener = document.activeElement;
    box.hidden = false; draw(); grow();
    document.documentElement.classList.add("chat-open");
    fab.setAttribute("aria-expanded", "true");
    requestAnimationFrame(function(){ box.classList.add("on"); });
    setTimeout(function(){ if(window.matchMedia("(min-width:761px)").matches) ta.focus(); else box.querySelector('[data-a="close"]').focus(); }, 60);
  }
  function close(){
    if(box.hidden) return;
    stopVoice();
    box.classList.remove("on");
    document.documentElement.classList.remove("chat-open");
    fab.setAttribute("aria-expanded", "false");
    var done = function(){ box.hidden = true; };
    if(window.matchMedia("(prefers-reduced-motion: reduce)").matches) done(); else setTimeout(done, 220);
    (opener && document.contains(opener) ? opener : fab).focus();
  }
  PS.chat = {open:open, close:close, ask:function(q){ open(); ask(q); }};

  fab.addEventListener("click", function(){ box.hidden ? open() : close(); });
  box.addEventListener("keydown", trap);
  document.addEventListener("keydown", function(e){ if(e.key === "Escape" && !box.hidden){ e.preventDefault(); close(); } });
  box.addEventListener("click", function(e){
    var b = e.target.closest("button"); if(!b) return;
    var a = b.getAttribute("data-a");
    if(a === "close") close();
    else if(a === "fresh"){ stopVoice(); log = []; roll(); save(); draw(); sugg(); ta.focus(); }
    else if(a === "mic") listen();
    else if(b.hasAttribute("data-q")){ var q = shown[+b.getAttribute("data-q")]; if(q) ask(q.say); }
    else if(b.classList.contains("chat-say")) say(+b.getAttribute("data-i"), b);
  });
  form.addEventListener("submit", function(e){ e.preventDefault(); ask(ta.value); });
  ta.addEventListener("input", function(){ grow(); clearTimeout(sugT); sugT = setTimeout(function(){ sugg(ta.value.trim().length > 1 ? ta.value : ""); }, 120); });
  ta.addEventListener("keydown", function(e){
    if(e.key === "Enter" && !e.shiftKey && !e.isComposing && window.matchMedia("(hover:hover) and (pointer:fine)").matches){ e.preventDefault(); ask(ta.value); }
  });
  document.addEventListener("langchange", labels);
  window.addEventListener("pagehide", function(){ stopVoice(); for(var k in clips) URL.revokeObjectURL(clips[k]); clips = {}; });
  document.querySelectorAll(".js-chat").forEach(function(x){ x.addEventListener("click", function(e){ e.preventDefault(); open(); }); });

  document.body.appendChild(fab);
  document.body.appendChild(box);
  fab.setAttribute("aria-expanded", "false");
  labels();
  if(/[?&]chat=1\b/.test(location.search)) open();
})();
