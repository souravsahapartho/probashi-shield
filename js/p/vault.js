document.addEventListener("psready", function(){
  var M = {bank:["ব্যাংক","Bank"],bkash:["বিকাশ","bKash"],nagad:["নগদ (অ্যাপ)","Nagad"],rocket:["রকেট","Rocket"],cash:["হাতে নগদ","Cash"]};
  var W = {agent:["এজেন্টের ফি","Agent fee"],visa:["ভিসা","Visa"],medical:["মেডিকেল","Medical"],training:["প্রশিক্ষণ","Training"],ticket:["টিকিট","Ticket"],other:["অন্য","Other"]};
  var f = document.getElementById("f"), photo = "", cloud = false, busy = false, shown = [];
  if(!Array.isArray(PS.state.vault)) PS.state.vault = [];
  function list(){ return PS.state.vault.slice().sort(function(a, b){ return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }); }
  function fromApi(r){ return {id:r.id, date:r.paidOn, to:r.payee, amt:r.amountBdt, why:r.purpose, method:r.method, bank:r.bank || "", ref:r.reference || "", note:r.note || "", rec:r.hasReceipt, photo:r.hasPhoto ? "remote" : ""}; }
  function load(){
    $("tbl").innerHTML = '<tbody><tr><td colspan="6"><div class="skel"></div></td></tr></tbody>';
    return PS.api("GET", "/receipts").then(function(r){
      var local = PS.state.vault.filter(function(x){ return !x.id; });
      PS.state.vault = r.results.map(fromApi).concat(local); PS.save(); paint();
    }, function(err){ PS.toast(PS.errText(err)); paint(); });
  }
  function $(id){ return document.getElementById(id); }
  function method(){ return f.querySelector("input[name=method]:checked").value; }
  function mode(){
    var m = method();
    [["bankbox", m !== "bank"], ["refbox", m === "cash"]].forEach(function(x){ var el = $(x[0]); el.hidden = x[1]; el.style.display = x[1] ? "none" : ""; if(x[1]) el.querySelector("input").value = ""; });
    $("reflab").textContent = m === "bank" ? PS.L("স্লিপ বা রেফারেন্স নম্বর", "Slip or reference number") : PS.L("লেনদেন আইডি (TrxID)", "Transaction ID (TrxID)");
    $("notebox").querySelector("label").textContent = m === "cash" ? PS.L("কে উপস্থিত ছিলেন (নোট)", "Who was present (note)") : PS.L("নোট (ইচ্ছা হলে)", "Note (optional)");
  }
  f.addEventListener("change", function(e){ if(e.target.name === "method") mode(); });
  var pp = PS.photoPicker({box:"vp", onchange:function(u){ photo = u; if(u) $("rec").checked = true; }});
  function risky(p){ return p.method === "cash" || !p.rec; }
  document.body.appendChild($("printArea"));
  function paint(){
    var v = shown = list(), total = 0, bad = 0, norec = 0;
    v.forEach(function(p){ total += p.amt; if(risky(p)) bad++; if(!p.rec) norec++; });
    $("sum").innerHTML =
      '<div><span>' + PS.L("মোট দিয়েছেন", "Total paid") + '</span><b>' + PS.taka(total) + '</b></div>' +
      '<div><span>' + PS.L("পেমেন্ট", "Payments") + '</span><b>' + PS.n(v.length) + '</b></div>' +
      '<div class="' + (bad ? "warn" : "") + '"><span>' + PS.L("দুর্বল প্রমাণ", "Weak proof") + '</span><b>' + PS.n(bad) + '</b></div>' +
      '<p>' + (bad ? PS.L("নগদ বা রসিদহীন পেমেন্টের প্রমাণ দুর্বল। পরের বার ব্যাংক বা বিকাশে দিন এবং রসিদের ছবি তুলে রাখুন।", "Cash or receipt-less payments are weak proof. Next time pay by bank or bKash and photograph the receipt.") : v.length ? PS.L("ভালো, সব পেমেন্টের প্রমাণ আছে।", "Good, every payment has proof.") : PS.L("প্রথম পেমেন্টটি নিচের ফর্মে লিখুন।", "Add your first payment in the form below.")) + '</p>';
    var head = '<thead><tr><th>' + PS.L("তারিখ", "Date") + '</th><th>' + PS.L("কাকে ও কিসের জন্য", "To and for") + '</th><th>' + PS.L("টাকা", "Amount") + '</th><th>' + PS.L("মাধ্যম", "Paid by") + '</th><th>' + PS.L("রসিদ", "Receipt") + '</th><th></th></tr></thead>';
    var body = v.length ? v.map(function(p, i){
      var m = M[p.method] || M.cash, w = W[p.why] || W.other;
      var how = PS.L(m[0], m[1]) + (p.bank ? " · " + PS.esc(p.bank) : "") + (p.ref ? '<br><span class="muted small">' + PS.esc(p.ref) + '</span>' : "");
      var rc = p.photo ? '<button type="button" class="linkbtn" data-view="' + i + '">' + PS.L("ছবি দেখুন", "View photo") + '</button>' : (p.rec ? '<span class="badge ok">' + PS.L("আছে", "Yes") + '</span>' : '<span class="badge bad">' + PS.L("নেই", "No") + '</span>');
      return '<tr><td data-label="' + PS.L("তারিখ", "Date") + '">' + PS.esc(p.date) + '</td><td data-label="' + PS.L("কাকে", "To") + '"><b>' + PS.esc(p.to) + '</b><br><span class="muted small">' + PS.L(w[0], w[1]) + (p.note ? " · " + PS.esc(p.note) : "") + '</span></td><td data-label="' + PS.L("টাকা", "Amount") + '">' + PS.taka(p.amt) + '</td><td data-label="' + PS.L("মাধ্যম", "Paid by") + '">' + how + '</td><td data-label="' + PS.L("রসিদ", "Receipt") + '">' + rc + '</td><td><button class="btn danger sm" type="button" data-del="' + i + '">' + PS.L("মুছুন", "Delete") + '</button></td></tr>';
    }).join("") : '<tr><td colspan="6" class="muted">' + PS.L("এখনো কোনো পেমেন্ট লেখা হয়নি। উপরের ফর্মে লিখুন, অথবা নমুনা দেখুন।", "No payments yet. Add one above, or load a sample.") + '</td></tr>';
    $("tbl").innerHTML = head + '<tbody>' + body + '</tbody>';
  }
  f.addEventListener("submit", function(e){
    e.preventDefault();
    if(busy) return;
    var m = method();
    if(cloud){
      var btn = f.querySelector("button[type=submit]");
      busy = true; btn.disabled = true;
      PS.api("POST", "/receipts", {paid_on:$("date").value, payee:$("to").value.trim(), amount_bdt:Math.round(Number($("amt").value)), purpose:$("why").value, method:m, bank:m === "bank" ? $("bank").value.trim() || null : null, reference:m === "cash" ? null : $("ref").value.trim() || null, note:$("note").value.trim() || null, has_receipt:$("rec").checked, photo:photo || null})
        .then(function(r){ PS.state.vault.unshift(fromApi(r)); PS.save(); f.reset(); pp.set(""); photo = ""; setToday(); mode(); paint(); PS.toast(PS.L("আপনার অ্যাকাউন্টে সংরক্ষণ হয়েছে", "Saved to your account")); }, function(err){ PS.toast(PS.errText(err)); })
        .then(function(){ busy = false; btn.disabled = false; });
      return;
    }
    PS.state.vault.push({date:$("date").value, to:$("to").value.trim(), amt:Number($("amt").value), why:$("why").value, method:m, bank:m === "bank" ? $("bank").value.trim() : "", ref:m === "cash" ? "" : $("ref").value.trim(), note:$("note").value.trim(), rec:$("rec").checked, photo:photo});
    if(!PS.save()){ PS.state.vault.pop(); return; } f.reset(); pp.set(""); photo = ""; setToday(); mode(); paint(); PS.toast(PS.L("এই ফোনে সংরক্ষণ হয়েছে", "Saved on this phone"));
  });
  $("tbl").addEventListener("click", function(e){
    var d = e.target.closest("[data-del]"), w = e.target.closest("[data-view]");
    if(w){
      var item = shown[Number(w.dataset.view)];
      if(item.photo !== "remote"){ PS.lightbox(item.photo); return; }
      if(!PS.token){ PS.toast(PS.L("এই ছবিটি আপনার অ্যাকাউন্টে আছে। দেখতে আগে লগইন করুন।", "This photo is in your account. Log in to see it.")); return; }
      fetch(PS.API + "/receipts/" + item.id + "/photo", {headers:{Authorization:"Bearer " + PS.token}}).then(function(r){ if(!r.ok) throw 0; return r.blob(); }).then(function(b){
        var fr = new FileReader(); fr.onload = function(){ PS.lightbox(fr.result); }; fr.readAsDataURL(b);
      }).catch(function(){ PS.toast(PS.L("ছবিটি আনা গেল না", "Could not load the photo")); });
      return;
    }
    if(!d) return;
    var at = Number(d.dataset.del);
    PS.confirm(PS.L("পেমেন্ট মুছবেন?", "Delete this payment?"), PS.L("এটি তালিকা থেকে সরে যাবে।", "It will be removed from your list."), PS.L("মুছুন", "Delete"), function(){
      var gone = shown[at];
      function drop(){ PS.state.vault = PS.state.vault.filter(function(x){ return x !== gone; }); PS.save(); paint(); }
      if(!gone.id){ drop(); return; }
      if(!cloud){ PS.toast(PS.L("এটি আপনার অ্যাকাউন্টে রাখা। মুছতে আগে লগইন করুন।", "This one is kept in your account. Log in to delete it.")); return; }
      PS.api("DELETE", "/receipts/" + gone.id).then(drop, function(err){ PS.toast(PS.errText(err)); });
    }, true);
  });
  $("sample").onclick = function(){
    if(PS.state.vault.length){ PS.toast(PS.L("নমুনা শুধু খালি খাতায় দেখানো যায়।", "Samples can only be shown in an empty book.")); return; }
    PS.state.vault = [
      {date:"2026-10-12", to:"আব্দুল করিম (দালাল)", amt:20000, why:"agent", method:"cash", bank:"", ref:"", note:"গ্রামের বাড়িতে", rec:false, photo:""},
      {date:"2026-10-28", to:"পদ্মা ওভারসিজ এজেন্সি", amt:150000, why:"agent", method:"bank", bank:"সোনালী ব্যাংক", ref:"স্লিপ 48213", note:"", rec:true, photo:""},
      {date:"2026-11-09", to:"পদ্মা ওভারসিজ এজেন্সি", amt:200000, why:"visa", method:"bkash", bank:"", ref:"TrxID 9K4M2LQ7", note:"", rec:false, photo:""},
      {date:"2026-11-20", to:"মেডিকেল সেন্টার, মতিঝিল", amt:6500, why:"medical", method:"nagad", bank:"", ref:"TrxID 7HD20PQ", note:"", rec:true, photo:""}
    ];
    PS.save(); paint(); PS.toast(PS.L("নমুনা পেমেন্ট যোগ হয়েছে", "Sample payments added"));
  };
  function report(){
    var v = list(), total = 0;
    var rows = v.map(function(p){ total += p.amt; var m = M[p.method] || M.cash, w = W[p.why] || W.other;
      return '<tr><td>' + PS.esc(p.date) + '</td><td>' + PS.esc(p.to) + '</td><td>' + PS.L(w[0], w[1]) + '</td><td>' + PS.taka(p.amt) + '</td><td>' + PS.L(m[0], m[1]) + (p.bank ? ", " + PS.esc(p.bank) : "") + (p.ref ? ", " + PS.esc(p.ref) : "") + '</td><td>' + (p.rec ? PS.L("আছে", "Yes") : PS.L("নেই", "No")) + '</td></tr>'; }).join("");
    return '<div class="pdfhead"><span class="pdflogo"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="lgp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1368c4"/><stop offset="1" stop-color="#082f5c"/></linearGradient></defs><path d="M32 3 7 12.5v18.2C7 46.6 17.8 56.6 32 61c14.2-4.4 25-14.4 25-30.3V12.5L32 3z" fill="url(#lgp)"/><path d="M32 8.6 11.6 16.2v14.5c0 12.7 8.4 21 20.4 25.1 12-4.100 20.4-12.400 20.4-25.100V16.200L32 8.600z" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="1.4"/><path d="M13 40c8-9.500 20-19 38-21" fill="none" stroke="#f2b01e" stroke-width="4.200" stroke-linecap="round"/><path d="M44.500 14.500 52.500 18.200 47 25" fill="none" stroke="#f2b01e" stroke-width="4.200" stroke-linecap="round" stroke-linejoin="round"/><path d="M21.500 35.500 28.500 42.500 43 28.500" fill="none" stroke="#fff" stroke-width="5.600" stroke-linecap="round" stroke-linejoin="round"/></svg></span><div><b>' + PS.L("প্রবাসী শিল্ড", "Probashi Shield") + '</b><br><small>' + PS.L("নিরাপদ অভিবাসন, প্রথম ধাপ থেকেই", "Safe migration, from the first step") + '</small></div></div><h1>' + PS.L("পেমেন্টের তালিকা", "Payment record") + '</h1><p>' + PS.L("প্রবাসী শিল্ড রসিদ খাতা। মোট: ", "Probashi Shield receipt book. Total: ") + PS.taka(total) + '</p><table><thead><tr><th>' + PS.L("তারিখ", "Date") + '</th><th>' + PS.L("কাকে", "To") + '</th><th>' + PS.L("কিসের জন্য", "For") + '</th><th>' + PS.L("টাকা", "Amount") + '</th><th>' + PS.L("মাধ্যম", "Paid by") + '</th><th>' + PS.L("রসিদ", "Receipt") + '</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }
  $("pdf").onclick = function(){
    if(!list().length){ PS.toast(PS.L("আগে একটি পেমেন্ট যোগ করুন", "Add a payment first")); return; }
    $("printArea").innerHTML = report();
    document.body.classList.add("printing");
    PS.toast(PS.L("খুলে যাওয়া উইন্ডোতে “PDF হিসেবে সেভ” বেছে নিন", "In the window that opens, choose “Save as PDF”"));
    setTimeout(function(){ window.print(); }, 400);
  };
  window.addEventListener("afterprint", function(){ document.body.classList.remove("printing"); });
  $("share").onclick = function(){
    var v = list();
    if(!v.length){ PS.toast(PS.L("আগে একটি পেমেন্ট যোগ করুন", "Add a payment first")); return; }
    var total = 0, text = v.map(function(p){ total += p.amt; var m = M[p.method] || M.cash; return p.date + " · " + p.to + " · " + p.amt + " BDT · " + PS.L(m[0], m[1]) + (p.ref ? " · " + p.ref : ""); }).join("\n");
    text = PS.L("আমার পেমেন্টের তালিকা", "My payment record") + "\n" + text + "\n" + PS.L("মোট: ", "Total: ") + total + " BDT";
    if(navigator.share){ navigator.share({title:"Probashi Shield", text:text}).catch(function(){}); }
    else if(navigator.clipboard){ navigator.clipboard.writeText(text).then(function(){ PS.toast(PS.L("কপি হয়েছে। এখন যে কোনো জায়গায় পেস্ট করুন।", "Copied. Paste it anywhere.")); }); }
  };
  document.addEventListener("langchange", function(){ mode(); paint(); });
  function setToday(){ var d = new Date(); $("date").value = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); $("date").max = $("date").value; }
  setToday(); mode(); paint();
  document.addEventListener("pssession", function(){ if(!PS.user && cloud){ cloud = false; $("sample").hidden = false; paint(); } });
  PS.online().then(function(ok){
    PS.modeNote($("mode"), ok, true);
    if(!ok || !PS.user) return;
    cloud = true;
    $("sample").hidden = true;
    load();
  });
});
