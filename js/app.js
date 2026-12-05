(function(){
  var PS = window.PS = {};
  var KEY = "ps_state_v1";

  function get(k, d){ try{ var v = localStorage.getItem(k); return v === null ? d : v; }catch(e){ return d; } }
  function put(k, v){ try{ localStorage.setItem(k, v); }catch(e){} }

  PS.lang = get("ps_lang", "bn");
  PS.big = get("ps_big", "0") === "1";
  var CN = {"Saudi Arabia":"সৌদি আরব","Qatar":"কাতার","Kuwait":"কুয়েত","Malaysia":"মালয়েশিয়া","Oman":"ওমান","Bahrain":"বাহরাইন","Singapore":"সিঙ্গাপুর","UAE":"সংযুক্ত আরব আমিরাত","Libya":"লিবিয়া","Cambodia":"কম্বোডিয়া"};
  PS.country = function(x){ return PS.lang === "bn" && CN[x] ? CN[x] : x; };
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

  var player = null;
  function stopAudio(){
    if(player){ player.pause(); player = null; }
    if("speechSynthesis" in window) window.speechSynthesis.cancel();
    document.querySelectorAll(".listen.on").forEach(function(x){ x.classList.remove("on"); });
  }
  function speak(text, btn){
    if(!("speechSynthesis" in window)){ PS.toast(PS.L("এই ব্রাউজারে শোনার সুবিধা নেই", "Listening is not supported in this browser")); return; }
    var u = new SpeechSynthesisUtterance(text);
    u.lang = PS.lang === "bn" ? "bn-BD" : "en-US";
    var vs = window.speechSynthesis.getVoices(), want = PS.lang === "bn" ? "bn" : "en";
    var v = vs.filter(function(x){ return x.lang.toLowerCase().indexOf(want) === 0; })[0];
    if(v) u.voice = v; else if(PS.lang === "bn") PS.toast(PS.L("এই ফোনে বাংলা কণ্ঠ নেই। সেটিংসে বাংলা ভয়েস ডাউনলোড করুন।", "No Bangla voice on this device. Install one in your phone settings."));
    u.onend = function(){ if(btn) btn.classList.remove("on"); };
    window.speechSynthesis.speak(u);
  }
  PS.listen = function(text, audio, btn){
    var was = btn && btn.classList.contains("on");
    stopAudio();
    if(was) return;
    if(btn) btn.classList.add("on");
    if(audio && PS.lang === "bn"){
      var a = new Audio(audio);
      a.onended = function(){ if(btn) btn.classList.remove("on"); player = null; };
      a.onerror = function(){ player = null; speak(text, btn); };
      player = a;
      var pr = a.play(); if(pr && pr.catch) pr.catch(function(){ player = null; speak(text, btn); });
    } else speak(text, btn);
  };

  PS.shrink = function(file, cb){
    var r = new FileReader();
    r.onload = function(){
      var img = new Image();
      img.onload = function(){
        var m = 900, k = Math.min(1, m / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        cb(c.toDataURL("image/jpeg", 0.65));
      };
      img.src = r.result;
    };
    r.readAsDataURL(file);
  };

  PS.lightbox = function(src){
    var bg = document.createElement("div"); bg.className = "modal-bg open";
    bg.innerHTML = '<div class="modal lb"><img alt="" src="' + src + '"><div class="row"><button class="btn alt" type="button">' + PS.L("বন্ধ করুন", "Close") + '</button></div></div>';
    bg.addEventListener("click", function(e){ if(e.target === bg || e.target.tagName === "BUTTON") bg.remove(); });
    document.body.appendChild(bg);
  };

  var ICONS = {
    shield:'<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 3 6 10v13c0 11 7.5 19.5 18 22 10.5-2.5 18-11 18-22V10L24 3z" fill="#0b4f9c"/><path d="M15 24l6 6 12-13" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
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
    document.querySelectorAll(".js-lang").forEach(function(lb){ lb.textContent = PS.lang === "bn" ? "EN" : "বাংলা"; });
    var tt = document.body.getAttribute(PS.lang === "en" ? "data-title-en" : "data-title-bn");
    if(tt) document.title = tt;
  };

  function wire(){
    var root = document.documentElement;
    root.classList.toggle("big", PS.big);
    document.querySelectorAll(".js-big").forEach(function(bb){
      bb.setAttribute("aria-pressed", PS.big);
      bb.onclick = function(){
        PS.big = !PS.big; put("ps_big", PS.big ? "1" : "0"); root.classList.toggle("big", PS.big);
        document.querySelectorAll(".js-big").forEach(function(x){ x.setAttribute("aria-pressed", PS.big); });
      };
    });
    document.querySelectorAll(".js-lang").forEach(function(lb){
      lb.onclick = function(){ PS.lang = PS.lang === "bn" ? "en" : "bn"; put("ps_lang", PS.lang); PS.applyLang(); document.dispatchEvent(new Event("langchange")); };
    });
    var mb = document.getElementById("menuBtn"), nv = document.getElementById("nav");
    function setMenu(o){
      if(!nv) return;
      nv.classList.toggle("open", o); document.body.classList.toggle("menu-open", o);
      if(mb) mb.setAttribute("aria-expanded", o);
    }
    if(mb && nv){
      mb.onclick = function(){ setMenu(!nv.classList.contains("open")); };
      nv.addEventListener("click", function(e){ if(e.target.closest("a")) setMenu(false); });
      var sc = document.getElementById("scrim"); if(sc) sc.onclick = function(){ setMenu(false); };
      document.querySelectorAll(".js-more").forEach(function(m){ m.onclick = function(){ setMenu(!nv.classList.contains("open")); }; });
    }
    var subs = document.querySelectorAll(".has-sub");
    subs.forEach(function(li){
      var bt = li.querySelector(".navbtn");
      bt.addEventListener("click", function(e){ e.stopPropagation(); var o = li.classList.toggle("open"); bt.setAttribute("aria-expanded", o); });
    });
    document.addEventListener("click", function(e){ subs.forEach(function(li){ if(!li.contains(e.target)){ li.classList.remove("open"); li.querySelector(".navbtn").setAttribute("aria-expanded", "false"); } }); });
    document.addEventListener("keydown", function(e){
      if(e.key === "Escape"){ setMenu(false); subs.forEach(function(li){ li.classList.remove("open"); }); }
    });
    window.addEventListener("resize", function(){ if(window.innerWidth > 980) setMenu(false); });
    var page = document.body.getAttribute("data-page");
    document.querySelectorAll(".tabbar [data-k]").forEach(function(a){ if(a.getAttribute("data-k") === page){ a.classList.add("on"); a.setAttribute("aria-current", "page"); } });
    var tt = document.getElementById("toTop");
    if(tt){
      var tick = false;
      window.addEventListener("scroll", function(){
        if(tick) return; tick = true;
        requestAnimationFrame(function(){ tt.classList.toggle("show", window.scrollY > 700); tick = false; });
      }, {passive:true});
    }
  }

  document.addEventListener("DOMContentLoaded", function(){
    wire(); PS.applyLang();
    document.dispatchEvent(new Event("psready"));
  });
})();
