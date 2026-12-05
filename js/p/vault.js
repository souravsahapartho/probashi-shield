document.addEventListener("psready", function(){
  var methodLabel = {bank:["ব্যাংক","Bank"],bkash:["বিকাশ / মোবাইল","bKash / mobile"],cash:["নগদ","Cash"]};
  function paint(){
    var v = PS.state.vault || [], total = 0, risky = 0;
    v.forEach(function(p){ total += p.amt; if(p.method !== "bank" || !p.rec) risky++; });
    document.getElementById("sum").innerHTML = '<dl class="kv" style="margin:0"><dt>' + PS.L("মোট দিয়েছেন", "Total paid") + '</dt><dd><b>' + PS.taka(total) + '</b></dd><dt>' + PS.L("পেমেন্ট সংখ্যা", "Payments") + '</dt><dd>' + PS.n(v.length) + '</dd><dt>' + PS.L("ঝুঁকিপূর্ণ", "Risky") + '</dt><dd>' + PS.n(risky) + '</dd></dl>' +
      (risky ? '<div class="notice warn" style="margin-top:12px">' + PS.L("কিছু পেমেন্ট ব্যাংকের বাইরে বা রসিদ ছাড়া। অভিযোগ করতে হলে প্রমাণ দুর্বল হতে পারে। এজেন্টের কাছে রসিদ চান।", "Some payments were not by bank or have no receipt. Proof may be weak if you need to complain. Ask the agent for receipts.") + '</div>' : '');
    var head = '<thead><tr><th>' + PS.L("তারিখ", "Date") + '</th><th>' + PS.L("কাকে", "To") + '</th><th>' + PS.L("টাকা", "Amount") + '</th><th>' + PS.L("মাধ্যম", "Method") + '</th><th>' + PS.L("রসিদ", "Receipt") + '</th><th></th></tr></thead>';
    var body = v.length ? v.map(function(p, i){
      var m = methodLabel[p.method];
      return '<tr><td data-label="' + PS.L("তারিখ", "Date") + '">' + PS.esc(p.date) + '</td><td data-label="' + PS.L("কাকে", "To") + '">' + PS.esc(p.to) + '</td><td data-label="' + PS.L("টাকা", "Amount") + '">' + PS.taka(p.amt) + '</td><td data-label="' + PS.L("মাধ্যম", "Method") + '">' + PS.L(m[0], m[1]) + '</td><td data-label="' + PS.L("রসিদ", "Receipt") + '">' + (p.rec ? '<span class="badge ok">' + PS.L("আছে", "Yes") + '</span>' : '<span class="badge bad">' + PS.L("নেই", "No") + '</span>') + '</td><td><button class="btn alt sm" data-del="' + i + '">' + PS.L("মুছুন", "Delete") + '</button></td></tr>';
    }).join("") : '<tr><td colspan="6" class="muted">' + PS.L("এখনো কোনো পেমেন্ট লেখা হয়নি।", "No payments recorded yet.") + '</td></tr>';
    document.getElementById("tbl").innerHTML = head + '<tbody>' + body + '</tbody>';
  }
  document.getElementById("f").addEventListener("submit", function(e){
    e.preventDefault();
    PS.state.vault.push({date:document.getElementById("date").value.trim(), to:document.getElementById("to").value.trim(), amt:Number(document.getElementById("amt").value), method:document.getElementById("method").value, rec:document.getElementById("rec").checked});
    PS.save(); e.target.reset(); paint(); PS.toast(PS.L("সংরক্ষণ হয়েছে", "Saved"));
  });
  document.getElementById("tbl").addEventListener("click", function(e){
    var b = e.target.closest("[data-del]"); if(!b) return;
    PS.confirm(PS.L("পেমেন্ট মুছবেন?", "Delete this payment?"), PS.L("এটি তালিকা থেকে সরে যাবে।", "It will be removed from your list."), PS.L("মুছুন", "Delete"), function(){ PS.state.vault.splice(Number(b.dataset.del), 1); PS.save(); paint(); }, true);
  });
  document.getElementById("sample").onclick = function(){
    PS.state.vault = [
      {date:"2026-10-12", to:"আব্দুল করিম (দালাল)", amt:20000, method:"cash", rec:false},
      {date:"2026-10-28", to:"পদ্মা ওভারসিজ এজেন্সি", amt:150000, method:"bank", rec:true},
      {date:"2026-11-09", to:"পদ্মা ওভারসিজ এজেন্সি", amt:200000, method:"bkash", rec:false},
      {date:"2026-11-20", to:"মেডিকেল সেন্টার, মতিঝিল", amt:6500, method:"cash", rec:true}
    ];
    PS.save(); paint(); PS.toast(PS.L("নমুনা পেমেন্ট যোগ হয়েছে", "Sample payments added"));
  };
  document.addEventListener("langchange", paint);
  paint();
});
