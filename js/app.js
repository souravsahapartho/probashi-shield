(function(){
  var PS = window.PS = {};
  var KEY = "ps_state_v1";

  function get(k, d){ try{ var v = localStorage.getItem(k); return v === null ? d : v; }catch(e){ return d; } }
  function put(k, v){ try{ localStorage.setItem(k, v); }catch(e){} }

  PS.lang = get("ps_lang", "bn");
  PS.big = get("ps_big", "0") === "1";
  PS.L = function(bn, en){ return PS.lang === "bn" ? bn : en; };
  PS.n = function(num){
    var s = Number(num).toLocaleString(PS.lang === "bn" ? "bn-BD" : "en-US");
    return s;
  };
  PS.taka = function(num){ return PS.n(num) + (PS.lang === "bn" ? " টাকা" : " BDT"); };

  var state;
  try{ state = JSON.parse(get(KEY, "null")); }catch(e){ state = null; }
  if(!state || state.version !== window.PS_SEED.version){
    state = JSON.parse(JSON.stringify(window.PS_SEED));
    state.vault = []; state.tracker = []; state.mine = [];
    put(KEY, JSON.stringify(state));
  }
  PS.state = state;
  PS.save = function(){ put(KEY, JSON.stringify(state)); };
  PS.reset = function(){ try{ localStorage.removeItem(KEY); }catch(e){} location.reload(); };

  PS.statusMap = {
    verified:{c:"ok",bn:"যাচাইকৃত",en:"Verified"},
    expired:{c:"warn",bn:"লাইসেন্সের মেয়াদ শেষ",en:"Licence expired"},
    suspended:{c:"bad",bn:"সাময়িক বাতিল",en:"Suspended"},
    review:{c:"warn",bn:"পর্যালোচনাধীন",en:"Under review"},
    notfound:{c:"bad",bn:"তালিকায় নেই",en:"Not found"}
  };
  PS.badge = function(status){
    var m = PS.statusMap[status] || PS.statusMap.notfound;
    return '<span class="badge ' + m.c + '">' + PS.L(m.bn, m.en) + '</span>';
  };
  PS.agentName = function(a){ return PS.lang === "bn" ? a.name : a.nameEn; };
  PS.esc = function(s){ return String(s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); };

  PS.toast = function(msg){
    var t = document.createElement("div");
    t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function(){ t.remove(); }, 2800);
  };

  PS.confirm = function(title, body, okLabel, cb, danger){
    var bg = document.getElementById("modalBg");
    if(!bg){
      bg = document.createElement("div"); bg.id = "modalBg"; bg.className = "modal-bg";
      bg.innerHTML = '<div class="modal" role="dialog" aria-modal="true"><h3 id="mTitle"></h3><p id="mBody"></p><div class="row"><button class="btn alt" id="mNo"></button><button class="btn" id="mYes"></button></div></div>';
      document.body.appendChild(bg);
      bg.addEventListener("click", function(e){ if(e.target === bg) bg.classList.remove("open"); });
    }
    bg.querySelector("#mTitle").textContent = title;
    bg.querySelector("#mBody").textContent = body;
    var no = bg.querySelector("#mNo"), yes = bg.querySelector("#mYes");
    no.textContent = PS.L("বাতিল", "Cancel");
    yes.textContent = okLabel; yes.className = "btn" + (danger ? " danger" : "");
    var y2 = yes.cloneNode(true); yes.parentNode.replaceChild(y2, yes);
    y2.addEventListener("click", function(){ bg.classList.remove("open"); cb(); });
    no.onclick = function(){ bg.classList.remove("open"); };
    bg.classList.add("open"); y2.focus();
  };

  PS.listen = function(text){
    if(!("speechSynthesis" in window)){ PS.toast(PS.L("এই ব্রাউজারে শোনার সুবিধা নেই", "Listening is not supported in this browser")); return; }
    window.speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text);
    u.lang = PS.lang === "bn" ? "bn-BD" : "en-US";
    window.speechSynthesis.speak(u);
  };

  var ICONS = {
    shield:'<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 3 6 10v13c0 11 7.5 19.5 18 22 10.5-2.5 18-11 18-22V10L24 3z" fill="#0b5d3b"/><path d="M15 24l6 6 12-13" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    search:'<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/></svg>',
    coin:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 9.5c0-1 1.3-1.5 3-1.5s3 .6 3 1.7c0 2.3-6 1.2-6 3.6 0 1.1 1.3 1.7 3 1.7s3-.5 3-1.5"/></svg>',
    doc:'<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/></svg>',
    list:'<svg viewBox="0 0 24 24"><path d="M9 6h12M9 12h12M9 18h12"/><path d="M3 6l1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/></svg>',
    flag:'<svg viewBox="0 0 24 24"><path d="M5 21V4M5 4h12l-2 4 2 4H5"/></svg>',
    book:'<svg viewBox="0 0 24 24"><path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1z"/><path d="M12 6v14"/></svg>',
    wallet:'<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/></svg>',
    users:'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6M17 11a3 3 0 100-6M21.5 20c0-2.6-1.7-4.6-4-5.5"/></svg>',
    phone:'<svg viewBox="0 0 24 24"><rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/></svg>',
    lock:'<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>',
    alert:'<svg viewBox="0 0 24 24"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/></svg>'
  };
  PS.icon = function(n){ return ICONS[n] || ""; };

  var NAV = [
    ["index.html","হোম","Home","home"],
    ["check-agent.html","এজেন্ট যাচাই","Check agent","agent"],
    ["cost-check.html","খরচ যাচাই","Cost check","cost"],
    ["scan-offer.html","অফার স্ক্যান","Scan offer","scan"],
    ["tracker.html","ধাপ ট্র্যাকার","Step tracker","tracker"],
    ["vault.html","রসিদ খাতা","Receipt book","vault"],
    ["report.html","অভিযোগ","Report","report"],
    ["agents.html","যাচাইকৃত এজেন্ট","Verified agents","agents"],
    ["learn.html","শিখুন","Learn","learn"],
    ["about.html","প্রকল্প পরিচিতি","About","about"]
  ];

  function root(){ return document.body.getAttribute("data-root") || ""; }

  function build(){
    var page = document.body.getAttribute("data-page") || "";
    var r = root();
    var nav = NAV.map(function(n){
      return '<li><a href="' + r + n[0] + '"' + (n[3] === page ? ' class="on" aria-current="page"' : '') + ' data-bn="' + n[1] + '" data-en="' + n[2] + '">' + n[1] + '</a></li>';
    }).join("");
    var h = '<a class="sr" href="#main">' + PS.L("মূল অংশে যান", "Skip to content") + '</a>' +
      '<div class="topstrip"><div class="wrap"><span data-en="Prototype for Aethermind 2026. All people, agents and figures in the demo are sample data.">প্রোটোটাইপ (Aethermind 2026)। ডেমোর সব মানুষ, এজেন্ট ও সংখ্যা নমুনা তথ্য।</span><span>BUCC · SDG 10.7</span></div></div>' +
      '<div class="flagbar"></div>' +
      '<header class="site-header"><div class="wrap bar">' +
      '<a class="brand" href="' + r + 'index.html">' + ICONS.shield + '<div><b data-en="Probashi Shield">প্রবাসী শিল্ড</b><span data-en="Safe migration, from the first step">নিরাপদ অভিবাসন, প্রথম ধাপ থেকেই</span></div></a>' +
      '<div class="tools">' +
      '<button class="tbtn txt" id="bigBtn" aria-pressed="false" title="Text size" data-en="A+">বড় লেখা</button>' +
      '<button class="tbtn txt" id="langBtn" title="Language">EN</button>' +
      '<button class="tbtn" id="menuBtn" aria-expanded="false" data-en="Menu">মেনু</button>' +
      '</div></div></header>' +
      '<nav class="navbar" id="nav" aria-label="Main"><ul>' + nav + '</ul></nav>';
    var hd = document.getElementById("site-header");
    if(hd) hd.innerHTML = h;

    var f = '<footer class="site-footer"><div class="wrap"><div class="cols">' +
      '<div><h4 data-en="Probashi Shield">প্রবাসী শিল্ড</h4><p data-en="A free tool that helps aspiring migrant workers check agents, costs and job offers before paying anything.">বিদেশ যেতে ইচ্ছুক কর্মীদের টাকা দেওয়ার আগে এজেন্ট, খরচ ও অফার যাচাই করতে সাহায্য করার একটি বিনামূল্যের টুল।</p></div>' +
      '<div><h4 data-en="Services">সেবা</h4><ul><li><a href="' + r + 'check-agent.html" data-en="Check an agent">এজেন্ট যাচাই</a></li><li><a href="' + r + 'cost-check.html" data-en="Check costs">খরচ যাচাই</a></li><li><a href="' + r + 'report.html" data-en="Report a scam">অভিযোগ জানান</a></li></ul></div>' +
      '<div><h4 data-en="Official sources">সরকারি উৎস</h4><ul><li><a href="https://bmet.gov.bd" target="_blank" rel="noopener">BMET</a></li><li><a href="https://baira.org.bd" target="_blank" rel="noopener">BAIRA</a></li><li><a href="' + r + 'admin/index.html" data-en="Admin panel (demo)">অ্যাডমিন প্যানেল (ডেমো)</a></li></ul></div>' +
      '</div><div class="legal" data-en="This prototype does not replace official verification. Always confirm with BMET and your local District Employment and Manpower Office (DEMO). Sample agents and reports are fictional.">এই প্রোটোটাইপ সরকারি যাচাইয়ের বিকল্প নয়। সবসময় বিএমইটি ও স্থানীয় জেলা কর্মসংস্থান ও জনশক্তি অফিসে (DEMO) নিশ্চিত হয়ে নিন। নমুনা এজেন্ট ও অভিযোগ কাল্পনিক।</div></div></footer>';
    var ft = document.getElementById("site-footer");
    if(ft) ft.innerHTML = f;
  }

  PS.applyLang = function(scope){
    var s = scope || document;
    s.querySelectorAll("[data-en]").forEach(function(el){
      if(!el.hasAttribute("data-bn")) el.setAttribute("data-bn", el.innerHTML);
      el.innerHTML = PS.lang === "bn" ? el.getAttribute("data-bn") : el.getAttribute("data-en");
    });
    s.querySelectorAll("[data-ph-en]").forEach(function(el){
      el.setAttribute("placeholder", PS.lang === "bn" ? el.getAttribute("data-ph-bn") : el.getAttribute("data-ph-en"));
    });
    document.documentElement.lang = PS.lang === "bn" ? "bn" : "en";
    var lb = document.getElementById("langBtn"); if(lb) lb.textContent = PS.lang === "bn" ? "EN" : "বাংলা";
    var title = document.body.getAttribute("data-title-en");
    if(title && PS.lang === "en") document.title = title + " | Probashi Shield";
    else if(document.body.getAttribute("data-title-bn")) document.title = document.body.getAttribute("data-title-bn") + " | প্রবাসী শিল্ড";
  };

  function wire(){
    document.documentElement.classList.toggle("big", PS.big);
    var bb = document.getElementById("bigBtn");
    if(bb){ bb.setAttribute("aria-pressed", PS.big); bb.onclick = function(){ PS.big = !PS.big; put("ps_big", PS.big ? "1" : "0"); document.documentElement.classList.toggle("big", PS.big); bb.setAttribute("aria-pressed", PS.big); }; }
    var lb = document.getElementById("langBtn");
    if(lb) lb.onclick = function(){ PS.lang = PS.lang === "bn" ? "en" : "bn"; put("ps_lang", PS.lang); PS.applyLang(); document.dispatchEvent(new Event("langchange")); };
    var mb = document.getElementById("menuBtn"), nv = document.getElementById("nav");
    if(mb && nv) mb.onclick = function(){ var o = nv.classList.toggle("open"); mb.setAttribute("aria-expanded", o); };
  }

  document.addEventListener("DOMContentLoaded", function(){
    build(); wire(); PS.applyLang();
    document.dispatchEvent(new Event("psready"));
  });
})();
