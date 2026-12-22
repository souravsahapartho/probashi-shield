document.addEventListener("psready", function(){
  var $ = function(id){ return document.getElementById(id); };
  var next = new URLSearchParams(location.search).get("next");
  if(!next || next.charAt(0) !== "/" || next.charAt(1) === "/" || next.indexOf("/login") === 0) next = "";
  var busy = false;
  var roles = {worker:["কর্মী", "Worker"], agency:["এজেন্সি", "Agency"], ngo:["এনজিও পর্যবেক্ষক", "NGO viewer"]};
  var stat = {new:["পর্যালোচনার অপেক্ষায়", "Waiting for review", "warn"], confirmed:["নিশ্চিত হয়েছে", "Confirmed", "ok"], dismissed:["প্রমাণ মেলেনি", "Not confirmed", "mute"]};

  function tab(join, quiet){
    $("tLogin").setAttribute("aria-selected", String(!join));
    $("tJoin").setAttribute("aria-selected", String(join));
    $("fLogin").hidden = join; $("fJoin").hidden = !join;
    $("lErr").textContent = ""; $("jErr").textContent = "";
    if(!quiet) (join ? $("jName") : $("lId")).focus();
  }
  var as = new URLSearchParams(location.search).get("as");
  if(new URLSearchParams(location.search).get("join") === "1") tab(true, true);
  function who(){
    var T = {
      agency: [["এজেন্সি লগইন বা নতুন অ্যাকাউন্ট", "Agency log in or sign up"], ["লাইসেন্সের কাগজ জমা দিন, যাচাইয়ের পর কর্মীরা আপনাকে যাচাইকৃত দেখবেন।", "Send your licence papers. Once they are checked, workers see you as verified."], ["রিক্রুটিং এজেন্সির জন্য", "For recruiting agencies"], ["যাচাই টাকা দিয়ে কেনা যায় না", "Verification can never be bought"]],
      admin: [["অ্যাডমিন লগইন", "Admin log in"], ["দলের দেওয়া অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করুন।", "Log in with the admin account the team gave you."], ["শুধু দলের জন্য", "Team only"], ["অভিযোগ ও ব্যবহারকারী পর্যালোচনা", "Review reports and users"]]
    }[as];
    if(!T) return;
    var set = function(id, v){ var el = $(id); el.setAttribute("data-bn", v[0]); el.setAttribute("data-en", v[1]); el.textContent = PS.L(v[0], v[1]); };
    set("authH", T[0]); set("authSub", T[1]); set("sideKick", T[2]); set("sideBig", T[3]);
    var P = {
      agency: [["লাইসেন্সের কাগজ একবার জমা দিন", "Send your licence papers once"], ["যাচাইয়ের পর কর্মীরা ব্যাজ দেখবেন", "Workers see a badge once checked"], ["নিশ্চিত অভিযোগ এলে ব্যাজ সরে যায়", "A confirmed complaint removes the badge"]],
      admin: [["অভিযোগ যাচাই ও সিদ্ধান্ত", "Check and decide on reports"], ["এজেন্সির কাগজ পর্যালোচনা", "Review agency papers"], ["প্রতিটি কাজের হিসাব থাকে", "Every action is logged"]]
    }[as];
    [].forEach.call($("sidePts").children, function(li, i){ if(P[i]){ li.setAttribute("data-bn", P[i][0]); li.setAttribute("data-en", P[i][1]); li.textContent = PS.L(P[i][0], P[i][1]); } });
    if(as === "agency"){
      tab(true, true);
      var r = document.querySelector("input[name=role][value=agency]"); if(r) r.checked = true;
    }
    if(as === "admin"){ $("tJoin").hidden = true; document.querySelector(".seg").classList.add("one"); tab(false, true); }
  }
  who();
  $("showLocal").onclick = function(e){ e.preventDefault(); history.replaceState(null, "", location.pathname + location.search + "#local"); $("local").classList.add("show"); $("local").scrollIntoView({behavior:"smooth", block:"start"}); };
  if(location.hash === "#local") $("local").classList.add("show");
  $("tLogin").onclick = function(){ tab(false); };
  $("tJoin").onclick = function(){ tab(true); };
  [$("tLogin"), $("tJoin")].forEach(function(b){
    b.addEventListener("keydown", function(e){
      if(e.key === "ArrowRight" || e.key === "ArrowLeft"){ e.preventDefault(); tab(b.id === "tLogin"); }
    });
  });

  function lock(form, on){
    busy = on;
    var btn = form.querySelector("button[type=submit]");
    btn.disabled = on;
    btn.setAttribute("aria-busy", String(on));
  }

  function done(res){
    PS.setSession(res.token, res.user);
    PS.renderAccount();
    if(next){ location.href = next; return; }
    show();
    PS.toast(PS.L("স্বাগতম, " + res.user.name + "!", "Welcome, " + res.user.name + "!"));
  }

  $("fLogin").addEventListener("submit", function(e){
    e.preventDefault();
    if(busy) return;
    var id = $("lId").value.trim(), pw = $("lPw").value;
    if(id.length < 3 || !pw){ $("lErr").textContent = PS.L("নম্বর বা ইমেইল আর পাসওয়ার্ড দিন।", "Enter your number or email and your password."); return; }
    lock(this, true);
    var f = this;
    PS.api("POST", "/auth/login", {login:id, password:pw}).then(done, function(err){ $("lErr").textContent = PS.errText(err); }).then(function(){ lock(f, false); });
  });

  $("fJoin").addEventListener("submit", function(e){
    e.preventDefault();
    if(busy) return;
    var body = {name:$("jName").value.trim(), password:$("jPw").value, phone:$("jPhone").value.trim() || null, email:$("jMail").value.trim() || null, role:(document.querySelector("input[name=role]:checked") || {}).value || "worker"};
    var msg = "";
    if(body.name.length < 2) msg = PS.L("আপনার নাম লিখুন।", "Write your name.");
    else if(!body.phone && !body.email) msg = PS.L("মোবাইল নম্বর বা ইমেইল দিন।", "Give a mobile number or an email.");
    else if(body.password.length < 8) msg = PS.L("পাসওয়ার্ড অন্তত ৮ অক্ষরের হতে হবে।", "The password needs at least 8 characters.");
    if(msg){ $("jErr").textContent = msg; return; }
    lock(this, true);
    var f = this;
    PS.api("POST", "/auth/signup", body).then(done, function(err){ $("jErr").textContent = PS.errText(err); }).then(function(){ lock(f, false); });
  });

  $("logout").onclick = function(){ PS.logout(); tab(false, true); };

  function left(){
    if(!PS.user){ $("sessLeft").textContent = ""; return; }
    var m = Math.max(1, Math.ceil((PS.since + PS.HOUR - Date.now()) / 60000));
    $("sessLeft").textContent = PS.L("নিরাপত্তার জন্য লগইনের ১ ঘণ্টা পর নিজে থেকে লগ আউট হবে। আর প্রায় " + PS.n(m) + " মিনিট বাকি।", "For your safety you are logged out 1 hour after logging in. About " + m + " min left.");
  }
  setInterval(left, 30000);

  var BACKUP = "probashi-shield", MAXB = 15 * 1024 * 1024;
  var WHY = ["agent", "visa", "medical", "training", "ticket", "other"], HOW = ["bank", "bkash", "nagad", "rocket", "cash"];
  function chatLog(v){
    try{
      if(v) localStorage.setItem("ps_chat_v1", JSON.stringify(v.slice(-40)));
      var c = JSON.parse(localStorage.getItem("ps_chat_v1") || sessionStorage.getItem("ps_chat_v1") || "[]");
      return Array.isArray(c) ? c : [];
    }catch(e){ return v || []; }
  }
  function myReports(){ return (PS.state.reports || []).filter(function(r){ return r.by === "U-demo"; }); }
  function counts(){
    var c = [[PS.state.vault.length, "পেমেন্ট", "Payments"], [(PS.state.tracker || []).length, "শেষ হওয়া ধাপ", "Steps done"], [(PS.state.scans || []).length, "অফার যাচাই", "Offer checks"], [chatLog().length, "চ্যাটের বার্তা", "Chat messages"]];
    $("counts").innerHTML = c.map(function(x){ return '<div><b>' + PS.n(x[0]) + '</b><span>' + PS.L(x[1], x[2]) + '</span></div>'; }).join("");
  }
  function stamp(){ var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }

  $("exp").onclick = function(){
    var data = {app:BACKUP, kind:"backup", version:1, exportedAt:new Date().toISOString(), data:{vault:PS.state.vault, tracker:PS.state.tracker || [], scans:PS.state.scans || [], reports:myReports(), chat:chatLog()}};
    var blob = new Blob([JSON.stringify(data, null, 1)], {type:"application/json"});
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "probashi-shield-backup-" + stamp() + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 4000);
    PS.toast(PS.L("ব্যাকআপ ফাইল নামানো হয়েছে। নিরাপদ জায়গায় রাখুন।", "Backup downloaded. Keep it somewhere safe."));
  };

  function str(v, n){ return typeof v === "string" ? v.slice(0, n) : ""; }
  function cleanPay(p){
    if(!p || typeof p !== "object" || !/^\d{4}-\d{2}-\d{2}$/.test(p.date) || typeof p.to !== "string" || !p.to.trim()) return null;
    var amt = Number(p.amt);
    if(!isFinite(amt) || amt < 0 || amt > 1e9) return null;
    var ph = typeof p.photo === "string" && (/^data:image\/(png|jpe?g|webp);base64,/.test(p.photo) || (p.photo === "remote" && p.id)) ? p.photo : "";
    var x = {date:p.date, to:str(p.to, 200), amt:Math.round(amt), why:WHY.indexOf(p.why) > -1 ? p.why : "other", method:HOW.indexOf(p.method) > -1 ? p.method : "cash", bank:str(p.bank, 120), ref:str(p.ref, 120), note:str(p.note, 500), rec:!!p.rec, photo:ph};
    if(p.id != null && /^[\w-]{1,64}$/.test(String(p.id))) x.id = p.id;
    return x;
  }
  function key(p){ return p.id != null ? "id:" + p.id : [p.date, p.to, p.amt, p.ref].join("|"); }
  function plan(b){
    var d = b.data || {}, out = {vault:[], tracker:[], scans:[], reports:[], chat:[]};
    var have = {}; PS.state.vault.forEach(function(p){ have[key(p)] = 1; });
    (Array.isArray(d.vault) ? d.vault : []).forEach(function(p){ var x = cleanPay(p); if(x && !have[key(x)]){ have[key(x)] = 1; out.vault.push(x); } });
    var t = PS.state.tracker || [];
    (Array.isArray(d.tracker) ? d.tracker : []).forEach(function(i){ i = Number(i); if(Number.isInteger(i) && i >= 0 && i < 100 && t.indexOf(i) < 0 && out.tracker.indexOf(i) < 0) out.tracker.push(i); });
    var sx = {}; (PS.state.scans || []).forEach(function(x){ sx[x.excerpt] = 1; });
    (Array.isArray(d.scans) ? d.scans : []).forEach(function(x){ if(x && typeof x.excerpt === "string" && !sx[x.excerpt] && ["high", "medium", "low"].indexOf(x.level) > -1){ sx[x.excerpt] = 1; out.scans.push({at:str(x.at, 40), excerpt:str(x.excerpt, 200), level:x.level, score:Math.max(0, Math.min(100, Number(x.score) || 0))}); } });
    var rx = {}; (PS.state.reports || []).forEach(function(r){ rx[r.id] = 1; });
    (Array.isArray(d.reports) ? d.reports : []).forEach(function(r){ if(r && typeof r.id === "string" && !rx[r.id] && r.by === "U-demo"){ rx[r.id] = 1; out.reports.push({id:str(r.id, 20), agentRl:str(r.agentRl, 40), agent:str(r.agent, 200), agentEn:str(r.agentEn, 200), amount:Number(r.amount) || 0, date:str(r.date, 20), by:"U-demo", status:"new", text:str(r.text, 4000), textEn:str(r.textEn, 4000), photo:r.photo ? 1 : 0}); } });
    var cx = {}; chatLog().forEach(function(m){ cx[m.role + m.text] = 1; });
    (Array.isArray(d.chat) ? d.chat : []).forEach(function(m){ if(m && (m.role === "user" || m.role === "bot") && typeof m.text === "string" && !cx[m.role + m.text]){ cx[m.role + m.text] = 1; out.chat.push({role:m.role, text:str(m.text, 6000), lang:m.lang === "en" ? "en" : "bn", sources:Array.isArray(m.sources) ? m.sources.slice(0, 6) : []}); } });
    return out;
  }
  function fail(msg){ $("impErr").textContent = msg; }
  $("impBtn").onclick = function(){ fail(""); $("imp").value = ""; $("imp").click(); };
  $("imp").addEventListener("change", function(){
    var file = this.files && this.files[0];
    this.value = "";
    if(!file) return;
    fail("");
    if(file.size > MAXB){ fail(PS.L("ফাইলটি অনেক বড়। প্রবাসী শিল্ড থেকে নামানো ব্যাকআপ ফাইলটি দিন।", "The file is too large. Choose a backup downloaded from Probashi Shield.")); return; }
    var fr = new FileReader();
    fr.onerror = function(){ fail(PS.L("ফাইলটি পড়া গেল না।", "Could not read the file.")); };
    fr.onload = function(){
      var b;
      try{ b = JSON.parse(fr.result); }catch(e){ b = null; }
      if(!b || b.app !== BACKUP || b.kind !== "backup" || !b.data){ fail(PS.L("এটি প্রবাসী শিল্ডের ব্যাকআপ ফাইল নয়। ‘ব্যাকআপ নামান’ দিয়ে পাওয়া ফাইলটি দিন।", "This is not a Probashi Shield backup. Choose the file you got from ‘Download backup’.")); return; }
      var p = plan(b), n = p.vault.length + p.tracker.length + p.scans.length + p.reports.length + p.chat.length;
      if(!n){ PS.toast(PS.L("এই ব্যাকআপের সব তথ্য আগে থেকেই এই ফোনে আছে।", "Everything in this backup is already on this phone.")); return; }
      var parts = [];
      if(p.vault.length) parts.push(PS.L(PS.n(p.vault.length) + "টি পেমেন্ট", p.vault.length + " payments"));
      if(p.tracker.length) parts.push(PS.L(PS.n(p.tracker.length) + "টি ধাপ", p.tracker.length + " steps"));
      if(p.scans.length) parts.push(PS.L(PS.n(p.scans.length) + "টি অফার যাচাই", p.scans.length + " offer checks"));
      if(p.reports.length) parts.push(PS.L(PS.n(p.reports.length) + "টি অভিযোগ", p.reports.length + " reports"));
      if(p.chat.length) parts.push(PS.L(PS.n(p.chat.length) + "টি চ্যাটের বার্তা", p.chat.length + " chat messages"));
      PS.confirm(PS.L("ব্যাকআপ থেকে ফেরত আনবেন?", "Restore from this backup?"), PS.L(parts.join(", ") + " যোগ হবে। এখন যা আছে তা মুছবে না।", parts.join(", ") + " will be added. Nothing you have now is deleted."), PS.L("ফেরত আনুন", "Restore"), function(){
        var old = JSON.stringify(PS.state);
        PS.state.vault = PS.state.vault.concat(p.vault);
        PS.state.tracker = (PS.state.tracker || []).concat(p.tracker).sort(function(a, c){ return a - c; });
        PS.state.scans = (PS.state.scans || []).concat(p.scans).sort(function(a, c){ return a.at < c.at ? 1 : -1; }).slice(0, 30);
        PS.state.reports = p.reports.concat(PS.state.reports || []);
        if(!PS.save()){ var o = JSON.parse(old); for(var k in o) PS.state[k] = o[k]; return; }
        if(p.chat.length){ chatLog(chatLog().concat(p.chat)); document.dispatchEvent(new Event("pschat")); }
        counts();
        PS.toast(PS.L("ফেরত আনা হয়েছে: ", "Restored: ") + parts.join(", "));
      });
    };
    fr.readAsText(file);
  });

  function reports(){
    var box = $("mine");
    box.innerHTML = '<div class="rlist"><div class="skel"></div><div class="skel"></div></div>';
    PS.api("GET", "/reports/mine").then(function(r){
      var rows = r.results || [];
      if(!rows.length){
        box.innerHTML = '<div class="empty"><b>' + PS.L("এখনও কোনো অভিযোগ নেই", "No reports yet") + '</b>' + PS.L("কেউ প্রতারণা করলে ", "If someone cheats you, ") + '<a href="/report">' + PS.L("এখানে জানান", "report it here") + '</a>.</div>';
        return;
      }
      box.innerHTML = '<div class="rlist">' + rows.map(function(x){
        var s = stat[x.status] || stat.new;
        return '<div class="ritem"><div class="top"><b>' + PS.esc(x.ref) + ' · ' + PS.esc(x.agency) + '</b><span class="badge ' + s[2] + '">' + PS.L(s[0], s[1]) + '</span></div><span class="muted small">' + (x.amountBdt != null ? PS.taka(x.amountBdt) + ' · ' : '') + PS.esc(new Date(x.createdAt).toLocaleDateString(PS.lang === "bn" ? "bn-BD" : "en-GB")) + '</span></div>';
      }).join("") + '</div>';
    }, function(err){
      box.innerHTML = '<div class="notice warn">' + PS.errText(err) + '</div>';
    });
  }

  function scans(){
    var box = $("scans");
    box.innerHTML = '<div class="rlist"><div class="skel"></div></div>';
    var lv = {high:["উচ্চ ঝুঁকি", "High risk", "bad"], medium:["মাঝারি ঝুঁকি", "Medium risk", "warn"], low:["কম ঝুঁকি", "Low risk", "ok"]};
    PS.api("GET", "/scans?size=10").then(function(r){
      if(!r.results.length){
        box.innerHTML = '<div class="empty"><b>' + PS.L("এখনও কোনো অফার যাচাই করেননি", "No offers checked yet") + '</b><a href="/scan-offer">' + PS.L("একটি অফার স্ক্যান করুন", "Scan an offer") + '</a></div>';
        return;
      }
      box.innerHTML = '<div class="rlist">' + r.results.map(function(x){
        var l = lv[x.level] || lv.low;
        return '<div class="ritem"><div class="top"><span>' + PS.esc(x.excerpt.length > 90 ? x.excerpt.slice(0, 88) + "…" : x.excerpt) + '</span><span class="badge ' + l[2] + '">' + PS.L(l[0], l[1]) + ' · ' + PS.n(x.riskScore) + '</span></div><span class="muted small">' + PS.esc(new Date(x.createdAt).toLocaleDateString(PS.lang === "bn" ? "bn-BD" : "en-GB")) + '</span></div>';
      }).join("") + '</div>';
    }, function(err){ box.innerHTML = '<div class="notice warn">' + PS.errText(err) + '</div>'; });
  }

  function show(){
    var on = !!PS.user;
    counts(); left();
    $("out").hidden = on; $("in").hidden = !on;
    if(on){
      $("who").textContent = PS.user.name;
      $("whoSub").textContent = (PS.user.role === "admin" ? "" : roles[PS.user.role] ? PS.L(roles[PS.user.role][0], roles[PS.user.role][1]) + " · " : "") + (PS.user.phone || PS.user.email || "");
      reports();
      scans();
    }
  }

  PS.online().then(function(ok){
    PS.modeNote($("mode"), ok);
    document.querySelectorAll("#fLogin button[type=submit], #fJoin button[type=submit]").forEach(function(b){ b.disabled = !ok; });
    if(!ok) $("mode").innerHTML += '<p class="hint">' + PS.L("সংযোগ ফিরলে লগইন করতে পারবেন। এর মধ্যেও সব টুল ব্যবহার করা যাবে।", "You can log in when the connection is back. All tools still work meanwhile.") + '</p>';
    if(ok && PS.user) PS.api("GET", "/auth/me").then(function(u){ PS.setSession(PS.token, u); PS.renderAccount(); show(); }, function(){ show(); });
    else show();
  });
  show();
  document.addEventListener("langchange", show);
  document.addEventListener("pssession", show);
});
