window.PSAdminLive = function(view, L){
  var cur = "dash", rstatus = "new", page = 1;
  var stl = {new:["warn", "নতুন", "New"], confirmed:["bad", "নিশ্চিত", "Confirmed"], dismissed:["mute", "খারিজ", "Dismissed"]};
  var roles = {worker:["কর্মী", "Worker"], agency:["এজেন্সি", "Agency"], admin:["অ্যাডমিন", "Admin"], ngo:["এনজিও", "NGO"]};
  function h1(bn, en){ return '<h1 style="font-size:1.6rem">' + L(bn, en) + '</h1>'; }
  function wait(){ view.innerHTML = '<div class="rlist"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div>'; }
  function fail(err){ view.innerHTML = '<div class="notice bad">' + PS.errText(err) + '</div>'; }
  function day(iso){ return new Date(iso).toLocaleDateString(PS.lang === "bn" ? "bn-BD" : "en-GB", {day:"numeric", month:"short", year:"numeric"}); }
  function pager(total, size){
    var pages = Math.max(1, Math.ceil(total / size));
    if(pages < 2) return "";
    return '<div class="pager"><button class="btn alt" type="button" data-pg="' + (page - 1) + '"' + (page < 2 ? " disabled" : "") + '>' + L("আগের", "Previous") + '</button><span>' + L(PS.n(pages) + "-এর মধ্যে " + PS.n(page), page + " of " + pages) + '</span><button class="btn alt" type="button" data-pg="' + (page + 1) + '"' + (page >= pages ? " disabled" : "") + '>' + L("পরের", "Next") + '</button></div>';
  }
  function photo(path){
    fetch(PS.API + path, {headers:{Authorization:"Bearer " + PS.token}}).then(function(r){ if(!r.ok) throw 0; return r.blob(); }).then(function(b){
      var fr = new FileReader(); fr.onload = function(){ PS.lightbox(fr.result); }; fr.readAsDataURL(b);
    }).catch(function(){ PS.toast(L("ছবিটি আনা গেল না", "Could not load the photo")); });
  }

  function dash(){
    wait();
    Promise.all([PS.api("GET", "/admin/reports?status=new&size=1"), PS.api("GET", "/admin/users?size=1"), PS.api("GET", "/health")]).then(function(r){
      view.innerHTML = h1("ড্যাশবোর্ড", "Dashboard") +
        '<div class="kpis">' +
        '<div class="kpi"><b>' + PS.n(r[0].pending) + '</b>' + L("অপেক্ষমান অভিযোগ", "Reports waiting") + '</div>' +
        '<div class="kpi"><b>' + PS.n(r[1].total) + '</b>' + L("ব্যবহারকারী", "Users") + '</div>' +
        '<div class="kpi"><b>' + PS.n(r[2].agencies) + '</b>' + L("লাইসেন্স তালিকায় এজেন্সি", "Agencies on the licence list") + '</div>' +
        '<div class="kpi"><b>' + PS.n(r[2].active) + '</b>' + L("লাইসেন্স বৈধ", "Licence valid") + '</div></div>' +
        (r[0].pending ? '<a class="btn" href="#reports">' + L("অভিযোগ পর্যালোচনা শুরু করুন", "Start reviewing reports") + '</a>' : '<div class="empty"><b>' + L("সব অভিযোগ দেখা হয়ে গেছে", "Every report is reviewed") + '</b>' + L("নতুন অভিযোগ এলে এখানে দেখাবে।", "New ones will show up here.") + '</div>');
    }, fail);
  }

  function reports(){
    wait();
    PS.api("GET", "/admin/reports?status=" + rstatus + "&page=" + page + "&size=20").then(function(r){
      view.innerHTML = h1("অভিযোগ পর্যালোচনা", "Report review") +
        '<div class="chips" role="group" aria-label="' + L("অবস্থা", "Status") + '" style="margin:0 0 14px">' + ["new", "confirmed", "dismissed", "all"].map(function(f){
          var t = f === "all" ? L("সব", "All") : L(stl[f][1], stl[f][2]);
          return '<button class="chip" type="button" data-f="' + f + '" aria-pressed="' + (rstatus === f) + '">' + t + (f === "new" ? " (" + PS.n(r.pending) + ")" : "") + '</button>';
        }).join("") + '</div>' +
        (r.results.length ? '<div class="qlist">' + r.results.map(function(x){
          var s = stl[x.status];
          var pics = ""; for(var i = 0; i < x.photos; i++) pics += '<button class="btn alt" type="button" data-photo="' + x.id + '/' + i + '">' + L("ছবি " + PS.n(i + 1), "Photo " + (i + 1)) + '</button>';
          return '<article class="panel qitem"><div class="pb"><div class="top"><b>' + PS.esc(x.ref) + ' · ' + PS.esc(x.agency) + '</b><span class="badge ' + s[0] + '">' + L(s[1], s[2]) + '</span></div>' +
            '<p class="muted small">' + day(x.createdAt) + (x.agencyRl ? ' · ' + PS.esc(x.agencyRl) : ' · ' + L("লাইসেন্স তালিকায় মেলেনি", "Not matched to the licence list")) + (x.amountBdt != null ? ' · ' + PS.taka(x.amountBdt) : '') + '</p>' +
            '<p>' + PS.esc(x.description) + '</p>' +
            '<div class="acts">' + pics + (x.status === "new" ? '<button class="btn" type="button" data-act="confirmed" data-id="' + x.id + '">' + L("নিশ্চিত", "Confirm") + '</button><button class="btn line" type="button" data-act="dismissed" data-id="' + x.id + '">' + L("খারিজ", "Dismiss") + '</button>' : '') + '</div></div></article>';
        }).join("") + '</div>' + pager(r.total, r.size) : '<div class="empty"><b>' + L("এখানে কোনো অভিযোগ নেই", "No reports here") + '</b>' + L("অন্য অবস্থা বেছে দেখুন।", "Try another status.") + '</div>') +
        '<p class="hint">' + L("নিশ্চিত করা অভিযোগের সংখ্যা এজেন্ট যাচাইয়ের ফলাফলে দেখায়। আমরা কাউকে প্রতারক বলি না, শুধু সংখ্যা দেখাই।", "Confirmed report counts show on agent checks. We never call anyone a fraud, we only show the count.") + '</p>';
      view.querySelectorAll("[data-f]").forEach(function(b){ b.onclick = function(){ rstatus = b.dataset.f; page = 1; reports(); }; });
      view.querySelectorAll("[data-pg]").forEach(function(b){ b.onclick = function(){ page = Number(b.dataset.pg); reports(); }; });
      view.querySelectorAll("[data-photo]").forEach(function(b){ b.onclick = function(){ var p = b.dataset.photo.split("/"); photo("/admin/reports/" + p[0] + "/photos/" + p[1]); }; });
      view.querySelectorAll("[data-act]").forEach(function(b){
        b.onclick = function(){
          var yes = b.dataset.act === "confirmed";
          PS.confirm(yes ? L("অভিযোগ নিশ্চিত করবেন?", "Confirm this report?") : L("অভিযোগ খারিজ করবেন?", "Dismiss this report?"), yes ? L("প্রমাণ দেখে নিশ্চিত হলে তবেই চাপুন। এজেন্টের অভিযোগ সংখ্যা বাড়বে।", "Only confirm after checking the proof. The agent's report count goes up.") : L("অভিযোগটি তালিকা থেকে সরে যাবে।", "It leaves the waiting list."), yes ? L("নিশ্চিত", "Confirm") : L("খারিজ", "Dismiss"), function(){
            view.querySelectorAll("[data-act]").forEach(function(x){ x.disabled = true; });
            PS.api("POST", "/admin/reports/" + b.dataset.id + "/review", {decision:b.dataset.act}).then(function(){
              PS.toast(yes ? L("নিশ্চিত করা হয়েছে", "Confirmed") : L("খারিজ করা হয়েছে", "Dismissed")); reports();
            }, function(err){ PS.toast(PS.errText(err)); reports(); });
          }, !yes);
        };
      });
    }, fail);
  }

  function users(){
    wait();
    PS.api("GET", "/admin/users?page=" + page + "&size=20").then(function(r){
      view.innerHTML = h1("ব্যবহারকারী", "Users") +
        '<div class="panel"><div class="tablewrap"><table class="t stack"><thead><tr><th>' + L("নাম", "Name") + '</th><th>' + L("ধরন", "Role") + '</th><th>' + L("যোগাযোগ", "Contact") + '</th><th>' + L("অবস্থা", "Status") + '</th><th></th></tr></thead><tbody>' +
        r.results.map(function(u){
          var me = PS.user && u.id === PS.user.id, ro = roles[u.role] || [u.role, u.role];
          return '<tr><td data-label="' + L("নাম", "Name") + '">' + PS.esc(u.name) + '</td><td data-label="' + L("ধরন", "Role") + '">' + L(ro[0], ro[1]) + '</td><td data-label="' + L("যোগাযোগ", "Contact") + '">' + PS.esc(u.phone || u.email || "") + '</td><td data-label="' + L("অবস্থা", "Status") + '">' + (u.active ? '<span class="badge ok">' + L("সক্রিয়", "Active") + '</span>' : '<span class="badge bad">' + L("ব্লক", "Blocked") + '</span>') + '</td><td>' +
            (me ? '<span class="muted small">' + L("আপনি", "You") + '</span>' : '<button class="btn alt" type="button" data-u="' + u.id + '" data-on="' + (!u.active) + '">' + (u.active ? L("ব্লক", "Block") : L("আনব্লক", "Unblock")) + '</button>') + '</td></tr>';
        }).join("") + '</tbody></table></div></div>' + pager(r.total, r.size);
      view.querySelectorAll("[data-pg]").forEach(function(b){ b.onclick = function(){ page = Number(b.dataset.pg); users(); }; });
      view.querySelectorAll("[data-u]").forEach(function(b){
        b.onclick = function(){
          var on = b.dataset.on === "true";
          PS.confirm(on ? L("আনব্লক করবেন?", "Unblock this user?") : L("ব্লক করবেন?", "Block this user?"), on ? L("তিনি আবার লগইন করতে পারবেন।", "They can log in again.") : L("তিনি আর লগইন করতে পারবেন না।", "They will not be able to log in."), on ? L("আনব্লক", "Unblock") : L("ব্লক", "Block"), function(){
            PS.api("PATCH", "/admin/users/" + b.dataset.u, {active:on}).then(users, function(err){ PS.toast(PS.errText(err)); });
          }, !on);
        };
      });
    }, fail);
  }

  function agents(){
    view.innerHTML = h1("এজেন্ট", "Agents") + '<div class="notice info">' + L("লাইসেন্স তালিকা বিএমইটির সরকারি তালিকা থেকে আমদানি করা হয়। এজেন্সির কাগজ যাচাই ও যাচাইকৃত অবস্থা এজেন্সি পোর্টাল থেকে হবে।", "The licence list is imported from BMET's official list. Agency document checks and verified status are handled in the agency portal.") + '</div>' +
      '<form class="panel" id="aq" style="margin-top:14px"><div class="pb row" style="gap:8px"><input id="aqi" type="search" maxlength="120" style="flex:1;min-width:180px" placeholder="' + L("লাইসেন্স নম্বর বা নাম", "Licence number or name") + '"><button class="btn" type="submit">' + L("খুঁজুন", "Search") + '</button></div></form><div id="ar" style="margin-top:14px"></div>';
    document.getElementById("aq").onsubmit = function(e){
      e.preventDefault();
      var box = document.getElementById("ar"), q = document.getElementById("aqi").value.trim();
      box.innerHTML = '<div class="skel"></div>';
      PS.api("GET", "/agencies?limit=25&q=" + encodeURIComponent(q)).then(function(r){
        var rows = r.results || [];
        box.innerHTML = rows.length ? '<div class="panel"><div class="tablewrap"><table class="t stack"><thead><tr><th>RL</th><th>' + L("নাম", "Name") + '</th><th>' + L("লাইসেন্স", "Licence") + '</th><th>' + L("নিশ্চিত অভিযোগ", "Confirmed reports") + '</th></tr></thead><tbody>' + rows.map(function(a){
          return '<tr><td data-label="RL">' + PS.esc(a.rlNo) + '</td><td data-label="' + L("নাম", "Name") + '">' + PS.esc(a.name) + '</td><td data-label="' + L("লাইসেন্স", "Licence") + '">' + (a.canUse ? '<span class="badge ok">' + L("বৈধ", "Valid") + '</span>' : '<span class="badge warn">' + L("বৈধ নয়", "Not valid") + '</span>') + '</td><td data-label="' + L("নিশ্চিত অভিযোগ", "Confirmed reports") + '">' + PS.n(a.confirmedReports || 0) + '</td></tr>';
        }).join("") + '</tbody></table></div></div>' : '<div class="empty"><b>' + L("কিছু পাওয়া যায়নি", "Nothing found") + '</b></div>';
      }, function(err){ box.innerHTML = '<div class="notice bad">' + PS.errText(err) + '</div>'; });
    };
  }

  return function route(){
    var next = (location.hash || "#dash").slice(1);
    if(["dash", "agents", "reports", "users"].indexOf(next) < 0) next = "dash";
    if(next !== cur) page = 1;
    cur = next;
    document.querySelectorAll("#side a[data-v]").forEach(function(a){ a.classList.toggle("on", a.dataset.v === cur); });
    ({dash:dash, agents:agents, reports:reports, users:users})[cur]();
  };
};
