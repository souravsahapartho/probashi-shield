document.addEventListener("psready", function(){
  var txt = document.getElementById("txt"), out = document.getElementById("out"), last = null;
  var info = document.getElementById("shotinfo"), online = false;
  PS.online().then(function(ok){ online = ok; });
  function keep(k){
    if(!online || !PS.user) return;
    var s = PS_SCANS[k];
    PS.api("POST", "/scans", {text:txt.value.trim() || PS.L(s.bn, s.en), source:pp.value ? "photo" : "text", risk_score:s.score, level:s.score >= 60 ? "high" : (s.score >= 35 ? "medium" : "low"), reasons:s.flags.map(function(f, i){ return "sample-" + k + "-" + (i + 1); })})
      .then(function(){ PS.toast(PS.L("এই যাচাই আপনার অ্যাকাউন্টে রাখা হলো", "This check is saved to your account")); }, function(){});
  }
  var ocr = document.getElementById("ocr"), go = document.getElementById("ocrGo"), prog = document.getElementById("ocrProg"), msg = document.getElementById("ocrMsg");
  var langs = PS.lang === "en" ? "eng" : "ben+eng", reading = false;
  var STEPS = {
    prepare:["ছবি পরিষ্কার করা হচ্ছে", "Cleaning up the photo", 0, 10],
    "loading tesseract core":["পড়ার টুল আনা হচ্ছে", "Getting the reading tool", 10, 35],
    "initializing tesseract":["পড়ার টুল চালু হচ্ছে", "Starting the reading tool", 35, 40],
    "loading language traineddata":["ভাষার ফাইল আনা হচ্ছে", "Getting the language file", 40, 70],
    "initializing api":["প্রায় তৈরি", "Almost ready", 70, 75],
    "recognizing text":["লেখা পড়া হচ্ছে", "Reading the words", 75, 100]
  };
  function pickLang(l){
    langs = l;
    ocr.querySelectorAll(".chip[data-l]").forEach(function(c){ c.setAttribute("aria-pressed", String(c.dataset.l === l)); });
  }
  pickLang(langs);
  ocr.querySelectorAll(".chip[data-l]").forEach(function(c){ c.addEventListener("click", function(){ pickLang(c.dataset.l); }); });
  function step(name, p){
    var st = STEPS[name]; if(!st) return;
    var pct = Math.round(st[2] + (st[3] - st[2]) * Math.max(0, Math.min(1, p)));
    prog.hidden = false;
    prog.querySelector("i").style.width = pct + "%";
    prog.querySelector(".progress").setAttribute("aria-valuenow", String(pct));
    document.getElementById("ocrStep").textContent = PS.L(st[0], st[1]) + " · " + PS.n(pct) + "%";
  }
  function note(cls, bn, en){ msg.innerHTML = '<div class="notice ' + cls + '">' + PS.L(bn, en) + '</div>'; }
  function readPhoto(){
    if(reading || !pp.value) return;
    if(!window.PSOCR || !PSOCR.supported()){ note("warn", "এই ব্রাউজারে ছবি থেকে লেখা পড়া যায় না। ছবিতে যা লেখা আছে তা নিচের ঘরে লিখুন।", "This browser can't read words from a photo. Please type what the photo says in the box below."); return; }
    reading = true; go.disabled = true; msg.innerHTML = "";
    var src = pp.value;
    PSOCR.read(src, langs, step).then(function(r){
      if(src !== pp.value) return;
      if(!r.text || r.text.length < 8){ note("warn", "ছবিতে পড়ার মতো লেখা পাওয়া যায়নি। ভালো আলোতে কাগজটি সোজা করে আবার ছবি তুলুন।", "No readable words were found. Take the photo again in good light, with the paper straight."); return; }
      txt.value = r.text;
      txt.dispatchEvent(new Event("input"));
      if(r.confidence < 60) note("warn", "লেখা পড়া হয়েছে, কিন্তু ছবি পুরো পরিষ্কার নয় (নিশ্চয়তা " + PS.n(r.confidence) + "%)। নিচের লেখাটি ছবির সাথে মিলিয়ে ঠিক করে নিন।", "The words were read, but the photo is not very clear (" + r.confidence + "% sure). Check the text below against the photo and fix any mistakes.");
      else note("ok", "ছবি থেকে লেখা নেওয়া হয়েছে (নিশ্চয়তা " + PS.n(r.confidence) + "%)। কোথাও ভুল থাকলে ঠিক করে নিন, তারপর স্ক্যান চাপুন।", "The words were taken from the photo (" + r.confidence + "% sure). Fix any mistakes, then tap Scan.");
      txt.focus();
    }, function(){
      note("warn", "ছবির লেখা পড়া গেল না। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন, অথবা লেখাটি নিজে লিখুন।", "Could not read the photo. Check your internet and try again, or type the text yourself.");
    }).then(function(){ reading = false; go.disabled = false; prog.hidden = true; });
  }
  go.addEventListener("click", readPhoto);
  var pp = PS.photoPicker({box:"cap", max:2000, q:0.85, onchange:function(u){
    info.hidden = true; ocr.hidden = !u; msg.innerHTML = "";
    if(u) document.getElementById("cap").scrollIntoView({behavior:"smooth", block:"start"});
  }});
  if(/[?&]cam=1/.test(location.search)){
    if(window.history && history.replaceState) history.replaceState(null, "", location.pathname);
    setTimeout(function(){ pp.open(true); }, 350);
  }
  document.querySelectorAll(".chip[data-s]").forEach(function(b){
    b.addEventListener("click", function(){ var s = PS_SCANS[b.dataset.s]; txt.value = PS.L(s.bn, s.en); last = b.dataset.s; show(last); keep(last); });
  });
  document.getElementById("f").addEventListener("submit", function(e){
    e.preventDefault();
    var v = txt.value.trim(), key = null;
    if(!v){ out.innerHTML = ""; return; }
    Object.keys(PS_SCANS).forEach(function(k){ if(PS_SCANS[k].bn === v || PS_SCANS[k].en === v) key = k; });
    last = key;
    if(key){ show(key); keep(key); }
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
