document.addEventListener("psready", function(){
  var $ = function(id){ return document.getElementById(id); };
  var form = $("sf"), out = $("sOut"), sel = $("sCountry"), seq = 0, last = null;
  var pick = function(n){ var el = form.querySelector("input[name=" + n + "]:checked"); return el ? el.value : "unknown"; };
  var BAD = {cancelled:1, suspended:1, server_locked:1};

  function fill(){
    var cur = sel.value;
    sel.innerHTML = '<option value="">' + PS.L("দেশ বেছে নিন", "Pick a country") + "</option>" +
      PS_COSTS.map(function(c){ return '<option value="' + c.key + '">' + PS.L(c.bn, c.en) + "</option>"; }).join("") +
      '<option value="other">' + PS.L("অন্য দেশ", "Another country") + "</option>";
    sel.value = cur;
  }

  function lookup(v){
    if(!v) return Promise.resolve(null);
    var path = "/agencies?q=" + encodeURIComponent(v);
    var plain = function(){ return fetch("/api" + path, {headers:{Accept:"application/json"}}).then(function(r){ if(!r.ok) throw new Error(r.status); return r.json(); }); };
    return PS.online().then(function(ok){ return ok ? PS.api("GET", path).catch(plain) : plain(); }).catch(function(){ return {failed:true}; });
  }

  function agentRow(v, data){
    if(!v) return {s:"skip", bn:"এজেন্টের লাইসেন্স দেওয়া হয়নি", en:"No licence number given", tip:["লাইসেন্স নম্বর চেয়ে নিন, না দিলে টাকা দেবেন না।", "Ask for the licence number. If they won't give it, don't pay."]};
    if(!data || data.failed) return {s:"warn", bn:"এখন লাইসেন্স তালিকা খোলা যায়নি", en:"Couldn't open the licence list right now", tip:["একটু পরে আবার দেখুন বা বিএমইটির সাইটে মিলিয়ে নিন।", "Try again later or check on BMET's site."]};
    if(!data.results.length) return {s:"bad", bn:"বিএমইটির তালিকায় এই নাম বা নম্বর পাওয়া যায়নি", en:"Not found in BMET's licence list", tip:["নম্বরটি আবার লিখিতভাবে নিন। তালিকায় না থাকলে টাকা বা পাসপোর্ট দেবেন না।", "Get the number again in writing. If it isn't listed, don't hand over money or your passport."]};
    var a = data.results[0], st = a.licenceStatus === "active" && a.validityLapsed ? "lapsed" : a.licenceStatus;
    if(BAD[st]) return {s:"bad", bn:a.name + ": লাইসেন্স বাতিল বা স্থগিত", en:a.name + ": licence cancelled or suspended", tip:["এই লাইসেন্সের মাধ্যমে কোনো টাকা বা কাগজ দেবেন না।", "Don't give money or papers through this licence."]};
    if(st !== "active") return {s:"warn", bn:a.name + ": লাইসেন্সের মেয়াদ শেষ", en:a.name + ": licence has expired", tip:["নবায়নের কাগজ না দেখে এগোবেন না।", "Don't go on until you see the renewal papers."]};
    return {s:"ok", bn:a.name + ": বিএমইটির তালিকায় লাইসেন্স চালু", en:a.name + ": licence active in BMET's list", rl:a.rl || v};
  }

  function costRow(){
    var key = sel.value, amt = Number($("sAsked").value) || 0;
    var c = PS_COSTS.filter(function(x){ return x.key === key; })[0];
    if(!key || !amt) return {s:"skip", bn:"দেশ বা চাওয়া টাকা দেওয়া হয়নি", en:"No country or amount given"};
    if(!c) return {s:"skip", bn:"এই দেশের সরকারি খরচের তথ্য আমাদের কাছে নেই", en:"We don't have the official cost for this country", tip:["বিএমইটি থেকে সর্বোচ্চ খরচ জেনে নিন।", "Ask BMET for the maximum cost."]};
    var r = amt / c.cap;
    if(r > 1.25) return {s:"bad", bn:"চাওয়া " + PS.taka(amt) + ", সরকারি সীমা " + PS.taka(c.cap) + " (" + PS.n(Math.round(r * 10) / 10) + " গুণ)", en:"Asked " + PS.taka(amt) + ", official cap " + PS.taka(c.cap) + " (" + (Math.round(r * 10) / 10) + "×)", tip:["কেন এত বেশি, লিখিতভাবে জিজ্ঞেস করুন।", "Ask in writing why it is so high."]};
    if(r > 1) return {s:"warn", bn:"সরকারি সীমার চেয়ে কিছু বেশি: " + PS.taka(amt - c.cap), en:"A bit above the official cap: " + PS.taka(amt - c.cap), tip:["প্রতিটি খরচের আলাদা রসিদ চান।", "Ask for a receipt for each cost."]};
    return {s:"ok", bn:"সরকারি সীমার মধ্যে (" + PS.taka(c.cap) + ")", en:"Within the official cap (" + PS.taka(c.cap) + ")"};
  }

  function answerRows(){
    var rows = [], pay = pick("pay"), pp = pick("passport"), rc = pick("receipt"), vs = pick("visa");
    if(pay === "bank") rows.push({s:"ok", bn:"ব্যাংকে, এজেন্সির নামে টাকা", en:"Paying by bank, in the agency's name"});
    if(pay === "mobile") rows.push({s:"bad", bn:"মোবাইল ব্যাংকিং বা কারও নিজের নম্বরে টাকা চাওয়া", en:"Asked to pay by mobile money or to a personal number", tip:["শুধু এজেন্সির নামের ব্যাংক হিসাবে টাকা দিন।", "Pay only into a bank account in the agency's name."]});
    if(pay === "cash") rows.push({s:"bad", bn:"হাতে নগদ টাকা চাওয়া", en:"Asked for cash in hand", tip:["নগদে দেবেন না। ব্যাংকে দিন, রসিদ নিন।", "Don't pay cash. Pay by bank and get a receipt."]});
    if(pp === "yes") rows.push({s:"bad", bn:"আসল পাসপোর্ট জমা রাখতে বলা", en:"Asked to leave the original passport", tip:["আসল পাসপোর্ট নিজের কাছে রাখুন, শুধু ফটোকপি দিন।", "Keep your original passport. Give a photocopy only."]});
    if(pp === "no") rows.push({s:"ok", bn:"পাসপোর্ট নিজের কাছে থাকছে", en:"Your passport stays with you"});
    if(rc === "no") rows.push({s:"bad", bn:"টাকার রসিদ দেবে না", en:"No receipt for the money", tip:["রসিদ ছাড়া এক টাকাও দেবেন না।", "Don't pay anything without a receipt."]});
    if(rc === "yes") rows.push({s:"ok", bn:"প্রতিটি টাকার রসিদ দেবে", en:"A receipt for every payment"});
    if(vs === "visit") rows.push({s:"bad", bn:"ভ্রমণ বা ভিজিট ভিসায় কাজের জন্য পাঠানো", en:"Work on a tourist or visit visa", tip:["কাজের জন্য শুধু কাজের ভিসা আর বিএমইটি ছাড়পত্র নিয়ে যান।", "Go for work only with a work visa and BMET clearance."]});
    if(vs === "work") rows.push({s:"ok", bn:"কাজের ভিসা", en:"Work visa"});
    return rows;
  }

  function offerRow(text){
    if(!text.trim()) return Promise.resolve(null);
    return PSRisk.load().then(function(){
      var r = PSRisk.check(text);
      var why = r.reasons.map(function(x){ return PS.L(x.bn, x.en); }).join("; ");
      if(r.level === "high") return {s:"bad", bn:"অফারে ঝুঁকির স্কোর " + PS.n(r.score) + "/১০০: " + why, en:"Offer risk score " + r.score + "/100: " + why, tip:["পুরো বিশ্লেষণ অফার স্ক্যান পাতায় দেখুন।", "See the full check on the Scan offer page."]};
      if(r.level === "medium") return {s:"warn", bn:"অফারে কিছু সতর্কতার চিহ্ন (স্কোর " + PS.n(r.score) + "/১০০): " + why, en:"Some warning signs in the offer (score " + r.score + "/100): " + why};
      return {s:"ok", bn:"অফারে পরিচিত সতর্কতার চিহ্ন পাওয়া যায়নি (স্কোর " + PS.n(r.score) + "/১০০)", en:"No known warning signs in the offer (score " + r.score + "/100)"};
    }).catch(function(){ return {s:"skip", bn:"অফার যাচাই এখন চালানো গেল না", en:"Couldn't check the offer right now"}; });
  }

  function verdict(rows){
    var bad = rows.filter(function(r){ return r.s === "bad"; }).length, warn = rows.filter(function(r){ return r.s === "warn"; }).length, ok = rows.filter(function(r){ return r.s === "ok"; }).length;
    if(bad) return {c:"bad", bn:"এখন টাকা দেবেন না", en:"Don't pay yet", sub:PS.L(PS.n(bad) + "টি বড় বিপদের চিহ্ন পাওয়া গেছে। নিচের ধাপগুলো আগে মেটান।", bad + " serious warning sign" + (bad > 1 ? "s" : "") + " found. Sort out the steps below first.")};
    if(warn) return {c:"warn", bn:"সাবধানে, আগে প্রশ্নগুলো পরিষ্কার করুন", en:"Be careful, clear these up first", sub:PS.L(PS.n(warn) + "টি বিষয় পরিষ্কার নয়।", warn + " thing" + (warn > 1 ? "s are" : " is") + " unclear.")};
    if(ok >= 3) return {c:"ok", bn:"এখন পর্যন্ত বিপদের চিহ্ন নেই", en:"No warning signs so far", sub:PS.L("তবুও লিখিত চুক্তি নিন আর প্রতিটি টাকার রসিদ রাখুন।", "Still get a written contract and keep every receipt.")};
    return {c:"info", bn:"আরও তথ্য দিলে ভালো উত্তর পাবেন", en:"Add more details for a clearer answer", sub:PS.L("অন্তত লাইসেন্স নম্বর আর চাওয়া টাকা দিন।", "Give at least the licence number and the amount asked.")};
  }

  function paint(rows){
    last = rows;
    var v = verdict(rows), ic = {ok:"✓", warn:"!", bad:"✕", skip:"–"};
    var tips = rows.filter(function(r){ return r.tip && r.s !== "ok"; });
    var summary = PS.L("প্রবাসী শিল্ড পরীক্ষা: ", "Probashi Shield check: ") + PS.L(v.bn, v.en) + "\n" + rows.map(function(r){ return ic[r.s] + " " + PS.L(r.bn, r.en); }).join("\n");
    out.innerHTML = '<div class="panel sverdict ' + v.c + '"><div class="pb"><p class="kicker">' + PS.L("ফলাফল", "Result") + "</p><h2>" + PS.esc(PS.L(v.bn, v.en)) + '</h2><p class="muted">' + PS.esc(v.sub) + "</p>" +
      '<ul class="schecks">' + rows.map(function(r){ return '<li class="' + r.s + '"><span class="sic" aria-hidden="true">' + ic[r.s] + "</span><span>" + PS.esc(PS.L(r.bn, r.en)) + "</span></li>"; }).join("") + "</ul>" +
      (tips.length ? "<h3>" + PS.L("এখন কী করবেন", "What to do now") + '</h3><ol class="stips">' + tips.map(function(r){ return "<li>" + PS.esc(PS.L(r.tip[0], r.tip[1])) + "</li>"; }).join("") + "</ol>" : "") +
      '<div class="row sacts"><button type="button" class="btn alt sm" id="sShare">' + PS.L("ফলাফল শেয়ার করুন", "Share the result") + "</button>" +
      (v.c === "bad" ? '<a class="btn sm" href="/report?rl=' + encodeURIComponent($("sAgent").value.trim()) + '">' + PS.L("অভিযোগ জানান", "Report it") + "</a>" : "") +
      '<a class="btn line sm" href="tel:16135">' + PS.L("১৬১৩৫-এ ফোন করুন", "Call 16135") + "</a></div></div></div>";
    $("sShare").onclick = function(){
      var url = location.origin + "/safe-check";
      if(navigator.share) return navigator.share({title:document.title, text:summary, url:url}).catch(function(){});
      if(navigator.clipboard) navigator.clipboard.writeText(summary + "\n" + url).then(function(){ PS.toast(PS.L("ফলাফল কপি হয়েছে", "Result copied")); }).catch(function(){});
    };
    out.scrollIntoView({behavior:"smooth", block:"nearest"});
  }

  function run(){
    var mine = ++seq, v = $("sAgent").value.trim();
    out.innerHTML = '<div class="notice info">' + PS.L("মিলিয়ে দেখা হচ্ছে…", "Checking…") + "</div>";
    Promise.all([lookup(v), offerRow($("sText").value)]).then(function(res){
      if(mine !== seq) return;
      var rows = [agentRow(v, res[0]), costRow()].concat(answerRows());
      if(res[1]) rows.push(res[1]);
      paint(rows.filter(function(r){ return r.s !== "skip" || r.tip; }));
    });
  }

  form.addEventListener("submit", function(e){ e.preventDefault(); run(); });
  $("sSample").onclick = function(){
    $("sAgent").value = "RL9999"; sel.value = "sa"; $("sAsked").value = "450000";
    form.querySelector("input[name=pay][value=mobile]").checked = true;
    form.querySelector("input[name=passport][value=yes]").checked = true;
    form.querySelector("input[name=receipt][value=no]").checked = true;
    form.querySelector("input[name=visa][value=visit]").checked = true;
    $("sText").value = PS.L("জরুরি! আজকেই ৫০,০০০ টাকা বিকাশে পাঠান, সিট সীমিত। ভিসা গ্যারান্টি।", "Urgent! Send 50,000 taka by bKash today, few seats left. Visa guaranteed.");
    run();
  };
  var p = new URLSearchParams(location.search);
  if(p.get("rl")) $("sAgent").value = p.get("rl").slice(0, 120);
  fill();
  document.addEventListener("langchange", function(){ fill(); if(last) run(); });
});
