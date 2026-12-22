document.addEventListener("psready", function(){
  var q = document.getElementById("q"), out = document.getElementById("out");
  var samples = ["RL1857","RL2058","RL0345","Abid","RL9999"];
  var seq = 0, last = null;
  document.getElementById("chips").innerHTML = samples.map(function(s){ return '<button type="button" class="chip" data-v="' + s + '">' + s + '</button>'; }).join("");
  document.getElementById("chips").addEventListener("click", function(e){ var b = e.target.closest(".chip"); if(b){ q.value = b.dataset.v; run(); } });
  document.getElementById("f").addEventListener("submit", function(e){ e.preventDefault(); run(); });
  document.addEventListener("langchange", function(){ if(last) render(last); });
  out.addEventListener("click", function(e){ var b = e.target.closest(".qrbtn"); if(b) qrCard(b.dataset.rl, b.dataset.name); });
  function qrLib(){
    if(window.qrcode) return Promise.resolve(window.qrcode);
    return new Promise(function(ok, no){
      var sc = document.createElement("script");
      sc.src = "/vendor/qrcode-generator-2.0.4/qrcode.js";
      sc.onload = function(){ ok(window.qrcode); };
      sc.onerror = no;
      document.head.appendChild(sc);
    });
  }
  function qrCard(rl, name){
    var url = location.origin + "/check-agent?q=" + encodeURIComponent(rl);
    qrLib().then(function(qrcode){
      var qr = qrcode(0, "M");
      qr.addData(url);
      qr.make();
      var svg = qr.createSvgTag({cellSize:6, margin:2, scalable:true});
      var d = document.getElementById("qrDlg") || document.body.appendChild(Object.assign(document.createElement("dialog"), {id:"qrDlg", className:"qrdlg"}));
      d.innerHTML = '<div class="qrcard" id="qrCard"><p class="kicker">' + PS.L("প্রবাসী শিল্ড যাচাই", "Probashi Shield check") + '</p><h2>' + PS.esc(name) + '</h2><p class="muted">' + PS.L("লাইসেন্স", "Licence") + " " + PS.esc(rl) + '</p><div class="qrimg">' + svg + '</div><p class="small">' +
        PS.L("ফোনের ক্যামেরায় স্ক্যান করলে এই এজেন্সির লাইসেন্সের আজকের অবস্থা দেখাবে।", "Scan with a phone camera to see this agency's licence status today.") + '</p><p class="qrurl" dir="ltr">' + PS.esc(url.replace(/^https?:\/\//, "")) + '</p></div>' +
        '<div class="row qracts"><button type="button" class="btn sm" id="qrPrint">' + PS.L("প্রিন্ট করুন", "Print") + '</button><button type="button" class="btn alt sm" id="qrSave">' + PS.L("ছবি সেভ করুন", "Save image") + '</button><button type="button" class="btn line sm" id="qrClose">' + PS.L("বন্ধ করুন", "Close") + '</button></div>';
      document.getElementById("qrClose").onclick = function(){ d.close(); };
      document.getElementById("qrSave").onclick = function(){
        var a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([d.querySelector(".qrimg svg").outerHTML], {type:"image/svg+xml"}));
        a.download = "probashi-shield-" + rl + ".svg";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function(){ URL.revokeObjectURL(a.href); }, 4000);
      };
      document.getElementById("qrPrint").onclick = function(){
        var area = document.getElementById("printArea") || document.body.appendChild(Object.assign(document.createElement("div"), {id:"printArea"}));
        area.innerHTML = document.getElementById("qrCard").outerHTML;
        d.close();
        document.body.classList.add("printing");
        window.print();
        setTimeout(function(){ document.body.classList.remove("printing"); }, 500);
      };
      d.showModal();
    }).catch(function(){ PS.toast(PS.L("QR তৈরি করা গেল না, আবার চেষ্টা করুন।", "Couldn't make the QR, please try again.")); });
  }
  var deep = new URLSearchParams(location.search).get("q");
  if(deep){ q.value = deep.slice(0, 120); run(); }

  var advice = {
    active:{c:"ok",bn:"বিএমইটির তালিকায় লাইসেন্স চালু আছে। তবুও লিখিত চুক্তি নিন, ব্যাংকে টাকা দিন, রসিদ রাখুন।",en:"BMET lists this licence as active. Still get a written contract, pay through the bank and keep receipts."},
    lapsed:{c:"warn",bn:"তালিকায় চালু লেখা, কিন্তু মেয়াদের তারিখ পার হয়ে গেছে। নবায়নের কাগজ না দেখা পর্যন্ত টাকা দেবেন না।",en:"Listed as active, but the validity date has passed. Do not pay until they show the renewal."},
    expired:{c:"warn",bn:"লাইসেন্সের মেয়াদ শেষ। নবায়নের প্রমাণ না দেখা পর্যন্ত টাকা বা পাসপোর্ট দেবেন না।",en:"Licence expired. Do not give money or your passport until they show proof of renewal."},
    cancelled:{c:"bad",bn:"এই লাইসেন্স বাতিল। এই এজেন্সির মাধ্যমে কোনো টাকা বা কাগজ দেবেন না।",en:"This licence is cancelled. Do not give money or documents through this agency."},
    suspended:{c:"bad",bn:"এই লাইসেন্স সাময়িক বাতিল। এর মাধ্যমে কোনো টাকা বা কাগজ দেবেন না।",en:"This licence is suspended. Do not give money or documents."},
    server_locked:{c:"bad",bn:"সরকারি সিস্টেমে এই লাইসেন্স লক করা। জেলা কর্মসংস্থান অফিসে জিজ্ঞেস না করে টাকা দেবেন না।",en:"This licence is locked in the government system. Ask your district employment office before paying."}
  };

  function run(){
    var v = q.value.trim();
    if(!v){ out.innerHTML = '<div class="notice info">' + PS.L("লাইসেন্স নম্বর বা এজেন্সির নাম লিখুন।", "Type a licence number or an agency name.") + '</div>'; last = null; return; }
    var mine = ++seq;
    out.innerHTML = '<div class="notice info">' + PS.L("খোঁজা হচ্ছে…", "Searching…") + '</div>';
    var path = "/agencies?q=" + encodeURIComponent(v);
    PS.online().then(function(ok){
      if(ok) return PS.api("GET", path).catch(function(){ return plain(path); });
      return plain(path);
    })
      .then(function(data){ if(mine === seq){ last = data; render(data); } })
      .catch(function(){ if(mine === seq){ last = null; out.innerHTML = '<div class="notice warn">' + PS.L("এখন তালিকা খোলা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন, অথবা বিএমইটির ওয়েবসাইটে নম্বরটি দেখুন।", "The list can't be reached right now. Try again in a moment, or check the number on BMET's website.") + '</div>'; } });
  }

  function plain(path){
    return fetch("/api" + path, {headers:{Accept:"application/json"}}).then(function(r){ if(!r.ok) throw new Error(r.status); return r.json(); });
  }

  function render(data){
    if(!data.results.length){
      out.innerHTML = '<div class="notice bad"><b>' + PS.L("বিএমইটির তালিকায় পাওয়া যায়নি", "Not found in BMET's list") + '</b><br>' +
        PS.L("এই নম্বর বা নামে কোনো লাইসেন্সপ্রাপ্ত এজেন্সি মেলেনি। নম্বরটি আবার দেখুন। না মিললে টাকা বা পাসপোর্ট দেবেন না।", "No licensed agency matched this number or name. Check the number again. If it still does not match, do not give money or your passport.") + '</div>' +
        '<a class="btn alt" href="report.html?rl=' + encodeURIComponent(data.query) + '">' + PS.L("এই এজেন্টকে রিপোর্ট করুন", "Report this agent") + '</a>';
      return;
    }
    out.innerHTML = data.results.map(card).join("");
  }

  function fmtDate(iso){
    if(!iso) return "-";
    var d = new Date(iso + (iso.length === 10 ? "T00:00:00" : ""));
    return d.toLocaleDateString(PS.lang === "bn" ? "bn-BD" : "en-GB", {day:"numeric", month:"short", year:"numeric"});
  }

  function card(a){
    var key = a.licenceStatus === "active" && a.validityLapsed ? "lapsed" : a.licenceStatus;
    var ad = advice[key];
    var src = a.source;
    return '<div class="panel" style="margin-bottom:16px"><div class="pb">' +
      '<div class="result-head"><h3>' + PS.esc(a.name) + '</h3>' + PS.badge(key) + (a.documentsVerified ? ' <span class="badge ok docbadge">' + PS.icon("check") + PS.L("কাগজ যাচাই হয়েছে", "Papers checked") + '</span>' : '') + '</div>' +
      (a.documentsVerified ? '<p class="small muted">' + PS.L("এজেন্সি নিজে লাইসেন্সের কাগজ জমা দিয়েছে এবং আমাদের দল তা বিএমইটির তালিকার সাথে মিলিয়েছে। এটি টাকা দিয়ে কেনা যায় না।", "The agency sent its licence papers and our team matched them with the BMET list. This can't be bought.") + '</p>' : '') +
      (ad ? '<div class="notice ' + ad.c + '">' + PS.L(ad.bn, ad.en) + '</div>' : '') +
      (a.confirmedReports ? '<div class="notice warn">' + PS.L("যাচাই করা অভিযোগ: ", "Confirmed complaints: ") + PS.n(a.confirmedReports) + '</div>' : '') +
      '<dl class="kv" style="margin:0">' +
      '<dt>' + PS.L("লাইসেন্স নম্বর", "Licence no.") + '</dt><dd>' + PS.esc(a.rlNo) + '</dd>' +
      '<dt>' + PS.L("মেয়াদ", "Valid until") + '</dt><dd>' + PS.esc(fmtDate(a.validUntil)) + '</dd>' +
      '<dt>' + PS.L("ঠিকানা", "Address") + '</dt><dd>' + PS.esc(a.address || "-") + '</dd>' +
      '<dt>' + PS.L("অফিসের ফোন", "Office phone") + '</dt><dd>' + PS.esc(a.phone || "-") + '</dd>' +
      (a.profile && a.profile.officeHours ? '<dt>' + PS.L("অফিসের সময়", "Office hours") + '</dt><dd>' + PS.esc(a.profile.officeHours) + '</dd>' : '') +
      (a.profile && a.profile.services ? '<dt>' + PS.L("সেবা", "Services") + '</dt><dd>' + PS.esc(a.profile.services) + '</dd>' : '') +
      '</dl>' +
      (a.profile ? '<p class="hint">' + PS.L("অফিসের সময় ও সেবার তথ্য এজেন্সি নিজে দিয়েছে।", "Office hours and services are written by the agency itself.") + '</p>' : '') +
      '<p class="hint" style="margin-top:12px">' + PS.L("উৎস: ", "Source: ") + PS.esc(src.name) + ', ' + PS.L("হালনাগাদ ", "imported ") + PS.esc(fmtDate(src.importedAt)) + '</p>' +
      '<div class="cta"><a class="btn alt sm" href="cost-check.html">' + PS.L("খরচ যাচাই করুন", "Check the cost") + '</a>' +
      '<a class="btn alt sm" href="report.html?rl=' + encodeURIComponent(a.rlNo) + '">' + PS.L("রিপোর্ট করুন", "Report") + '</a>' +
      (key === "active" ? '<a class="btn alt sm" href="/safe-check?rl=' + encodeURIComponent(a.rlNo) + '">' + PS.L("টাকা দেওয়ার আগে পরীক্ষা", "Check before paying") + '</a><button type="button" class="btn line sm qrbtn" data-rl="' + PS.esc(a.rlNo) + '" data-name="' + PS.esc(a.name) + '">' + PS.L("যাচাই QR কার্ড", "Check QR card") + '</button>' : '') + '</div>' +
      '</div></div>';
  }
});
