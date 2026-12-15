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
  if(new URLSearchParams(location.search).get("join") === "1") tab(true, true);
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

  $("logout").onclick = function(){
    var b = this; b.disabled = true;
    PS.api("POST", "/auth/logout").catch(function(){}).then(function(){
      PS.setSession(""); PS.renderAccount(); b.disabled = false; show(); tab(false);
      PS.toast(PS.L("লগ আউট হয়েছে।", "You are logged out."));
    });
  };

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
