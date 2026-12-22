document.addEventListener("psready", function(){
  var txt = document.getElementById("txt"), out = document.getElementById("out");
  var info = document.getElementById("shotinfo"), online = false;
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
  var ADVICE = {
    high:["টাকা পাঠাবেন না। আগে এজেন্টের লাইসেন্স যাচাই করুন, সন্দেহ হলে রিপোর্ট করুন।", "Do not send money. Check the agent's licence first, and report it if you are unsure."],
    medium:["সাবধান। টাকা দেওয়ার আগে নিচের বিষয়গুলো এজেন্টের কাছে লিখিতভাবে জানতে চান।", "Be careful. Before paying, ask the agent about the points below in writing."],
    low:["বড় কোনো সতর্কতার চিহ্ন পাওয়া যায়নি। তবুও লাইসেন্স আর চুক্তিপত্র যাচাই করে নিন।", "No major warning signs found. Still check the licence and the contract."]
  };
  var LEVEL = {high:["উচ্চ ঝুঁকি", "High risk"], medium:["মাঝারি ঝুঁকি", "Medium risk"], low:["কম ঝুঁকি", "Low risk"]};
  var CLS = {high:"bad", medium:"warn", low:"ok"}, VERSION = 1;
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var lastText = "", lastSample = null, lastResult = null, aiText = {}, aiAsked = {}, aiWait = {};

  function aiBox(){
    var box = document.getElementById("ai"), lang = PS.lang === "en" ? "en" : "bn";
    if(!box || !lastResult) return;
    var label = box.querySelector(".ai-label"), body = box.querySelector(".ai-text");
    if(aiText[lang]){
      box.hidden = false;
      box.classList.remove("wait");
      label.textContent = PS.L("এআই দিয়ে লেখা সহজ ব্যাখ্যা · শুধু উপরের স্কোর আর কারণ থেকে", "Plain explanation written by AI · based only on the score and reasons above");
      body.textContent = aiText[lang];
      return;
    }
    if(aiWait[lang]){
      box.hidden = false;
      box.classList.add("wait");
      label.textContent = PS.L("এআই সহজ ভাষায় ব্যাখ্যা লিখছে…", "AI is writing a plain explanation…");
      body.textContent = "";
      return;
    }
    box.hidden = true;
    if(aiAsked[lang] || !online) return;
    aiAsked[lang] = true;
    aiWait[lang] = true;
    var r = lastResult;
    aiBox();
    PS.api("POST", "/explain", {score:r.score, level:r.level, reasons:r.reasons.map(function(x){ return x.id; }), good:r.good.map(function(x){ return x.id; }), lang:lang})
      .then(function(d){
        if(r !== lastResult) return;
        aiWait[lang] = false;
        if(d && d.text) aiText[lang] = d.text;
        aiBox();
      }, function(){
        if(r !== lastResult) return;
        aiWait[lang] = false;
        aiBox();
      });
  }

  function keep(r, text){
    var flat = text.replace(/\s+/g, " ").trim();
    var ex = flat.length > 160 ? flat.slice(0, 158) + "…" : flat;
    PS.state.scans = [{at:new Date().toISOString(), excerpt:ex, level:r.level, score:r.score}].concat((PS.state.scans || []).filter(function(x){ return x.excerpt !== ex; })).slice(0, 30);
    PS.save();
    if(!online || !PS.user) return;
    PS.api("POST", "/scans", {text:text, source:pp.value ? "photo" : "text", risk_score:r.score, level:r.level, reasons:r.reasons.map(function(x){ return x.id; })})
      .then(function(){ PS.toast(PS.L("এই যাচাই আপনার অ্যাকাউন্টে রাখা হলো", "This check is saved to your account")); }, function(){});
  }

  function queue(v){
    try{
      if(v) localStorage.setItem("ps_fb_queue", JSON.stringify(v.slice(-20)));
      return JSON.parse(localStorage.getItem("ps_fb_queue") || "[]");
    }catch(e){ return v || []; }
  }
  function flushFeedback(){
    var q = queue();
    if(!q.length || !online) return;
    PS.api("POST", "/feedback", q[0]).then(function(){ queue(queue().slice(1)); flushFeedback(); }, function(){});
  }
  PS.online().then(function(ok){ online = ok; flushFeedback(); aiBox(); });

  function sendFeedback(label){
    var item = {text:lastText.slice(0, 20000), score:lastResult.score, level:lastResult.level, label:label, model_version:VERSION};
    queue(queue().concat([item]));
    flushFeedback();
  }

  function scan(text, sample){
    text = text.trim();
    if(!text){ out.innerHTML = ""; return; }
    lastText = text; lastSample = sample || null; aiText = {}; aiAsked = {}; aiWait = {};
    out.innerHTML = '<div class="panel"><div class="pb"><div class="skel" style="height:120px"></div><div class="skel" style="height:18px;margin-top:14px"></div><div class="skel" style="height:18px;margin-top:8px;width:70%"></div></div></div>';
    PSRisk.load().then(function(){
      lastResult = PSRisk.check(text);
      show(true);
      keep(lastResult, text);
    }, function(){
      out.innerHTML = '<div class="notice warn">' + PS.L("ঝুঁকি যাচাইয়ের ফাইল আনা গেল না। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।", "Could not load the risk checker. Check your internet and try again.") + '</div>';
    });
  }

  function gauge(score, cls){
    return '<div class="gauge ' + cls + '" role="img" aria-label="' + PS.L("ঝুঁকির স্কোর ১০০-এর মধ্যে ", "Risk score out of 100: ") + PS.n(score) + '">' +
      '<svg viewBox="0 0 120 70" aria-hidden="true"><path class="track" d="M10 62a50 50 0 0 1 100 0" pathLength="100"/><path class="fill" d="M10 62a50 50 0 0 1 100 0" pathLength="100" style="stroke-dashoffset:100"/></svg>' +
      '<b class="num">' + PS.n(still ? score : 0) + '</b></div>';
  }

  function animate(score){
    var m = out.querySelector(".gauge"), fill = m.querySelector(".fill"), num = m.querySelector(".num");
    if(still){ fill.style.strokeDashoffset = String(100 - score); return; }
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ fill.style.strokeDashoffset = String(100 - score); }); });
    var t0 = null;
    function tick(t){
      if(!t0) t0 = t;
      var k = Math.min(1, (t - t0) / 900), e = 1 - Math.pow(1 - k, 3);
      num.textContent = PS.n(Math.round(score * e));
      if(k < 1 && document.body.contains(num)) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function show(fresh){
    var r = lastResult, cls = CLS[r.level];
    var bad = r.reasons.map(function(x){ return '<li>' + PS.L(x.bn, x.en) + '</li>'; }).join("");
    var good = r.good.map(function(x){ return '<li class="good">' + PS.L(x.bn, x.en) + '</li>'; }).join("");
    out.innerHTML = '<div class="panel result ' + cls + '"><div class="pb">' +
      '<div class="result-head">' + gauge(r.score, cls) + '<div><h3>' + PS.L(LEVEL[r.level][0], LEVEL[r.level][1]) + '</h3><p class="muted" style="margin:0">' + PS.L("১০০-এর মধ্যে ঝুঁকির স্কোর", "Risk score out of 100") + '</p></div></div>' +
      '<div class="notice ' + cls + '"><b>' + PS.L(ADVICE[r.level][0], ADVICE[r.level][1]) + '</b></div>' +
      '<div class="ai-note" id="ai" hidden aria-live="polite"><p class="ai-label small"></p><p class="ai-text"></p></div>' +
      (bad ? '<h3>' + PS.L("কেন এই স্কোর", "Why this score") + '</h3><ul class="flags">' + bad + '</ul>' : '') +
      (good ? '<h3>' + PS.L("ভালো দিক", "Good signs") + '</h3><ul class="flags">' + good + '</ul>' : '') +
      '<p class="muted small">' + PS.L("এই স্কোর শুধু লেখার সতর্কতার চিহ্ন দেখে। এটি কোনো এজেন্সিকে প্রতারক বলে না। লেখাটি আপনার ফোনেই যাচাই হয়েছে।", "This score only looks at warning signs in the text. It does not call any agency a fraud. The text was checked on your phone.") + '</p>' +
      '<div class="cta"><button class="btn alt sm listen" id="lis" type="button">' + PS.L("শুনুন", "Listen") + '</button><a class="btn alt sm" href="check-agent.html">' + PS.L("এজেন্ট যাচাই", "Check the agent") + '</a><a class="btn alt sm" href="report.html">' + PS.L("রিপোর্ট করুন", "Report this") + '</a></div>' +
      '<div class="fb" id="fb"><p><b>' + PS.L("আপনার কী মনে হয়?", "What do you think?") + '</b> <span class="muted">' + PS.L("আপনার উত্তরে মডেল আরও ভালো হবে। উত্তর দিলে লেখাটি নাম ছাড়া আমাদের কাছে পাঠানো হবে।", "Your answer helps the model improve. If you answer, the text is sent to us without your name.") + '</span></p>' +
      '<div class="chips"><button type="button" class="chip" data-fb="scam">' + PS.L("প্রতারণা মনে হচ্ছে", "Looks like a scam") + '</button><button type="button" class="chip" data-fb="safe">' + PS.L("নিরাপদ মনে হচ্ছে", "Looks safe") + '</button><button type="button" class="chip" data-fb="unsure">' + PS.L("নিশ্চিত নই", "Not sure") + '</button></div></div>' +
      '</div></div>';
    aiBox();
    if(fresh) animate(r.score); else { out.querySelector(".fill").style.strokeDashoffset = String(100 - r.score); out.querySelector(".num").textContent = PS.n(r.score); }
    document.getElementById("lis").onclick = function(){
      PS.listen(PS.L(LEVEL[r.level][0], LEVEL[r.level][1]) + ". " + PS.L(ADVICE[r.level][0], ADVICE[r.level][1]) + " " + r.reasons.map(function(x){ return PS.L(x.bn, x.en); }).join(". "), lastSample ? "/audio/scan-" + lastSample + ".mp3" : null, this);
    };
    out.querySelectorAll("[data-fb]").forEach(function(b){
      b.addEventListener("click", function(){
        if(b.disabled) return;
        out.querySelectorAll("[data-fb]").forEach(function(x){ x.disabled = true; x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        sendFeedback(b.dataset.fb);
        document.getElementById("fb").insertAdjacentHTML("beforeend", '<p class="notice ok" role="status">' + PS.L("ধন্যবাদ! আপনার উত্তর রাখা হলো।", "Thank you! Your answer is saved.") + '</p>');
      });
    });
  }

  document.querySelectorAll(".chip[data-s]").forEach(function(b){
    b.addEventListener("click", function(){ var s = PS_SCANS[b.dataset.s]; txt.value = PS.L(s.bn, s.en); scan(txt.value, b.dataset.s); });
  });
  document.getElementById("f").addEventListener("submit", function(e){
    e.preventDefault();
    var v = txt.value.trim(), sample = null;
    Object.keys(PS_SCANS).forEach(function(k){ if(PS_SCANS[k].bn === v || PS_SCANS[k].en === v) sample = k; });
  var sp = new URLSearchParams(location.search), shared = [sp.get("title"), sp.get("text"), sp.get("url")].filter(Boolean).join("\n").trim();
  if(shared){
    document.getElementById("txt").value = shared.slice(0, 4000);
    setTimeout(function(){ document.getElementById("f").requestSubmit(); }, 0);
  }
    scan(v, sample);
  });
  document.addEventListener("langchange", function(){ if(lastResult) show(false); });
});
