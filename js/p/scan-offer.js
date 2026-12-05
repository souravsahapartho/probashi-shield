document.addEventListener("psready", function(){
  var txt = document.getElementById("txt"), out = document.getElementById("out"), last = null;
  var info = document.getElementById("shotinfo");
  var pp = PS.photoPicker({box:"cap", onchange:function(u){
    info.hidden = !u;
    if(u){ info.innerHTML = "<b>" + PS.L("ছবি পেয়েছি", "Photo received") + "</b><br>" + PS.L("এই অফারের ছবি আপনার ফোনেই আছে। ছবিতে যা লেখা আছে তা নিচের ঘরে লিখুন, তারপর “স্ক্যান করুন” চাপুন।", "This offer photo stays on your phone. Type what it says in the box below, then tap Scan."); document.getElementById("cap").scrollIntoView({behavior:"smooth", block:"start"}); }
  }});
  if(/[?&]cam=1/.test(location.search)){
    if(window.history && history.replaceState) history.replaceState(null, "", location.pathname);
    setTimeout(function(){ pp.open(true); }, 350);
  }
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
    else out.innerHTML = '<div class="notice warn">' + PS.L("এই মুহূর্তে শুধু তিনটি নমুনা অফার যাচাই করা যায়। নিচের একটি বেছে নিন।", "Right now only the three sample offers can be checked. Please pick one below.") + '</div>';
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
      '<div class="cta"><button class="btn alt sm listen" id="lis" type="button">' + PS.L("শুনুন", "Listen") + '</button><a class="btn alt sm" href="report.html">' + PS.L("এটি রিপোর্ট করুন", "Report this") + '</a></div>' +
      '</div></div>';
    document.getElementById("lis").onclick = function(){ PS.listen(PS.L(s.advice.bn, s.advice.en) + ". " + s.flags.map(function(f){ return PS.L(f.bn, f.en); }).join(". "), "/audio/scan-" + k + ".mp3", this); };
  }
});
