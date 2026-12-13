document.addEventListener("psready", function(){
  var L = PS.L, box = document.getElementById("dash"), months = 6, data = null, keys = [], rules = {}, busy = false, newKey = "";
  var METHOD = {cash:["নগদ", "Cash"], bank:["ব্যাংক", "Bank"], bkash:["বিকাশ", "bKash"], nagad:["নগদ (মোবাইল)", "Nagad"], mobile:["মোবাইল ব্যাংকিং", "Mobile money"], other:["অন্যান্য", "Other"]};
  var LIC = {active:["লাইসেন্স সক্রিয়", "Licence active"], suspended:["লাইসেন্স স্থগিত", "Licence suspended"], cancelled:["লাইসেন্স বাতিল", "Licence cancelled"], expired:["মেয়াদ শেষ", "Licence expired"], unmatched:["তালিকায় মেলেনি", "Not on the list"]};
  var MON = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
  function $(id){ return document.getElementById(id); }
  function num(v){ return v === null ? '<span class="hid" title="' + L("৫-এর কম, তাই লুকানো", "Under 5, so hidden") + '">&lt;' + PS.n(5) + '</span>' : PS.n(v); }
  function val(v){ return v === null ? 2.5 : v; }
  function month(m){
    var p = m.split("-"), i = +p[1] - 1;
    return PS.lang === "bn" ? MON[i] + " " + PS.n(p[0]) : new Date(+p[0], i, 1).toLocaleDateString("en-GB", {month:"short", year:"numeric"});
  }
  function day(iso){ return iso ? new Date(iso).toLocaleDateString(PS.lang === "bn" ? "bn-BD" : "en-GB", {day:"numeric", month:"short", year:"numeric"}) : L("কখনো না", "Never"); }
  function gate(title, body, cta){ box.innerHTML = '<div class="empty"><b>' + title + '</b>' + body + (cta || "") + '</div>'; }

  function bars(rows, max){
    if(!rows.length) return '<p class="muted">' + L("এই সময়ে এখনো কোনো তথ্য নেই।", "Nothing recorded in this period yet.") + '</p>';
    return '<ul class="hbars">' + rows.map(function(r){
      var w = max ? Math.max(3, Math.round(val(r.v) / max * 100)) : 0;
      return '<li><span class="hl">' + r.label + '</span><span class="ht"><i class="' + (r.tone || "") + (r.v === null ? " hidden" : "") + '" style="width:' + w + '%"></i></span><b>' + num(r.v) + '</b></li>';
    }).join("") + '</ul>';
  }

  function stack(rows){
    var max = Math.max.apply(null, rows.map(function(r){ return val(r.low) + val(r.medium) + val(r.high); }).concat([1]));
    return '<ul class="sbars">' + rows.map(function(r){
      var seg = function(k, tone){ var v = r[k]; return v === 0 ? "" : '<i class="' + tone + (v === null ? " hidden" : "") + '" style="width:' + (val(v) / max * 100) + '%" title="' + num(v).replace(/<[^>]+>/g, "") + '"></i>'; };
      return '<li><span class="hl">' + month(r.month) + '</span><span class="ht">' + seg("low", "ok") + seg("medium", "warn") + seg("high", "bad") + '</span><b>' + num(r.high) + '</b></li>';
    }).join("") + '</ul><p class="legend"><span><i class="ok"></i>' + L("কম ঝুঁকি", "Low risk") + '</span><span><i class="warn"></i>' + L("মাঝারি", "Medium") + '</span><span><i class="bad"></i>' + L("বেশি ঝুঁকি (ডানে সংখ্যা)", "High risk (count on the right)") + '</span></p>';
  }

  function kpi(v, bn, en){ return '<div class="kpi"><b>' + num(v) + '</b>' + L(bn, en) + '</div>'; }

  function dashboard(){
    var t = data.totals;
    var reasons = data.topReasons.map(function(r){ var x = rules[r.id]; return {label:PS.esc(x ? L(x.bn, x.en) : r.id), v:r.count, tone:"bad"}; });
    var methods = data.paymentMethods.map(function(r){ var x = METHOD[r.method] || [r.method, r.method]; return {label:L(x[0], x[1]), v:r.count}; });
    var lic = data.confirmedByLicence.map(function(r){ var x = LIC[r.licence] || [r.licence, r.licence]; return {label:L(x[0], x[1]), v:r.count, tone:r.licence === "active" ? "" : "warn"}; });
    var top = function(rows){ return Math.max.apply(null, rows.map(function(r){ return val(r.v); }).concat([1])); };
    var picks = [3, 6, 12].map(function(m){ return '<button type="button" class="chip' + (m === months ? " on" : "") + '" data-m="' + m + '" aria-pressed="' + (m === months) + '">' + L(PS.n(m) + " মাস", m + " months") + '</button>'; }).join("");
    return '<div class="dashbar"><div class="chips" role="group" aria-label="' + L("সময়কাল", "Period") + '">' + picks + '</div><button class="btn alt sm" type="button" id="csv">' + PS.icon("doc") + L("CSV ডাউনলোড", "Download CSV") + '</button></div>' +
      '<div class="kpis kpi6">' + kpi(t.workers, "নিবন্ধিত কর্মী", "Workers signed up") + kpi(t.scans, "অফার স্ক্যান", "Offers scanned") + kpi(t.highRiskScans, "বেশি ঝুঁকির অফার", "High-risk offers") +
        kpi(t.reports, "অভিযোগ জমা", "Reports sent") + kpi(t.confirmed, "নিশ্চিত অভিযোগ", "Confirmed reports") + kpi(t.paymentsWithoutReceipt, "রসিদ ছাড়া লেনদেন", "Payments with no receipt") + '</div>' +
      '<div class="g2 dashgrid">' +
        '<section class="panel"><div class="ph">' + L("মাসে মাসে স্ক্যান", "Scans by month") + '</div><div class="pb">' + stack(data.scansByMonth) + '</div></section>' +
        '<section class="panel"><div class="ph">' + L("সবচেয়ে বেশি দেখা প্রতারণার চিহ্ন", "Most common scam signs") + '</div><div class="pb">' + bars(reasons, top(reasons)) + '</div></section>' +
        '<section class="panel"><div class="ph">' + L("কীভাবে টাকা দেওয়া হয়েছে", "How workers paid") + '</div><div class="pb">' + bars(methods, top(methods)) + '</div></section>' +
        '<section class="panel"><div class="ph">' + L("নিশ্চিত অভিযোগ, লাইসেন্সের অবস্থা অনুযায়ী", "Confirmed reports by licence status") + '</div><div class="pb">' + bars(lic, top(lic)) +
          '<p class="hint">' + L("আমরা কোনো এজেন্সির নাম দেখাই না, শুধু লাইসেন্সের অবস্থা।", "We show licence status only, never agency names.") + '</p></div></section>' +
      '</div>' +
      '<p class="notice info">' + L("এই সময়ে " + PS.n(data.hiddenCells) + "টি ঘর লুকানো আছে, কারণ সেখানে ৫-এর কম জন। ধূসর দাগ মানে সংখ্যাটি ১ থেকে ৪-এর মধ্যে।", data.hiddenCells + " cells are hidden in this period because they cover fewer than 5 people. A grey bar means the count is between 1 and 4.") + '</p>' +
      keyPanel();
  }

  function keyPanel(){
    var fresh = newKey ? '<div class="notice ok keynew" role="status"><b>' + L("আপনার নতুন কী। এখনই কপি করে রাখুন, পরে আর দেখা যাবে না।", "Your new key. Copy it now, you won't see it again.") + '</b><code class="keyshow">' + PS.esc(newKey) + '</code><button class="btn sm" type="button" id="copy">' + L("কপি করুন", "Copy") + '</button></div>' : '';
    var live = keys.filter(function(k){ return !k.revoked; });
    return '<section class="panel" id="keys"><div class="ph">' + L("সহযোগী API কী", "Partner API keys") + '</div><div class="pb">' + fresh +
      '<p>' + L("আপনার অ্যাপ বা হেল্পলাইন থেকে এজেন্ট যাচাই, খরচের তালিকা আর এই সামগ্রিক হিসাব নিতে পারবেন। প্রতিটি কী মিনিটে ৬০ বার আর দিনে ১,০০০ বার চলবে।", "Use these from your own app or helpline to check agents, read reference costs and get these totals. Each key allows 60 calls a minute and 1,000 a day.") + '</p>' +
      (keys.length ? '<div class="tablewrap"><table class="t stack"><thead><tr><th>' + L("নাম", "Name") + '</th><th>' + L("কী", "Key") + '</th><th>' + L("আজ ব্যবহার", "Used today") + '</th><th>' + L("শেষ ব্যবহার", "Last used") + '</th><th><span class="sr-only">' + L("কাজ", "Action") + '</span></th></tr></thead><tbody>' +
        keys.map(function(k){
          return '<tr' + (k.revoked ? ' class="off"' : '') + '><td data-label="' + L("নাম", "Name") + '">' + PS.esc(k.name) + '</td><td data-label="' + L("কী", "Key") + '"><code>ps_' + PS.esc(k.prefix) + '_…</code></td><td data-label="' + L("আজ ব্যবহার", "Used today") + '">' + PS.n(k.usedToday) + ' / ' + PS.n(k.perDay) + '</td><td data-label="' + L("শেষ ব্যবহার", "Last used") + '">' + day(k.lastUsedAt) + '</td><td>' +
            (k.revoked ? '<span class="badge mute">' + L("বাতিল", "Revoked") + '</span>' : '<button class="linkbtn" type="button" data-revoke="' + k.id + '">' + L("বাতিল করুন", "Revoke") + '</button>') + '</td></tr>';
        }).join("") + '</tbody></table></div>' : '<p class="muted">' + L("এখনো কোনো কী নেই।", "No keys yet.") + '</p>') +
      (live.length < 5 ? '<form id="kf" class="row keyform" novalidate><div class="field"><label for="kn">' + L("কীর নাম", "Key name") + '</label><input id="kn" type="text" maxlength="80" placeholder="' + L("যেমন: হেল্পলাইন অ্যাপ", "For example: helpline app") + '" required></div><button class="btn" type="submit">' + L("নতুন কী বানান", "Make a key") + '</button></form>' : '<p class="hint">' + L("একসাথে ৫টির বেশি কী রাখা যায় না। পুরোনো একটি বাতিল করুন।", "You can keep at most 5 keys. Revoke an old one first.") + '</p>') +
      '<p class="hint">' + L("কীটি শুধু একবার দেখানো হয়। নিরাপদ জায়গায় রাখুন, কাউকে পাঠাবেন না।", "A key is shown only once. Keep it somewhere safe and don't share it.") + ' <a href="https://github.com/souravsahapartho/probashi-shield/blob/main/docs/partner-api.md" rel="noopener">' + L("API কীভাবে ব্যবহার করবেন", "How to use the API") + '</a></p></div></section>';
  }

  function paint(){ box.innerHTML = dashboard(); wire(); }

  function load(){
    box.setAttribute("aria-busy", "true");
    return Promise.all([PS.api("GET", "/ngo/summary?months=" + months), PS.api("GET", "/ngo/keys")]).then(function(r){
      data = r[0]; keys = r[1].results; paint();
    }, function(err){
      if(err.status === 401){ gate(L("এনজিও অ্যাকাউন্টে লগইন করুন", "Log in with an NGO account"), L("এই পাতা অভিবাসন নিয়ে কাজ করা সংস্থার জন্য।", "This page is for organisations that work with migrants."), '<div class="cta"><a class="btn" href="/login?next=/ngo">' + L("লগইন", "Log in") + '</a></div>'); return; }
      if(err.status === 403){ gate(L("এই পাতা এনজিও অ্যাকাউন্টের জন্য", "This page is for NGO accounts"), L("কর্মী হিসেবে নিজের তথ্য দেখতে ট্র্যাকার পাতায় যান।", "To see your own records as a worker, open the tracker."), '<div class="cta"><a class="btn" href="/tracker">' + L("ট্র্যাকার", "Tracker") + '</a></div>'); return; }
      box.innerHTML = '<div class="notice bad">' + PS.errText(err) + '</div>';
    }).then(function(){ box.removeAttribute("aria-busy"); });
  }

  function redrawKeys(){ $("keys").outerHTML = keyPanel(); wire(); }

  function wire(){
    box.querySelectorAll("[data-m]").forEach(function(b){ b.onclick = function(){ months = +b.dataset.m; load(); }; });
    $("csv").onclick = function(){
      fetch(PS.API + "/ngo/summary.csv?months=" + months, {headers:{Authorization:"Bearer " + PS.token}}).then(function(r){ if(!r.ok) throw 0; return r.blob(); }).then(function(b){
        var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "probashi-shield-" + months + "m.csv";
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(a.href); }, 2000);
        PS.toast(L("CSV নামানো হয়েছে", "CSV downloaded"));
      }, function(){ PS.toast(L("CSV নামানো গেল না", "Could not download the CSV")); });
    };
    if($("copy")) $("copy").onclick = function(){
      var done = function(){ PS.toast(L("কপি হয়েছে", "Copied")); };
      if(navigator.clipboard) navigator.clipboard.writeText(newKey).then(done, function(){ PS.toast(L("কপি হয়নি, নিজে বেছে কপি করুন", "Copy didn't work, select it and copy")); });
    };
    var kf = $("kf");
    if(kf) kf.addEventListener("submit", function(e){
      e.preventDefault();
      var name = $("kn").value.trim();
      if(name.length < 2){ PS.toast(L("কীর একটি নাম দিন", "Give the key a name")); $("kn").focus(); return; }
      if(busy) return;
      busy = true;
      PS.api("POST", "/ngo/keys", {name:name}).then(function(r){ newKey = r.key; return PS.api("GET", "/ngo/keys"); }).then(function(r){ keys = r.results; redrawKeys(); $("copy").focus(); }, function(err){ PS.toast(PS.errText(err)); }).then(function(){ busy = false; });
    });
    box.querySelectorAll("[data-revoke]").forEach(function(b){
      b.onclick = function(){
        PS.confirm(L("কীটি বাতিল করবেন?", "Revoke this key?"), L("যে অ্যাপ এই কী ব্যবহার করছে সেটি সাথে সাথে বন্ধ হয়ে যাবে।", "Any app using this key stops working right away."), L("বাতিল করুন", "Revoke"), function(){
          PS.api("DELETE", "/ngo/keys/" + b.dataset.revoke).then(function(){ PS.toast(L("কী বাতিল হয়েছে", "Key revoked")); return PS.api("GET", "/ngo/keys"); }).then(function(r){ keys = r.results; newKey = ""; redrawKeys(); }, function(err){ PS.toast(PS.errText(err)); });
        }, true);
      };
    });
  }

  PS.online().then(function(ok){
    if(!ok){ gate(L("ড্যাশবোর্ড চালাতে সার্ভার লাগে", "The dashboard needs the server"), L("ইন্টারনেট সংযোগ বা সার্ভার এখন পাওয়া যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।", "The server can't be reached right now. Try again in a little while.")); return; }
    fetch("/data/risk-rules.json").then(function(r){ return r.json(); }).then(function(d){ d.rules.forEach(function(x){ rules[x.id] = x; }); }, function(){}).then(load);
    document.addEventListener("pssession", load);
  });
});
