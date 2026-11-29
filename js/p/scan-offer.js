document.addEventListener("psready", function(){
  var txt = document.getElementById("txt"), out = document.getElementById("out"), last = null;
  document.querySelectorAll(".chip[data-s]").forEach(function(b){
    b.addEventListener("click", function(){ var s = PS_SCANS[b.dataset.s]; txt.value = PS.L(s.bn, s.en); last = b.dataset.s; show(last); });
  });
  document.getElementById("f").addEventListener("submit", function(e){
    e.preventDefault();
    var v = txt.value.trim(), key = null;
    if(!v){ out.innerHTML = ""; return; }
    Object.keys(PS_SCANS).forEach(function(k){ if(PS_SCANS[k].bn === v || PS_SCANS[k].en === v) key = k; });
    last = key;
    if(key) show(key);
    else out.innerHTML = '<div class="notice warn">' + PS.L("এই প্রোটোটাইপে শুধু তিনটি নমুনা অফার বিশ্লেষণ করা যায়। লাইভ স্কোরিং বিল্ড পর্বে আসবে। ততক্ষণ অফারটি এজেন্ট যাচাই ও খরচ যাচাইয়ের মাধ্যমে মিলিয়ে নিন।", "This prototype can only analyse the three sample offers. Live scoring arrives in the build phase. Meanwhile, check the offer with the agent and cost tools.") + '</div>';
  });
  document.addEventListener("langchange", function(){ if(last) show(last); });
  function show(k){
    var s = PS_SCANS[k], cls = s.score >= 60 ? "bad" : (s.score >= 35 ? "warn" : "");
    var level = s.score >= 60 ? PS.L("উচ্চ ঝুঁকি", "High risk") : (s.score >= 35 ? PS.L("মাঝারি ঝুঁকি", "Medium risk") : PS.L("কম ঝুঁকি", "Low risk"));
    var flags = s.flags.map(function(f){ return '<li class="' + (f.t === "bad" ? "" : f.t) + '">' + PS.L(f.bn, f.en) + '</li>'; }).join("");
    out.innerHTML = '<div class="panel"><div class="pb">' +
      '<div class="result-head"><div class="score ' + cls + '" aria-label="score">' + PS.n(s.score) + '</div><div><h3>' + level + '</h3><p class="muted" style="margin:0">' + PS.L("১০০-এর মধ্যে ঝুঁকির স্কোর", "Risk score out of 100") + '</p></div></div>' +
      '<div class="notice ' + (cls || "ok") + '"><b>' + PS.L(s.advice.bn, s.advice.en) + '</b></div>' +
      '<h3>' + PS.L("কেন এই স্কোর", "Why this score") + '</h3><ul class="flags">' + flags + '</ul>' +
      '<div class="cta"><button class="btn alt sm" id="lis" type="button">' + PS.L("শুনুন", "Listen") + '</button><a class="btn alt sm" href="report.html">' + PS.L("এটি রিপোর্ট করুন", "Report this") + '</a></div>' +
      '</div></div>';
    document.getElementById("lis").onclick = function(){ PS.listen(PS.L(s.advice.bn, s.advice.en) + ". " + s.flags.map(function(f){ return PS.L(f.bn, f.en); }).join(". ")); };
  }
});
