document.addEventListener("psready", function(){
  var $ = function(id){ return document.getElementById(id); };
  var rl = new URLSearchParams(location.search).get("rl");
  if(rl) $("agent").value = rl;
  var pp = PS.photoPicker({box:"cap"});
  var online = false, busy = false;
  PS.online().then(function(ok){ online = ok; PS.modeNote($("mode"), ok); });

  $("sample").onclick = function(){
    $("agent").value = "RL-D107";
    $("amt").value = 480000;
    $("how").value = PS.L("সৌদি আরবের ভিসার কথা বলে ৪ লাখ ৮০ হাজার টাকা নিয়েছে। তিন মাস পার হয়ে গেছে, ভিসা বা রসিদ কিছুই দেয়নি, ফোন ধরছে না।", "Took 480,000 BDT promising a Saudi visa. Three months on, no visa and no receipt, and the phone is switched off.");
    $("ok").checked = true;
  };

  function check(){
    var a = $("agent").value.trim(), txt = $("how").value.trim(), amt = $("amt").value;
    if(a.length < 2) return [$("agent"), PS.L("এজেন্টের লাইসেন্স নম্বর বা নাম লিখুন।", "Write the agent's licence number or name.")];
    if(amt !== "" && (Number(amt) < 0 || Number(amt) > 50000000)) return [$("amt"), PS.L("টাকার পরিমাণ ঠিক আছে কি না দেখুন।", "Check the amount.")];
    if(txt.length < 10) return [$("how"), PS.L("কী ঘটেছে, অন্তত এক লাইনে লিখুন।", "Describe what happened in at least one line.")];
    if(!$("ok").checked) return [$("ok"), PS.L("সম্মতির ঘরে টিক দিন।", "Tick the confirmation box.")];
    return null;
  }

  function thanks(ref, local){
    $("done").innerHTML = '<div class="notice ok"><b>' + PS.L("অভিযোগ জমা হয়েছে", "Report submitted") + '</b><br>' + PS.L("রেফারেন্স নম্বর: ", "Reference number: ") + PS.esc(ref) + '. ' +
      (local ? PS.L("এটি এখন শুধু এই ফোনে আছে (ডেমো মোড)।", "It is saved on this phone only (demo mode).") : PS.L("আমাদের দল শীঘ্রই এটি পর্যালোচনা করবে।", "Our team will review it soon.") + (PS.user ? ' <a href="/login">' + PS.L("আমার অভিযোগ দেখুন", "See my reports") + '</a>' : '')) + '</div>';
    $("done").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block:"center"});
  }

  function local(){
    var id = "R-" + (2042 + PS.state.reports.length - 6 + Math.floor(Math.random() * 3));
    var a = $("agent").value.trim(), txt = $("how").value.trim();
    var found = PS.state.agents.filter(function(x){ return x.rl.toLowerCase() === a.toLowerCase(); })[0];
    var today = new Date().toISOString().slice(0, 10);
    PS.state.reports.unshift({id:id, agentRl:found ? found.rl : "-", agent:found ? found.name : a, agentEn:found ? found.nameEn : a, amount:Number($("amt").value) || 0, date:today, by:"U-demo", status:"new", text:txt, textEn:txt, photo:pp.value ? 1 : 0});
    PS.state.log.unshift({t:today + " " + new Date().toTimeString().slice(0, 5), bn:"নতুন অভিযোগ " + id + " জমা পড়েছে", en:"New report " + id + " submitted"});
    PS.save();
    return id;
  }

  $("f").addEventListener("submit", function(e){
    e.preventDefault();
    if(busy) return;
    var bad = check();
    $("err").textContent = bad ? bad[1] : "";
    if(bad){ bad[0].focus(); return; }
    var form = this, btn = form.querySelector("button[type=submit]");
    function reset(){ form.reset(); pp.set(""); }
    if(!online){ thanks(local(), true); reset(); return; }
    busy = true; btn.disabled = true; btn.setAttribute("aria-busy", "true");
    var amt = $("amt").value;
    PS.api("POST", "/reports", {agency:$("agent").value.trim(), amount_bdt:amt === "" ? null : Math.round(Number(amt)), description:$("how").value.trim(), consent:$("ok").checked, photos:pp.value ? [pp.value] : []})
      .then(function(r){ thanks(r.ref, false); reset(); }, function(err){
        if(err.code === "offline"){ online = false; PS.modeNote($("mode"), false); thanks(local(), true); reset(); return; }
        $("err").textContent = PS.errText(err);
      })
      .then(function(){ busy = false; btn.disabled = false; btn.removeAttribute("aria-busy"); });
  });
});
