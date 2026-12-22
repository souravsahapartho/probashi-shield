document.addEventListener("psready", function(){
  var L = PS.L, box = document.getElementById("portal"), me = null, busy = false;
  var KINDS = [
    {k:"licence", bn:"লাইসেন্স সনদ", en:"Licence certificate", need:true, tip:["বিএমইটি থেকে পাওয়া রিক্রুটিং লাইসেন্সের সনদ।", "The recruiting licence certificate from BMET."]},
    {k:"trade", bn:"ট্রেড লাইসেন্স", en:"Trade licence", tip:["সিটি কর্পোরেশন বা পৌরসভার ট্রেড লাইসেন্স।", "Trade licence from the city or municipality."]},
    {k:"office", bn:"অফিসের ছবি", en:"Office photo", tip:["সাইনবোর্ডসহ অফিসের সামনের ছবি।", "A photo of the office front with the signboard."]}
  ];
  var ST = {
    draft:["info", "খসড়া: কাগজ জমা দিয়ে পর্যালোচনায় পাঠান।", "Draft: add your papers and send them for review."],
    submitted:["warn", "পর্যালোচনা চলছে। আমাদের দল বিএমইটির তালিকার সাথে মিলিয়ে দেখছে।", "Under review. Our team is checking your papers against the BMET list."],
    verified:["ok", "অভিনন্দন! আপনার কাগজ যাচাই হয়েছে। কর্মীরা এজেন্ট যাচাই পাতায় এটি দেখবেন।", "Well done! Your papers are checked. Workers will see this on the agent check page."],
    rejected:["bad", "কাগজে কিছু সমস্যা আছে। নিচের নোট দেখে ঠিক করে আবার পাঠান।", "Something needs fixing. Read the note below, fix it and send again."]
  };
  function $(id){ return document.getElementById(id); }
  function day(iso){ return new Date(iso).toLocaleDateString(PS.lang === "bn" ? "bn-BD" : "en-GB", {day:"numeric", month:"long", year:"numeric"}); }
  function kb(n){ return n < 1048576 ? PS.n(Math.max(1, Math.round(n / 1024))) + " KB" : PS.n(Math.round(n / 104857.6) / 10) + " MB"; }
  function editable(){ return !me.claim || me.claim.status === "draft" || me.claim.status === "rejected"; }
  function has(kind){ return me.documents.some(function(d){ return d.kind === kind; }); }

  function gate(html){ box.innerHTML = html; }
  function loginCard(){
    gate('<div class="empty"><b>' + L("এজেন্সি অ্যাকাউন্টে লগইন করুন", "Log in with an agency account") + '</b>' +
      L("অ্যাকাউন্ট না থাকলে সাইন-আপ করার সময় ‘এজেন্সি’ বেছে নিন।", "No account yet? Pick ‘Agency’ when you sign up.") +
      '<div class="cta"><a class="btn" href="/login?as=agency&next=/agency">' + L("লগইন বা সাইন-আপ", "Log in or sign up") + '</a></div></div>');
  }

  function progress(){
    var done = [!!me.claim, has("licence"), me.claim && me.claim.status !== "draft" && me.claim.status !== "rejected", me.claim && me.claim.status === "verified"];
    var n = done.filter(Boolean).length, pct = Math.round(n / 4 * 100);
    var cheer = [
      L("চলুন শুরু করি। প্রথমে লাইসেন্স নম্বর দিন।", "Let's start. First add your licence number."),
      L("ভালো শুরু! এবার লাইসেন্স সনদ জমা দিন।", "Good start! Now add the licence certificate."),
      L("প্রায় শেষ। পর্যালোচনায় পাঠান।", "Nearly there. Send it for review."),
      L("পাঠানো হয়েছে। আমরা দেখে জানাব।", "Sent. We'll check and let you know."),
      L("সব ধাপ শেষ!", "Every step is done!")
    ][n];
    return '<div class="panel progpanel"><div class="pb"><div class="row" style="justify-content:space-between;margin-bottom:8px"><b>' + L("৪টির মধ্যে " + PS.n(n) + "টি ধাপ শেষ", n + " of 4 steps done") + '</b><span class="pct">' + PS.n(pct) + '%</span></div>' +
      '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" aria-label="' + L("অগ্রগতি", "Progress") + '"><i style="width:' + pct + '%"></i></div><p class="cheer">' + cheer + '</p></div></div>';
  }

  function step1(){
    var c = me.claim, a = me.agency;
    if(c && !editable()){
      return '<section class="panel pstep done"><div class="ph"><span class="num">১</span>' + L("লাইসেন্স নম্বর", "Licence number") + '</div><div class="pb"><dl class="kv"><dt>RL</dt><dd>' + PS.esc(c.rlNo) + '</dd><dt>' + L("এজেন্সি", "Agency") + '</dt><dd>' + PS.esc(a ? a.name : "") + '</dd><dt>' + L("যোগাযোগ", "Contact") + '</dt><dd>' + PS.esc(c.contactName) + (c.officePhone ? " · " + PS.esc(c.officePhone) : "") + '</dd></dl></div></section>';
    }
    return '<form class="panel pstep' + (c ? " done" : "") + '" id="f1" novalidate><div class="ph"><span class="num">১</span>' + L("লাইসেন্স নম্বর", "Licence number") + '</div><div class="pb">' +
      '<div class="vgrid"><div class="field"><label for="rl">' + L("আরএল নম্বর", "RL number") + '</label><input id="rl" type="text" inputmode="text" maxlength="40" autocomplete="off" placeholder="RL 1857" value="' + PS.esc(c ? c.rlNo : "") + '" required></div>' +
      '<div class="field"><label for="cn">' + L("যোগাযোগকারীর নাম", "Contact person") + '</label><input id="cn" type="text" maxlength="80" autocomplete="name" value="' + PS.esc(c ? c.contactName : (PS.user ? PS.user.name : "")) + '" required></div>' +
      '<div class="field"><label for="op">' + L("অফিসের মোবাইল (ইচ্ছা হলে)", "Office mobile (optional)") + '</label><input id="op" type="tel" inputmode="tel" maxlength="20" autocomplete="tel" value="' + PS.esc(c && c.officePhone ? c.officePhone : "") + '"></div></div>' +
      (a ? '<p class="small">' + PS.badge(a.canUse ? "active" : (a.validityLapsed ? "lapsed" : a.licenceStatus)) + ' ' + PS.esc(a.name) + '</p>' : '') +
      '<p class="formerr" id="e1" role="alert"></p><button class="btn" type="submit">' + (c ? L("হালনাগাদ করুন", "Update") : L("সংরক্ষণ করুন", "Save")) + '</button></div></form>';
  }

  function step2(){
    var open = !!me.claim && editable();
    return '<section class="panel pstep' + (has("licence") ? " done" : "") + '"><div class="ph"><span class="num">২</span>' + L("কাগজপত্র", "Documents") + '</div><div class="pb">' +
      (me.claim ? '' : '<p class="muted">' + L("আগে লাইসেন্স নম্বর সংরক্ষণ করুন।", "Save your licence number first.") + '</p>') +
      '<ul class="docs">' + KINDS.map(function(k){
        var d = me.documents.filter(function(x){ return x.kind === k.k; })[0];
        return '<li class="doc' + (d ? " got" : "") + '"><span class="ico" aria-hidden="true">' + PS.icon(d ? "check" : "doc") + '</span><div><b>' + L(k.bn, k.en) + (k.need ? ' <span class="badge warn">' + L("আবশ্যক", "Required") + '</span>' : '') + '</b><small>' + (d ? (d.contentType === "application/pdf" ? "PDF" : L("ছবি", "Image")) + " · " + kb(d.size) : L(k.tip[0], k.tip[1])) + '</small></div>' +
          (open ? '<div class="acts">' + (d ? '<button class="linkbtn" type="button" data-rm="' + d.id + '">' + L("সরান", "Remove") + '</button>' : '') +
            '<label class="btn ' + (d ? "alt" : "ghost") + ' sm" for="up-' + k.k + '">' + (d ? L("বদলান", "Replace") : L("জমা দিন", "Upload")) + '</label><input class="sr-file" id="up-' + k.k + '" type="file" data-kind="' + k.k + '" accept="application/pdf,image/jpeg,image/png,image/webp"></div>' : '') + '</li>';
      }).join("") + '</ul><p class="hint">' + L("PDF, JPG, PNG বা WebP, প্রতিটি ২ এমবির মধ্যে। কাগজগুলো শুধু আমাদের পর্যালোচনা দল দেখে।", "PDF, JPG, PNG or WebP, up to 2 MB each. Only our review team sees these files.") + '</p></div></section>';
  }

  function step3(){
    var c = me.claim, s = c ? ST[c.status] : null;
    return '<section class="panel pstep' + (c && c.status !== "draft" ? " done" : "") + '"><div class="ph"><span class="num">৩</span>' + L("পর্যালোচনা", "Review") + '</div><div class="pb">' +
      (s ? '<div class="notice ' + s[0] + '" role="status">' + L(s[1], s[2]) + '</div>' : '') +
      (c && c.reviewNote ? '<p><b>' + L("পর্যালোচকের নোট:", "Reviewer's note:") + '</b> ' + PS.esc(c.reviewNote) + '</p>' : '') +
      (c && c.submittedAt ? '<p class="muted small">' + L("পাঠানো হয়েছে ", "Sent on ") + day(c.submittedAt) + '</p>' : '') +
      (c && editable() ? '<button class="btn" type="button" id="send"' + (has("licence") ? '' : ' disabled') + '>' + L("পর্যালোচনায় পাঠান", "Send for review") + '</button>' + (has("licence") ? '' : '<p class="hint">' + L("লাইসেন্স সনদ জমা দিলে বোতামটি চালু হবে।", "The button turns on once the licence certificate is added.") + '</p>') : '') +
      '</div></section>';
  }

  function counts(){
    if(!me.reports) return "";
    var r = me.reports;
    return '<section class="panel"><div class="ph">' + L("আপনার এজেন্সি নিয়ে অভিযোগ", "Reports about your agency") + '</div><div class="pb"><div class="kpis">' +
      '<div class="kpi"><b>' + PS.n(r.new) + '</b>' + L("পর্যালোচনার অপেক্ষায়", "Waiting for review") + '</div>' +
      '<div class="kpi"><b>' + PS.n(r.confirmed) + '</b>' + L("নিশ্চিত", "Confirmed") + '</div>' +
      '<div class="kpi"><b>' + PS.n(r.dismissed) + '</b>' + L("প্রমাণ মেলেনি", "Not confirmed") + '</div></div>' +
      '<p class="hint">' + L("আমরা কোনো এজেন্সিকে প্রতারক বলি না। কর্মীরা শুধু নিশ্চিত অভিযোগের সংখ্যা দেখেন।", "We never call an agency a fraud. Workers only see the count of confirmed reports.") + '</p></div></section>';
  }

  function plan(){
    var s = me.subscription, on = s.active;
    var head = '<section class="panel plancard' + (on ? " on" : "") + '"><div class="ph">' + L("আপনার প্ল্যান", "Your plan") + ' <span class="badge ' + (on ? "ok" : "mute") + '">' + (on ? L("প্রোফাইল প্লাস", "Profile Plus") : L("বিনামূল্যে", "Free")) + '</span></div><div class="pb">';
    var sandbox = '<p class="hint">' + L("এটি পরীক্ষামূলক স্যান্ডবক্স পেমেন্ট। কোনো আসল টাকা কাটা হয় না।", "This is a sandbox payment for testing. No real money is taken.") + '</p>';
    if(!on){
      return head + '<p>' + L("প্রোফাইল প্লাসে কর্মীরা আপনার অফিসের সময় ও সেবা দেখতে পান, আর আপনি প্রতি মাসের অভিযোগের হিসাব ডাউনলোড করতে পারেন।", "With Profile Plus, workers see your office hours and services, and you can download a monthly sheet of reports.") + '</p>' +
        '<p><b>' + PS.taka(1500) + '</b> ' + L("প্রতি মাসে", "a month") + '</p><button class="btn gold" type="button" id="buy">' + L("প্রোফাইল প্লাস চালু করুন", "Start Profile Plus") + '</button>' + sandbox +
        '<p class="hint">' + L("প্ল্যান কিনলে যাচাইকৃত অবস্থা পাওয়া যায় না। যাচাই শুধু কাগজ পর্যালোচনা থেকে আসে।", "A plan never gives verified status. That only comes from the document review.") + '</p></div></section>';
    }
    var c = me.claim || {};
    return head + '<p>' + (s.cancelAtPeriodEnd ? L(day(s.periodEnd) + " তারিখে বন্ধ হবে।", "Ends on " + day(s.periodEnd) + ".") : L("পরের নবায়ন " + day(s.periodEnd) + "।", "Renews on " + day(s.periodEnd) + ".")) + '</p>' +
      (me.claim ? '<form id="pf" novalidate><div class="vgrid"><div class="field"><label for="oh">' + L("অফিসের সময়", "Office hours") + '</label><input id="oh" type="text" maxlength="80" value="' + PS.esc(c.officeHours || "") + '" placeholder="' + L("শনি–বৃহস্পতি, সকাল ১০টা–বিকেল ৬টা", "Sat–Thu, 10 am–6 pm") + '"></div>' +
        '<div class="field"><label for="sv">' + L("কোন দেশে, কোন কাজে পাঠান", "Countries and jobs you serve") + '</label><input id="sv" type="text" maxlength="400" value="' + PS.esc(c.services || "") + '"></div></div>' +
        '<div class="row" style="gap:8px"><button class="btn" type="submit">' + L("প্রোফাইল সংরক্ষণ", "Save profile") + '</button><button class="btn alt" type="button" id="csv">' + L("মাসিক হিসাব (CSV)", "Monthly sheet (CSV)") + '</button></div>' +
        '<p class="hint">' + L("কাগজ যাচাই শেষ হলে তবেই এই প্রোফাইল কর্মীরা দেখবেন।", "Workers see this profile only after your papers are checked.") + '</p></form>' : '') +
      (s.cancelAtPeriodEnd ? '<button class="btn" type="button" id="resume">' + L("আবার চালু রাখুন", "Keep it on") + '</button>' : '<button class="btn line sm" type="button" id="stop">' + L("প্ল্যান বন্ধ করুন", "Stop the plan") + '</button>') + sandbox + '</div></section>';
  }

  function paint(){
    box.innerHTML = progress() + '<div class="portal"><div class="pmain">' + step1() + step2() + step3() + '</div><div class="pside">' + plan() + counts() + '</div></div>';
    wire();
  }

  function load(){
    return PS.api("GET", "/agency/me").then(function(r){ me = r; paint(); }, function(err){
      if(err.status === 401){ loginCard(); return; }
      if(err.status === 403){ gate('<div class="empty"><b>' + L("এই পাতা এজেন্সি অ্যাকাউন্টের জন্য", "This page is for agency accounts") + '</b>' + L("কর্মী হিসেবে এজেন্ট যাচাই করতে চাইলে এজেন্ট যাচাই পাতায় যান।", "To check an agent as a worker, use the agent check page.") + '<div class="cta"><a class="btn" href="/check-agent">' + L("এজেন্ট যাচাই", "Check an agent") + '</a></div></div>'); return; }
      gate('<div class="notice bad">' + PS.errText(err) + '</div>');
    });
  }

  function act(promise, ok){
    if(busy) return;
    busy = true;
    box.setAttribute("aria-busy", "true");
    promise().then(function(){ if(ok) PS.toast(ok); return load(); }, function(err){ PS.toast(PS.errText(err)); }).then(function(){ busy = false; box.removeAttribute("aria-busy"); });
  }

  function readFile(file, cb){
    var okType = /^(application\/pdf|image\/(jpeg|png|webp))$/.test(file.type);
    if(!okType){ PS.toast(L("শুধু PDF, JPG, PNG বা WebP ফাইল দিন।", "Use a PDF, JPG, PNG or WebP file.")); return; }
    if(file.type !== "application/pdf" && file.size > 1900000){ PS.shrink(file, cb, 2200, 0.85); return; }
    if(file.size > 2 * 1024 * 1024){ PS.toast(L("ফাইলটি ২ এমবির বেশি। ছোট করে আবার দিন।", "The file is over 2 MB. Make it smaller and try again.")); return; }
    var r = new FileReader();
    r.onload = function(){ cb(r.result); };
    r.onerror = function(){ PS.toast(L("ফাইলটি পড়া গেল না", "Could not read that file")); };
    r.readAsDataURL(file);
  }

  function wire(){
    var f1 = $("f1");
    if(f1) f1.addEventListener("submit", function(e){
      e.preventDefault();
      var rl = $("rl").value.trim(), cn = $("cn").value.trim();
      if(!rl){ $("e1").textContent = L("আরএল নম্বর লিখুন, যেমন RL 1857।", "Write the RL number, like RL 1857."); $("rl").focus(); return; }
      if(cn.length < 2){ $("e1").textContent = L("যোগাযোগকারীর নাম লিখুন।", "Write the contact person's name."); $("cn").focus(); return; }
      $("e1").textContent = "";
      act(function(){ return PS.api("PUT", "/agency/claim", {rl:rl, contact_name:cn, office_phone:$("op").value.trim() || null}); }, L("সংরক্ষণ হয়েছে", "Saved"));
    });
    box.querySelectorAll("input[data-kind]").forEach(function(inp){
      inp.addEventListener("change", function(){
        var file = inp.files && inp.files[0];
        inp.value = "";
        if(!file) return;
        readFile(file, function(url){
          act(function(){ return PS.api("POST", "/agency/documents", {kind:inp.dataset.kind, file:url}); }, L("কাগজ জমা হয়েছে", "Document added"));
        });
      });
    });
    box.querySelectorAll("[data-rm]").forEach(function(b){
      b.onclick = function(){ act(function(){ return PS.api("DELETE", "/agency/documents/" + b.dataset.rm); }, L("সরানো হয়েছে", "Removed")); };
    });
    if($("send")) $("send").onclick = function(){
      PS.confirm(L("পর্যালোচনায় পাঠাবেন?", "Send for review?"), L("পাঠানোর পর পর্যালোচনা শেষ না হওয়া পর্যন্ত কাগজ বদলানো যাবে না।", "Once sent, you can't change the papers until the review is done."), L("পাঠান", "Send"), function(){
        act(function(){ return PS.api("POST", "/agency/claim/submit"); }, L("পাঠানো হয়েছে। আমরা দেখে জানাব।", "Sent. We'll check and let you know."));
      });
    };
    if($("buy")) $("buy").onclick = function(){
      PS.confirm(L("প্রোফাইল প্লাস চালু করবেন?", "Start Profile Plus?"), L("স্যান্ডবক্স: " + PS.taka(1500) + " দেখানো হবে, কিন্তু কোনো আসল টাকা কাটা হবে না। প্ল্যান যাচাইকৃত অবস্থা দেয় না।", "Sandbox: " + PS.taka(1500) + " is shown, but no real money is taken. A plan does not give verified status."), L("চালু করুন", "Start"), function(){
        if(busy) return;
        busy = true;
        PS.api("POST", "/agency/subscription", {plan:"plus"}).then(function(r){
          PS.toast(L("চালু হয়েছে। স্যান্ডবক্স রসিদ ", "It's on. Sandbox receipt ") + r.payment.ref);
          busy = false; return load();
        }, function(err){ busy = false; PS.toast(PS.errText(err)); });
      });
    };
    if($("stop")) $("stop").onclick = function(){
      PS.confirm(L("প্ল্যান বন্ধ করবেন?", "Stop the plan?"), L("এই মেয়াদের শেষ দিন পর্যন্ত চালু থাকবে, তারপর বন্ধ হবে।", "It stays on until the end of this period, then stops."), L("বন্ধ করুন", "Stop"), function(){
        act(function(){ return PS.api("DELETE", "/agency/subscription"); }, L("মেয়াদ শেষে বন্ধ হবে", "It will stop at the end of the period"));
      }, true);
    };
    if($("resume")) $("resume").onclick = function(){ act(function(){ return PS.api("POST", "/agency/subscription", {plan:"plus"}); }, L("চালু থাকবে", "It stays on")); };
    var pf = $("pf");
    if(pf) pf.addEventListener("submit", function(e){
      e.preventDefault();
      act(function(){ return PS.api("PUT", "/agency/profile", {office_hours:$("oh").value.trim() || null, services:$("sv").value.trim() || null}); }, L("প্রোফাইল সংরক্ষণ হয়েছে", "Profile saved"));
    });
    if($("csv")) $("csv").onclick = function(){
      fetch(PS.API + "/agency/report.csv", {headers:{Authorization:"Bearer " + PS.token}}).then(function(r){ if(!r.ok) throw 0; return r.blob(); }).then(function(b){
        var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "reports-" + (me.claim ? me.claim.rlNo : "agency") + ".csv";
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(a.href); }, 1000);
      }).catch(function(){ PS.toast(L("ফাইলটি আনা গেল না", "Could not get the file")); });
    };
  }

  function start(){
    PS.online().then(function(ok){
      PS.modeNote($("mode"), ok);
      if(!ok){ gate('<div class="empty"><b>' + L("পোর্টাল চালাতে সার্ভার লাগে", "The portal needs the server") + '</b>' + L("এখন সংযোগ পাওয়া যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।", "It can't be reached right now. Try again in a little while.") + '<div class="cta"><a class="btn alt" href="/pricing">' + L("মূল্য তালিকা দেখুন", "See pricing") + '</a></div></div>'); return; }
      if(!PS.user){ loginCard(); return; }
      load();
    });
  }
  document.addEventListener("langchange", function(){ if(me) paint(); else start(); });
  document.addEventListener("pssession", start);
  start();
});
