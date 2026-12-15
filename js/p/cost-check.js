document.addEventListener("psready", function(){
  var sel = document.getElementById("country"), asked = document.getElementById("asked"), res = document.getElementById("res");
  var loan = document.getElementById("loan"), rate = document.getElementById("rate"), months = document.getElementById("months"), lres = document.getElementById("loanres");
  function fill(){
    var cur = sel.value;
    sel.innerHTML = PS_COSTS.map(function(c){ return '<option value="' + c.key + '">' + PS.L(c.bn, c.en) + '</option>'; }).join("");
    if(cur) sel.value = cur;
  }
  function calc(){
    var c = PS_COSTS.filter(function(x){ return x.key === sel.value; })[0] || PS_COSTS[0];
    var a = Number(asked.value) || 0;
    if(!(a > 0)){ res.innerHTML = '<div class="notice info">' + PS.L("এজেন্ট যত টাকা চেয়েছে তা লিখুন।", "Type the amount the agent asked for.") + '</div>'; return; }
    var ratio = a / c.cap, cls = "", head, msg;
    if(ratio <= 1){ head = PS.L("খরচ সীমার মধ্যে", "Within the reference cost"); msg = PS.L("এই অঙ্ক রেফারেন্স খরচের মধ্যে। তবুও বিস্তারিত হিসাব ও রসিদ চেয়ে নিন।", "This is within the reference cost. Still ask for an itemised breakdown and receipts."); }
    else if(ratio <= 1.25){ cls = "warn"; head = PS.L("একটু বেশি, সাবধান", "Slightly high, be careful"); msg = PS.L("সীমার চেয়ে কিছু বেশি চাওয়া হচ্ছে। কেন বেশি, লিখিতভাবে জিজ্ঞেস করুন।", "They are asking a little above the reference. Ask in writing why."); }
    else { cls = "bad"; head = PS.L("অনেক বেশি, থামুন", "Far too high, stop"); msg = PS.L("রেফারেন্স খরচের চেয়ে অনেক বেশি। টাকা দেওয়ার আগে লাইসেন্স যাচাই করুন এবং বিএমইটিতে জিজ্ঞেস করুন।", "Far above the reference cost. Verify the licence and ask BMET before paying."); }
    var diff = a - c.cap;
    var w = Math.min(a / (c.cap * 2), 1) * 100;
    res.innerHTML = '<div class="notice ' + (cls || "ok") + '"><b>' + head + '</b><br>' + msg + '</div>' +
      '<div class="meter ' + cls + '" role="img" aria-label="' + head + '"><i style="width:' + w + '%"></i></div>' +
      '<div class="row muted" style="justify-content:space-between;margin:6px 0 12px;font-size:.85rem"><span>' + PS.n(0) + '</span><span>' + PS.L("রেফারেন্স", "Reference") + ': ' + PS.taka(c.cap) + '</span><span>' + PS.n(2) + '×</span></div>' +
      '<dl class="kv" style="margin:0"><dt>' + PS.L("রেফারেন্স খরচ", "Reference cost") + '</dt><dd>' + PS.taka(c.cap) + '</dd>' +
      '<dt>' + PS.L("এজেন্ট চেয়েছে", "Agent asked") + '</dt><dd>' + PS.taka(a) + '</dd>' +
      '<dt>' + PS.L("পার্থক্য", "Difference") + '</dt><dd><b>' + (diff > 0 ? "+" : "") + PS.taka(diff) + '</b></dd></dl>';
    document.getElementById("srcnote").textContent = PS.L("সূত্র: ", "Source: ") + c.src;
  }
  function calcLoan(){
    var p = Number(loan.value) || 0, r = Number(rate.value) || 0, m = Number(months.value) || 0;
    if(!(p > 0) || !(m >= 1)){ lres.innerHTML = '<div class="notice info">' + PS.L("ঋণের পরিমাণ ও মাস লিখুন।", "Enter the loan amount and the number of months.") + '</div>'; return; }
    r = Math.min(Math.max(r, 0), 20);
    m = Math.min(Math.round(m), 60);
    var interest = p * (r / 100) * m, total = p + interest;
    lres.innerHTML = '<dl class="kv" style="margin:0"><dt>' + PS.L("মোট সুদ", "Total interest") + '</dt><dd><b>' + PS.taka(Math.round(interest)) + '</b></dd>' +
      '<dt>' + PS.L("মোট ফেরত", "Total to repay") + '</dt><dd><b>' + PS.taka(Math.round(total)) + '</b></dd>' +
      '<dt>' + PS.L("বার্ষিক সুদ", "Yearly rate") + '</dt><dd>' + PS.n(r * 12) + '%</dd>' +
      '<dt>' + PS.L("প্রতি মাসে", "Per month") + '</dt><dd>' + PS.taka(m ? Math.round(total / m) : 0) + '</dd></dl>';
  }
  [sel, asked].forEach(function(el){ el.addEventListener("input", calc); });
  [loan, rate, months].forEach(function(el){ el.addEventListener("input", calcLoan); });
  fill(); calc(); calcLoan();
  document.addEventListener("langchange", function(){ fill(); calc(); calcLoan(); });
});
