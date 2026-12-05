document.addEventListener("psready", function(){
  var q = document.getElementById("q"), out = document.getElementById("out");
  var samples = ["RL-D101","RL-D106","RL-D107","RL-D108","RL-X999"];
  document.getElementById("chips").innerHTML = samples.map(function(s){ return '<button type="button" class="chip" data-v="' + s + '">' + s + '</button>'; }).join("");
  document.getElementById("chips").addEventListener("click", function(e){ var b = e.target.closest(".chip"); if(b){ q.value = b.dataset.v; run(); } });
  document.getElementById("f").addEventListener("submit", function(e){ e.preventDefault(); run(); });
  document.addEventListener("langchange", function(){ if(q.value.trim()) run(); });

  var norm = function(s){ return String(s).toLowerCase().replace(/[\s\-]/g, ""); };
  function find(v){
    var n = norm(v);
    return PS.state.agents.filter(function(a){ return norm(a.rl) === n || norm(a.name).indexOf(n) > -1 || norm(a.nameEn).indexOf(n) > -1; });
  }
  var advice = {
    verified:{c:"ok",bn:"লাইসেন্স বৈধ। তবুও চুক্তি লিখিত নিন, ব্যাংকে টাকা দিন, রসিদ রাখুন।",en:"Licence is valid. Still get a written contract, pay through the bank and keep receipts."},
    expired:{c:"warn",bn:"লাইসেন্সের মেয়াদ শেষ। নবায়নের প্রমাণ না দেখা পর্যন্ত টাকা দেবেন না।",en:"Licence expired. Do not pay until they show proof of renewal."},
    suspended:{c:"bad",bn:"এই এজেন্সি সাময়িক বাতিল। এর মাধ্যমে কোনো টাকা বা কাগজ দেবেন না।",en:"This agency is suspended. Do not give money or documents."},
    review:{c:"warn",bn:"অভিযোগ পর্যালোচনা চলছে। সাবধানে এগোন, অন্য এজেন্সির সাথেও তুলনা করুন।",en:"Complaints are under review. Be careful and compare with other agencies."}
  };
  function run(){
    var v = q.value.trim();
    if(!v){ out.innerHTML = '<div class="notice info">' + PS.L("লাইসেন্স নম্বর বা এজেন্সির নাম লিখুন।", "Type a licence number or an agency name.") + '</div>'; return; }
    var res = find(v);
    if(!res.length){
      out.innerHTML = '<div class="notice bad"><b>' + PS.L("তালিকায় পাওয়া যায়নি", "Not found in the list") + '</b><br>' + PS.L("এই নম্বর বা নামে কোনো লাইসেন্সপ্রাপ্ত এজেন্সি মেলেনি। নম্বরটি আবার দেখুন। না মিললে টাকা বা পাসপোর্ট দেবেন না।", "No licensed agency matched this number or name. Check the number again. If it still does not match, do not give money or your passport.") + '</div>' +
        '<a class="btn alt" href="report.html?rl=' + encodeURIComponent(v) + '">' + PS.L("এই এজেন্টকে রিপোর্ট করুন", "Report this agent") + '</a>';
      return;
    }
    out.innerHTML = res.map(card).join("");
  }
  function card(a){
    var ad = advice[a.status];
    var cc = a.countries.map(PS.country).join(", ");
    return '<div class="panel" style="margin-bottom:16px"><div class="pb">' +
      '<div class="result-head"><h3>' + PS.esc(PS.agentName(a)) + '</h3>' + PS.badge(a.status) + '</div>' +
      (ad ? '<div class="notice ' + ad.c + '">' + PS.L(ad.bn, ad.en) + '</div>' : '') +
      '<dl class="kv" style="margin:0">' +
      '<dt>' + PS.L("লাইসেন্স নম্বর", "Licence no.") + '</dt><dd>' + PS.esc(a.rl) + '</dd>' +
      '<dt>' + PS.L("জেলা", "District") + '</dt><dd>' + PS.esc(PS.L(a.district, a.districtEn)) + '</dd>' +
      '<dt>' + PS.L("দেশ", "Countries") + '</dt><dd>' + PS.esc(cc) + '</dd>' +
      '<dt>' + PS.L("চালু", "Operating since") + '</dt><dd>' + PS.n(a.since) + '</dd>' +
      '<dt>' + PS.L("অভিযোগ", "Complaints") + '</dt><dd>' + PS.n(a.complaints) + '</dd>' +
      '<dt>' + PS.L("কর্মীদের রেটিং", "Worker rating") + '</dt><dd>' + a.rating + ' / 5 (' + PS.n(a.reviews) + ' ' + PS.L("রিভিউ", "reviews") + ')</dd>' +
      '<dt>' + PS.L("সর্বশেষ যাচাই", "Last checked") + '</dt><dd>' + PS.esc(a.checked) + '</dd></dl>' +
      '<div class="cta"><a class="btn alt sm" href="cost-check.html">' + PS.L("খরচ যাচাই করুন", "Check the cost") + '</a>' +
      '<a class="btn alt sm" href="report.html?rl=' + encodeURIComponent(a.rl) + '">' + PS.L("রিপোর্ট করুন", "Report") + '</a></div>' +
      '</div></div>';
  }
});
