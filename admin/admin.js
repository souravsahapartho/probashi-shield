document.addEventListener("psready", function(){
  var S = PS.state, L = PS.L;
  var PRICE = {Standard:3000, Premium:6000};
  var login = document.getElementById("loginView"), app = document.getElementById("appView"), view = document.getElementById("view");
  var cur = "dash", filter = "", rfilter = "all";

  var TTL = 30 * 60 * 1000, HASH = "8c5731fe049e7b95d9796751ab3613afe7ec0d902252be3d961f9c3500a6978a";
  function authed(){
    try{
      var t = Number(sessionStorage.getItem("ps_admin_t") || 0);
      if(t && Date.now() - t < TTL) return true;
      sessionStorage.removeItem("ps_admin_t");
    }catch(e){}
    return false;
  }
  function setAuth(v){ try{ if(v) sessionStorage.setItem("ps_admin_t", String(Date.now())); else sessionStorage.removeItem("ps_admin_t"); }catch(e){} }
  function sha(txt){
    var data = new TextEncoder().encode(txt);
    return crypto.subtle.digest("SHA-256", data).then(function(buf){
      return Array.prototype.map.call(new Uint8Array(buf), function(b){ return b.toString(16).padStart(2, "0"); }).join("");
    });
  }
  var tries = 0, lockUntil = 0;
  function now(){ var d = new Date(), p = function(n){ return String(n).padStart(2, "0"); }; return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes()); }
  function log(bn, en){ S.log.unshift({t:now(), bn:bn, en:en}); PS.save(); }
  function agentByRl(rl){ return S.agents.filter(function(a){ return a.rl === rl; })[0]; }

  var live = null;
  function notAdmin(){
    var p = document.getElementById("liveLogin");
    p.querySelectorAll("[data-en]").forEach(function(x){ x.removeAttribute("data-en"); });
    p.querySelector(".ph").textContent = L("শুধু অ্যাডমিনের জন্য", "Admins only");
    p.querySelector(".pb p").textContent = L("এই পাতাটি শুধু অ্যাডমিন দেখতে পারেন। আপনার অ্যাকাউন্টে এই অনুমতি নেই।", "Only admins can open this page. Your account doesn't have this access.");
    var b = p.querySelector(".btn"); b.href = "/"; b.textContent = L("হোম পেজে ফিরুন", "Back to home");
  }
  function gate(){
    if(live){
      if(!PS.user){ location.replace("/login?next=" + encodeURIComponent("/admin" + location.hash)); return; }
      var admin = PS.user.role === "admin";
      if(!admin) notAdmin();
      login.style.display = admin ? "none" : "";
      app.style.display = admin ? "" : "none";
      if(admin) live();
      return;
    }
    var ok = authed();
    login.style.display = ok ? "none" : "";
    app.style.display = ok ? "" : "none";
    if(ok) route();
  }
  setInterval(function(){ if(app.style.display !== "none" && !authed()) gate(); }, 30000);

  document.getElementById("loginForm").addEventListener("submit", function(e){
    e.preventDefault();
    var err = document.getElementById("lerr");
    if(Date.now() < lockUntil){
      err.textContent = L("অনেকবার ভুল হয়েছে। এক মিনিট পরে আবার চেষ্টা করুন।", "Too many attempts. Try again in a minute.");
      err.style.display = "block"; return;
    }
    var u = document.getElementById("u").value.trim(), p = document.getElementById("p").value;
    sha(u + ":" + p + ":probashi-shield").then(function(d){
      if(d === HASH){ tries = 0; err.style.display = "none"; setAuth(true); gate(); return; }
      tries += 1;
      if(tries >= 5){ lockUntil = Date.now() + 60000; tries = 0; }
      err.textContent = L("ভুল তথ্য। ডেমো ইউজারনেম ও পাসওয়ার্ড ব্যবহার করুন।", "Wrong details. Use the demo username and password.");
      err.style.display = "block";
    });
  });
  document.getElementById("out").addEventListener("click", function(e){
    e.preventDefault();
    if(live){ PS.api("POST", "/auth/logout").catch(function(){}).then(function(){ PS.setSession(""); PS.renderAccount(); location.hash = ""; gate(); }); return; }
    setAuth(false); location.hash = ""; gate();
  });
  window.addEventListener("hashchange", function(){ if(live) gate(); else if(authed()) route(); });
  document.addEventListener("langchange", function(){ if(live) gate(); else if(authed()) route(); });

  function route(){
    cur = (location.hash || "#dash").slice(1);
    if(["dash", "agents", "reports", "users"].indexOf(cur) < 0) cur = "dash";
    document.querySelectorAll("#side a[data-v]").forEach(function(a){ a.classList.toggle("on", a.dataset.v === cur); });
    ({dash:dash, agents:agents, reports:reports, users:users})[cur]();
  }

  function dash(){
    var ver = S.agents.filter(function(a){ return a.status === "verified"; });
    var pend = S.reports.filter(function(r){ return r.status === "new"; }).length;
    var blocked = S.users.filter(function(u){ return u.status === "blocked"; }).length;
    var rev = ver.reduce(function(s, a){ return s + (PRICE[a.plan] || 0); }, 0);
    var max = Math.max.apply(null, S.months.map(function(m){ return m[2]; }));
    var bars = S.months.map(function(m){ return '<div style="height:' + Math.round(m[2] / max * 100) + '%"><span>' + PS.n(m[2]) + '</span></div>'; }).join("");
    var labels = S.months.map(function(m){ return '<span>' + L(m[0], m[1]) + '</span>'; }).join("");
    view.innerHTML = '<h1 style="font-size:1.6rem">' + L("ড্যাশবোর্ড", "Dashboard") + '</h1>' +
      '<div class="kpis">' +
      '<div class="kpi"><b>' + PS.n(ver.length) + '</b>' + L("যাচাইকৃত এজেন্ট", "Verified agents") + '</div>' +
      '<div class="kpi"><b>' + PS.n(pend) + '</b>' + L("অপেক্ষমান অভিযোগ", "Pending reports") + '</div>' +
      '<div class="kpi"><b>' + PS.n(S.users.length) + '</b>' + L("ব্যবহারকারী (ব্লক: ", "Users (blocked: ") + PS.n(blocked) + ')</div>' +
      '<div class="kpi"><b>' + PS.taka(rev) + '</b>' + L("মাসিক তালিকাভুক্তি আয় (ডেমো)", "Monthly listing revenue (demo)") + '</div></div>' +
      '<div class="grid g2">' +
      '<div class="panel"><div class="ph">' + L("মাসভিত্তিক অভিযোগ", "Reports per month") + '</div><div class="pb"><div class="bars">' + bars + '</div><div class="barlabels">' + labels + '</div></div></div>' +
      '<div class="panel"><div class="ph">' + L("সাম্প্রতিক কার্যক্রম", "Recent activity") + '</div><div class="pb"><ul class="log">' + S.log.slice(0, 6).map(function(l){ return '<li><span class="muted small">' + l.t + '</span><br>' + L(l.bn, l.en) + '</li>'; }).join("") + '</ul></div></div></div>' +
      '<div class="cta"><button class="btn alt sm" id="rst" type="button">' + L("ডেমো ডেটা রিসেট", "Reset demo data") + '</button></div>';
    document.getElementById("rst").onclick = function(){ PS.confirm(L("ডেমো ডেটা রিসেট?", "Reset demo data?"), L("আপনার সব পরিবর্তন মুছে নমুনা ডেটা ফিরে আসবে।", "All your changes will be erased and the sample data restored."), L("রিসেট", "Reset"), PS.reset, true); };
  }

  function agents(){
    var rows = S.agents.filter(function(a){ return !filter || (a.rl + a.name + a.nameEn).toLowerCase().indexOf(filter) > -1; });
    view.innerHTML = '<h1 style="font-size:1.6rem">' + L("এজেন্ট ব্যবস্থাপনা", "Agent management") + '</h1>' +
      '<div class="panel" style="margin-bottom:16px"><div class="ph">' + L("নতুন যাচাইকৃত এজেন্ট যোগ করুন", "Add a verified agent") + '</div><form class="pb" id="af">' +
      '<div class="grid g3"><div class="field"><label for="a1">RL</label><input id="a1" type="text" required placeholder="RL-D111"></div>' +
      '<div class="field"><label for="a2">' + L("এজেন্সির নাম", "Agency name") + '</label><input id="a2" type="text" required></div>' +
      '<div class="field"><label for="a3">' + L("জেলা", "District") + '</label><input id="a3" type="text" required></div>' +
      '<div class="field"><label for="a4">' + L("দেশ (কমা দিয়ে)", "Countries (comma separated)") + '</label><input id="a4" type="text" required placeholder="Saudi Arabia, Qatar"></div>' +
      '<div class="field"><label for="a5">' + L("প্ল্যান", "Plan") + '</label><select id="a5"><option>Standard</option><option>Premium</option></select></div>' +
      '<div class="field"><label for="a6">' + L("লাইসেন্স সরকারি তালিকায় মিলিয়েছি", "Licence checked against the official list") + '</label><select id="a6"><option value="n">' + L("না", "No") + '</option><option value="y">' + L("হ্যাঁ", "Yes") + '</option></select></div></div>' +
      '<button class="btn" type="submit">' + L("যোগ করুন", "Add agent") + '</button>' +
      '<p class="hint">' + L("নিয়ম: লাইসেন্স মিলিয়ে না দেখে কাউকে যাচাইকৃত করা যাবে না। টাকা দিলেই ব্যাজ মেলে না।", "Rule: no one can be verified without a licence check. Paying does not buy the badge.") + '</p></form></div>' +
      '<div class="panel"><div class="ph"><span>' + L("সব এজেন্ট", "All agents") + ' (' + PS.n(rows.length) + ')</span><input id="fs" type="search" style="max-width:260px;min-height:38px" placeholder="' + L("খুঁজুন", "Search") + '" value="' + PS.esc(filter) + '"></div>' +
      '<div class="tablewrap"><table class="t stack"><thead><tr><th>RL</th><th>' + L("নাম", "Name") + '</th><th>' + L("অবস্থা", "Status") + '</th><th>' + L("প্ল্যান", "Plan") + '</th><th>' + L("অভিযোগ", "Complaints") + '</th><th>' + L("কাজ", "Actions") + '</th></tr></thead><tbody>' +
      rows.map(function(a){
        return '<tr><td data-label="RL">' + a.rl + '</td><td data-label="' + L("নাম", "Name") + '">' + PS.esc(PS.agentName(a)) + '</td><td data-label="' + L("অবস্থা", "Status") + '">' + PS.badge(a.status) + '</td><td data-label="' + L("প্ল্যান", "Plan") + '">' + a.plan + '</td><td data-label="' + L("অভিযোগ", "Complaints") + '">' + PS.n(a.complaints) + '</td><td><div class="acts">' +
          (a.status !== "verified" ? '<button class="btn sm" data-act="verify" data-rl="' + a.rl + '">' + L("যাচাই", "Verify") + '</button>' : '') +
          (a.status !== "suspended" ? '<button class="btn alt sm" data-act="suspend" data-rl="' + a.rl + '">' + L("সাময়িক বাতিল", "Suspend") + '</button>' : '') +
          '<button class="btn alt sm" data-act="remove" data-rl="' + a.rl + '">' + L("মুছুন", "Remove") + '</button></div></td></tr>';
      }).join("") + '</tbody></table></div></div>';

    document.getElementById("fs").addEventListener("input", function(e){ filter = e.target.value.trim().toLowerCase(); var p = e.target.selectionStart; agents(); var el = document.getElementById("fs"); el.focus(); el.setSelectionRange(p, p); });
    document.getElementById("af").addEventListener("submit", function(e){
      e.preventDefault();
      var rl = document.getElementById("a1").value.trim().toUpperCase();
      if(document.getElementById("a6").value !== "y"){ PS.toast(L("আগে লাইসেন্স সরকারি তালিকায় মিলিয়ে নিন", "Check the licence against the official list first")); return; }
      if(agentByRl(rl)){ PS.toast(L("এই RL আগে থেকেই আছে", "This RL already exists")); return; }
      var nm = document.getElementById("a2").value.trim(), ds = document.getElementById("a3").value.trim();
      S.agents.unshift({rl:rl, name:nm, nameEn:nm, district:ds, districtEn:ds, status:"verified", countries:document.getElementById("a4").value.split(",").map(function(x){ return x.trim(); }).filter(Boolean), rating:0, reviews:0, complaints:0, since:2026, checked:now().slice(0, 10), plan:document.getElementById("a5").value, paidUntil:"-"});
      log("নতুন এজেন্ট " + rl + " যাচাই করে যোগ করা হয়েছে", "New agent " + rl + " verified and added");
      PS.toast(L("এজেন্ট যোগ হয়েছে", "Agent added")); agents();
    });
    view.querySelector("tbody").addEventListener("click", function(e){
      var b = e.target.closest("[data-act]"); if(!b) return;
      var a = agentByRl(b.dataset.rl), act = b.dataset.act;
      if(act === "verify"){
        PS.confirm(L("যাচাইকৃত করবেন?", "Mark as verified?"), L("নিশ্চিত করুন যে লাইসেন্স সরকারি তালিকার সাথে মিলিয়ে দেখেছেন এবং খোলা অভিযোগ নেই।", "Confirm you checked the licence against the official list and there are no open complaints."), L("যাচাই করুন", "Verify"), function(){ a.status = "verified"; a.checked = now().slice(0, 10); log("এজেন্ট " + a.rl + " যাচাইকৃত", "Agent " + a.rl + " verified"); agents(); });
      } else if(act === "suspend"){
        PS.confirm(L("সাময়িক বাতিল?", "Suspend this agent?"), L("যাচাইকৃত তালিকা থেকে সঙ্গে সঙ্গে সরে যাবে।", "They will be removed from the verified list immediately."), L("বাতিল করুন", "Suspend"), function(){ a.status = "suspended"; log("এজেন্ট " + a.rl + " সাময়িক বাতিল", "Agent " + a.rl + " suspended"); agents(); }, true);
      } else {
        PS.confirm(L("এজেন্ট মুছবেন?", "Remove this agent?"), L("এটি স্থায়ীভাবে মুছে যাবে।", "This is permanent."), L("মুছুন", "Remove"), function(){ S.agents.splice(S.agents.indexOf(a), 1); log("এজেন্ট " + a.rl + " মুছে ফেলা হয়েছে", "Agent " + a.rl + " removed"); agents(); }, true);
      }
    });
  }

  function reports(){
    var rows = S.reports.filter(function(r){ return rfilter === "all" || r.status === rfilter; });
    var stl = {new:["warn", "নতুন", "New"], confirmed:["bad", "নিশ্চিত", "Confirmed"], dismissed:["mute", "খারিজ", "Dismissed"]};
    view.innerHTML = '<h1 style="font-size:1.6rem">' + L("অভিযোগ পর্যালোচনা", "Report review") + '</h1>' +
      '<div class="chips" style="margin:0 0 14px">' + ["all", "new", "confirmed", "dismissed"].map(function(f){
        var t = f === "all" ? L("সব", "All") : L(stl[f][1], stl[f][2]);
        return '<button class="chip" data-f="' + f + '" ' + (rfilter === f ? 'style="background:#e3f2ea;border-color:#0b5d3b"' : '') + '>' + t + '</button>'; }).join("") + '</div>' +
      '<div class="panel"><div class="tablewrap"><table class="t stack"><thead><tr><th>ID</th><th>' + L("এজেন্ট", "Agent") + '</th><th>' + L("টাকা", "Amount") + '</th><th>' + L("বিবরণ", "Details") + '</th><th>' + L("অবস্থা", "Status") + '</th><th>' + L("কাজ", "Actions") + '</th></tr></thead><tbody>' +
      (rows.length ? rows.map(function(r){
        var s = stl[r.status];
        return '<tr><td data-label="ID">' + r.id + '<br><span class="small muted">' + r.date + '</span></td><td data-label="' + L("এজেন্ট", "Agent") + '">' + PS.esc(L(r.agent, r.agentEn)) + '<br><span class="small muted">' + r.agentRl + '</span></td><td data-label="' + L("টাকা", "Amount") + '">' + PS.taka(r.amount) + '</td><td data-label="' + L("বিবরণ", "Details") + '" style="max-width:320px">' + PS.esc(L(r.text, r.textEn)) + '</td><td data-label="' + L("অবস্থা", "Status") + '"><span class="badge ' + s[0] + '">' + L(s[1], s[2]) + '</span></td><td><div class="acts">' +
          (r.status === "new" ? '<button class="btn sm" data-act="confirm" data-id="' + r.id + '">' + L("নিশ্চিত", "Confirm") + '</button><button class="btn alt sm" data-act="dismiss" data-id="' + r.id + '">' + L("খারিজ", "Dismiss") + '</button>' : '<span class="muted small">-</span>') + '</div></td></tr>';
      }).join("") : '<tr><td colspan="6" class="muted">' + L("কোনো অভিযোগ নেই।", "No reports.") + '</td></tr>') +
      '</tbody></table></div></div>' +
      '<p class="hint">' + L("নিশ্চিত করলে সংশ্লিষ্ট এজেন্টের অভিযোগ সংখ্যা বাড়ে এবং যাচাইকৃত এজেন্ট সঙ্গে সঙ্গে “পর্যালোচনাধীন” হয়ে যায়।", "Confirming raises the agent’s complaint count and moves a verified agent to “Under review” immediately.") + '</p>';
    view.querySelectorAll("[data-f]").forEach(function(b){ b.onclick = function(){ rfilter = b.dataset.f; reports(); }; });
    view.querySelector("tbody").addEventListener("click", function(e){
      var b = e.target.closest("[data-act]"); if(!b) return;
      var r = S.reports.filter(function(x){ return x.id === b.dataset.id; })[0];
      if(b.dataset.act === "confirm"){
        r.status = "confirmed";
        var a = agentByRl(r.agentRl);
        if(a){ a.complaints++; if(a.status === "verified") a.status = "review"; }
        log("অভিযোগ " + r.id + " নিশ্চিত করা হয়েছে", "Report " + r.id + " confirmed");
        PS.toast(L("নিশ্চিত করা হয়েছে", "Confirmed"));
      } else {
        r.status = "dismissed"; log("অভিযোগ " + r.id + " খারিজ", "Report " + r.id + " dismissed");
        PS.toast(L("খারিজ করা হয়েছে", "Dismissed"));
      }
      reports();
    });
  }

  function users(){
    view.innerHTML = '<h1 style="font-size:1.6rem">' + L("ব্যবহারকারী", "Users") + '</h1>' +
      '<div class="panel"><div class="tablewrap"><table class="t stack"><thead><tr><th>ID</th><th>' + L("নাম", "Name") + '</th><th>' + L("ফোন", "Phone") + '</th><th>' + L("জেলা", "District") + '</th><th>' + L("অবস্থা", "Status") + '</th><th>' + L("কাজ", "Actions") + '</th></tr></thead><tbody>' +
      S.users.map(function(u){
        return '<tr><td data-label="ID">' + u.id + '</td><td data-label="' + L("নাম", "Name") + '">' + PS.esc(L(u.name, u.nameEn)) + '</td><td data-label="' + L("ফোন", "Phone") + '">' + u.phone + '</td><td data-label="' + L("জেলা", "District") + '">' + PS.esc(L(u.district, u.districtEn)) + '</td><td data-label="' + L("অবস্থা", "Status") + '">' + (u.status === "blocked" ? '<span class="badge bad">' + L("ব্লক", "Blocked") + '</span>' : '<span class="badge ok">' + L("সক্রিয়", "Active") + '</span>') + '</td><td><div class="acts"><button class="btn alt sm" data-act="toggle" data-id="' + u.id + '">' + (u.status === "blocked" ? L("আনব্লক", "Unblock") : L("ব্লক", "Block")) + '</button><button class="btn alt sm" data-act="del" data-id="' + u.id + '">' + L("মুছুন", "Delete") + '</button></div></td></tr>';
      }).join("") + '</tbody></table></div></div>';
    view.querySelector("tbody").addEventListener("click", function(e){
      var b = e.target.closest("[data-act]"); if(!b) return;
      var u = S.users.filter(function(x){ return x.id === b.dataset.id; })[0];
      if(b.dataset.act === "toggle"){
        var blocking = u.status !== "blocked";
        PS.confirm(blocking ? L("ব্লক করবেন?", "Block this user?") : L("আনব্লক করবেন?", "Unblock this user?"), L(u.name, u.nameEn), blocking ? L("ব্লক", "Block") : L("আনব্লক", "Unblock"), function(){
          u.status = blocking ? "blocked" : "active"; log("ব্যবহারকারী " + u.id + (blocking ? " ব্লক করা হয়েছে" : " আনব্লক করা হয়েছে"), "User " + u.id + (blocking ? " blocked" : " unblocked")); users();
        }, blocking);
      } else {
        PS.confirm(L("ব্যবহারকারী মুছবেন?", "Delete this user?"), L("এটি স্থায়ীভাবে মুছে যাবে।", "This is permanent."), L("মুছুন", "Delete"), function(){ S.users.splice(S.users.indexOf(u), 1); log("ব্যবহারকারী " + u.id + " মুছে ফেলা হয়েছে", "User " + u.id + " deleted"); users(); }, true);
      }
    });
  }

  PS.online().then(function(ok){
    PS.modeNote(document.getElementById("mode"), ok);
    if(ok){
      live = window.PSAdminLive(view, L);
      document.getElementById("loginForm").hidden = true;
      document.getElementById("liveLogin").hidden = false;
      document.getElementById("claimsLink").hidden = false;
      document.getElementById("qaLink").hidden = false;
    }
    gate();
  });
});
