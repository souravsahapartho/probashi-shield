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
    var keep = state || {};
    state = JSON.parse(JSON.stringify(window.PS_SEED));
    state.vault = Array.isArray(keep.vault) ? keep.vault : [];
    state.tracker = Array.isArray(keep.tracker) ? keep.tracker : [];
    state.scans = Array.isArray(keep.scans) ? keep.scans : [];
    state.mine = Array.isArray(keep.mine) ? keep.mine : [];
    if(Array.isArray(keep.reports)) state.reports = keep.reports.filter(function(r){ return r.by === "U-demo"; }).concat(state.reports);
    put(KEY, JSON.stringify(state));
  }
  if(!Array.isArray(state.scans)) state.scans = [];
  PS.state = state;
  PS.save = function(){ try{ localStorage.setItem(KEY, JSON.stringify(state)); return true; }catch(e){ PS.toast(PS.L("সংরক্ষণের জায়গা ভরে গেছে। কিছু ছবি মুছে আবার চেষ্টা করুন।", "Storage is full. Delete some photos and try again.")); return false; } };
  PS.reset = function(){ try{ localStorage.removeItem(KEY); }catch(e){} location.reload(); };

  PS.API = "/py";
  PS.token = get("ps_token", "");
  try{ PS.user = JSON.parse(get("ps_user", "null")); }catch(e){ PS.user = null; }
  if(!PS.token) PS.user = null;
  PS.HOUR = 60 * 60 * 1000;
  PS.since = Number(get("ps_since", "0")) || 0;
  if(PS.token && !PS.since){ PS.since = Date.now(); put("ps_since", String(PS.since)); }
  PS.setSession = function(token, user){
    var fresh = token && token !== PS.token;
    PS.token = token || ""; PS.user = token ? user : null;
    if(fresh) PS.since = Date.now();
    if(!token) PS.since = 0;
    try{
      if(token){ localStorage.setItem("ps_token", token); localStorage.setItem("ps_user", JSON.stringify(user)); if(fresh) localStorage.setItem("ps_since", String(PS.since)); }
      else { localStorage.removeItem("ps_token"); localStorage.removeItem("ps_user"); localStorage.removeItem("ps_since"); }
    }catch(e){}
  };
  var ERR = {
    bad_login:"নম্বর, ইমেইল বা পাসওয়ার্ড মেলেনি।",
    already_registered:"এই নম্বর বা ইমেইলে আগেই অ্যাকাউন্ট আছে। লগইন করুন।",
    bad_phone:"০১৭১২৩৪৫৬৭৮ এর মতো একটি বাংলাদেশি মোবাইল নম্বর দিন।",
    bad_email:"সঠিক ইমেইল ঠিকানা দিন।",
    contact_required:"মোবাইল নম্বর বা ইমেইল দিন।",
    session_expired:"অনেকক্ষণ পার হয়েছে। আবার লগইন করুন।",
    login_required:"আগে লগইন করুন।",
    invalid_session:"আবার লগইন করুন।",
    bad_photo:"ছবিটি নেওয়া গেল না। ২ এমবির ছোট JPG বা PNG ছবি দিন।",
    consent_required:"সম্মতির ঘরে টিক দিন।",
    already_reviewed:"এটি আগেই পর্যালোচনা হয়ে গেছে।",
    forbidden:"এই কাজের অনুমতি আপনার নেই।",
    offline:"ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।",
    busy:"সার্ভার এখন একটু ব্যস্ত। কয়েক সেকেন্ড পরে আবার চেষ্টা করুন।",
    server_error:"আমাদের দিকে একটা সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করুন।",
    bad_date:"পেমেন্টের তারিখ ঠিক আছে কি না দেখুন।",
    agency_not_found:"এই আরএল নম্বর বিএমইটির তালিকায় নেই। নম্বরটি আবার দেখুন।",
    already_claimed:"অন্য একটি অ্যাকাউন্ট আগেই এই লাইসেন্স যাচাই করিয়েছে।",
    claim_locked:"পর্যালোচনা চলার সময় তথ্য বদলানো যায় না।",
    no_claim:"আগে লাইসেন্স নম্বর সংরক্ষণ করুন।",
    bad_file:"ফাইলটি নেওয়া গেল না। ২ এমবির ছোট PDF, JPG বা PNG দিন।",
    licence_doc_required:"আগে লাইসেন্স সনদ জমা দিন।",
    plan_required:"এটি প্রোফাইল প্লাস প্ল্যানের অংশ।",
    already_subscribed:"প্ল্যানটি আগেই চালু আছে।",
    no_plan:"বন্ধ করার মতো কোনো প্ল্যান নেই।",
    note_required:"কী ঠিক করতে হবে তা নোটে লিখুন।",
    licence_not_active:"বিএমইটির তালিকায় এই লাইসেন্স চালু দেখাচ্ছে না।",
    not_found:"খুঁজে পাওয়া যায়নি।",
    too_many_keys:"একসাথে ৫টির বেশি কী রাখা যায় না। পুরোনো একটি বাতিল করুন।",
    rate_limited:"অনেকবার চেষ্টা হয়েছে। একটু পরে আবার করুন।",
    too_many_tries:"অনেকবার ভুল হয়েছে। ১৫ মিনিট পরে আবার চেষ্টা করুন।",
    too_large:"ফাইলটি অনেক বড়। ছোট করে আবার দিন।"
  };
  PS.errText = function(err){
    var code = err && err.code;
    if(PS.lang === "bn") return ERR[code] || "কিছু একটা ভুল হয়েছে। তথ্যগুলো দেখে আবার চেষ্টা করুন।";
    return (err && err.message) || "Something went wrong. Check the details and try again.";
  };
  PS.api = function(method, path, body){
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = ctl ? setTimeout(function(){ ctl.abort(); }, 12000) : 0;
    var headers = {"Accept":"application/json"};
    if(body !== undefined) headers["Content-Type"] = "application/json";
    if(PS.token) headers.Authorization = "Bearer " + PS.token;
    return fetch(PS.API + path, {method:method, headers:headers, body:body === undefined ? undefined : JSON.stringify(body), signal:ctl ? ctl.signal : undefined})
      .catch(function(){ throw {status:0, code:"offline"}; })
      .then(function(r){
        clearTimeout(timer);
        if(r.status === 204) return null;
        return r.json().catch(function(){ return {}; }).then(function(j){
          if(r.ok) return j;
          var d = j && j.detail, err = {status:r.status, code:d && d.code, message:d && d.message};
          if(Array.isArray(d)){ err.code = "invalid"; err.fields = d.map(function(x){ return x.loc && x.loc[x.loc.length - 1]; }); }
          if(r.status === 401 && PS.token){ PS.setSession(""); renderAccount(); document.dispatchEvent(new Event("pssession")); if(err.code === "session_expired") timedOut(); }
          throw err;
        });
      });
  };
  var onlineP = null;
  PS.online = function(){
    if(onlineP) return onlineP;
    var cached = null;
    try{ cached = JSON.parse(sessionStorage.getItem("ps_online") || "null"); }catch(e){}
    if(cached && cached.ok && Date.now() - cached.t < 120000){ onlineP = Promise.resolve(true); return onlineP; }
    function ping(){ return PS.api("GET", "/health").then(function(h){ return !!(h && h.ok); }, function(){ return false; }); }
    onlineP = ping().then(function(ok){
      return ok ? ok : new Promise(function(r){ setTimeout(r, 1500); }).then(ping);
    }).then(function(ok){
      try{ if(ok) sessionStorage.setItem("ps_online", JSON.stringify({ok:true, t:Date.now()})); else sessionStorage.removeItem("ps_online"); }catch(e){}
      return ok;
    });
    return onlineP;
  };
  PS.modeNote = function(el, ok, needLogin){
    if(!el) return;
    var msg, cls = "notice info";
    if(!ok){ cls = "notice warn"; msg = PS.L("ডেমো মোড: সার্ভারে যোগাযোগ করা যাচ্ছে না, তাই তথ্য শুধু এই ফোনে থাকবে।", "Demo mode: the server can't be reached, so data stays on this phone only."); }
    else if(needLogin && !PS.user) msg = PS.L('তথ্য সব ফোনে রাখতে <a href="/login?next=' + encodeURIComponent(location.pathname) + '">লগইন করুন</a>। লগইন ছাড়া তথ্য শুধু এই ফোনে থাকবে।', 'To keep your data on every phone, <a href="/login?next=' + encodeURIComponent(location.pathname) + '">log in</a>. Without it, data stays on this phone only.');
    if(!msg){ el.innerHTML = ""; el.hidden = true; return; }
    el.hidden = false; el.innerHTML = '<div class="' + cls + '" role="status">' + msg + '</div>';
  };
  function renderAccount(){
    var here = location.pathname.indexOf("/login") === 0 ? "" : "next=" + encodeURIComponent(location.pathname + location.search);
    document.querySelectorAll(".js-acct").forEach(function(a){
      a.textContent = PS.user ? PS.L("আমার অ্যাকাউন্ট", "My account") : PS.L("লগইন", "Log in");
      a.href = PS.user ? "/login" : "/login" + (here ? "?" + here : "");
    });
    document.querySelectorAll(".js-join").forEach(function(a){
      a.hidden = !!PS.user;
      a.textContent = PS.L("নতুন অ্যাকাউন্ট", "Sign up");
      a.href = "/login?join=1" + (here ? "&" + here : "");
    });
    document.querySelectorAll(".js-out").forEach(function(b){
      b.hidden = !PS.user;
      var t = PS.L("লগ আউট", "Log out");
      b.setAttribute("aria-label", t); b.title = t;
      var s = b.querySelector("span"); if(s) s.textContent = t;
    });
  }
  PS.renderAccount = renderAccount;

  PS.logout = function(why){
    var had = PS.token;
    if(had) PS.api("POST", "/auth/logout").catch(function(){});
    PS.setSession(""); renderAccount();
    document.dispatchEvent(new Event("pssession"));
    if(why === "timeout") timedOut();
    else if(had) PS.toast(PS.L("লগ আউট হয়েছে। আপনার তথ্য এই ফোনেই আছে।", "You are logged out. Your data is still on this phone."));
  };
  function timedOut(){
    var go = function(){ location.href = "/login" + (location.pathname.indexOf("/login") === 0 ? "" : "?next=" + encodeURIComponent(location.pathname + location.search)); };
    PS.confirm(PS.L("নিরাপত্তার জন্য লগ আউট করা হয়েছে", "Logged out for your safety"), PS.L("লগইনের ১ ঘণ্টা পার হয়েছে, তাই নিরাপত্তার জন্য আপনাকে নিজে থেকে লগ আউট করা হয়েছে। অন্য কেউ যেন আপনার অ্যাকাউন্ট খুলতে না পারে, সেজন্য এই নিয়ম। আপনার রসিদ, ধাপ আর অন্য তথ্য এই ফোনেই আছে। চাইলে আবার লগইন করুন।", "An hour has passed since you logged in, so you were logged out for your safety. This keeps anyone else from using your account. Your receipts, steps and other data are still on this phone. Log in again if you like."), PS.L("আবার লগইন", "Log in again"), go);
  }
  var warned = false;
  function watchSession(){
    if(!PS.token){ warned = false; return; }
    var left = PS.since + PS.HOUR - Date.now();
    if(left <= 0){ PS.logout("timeout"); return; }
    if(left <= 5 * 60 * 1000 && !warned){
      warned = true;
      PS.toast(PS.L("নিরাপত্তার জন্য ৫ মিনিটের মধ্যে আপনি নিজে থেকে লগ আউট হবেন।", "For your safety, you will be logged out within 5 minutes."));
    }
  }
  PS.watchSession = watchSession;
  setInterval(watchSession, 15000);
  document.addEventListener("visibilitychange", function(){ if(!document.hidden) watchSession(); });
  window.addEventListener("storage", function(e){
    if(e.key !== "ps_token" && e.key !== "ps_since") return;
    var tok = get("ps_token", "");
    PS.since = Number(get("ps_since", "0")) || 0;
    if(tok === PS.token) return;
    PS.token = tok;
    try{ PS.user = tok ? JSON.parse(get("ps_user", "null")) : null; }catch(x){ PS.user = null; }
    renderAccount(); document.dispatchEvent(new Event("pssession"));
  });

  PS.statusMap = {
    verified:{c:"ok",bn:"যাচাইকৃত",en:"Verified"},
    expired:{c:"warn",bn:"লাইসেন্সের মেয়াদ শেষ",en:"Licence expired"},
    suspended:{c:"bad",bn:"সাময়িক বাতিল",en:"Suspended"},
    review:{c:"warn",bn:"পর্যালোচনাধীন",en:"Under review"},
    active:{c:"ok",bn:"লাইসেন্স চালু",en:"Licence active"},
    cancelled:{c:"bad",bn:"লাইসেন্স বাতিল",en:"Licence cancelled"},
    server_locked:{c:"bad",bn:"লাইসেন্স লক করা",en:"Licence locked"},
    lapsed:{c:"warn",bn:"মেয়াদের তারিখ পার",en:"Validity date passed"},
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
      bg.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="mTitle" aria-describedby="mBody"><h3 id="mTitle"></h3><p id="mBody"></p><div class="row"><button class="btn alt" id="mNo"></button><button class="btn" id="mYes"></button></div></div>';
      document.body.appendChild(bg);
      bg.addEventListener("click", function(e){ if(e.target === bg) bg.close(); });
      bg.addEventListener("keydown", function(e){
        if(e.key === "Escape"){ e.preventDefault(); bg.close(); return; }
        if(e.key !== "Tab") return;
        var f = bg.querySelectorAll("button"), first = f[0], last = f[f.length - 1];
        if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
        else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
      });
      bg.close = function(){
        bg.classList.remove("open");
        if(bg.opener && document.contains(bg.opener)) bg.opener.focus();
        bg.opener = null;
      };
    }
    bg.opener = document.activeElement;
    bg.querySelector("#mTitle").textContent = title;
    bg.querySelector("#mBody").textContent = body;
    var no = bg.querySelector("#mNo"), yes = bg.querySelector("#mYes");
    no.textContent = PS.L("বাতিল", "Cancel");
    yes.textContent = okLabel; yes.className = "btn" + (danger ? " danger" : "");
    var y2 = yes.cloneNode(true); yes.parentNode.replaceChild(y2, yes);
    var done = false;
    y2.addEventListener("click", function(){ if(done) return; done = true; bg.close(); cb(); });
    no.onclick = function(){ bg.close(); };
    bg.classList.add("open"); (danger ? no : y2).focus();
  };

  var player = null;
  function stopAudio(){
    if(player){ player.pause(); player = null; }
    if("speechSynthesis" in window) window.speechSynthesis.cancel();
    document.querySelectorAll(".listen.on").forEach(function(x){ x.classList.remove("on"); });
  }
  document.addEventListener("langchange", stopAudio);
  window.addEventListener("pagehide", stopAudio);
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

  PS.shrink = function(file, cb, max, q){
    var r = new FileReader();
    r.onload = function(){
      var img = new Image();
      img.onload = function(){
        var m = max || 900, k = Math.min(1, m / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        cb(c.toDataURL("image/jpeg", q || 0.65));
      };
      img.onerror = function(){ PS.toast(PS.L("ছবিটি খোলা গেল না", "Could not open that image")); };
      img.src = r.result;
    };
    r.onerror = function(){ PS.toast(PS.L("ছবিটি পড়া গেল না", "Could not read that image")); };
    r.readAsDataURL(file);
  };

  PS.camera = function(cb, fallback, max, q){
    var md = navigator.mediaDevices;
    if(!md || !md.getUserMedia || !window.isSecureContext){ if(fallback) fallback(); return; }
    var stream = null, facing = "environment";
    var bg = document.createElement("div"); bg.className = "cam-bg"; bg.setAttribute("role", "dialog"); bg.setAttribute("aria-modal", "true");
    bg.innerHTML = '<div class="cam"><video playsinline muted autoplay></video><div class="cam-frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div><p class="cam-hint">' + PS.L("ব্রাউজার ক্যামেরার অনুমতি চাইলে “অনুমতি দিন” চাপুন। কাগজটি ফ্রেমের ভেতরে রাখুন।", "If the browser asks, tap Allow for the camera. Keep the paper inside the frame.") + '</p><div class="cam-bar"><button type="button" class="btn alt sm" data-c="x">' + PS.L("বাতিল", "Cancel") + '</button><button type="button" class="cam-shot" data-c="s" aria-label="' + PS.L("ছবি তুলুন", "Take photo") + '"></button><button type="button" class="btn alt sm" data-c="f">' + PS.L("ক্যামেরা বদলান", "Switch camera") + '</button></div></div>';
    var v = bg.querySelector("video");
    function stop(){ if(stream){ stream.getTracks().forEach(function(t){ t.stop(); }); stream = null; } }
    function close(){ stop(); document.removeEventListener("keydown", esc); bg.remove(); document.body.classList.remove("noscroll"); }
    function esc(e){ if(e.key === "Escape") close(); }
    function start(){
      stop();
      md.getUserMedia({video:{facingMode:{ideal:facing}, width:{ideal:1920}, height:{ideal:1080}}, audio:false}).then(function(st){
        stream = st; v.srcObject = st; var p = v.play(); if(p && p.catch) p.catch(function(){});
      }).catch(function(err){
        close();
        if(fallback) fallback(err && (err.name === "NotAllowedError" || err.name === "SecurityError") ? "denied" : "failed");
      });
    }
    bg.addEventListener("click", function(e){
      var b = e.target.closest("[data-c]"); if(!b) return;
      if(b.dataset.c === "x") close();
      if(b.dataset.c === "f"){ facing = facing === "environment" ? "user" : "environment"; start(); }
      if(b.dataset.c === "s"){
        if(!v.videoWidth){ PS.toast(PS.L("ক্যামেরা তৈরি হচ্ছে, একটু অপেক্ষা করুন", "Camera is getting ready, wait a moment")); return; }
        var k = Math.min(1, (max || 1280) / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement("canvas");
        c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
        c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
        var url = c.toDataURL("image/jpeg", q || 0.7); close(); cb(url);
      }
    });
    document.addEventListener("keydown", esc);
    document.body.appendChild(bg); document.body.classList.add("noscroll");
    start();
  };

  PS.camHelp = function(reason, openApp, openGallery){
    var denied = reason === "denied";
    var bg = document.createElement("div"); bg.className = "modal-bg open";
    bg.innerHTML = '<div class="modal help-sheet" role="dialog" aria-modal="true"><h3>' + (denied ? PS.L("ক্যামেরা বন্ধ করা আছে", "The camera is blocked") : PS.L("ক্যামেরা চালু করা গেল না", "The camera could not start")) + '</h3><p>' + (denied ? PS.L("এই সাইটকে ক্যামেরা ব্যবহারের অনুমতি দিতে হবে। ঠিকানার পাশের তালা চিহ্নে চাপুন, “ক্যামেরা” বেছে “অনুমতি দিন” করুন, তারপর পেজ রিফ্রেশ করুন।", "This site needs permission to use the camera. Tap the lock icon next to the address, set Camera to Allow, then refresh the page.") : PS.L("অন্য কোনো অ্যাপ ক্যামেরা ব্যবহার করছে কিনা দেখুন, অথবা নিচের অপশন ব্যবহার করুন।", "Check that no other app is using the camera, or use an option below.")) + '</p>' +
      '<button type="button" class="btn" data-h="app">' + PS.L("ফোনের ক্যামেরা অ্যাপ খুলুন", "Open the phone camera app") + '</button>' +
      '<button type="button" class="btn alt" data-h="gal">' + PS.L("গ্যালারি থেকে ছবি নিন", "Choose from gallery") + '</button>' +
      '<button type="button" class="btn ghost" data-h="x">' + PS.L("বন্ধ করুন", "Close") + '</button></div>';
    bg.addEventListener("click", function(e){
      var b = e.target.closest("[data-h]");
      if(e.target === bg || (b && b.dataset.h === "x")){ bg.remove(); return; }
      if(!b) return;
      bg.remove(); if(b.dataset.h === "app") openApp(); else openGallery();
    });
    document.body.appendChild(bg);
  };

  PS.photoPicker = function(opts){
    var wrap = document.getElementById(opts.box), prev = wrap.querySelector("img"), rm = wrap.querySelector("[data-rm]"), gal = wrap.querySelector("input[type=file]"), take = wrap.querySelector("[data-take]");
    function set(url){ opts.value = url; if(url){ prev.src = url; prev.hidden = false; rm.hidden = false; } else { prev.removeAttribute("src"); prev.hidden = true; rm.hidden = true; gal.value = ""; } if(opts.onchange) opts.onchange(url); }
    function bad(file){
      if(!/^image\//.test(file.type)){ PS.toast(PS.L("শুধু ছবি বেছে নিন", "Please choose an image")); return true; }
      if(file.size > 15 * 1024 * 1024){ PS.toast(PS.L("ছবিটি অনেক বড়। ছোট ছবি নিন।", "That image is too large. Pick a smaller one.")); return true; }
      return false;
    }
    gal.addEventListener("change", function(){ var f = gal.files[0]; if(!f || bad(f)) return; PS.shrink(f, set, opts.max, opts.q); });
    var cam = document.createElement("input");
    cam.type = "file"; cam.accept = "image/*"; cam.setAttribute("capture", "environment"); cam.className = "sr-file"; cam.tabIndex = -1; cam.setAttribute("aria-hidden", "true");
    wrap.appendChild(cam);
    cam.addEventListener("change", function(){ var f = cam.files[0]; cam.value = ""; if(!f || bad(f)) return; PS.shrink(f, set, opts.max, opts.q); });
    rm.addEventListener("click", function(){ set(""); });
    function open(auto){
      if(!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) || !window.isSecureContext){ if(!auto) cam.click(); return; }
      PS.camera(set, function(reason){ PS.camHelp(reason, function(){ cam.click(); }, function(){ gal.click(); }); }, opts.max, opts.q);
    }
    take.addEventListener("click", function(){ open(false); });
    return {set:set, open:open, get value(){ return opts.value || ""; }};
  };

  PS.lightbox = function(src){
    var bg = document.createElement("div"); bg.className = "modal-bg open";
    bg.innerHTML = '<div class="modal lb"><img alt="" src="' + src + '"><div class="row"><button class="btn alt" type="button">' + PS.L("বন্ধ করুন", "Close") + '</button></div></div>';
    bg.addEventListener("click", function(e){ if(e.target === bg || e.target.tagName === "BUTTON") bg.remove(); });
    document.body.appendChild(bg);
  };

  var ICONS = {
    shield:'<svg viewBox="0 0 64 64" aria-hidden="true"> <defs> <linearGradient id="lgi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1368c4"/><stop offset="1" stop-color="#082f5c"/></linearGradient> </defs> <path d="M32 3 7 12.5v18.2C7 46.6 17.8 56.6 32 61c14.2-4.4 25-14.4 25-30.3V12.5L32 3z" fill="url(#lgi)"/> <path d="M32 8.6 11.6 16.2v14.5c0 12.7 8.4 21 20.4 25.1 12-4.100 20.4-12.400 20.4-25.100V16.200L32 8.600z" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="1.4"/> <path d="M13 40c8-9.500 20-19 38-21" fill="none" stroke="#f2b01e" stroke-width="4.200" stroke-linecap="round"/> <path d="M44.500 14.500 52.500 18.200 47 25" fill="none" stroke="#f2b01e" stroke-width="4.200" stroke-linecap="round" stroke-linejoin="round"/> <path d="M21.500 35.500 28.500 42.500 43 28.500" fill="none" stroke="#fff" stroke-width="5.600" stroke-linecap="round" stroke-linejoin="round"/> </svg>',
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
    check:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16.5 9"/></svg>',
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
    var door = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/></svg>';
    function outBtn(cls, label){
      var o = document.createElement("button"); o.type = "button"; o.className = cls; o.hidden = true;
      o.innerHTML = door + (label ? "<span></span>" : "");
      o.onclick = function(){ PS.logout(); };
      return o;
    }
    document.querySelectorAll(".tools").forEach(function(t){
      var a = document.createElement("a"); a.className = "tbtn js-acct acct"; a.href = "/login";
      var j = document.createElement("a"); j.className = "tbtn js-join acct"; j.href = "/login?join=1";
      var o = outBtn("tbtn js-out out", false);
      t.insertBefore(a, t.querySelector(".js-lang"));
      t.insertBefore(j, t.querySelector(".js-lang"));
      t.insertBefore(o, t.querySelector(".js-lang"));
    });
    document.querySelectorAll(".drawer-tools").forEach(function(t){
      var box = document.createElement("div"); box.className = "drawer-acct";
      var a = document.createElement("a"); a.className = "btn line js-acct"; a.href = "/login";
      var j = document.createElement("a"); j.className = "btn soft js-join"; j.href = "/login?join=1";
      box.appendChild(a); box.appendChild(j); box.appendChild(outBtn("btn line js-out", true));
      t.insertBefore(box, t.firstChild);
    });
    renderAccount();
    watchSession();
    var moon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
    var sun = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
    function paintTheme(){
      var dark = root.classList.contains("dark");
      document.querySelectorAll(".js-theme").forEach(function(tb){
        tb.setAttribute("aria-pressed", dark);
        tb.innerHTML = dark ? sun : moon;
        var lbl = dark ? PS.L("আলো মোড", "Light mode") : PS.L("অন্ধকার মোড", "Dark mode");
        tb.setAttribute("aria-label", lbl); tb.title = lbl;
      });
    }
    document.querySelectorAll(".tools,.drawer-tools").forEach(function(t){
      var tb = document.createElement("button"); tb.type = "button"; tb.className = "tbtn js-theme";
      tb.onclick = function(){
        var dark = !root.classList.contains("dark");
        root.classList.toggle("dark", dark); put("ps_theme", dark ? "dark" : "light"); paintTheme();
      };
      var big = t.querySelector(".js-big");
      t.insertBefore(tb, big ? big.nextSibling : null);
    });
    paintTheme();
    document.addEventListener("langchange", paintTheme);
    root.classList.toggle("big", PS.big);
    document.querySelectorAll(".js-big").forEach(function(bb){
      bb.setAttribute("aria-pressed", PS.big);
      bb.onclick = function(){
        PS.big = !PS.big; put("ps_big", PS.big ? "1" : "0"); root.classList.toggle("big", PS.big);
        document.querySelectorAll(".js-big").forEach(function(x){ x.setAttribute("aria-pressed", PS.big); });
      };
    });
    document.querySelectorAll(".js-lang").forEach(function(lb){
      lb.onclick = function(){ PS.lang = PS.lang === "bn" ? "en" : "bn"; put("ps_lang", PS.lang); PS.applyLang(); renderAccount(); document.dispatchEvent(new Event("langchange")); };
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

  window.addEventListener("offline", function(){ PS.toast(PS.L("আপনি অফলাইনে আছেন। গাইড, ট্র্যাকার আর খরচের হিসাব এখনো চলবে।", "You're offline. Guides, the tracker and the cost check still work.")); });
  window.addEventListener("online", function(){ PS.toast(PS.L("আবার অনলাইনে ফিরেছেন", "You're back online")); });
  var installEvt = null;
  function offerInstall(){
    if(!installEvt || document.body.dataset.page !== "home" || document.getElementById("installBox")) return;
    try{ if(localStorage.getItem("ps_install_no")) return; }catch(e){}
    var hero = document.querySelector(".hero");
    if(!hero) return;
    var box = document.createElement("div");
    box.className = "wrap"; box.id = "installBox";
    box.innerHTML = '<div class="install" role="region" aria-label="' + PS.L("অ্যাপ হিসেবে রাখুন", "Keep it as an app") + '"><p>' + PS.L("ফোনের হোম স্ক্রিনে রেখে দিন। নেট না থাকলেও গাইড, ট্র্যাকার আর খরচের হিসাব চলবে।", "Keep it on your home screen. Guides, the tracker and the cost check work even without internet.") + '</p><div class="row" style="gap:8px"><button class="btn" type="button" id="installYes">' + PS.L("হোম স্ক্রিনে রাখুন", "Add to home screen") + '</button><button class="btn alt" type="button" id="installNo">' + PS.L("এখন না", "Not now") + '</button></div></div>';
    hero.insertAdjacentElement("afterend", box);
    document.getElementById("installNo").onclick = function(){ try{ localStorage.setItem("ps_install_no", "1"); }catch(e){} box.remove(); };
    document.getElementById("installYes").onclick = function(){
      var ev = installEvt; installEvt = null;
      if(!ev){ box.remove(); return; }
      ev.prompt();
      (ev.userChoice || Promise.resolve({})).then(function(r){ if(r && r.outcome === "accepted") PS.toast(PS.L("হোম স্ক্রিনে যোগ হয়েছে", "Added to your home screen")); box.remove(); });
    };
  }
  window.addEventListener("beforeinstallprompt", function(e){ e.preventDefault(); installEvt = e; if(document.readyState === "loading") document.addEventListener("psready", offerInstall); else offerInstall(); });
  window.addEventListener("appinstalled", function(){ installEvt = null; var b = document.getElementById("installBox"); if(b) b.remove(); });
  if("serviceWorker" in navigator && (location.protocol === "https:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))){
    window.addEventListener("load", function(){ navigator.serviceWorker.register("/sw.js").catch(function(){}); });
  }
})();
