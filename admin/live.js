window.PSAdminLive = function(view, L){
  var cur = "dash", rstatus = "new", cstatus = "submitted", page = 1;
  var cst = {submitted:["warn", "অপেক্ষায়", "Waiting"], verified:["ok", "যাচাইকৃত", "Verified"], rejected:["bad", "ফেরত", "Sent back"]};
  var dk = {licence:["লাইসেন্স সনদ", "Licence certificate"], trade:["ট্রেড লাইসেন্স", "Trade licence"], office:["অফিসের ছবি", "Office photo"]};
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
  function openDoc(path, type){
    fetch(PS.API + path, {headers:{Authorization:"Bearer " + PS.token}}).then(function(r){ if(!r.ok) throw 0; return r.blob(); }).then(function(b){
      if(type === "application/pdf"){ var u = URL.createObjectURL(b); window.open(u, "_blank", "noopener"); setTimeout(function(){ URL.revokeObjectURL(u); }, 60000); return; }
      var fr = new FileReader(); fr.onload = function(){ PS.lightbox(fr.result); }; fr.readAsDataURL(b);
    }).catch(function(){ PS.toast(L("ফাইলটি আনা গেল না", "Could not load the file")); });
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

  function claims(){
    wait();
    PS.api("GET", "/admin/claims?status=" + cstatus + "&page=" + page + "&size=20").then(function(r){
      view.innerHTML = h1("এজেন্সির কাগজ যাচাই", "Agency paper check") +
        '<div class="chips" role="group" aria-label="' + L("অবস্থা", "Status") + '" style="margin:0 0 14px">' + ["submitted", "verified", "rejected", "all"].map(function(f){
          var t = f === "all" ? L("সব", "All") : L(cst[f][1], cst[f][2]);
          return '<button class="chip" type="button" data-f="' + f + '" aria-pressed="' + (cstatus === f) + '">' + t + (f === "submitted" ? " (" + PS.n(r.pending) + ")" : "") + '</button>';
        }).join("") + '</div>' +
        (r.results.length ? '<div class="qlist">' + r.results.map(function(x){
          var s = cst[x.status] || cst.submitted, a = x.agency;
          var docs = x.documents.map(function(d){ var k = dk[d.kind] || [d.kind, d.kind]; return '<button class="btn alt" type="button" data-doc="' + x.id + '/' + d.id + '" data-type="' + d.contentType + '">' + L(k[0], k[1]) + '</button>'; }).join("");
          return '<article class="panel qitem"><div class="pb"><div class="top"><b>' + PS.esc(x.rlNo) + (a ? ' · ' + PS.esc(a.name) : '') + '</b><span class="badge ' + s[0] + '">' + L(s[1], s[2]) + '</span></div>' +
            '<p class="muted small">' + PS.esc(x.contactName) + (x.officePhone ? ' · ' + PS.esc(x.officePhone) : '') + (x.submittedAt ? ' · ' + day(x.submittedAt) : '') + '</p>' +
            (a ? '<p>' + L("বিএমইটির তালিকা: ", "BMET list: ") + (a.canUse ? '<span class="badge ok">' + L("লাইসেন্স চালু", "Licence active") + '</span>' : '<span class="badge bad">' + L("লাইসেন্স চালু নয়", "Licence not active") + '</span>') + (a.address ? ' <span class="muted small">' + PS.esc(a.address) + '</span>' : '') + '</p>' : '') +
            (x.reviewNote ? '<p class="small"><b>' + L("নোট:", "Note:") + '</b> ' + PS.esc(x.reviewNote) + '</p>' : '') +
            '<div class="acts">' + docs + (x.status === "submitted" ? '<button class="btn" type="button" data-cact="verified" data-id="' + x.id + '"' + (a && a.canUse ? '' : ' disabled') + '>' + L("যাচাই করুন", "Verify") + '</button><button class="btn line" type="button" data-cact="rejected" data-id="' + x.id + '">' + L("ফেরত পাঠান", "Send back") + '</button>' : '') + '</div></div></article>';
        }).join("") + '</div>' + pager(r.total, r.size) : '<div class="empty"><b>' + L("এখানে কিছু নেই", "Nothing here") + '</b>' + L("এজেন্সি কাগজ পাঠালে এখানে দেখাবে।", "Papers show up here when an agency sends them.") + '</div>') +
        '<p class="hint">' + L("প্রতিটি কাগজ খুলে নাম, আরএল নম্বর ও ঠিকানা বিএমইটির তালিকার সাথে মেলান। যাচাই কখনো প্ল্যান বা টাকার সাথে যুক্ত নয়।", "Open every paper and match the name, RL number and address with the BMET list. Verification is never tied to a plan or payment.") + '</p>' +
        '<div class="modal-bg" id="rejBg"><form class="modal" id="rejForm" role="dialog" aria-modal="true" aria-labelledby="rejT"><h3 id="rejT">' + L("কেন ফেরত পাঠাচ্ছেন?", "Why send it back?") + '</h3><div class="field"><label for="rejN">' + L("এজেন্সি এই নোট দেখবে", "The agency will see this note") + '</label><textarea id="rejN" rows="3" maxlength="1000" required></textarea></div><div class="row"><button class="btn alt" type="button" id="rejNo">' + L("বাতিল", "Cancel") + '</button><button class="btn danger" type="submit">' + L("ফেরত পাঠান", "Send back") + '</button></div></form></div>';
      view.querySelectorAll("[data-f]").forEach(function(b){ b.onclick = function(){ cstatus = b.dataset.f; page = 1; claims(); }; });
      view.querySelectorAll("[data-pg]").forEach(function(b){ b.onclick = function(){ page = Number(b.dataset.pg); claims(); }; });
      view.querySelectorAll("[data-doc]").forEach(function(b){ b.onclick = function(){ var p = b.dataset.doc.split("/"); openDoc("/admin/claims/" + p[0] + "/documents/" + p[1], b.dataset.type); }; });
      var bg = document.getElementById("rejBg"), target = null;
      function decide(id, body){
        view.querySelectorAll("[data-cact]").forEach(function(x){ x.disabled = true; });
        PS.api("POST", "/admin/claims/" + id + "/review", body).then(function(){
          PS.toast(body.decision === "verified" ? L("যাচাইকৃত হয়েছে", "Verified") : L("ফেরত পাঠানো হয়েছে", "Sent back")); claims();
        }, function(err){ PS.toast(PS.errText(err)); claims(); });
      }
      document.getElementById("rejNo").onclick = function(){ bg.classList.remove("open"); };
      document.getElementById("rejForm").onsubmit = function(e){
        e.preventDefault();
        var note = document.getElementById("rejN").value.trim();
        if(!note){ document.getElementById("rejN").focus(); return; }
        bg.classList.remove("open"); decide(target, {decision:"rejected", note:note});
      };
      view.querySelectorAll("[data-cact]").forEach(function(b){
        b.onclick = function(){
          target = b.dataset.id;
          if(b.dataset.cact === "rejected"){ bg.classList.add("open"); document.getElementById("rejN").focus(); return; }
          PS.confirm(L("যাচাইকৃত করবেন?", "Mark as verified?"), L("সব কাগজ খুলে দেখেছেন এবং বিএমইটির তালিকার সাথে মিলেছে, তবেই চাপুন।", "Only press this after opening every paper and matching it with the BMET list."), L("যাচাই করুন", "Verify"), function(){ decide(target, {decision:"verified"}); });
        };
      });
    }, fail);
  }

  var kinds = {user:["অ্যাকাউন্ট", "Account"], report:["অভিযোগ", "Report"], receipt:["রসিদ", "Receipt"], scan:["স্ক্যান", "Scan"], feedback:["মতামত", "Feedback"], claim:["এজেন্সির আবেদন", "Agency claim"], agency:["এজেন্সি", "Agency"]};

  function qa(){
    wait();
    PS.api("GET", "/admin/qa-data").then(function(r){
      var c = r.counts, rows = r.items;
      var parts = [["users", "অ্যাকাউন্ট", "accounts"], ["reports", "অভিযোগ", "reports"], ["receipts", "রসিদ", "receipts"], ["scans", "স্ক্যান", "scans"], ["feedback", "মতামত", "feedback"], ["claims", "এজেন্সির আবেদন", "agency claims"], ["agencies", "এজেন্সি", "agencies"], ["steps", "ট্র্যাকারের ধাপ", "tracker steps"]].filter(function(p){ return c[p[0]]; });
      view.innerHTML = h1("পরীক্ষার ডেটা", "Test data") +
        '<p class="muted">' + L("পরীক্ষার সময় যেসব সারিতে \"" + PS.esc(r.label) + "\" লেখা রাখা হয়েছিল, আর ওই পরীক্ষার অ্যাকাউন্টের সব ডেটা। অ্যাডমিন অ্যাকাউন্ট কখনো এখানে আসে না।", "Rows that were labelled \"" + PS.esc(r.label) + "\" during testing, and everything that belongs to those test accounts. Admin accounts never show up here.") + '</p>' +
        (c.total ? '<div class="kpis">' + parts.map(function(p){ return '<div class="kpi"><b>' + PS.n(c[p[0]]) + '</b>' + L(p[1], p[2]) + '</div>'; }).join("") + '</div>' +
          '<div class="panel"><div class="tablewrap"><table class="t stack"><thead><tr><th>' + L("ধরন", "Kind") + '</th><th>ID</th><th>' + L("লেখা", "Text") + '</th></tr></thead><tbody>' +
          rows.map(function(x){ var k = kinds[x.kind] || [x.kind, x.kind]; return '<tr><td data-label="' + L("ধরন", "Kind") + '">' + L(k[0], k[1]) + '</td><td data-label="ID">' + PS.esc(x.id) + '</td><td data-label="' + L("লেখা", "Text") + '">' + PS.esc(x.label) + '</td></tr>'; }).join("") +
          '</tbody></table></div></div>' +
          '<div class="row" style="margin-top:14px"><button class="btn danger" type="button" id="qaDel">' + L("এই " + PS.n(c.total) + "টি সারি মুছুন", "Delete these " + c.total + " rows") + '</button></div>'
          : '<div class="empty"><b>' + L("কোনো পরীক্ষার ডেটা নেই", "No test data left") + '</b>' + L("লাইভ ডেটাবেস পরিষ্কার।", "The live database is clean.") + '</div>');
      var del = document.getElementById("qaDel");
      if(del) del.onclick = function(){
        PS.confirm(L(PS.n(c.total) + "টি সারি মুছবেন?", "Delete " + c.total + " rows?"), L("শুধু উপরের তালিকার সারিগুলো মুছবে। এটি ফেরানো যাবে না।", "Only the rows listed above are removed. This cannot be undone."), L("মুছুন", "Delete"), function(){
          del.disabled = true;
          PS.api("DELETE", "/admin/qa-data?expect=" + c.total).then(function(res){
            PS.toast(L(PS.n(res.removed.total) + "টি সারি মুছে ফেলা হয়েছে", res.removed.total + " rows removed")); qa();
          }, function(err){ PS.toast(PS.errText(err)); qa(); });
        }, true);
      };
    }, fail);
  }

  return function route(){
    var next = (location.hash || "#dash").slice(1);
    if(["dash", "agents", "reports", "users", "claims", "qa"].indexOf(next) < 0) next = "dash";
    if(next !== cur) page = 1;
    cur = next;
    document.querySelectorAll("#side a[data-v]").forEach(function(a){ a.classList.toggle("on", a.dataset.v === cur); });
    ({dash:dash, agents:agents, reports:reports, users:users, claims:claims, qa:qa})[cur]();
  };
};
