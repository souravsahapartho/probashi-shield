document.addEventListener("psready", function(){
  var rl = new URLSearchParams(location.search).get("rl");
  if(rl) document.getElementById("agent").value = rl;
  var prev = document.getElementById("prev"), rm = document.getElementById("rm"), evid = "";
  function pick(e){ var f = e.target.files[0]; if(!f) return; PS.shrink(f, function(u){ evid = u; prev.src = u; prev.hidden = false; rm.hidden = false; }); }
  document.getElementById("cam").addEventListener("change", pick); document.getElementById("gal").addEventListener("change", pick);
  rm.onclick = function(){ evid = ""; prev.hidden = true; rm.hidden = true; };
  document.getElementById("sample").onclick = function(){
    document.getElementById("agent").value = "RL-D107";
    document.getElementById("amt").value = 480000;
    document.getElementById("how").value = PS.L("সৌদি আরবের ভিসার কথা বলে ৪ লাখ ৮০ হাজার টাকা নিয়েছে। তিন মাস পার হয়ে গেছে, ভিসা বা রসিদ কিছুই দেয়নি, ফোন ধরছে না।", "Took 480,000 BDT promising a Saudi visa. Three months on, no visa and no receipt, and the phone is switched off.");
    document.getElementById("ok").checked = true;
  };
  document.getElementById("f").addEventListener("submit", function(e){
    e.preventDefault();
    var id = "R-" + (2042 + PS.state.reports.length - 6 + Math.floor(Math.random() * 3));
    var a = document.getElementById("agent").value.trim();
    var found = PS.state.agents.filter(function(x){ return x.rl.toLowerCase() === a.toLowerCase(); })[0];
    var txt = document.getElementById("how").value.trim();
    PS.state.reports.unshift({id:id, agentRl:found ? found.rl : "-", agent:found ? found.name : a, agentEn:found ? found.nameEn : a, amount:Number(document.getElementById("amt").value), date:"2026-11-29", by:"U-demo", status:"new", text:txt, textEn:txt, photo:evid ? 1 : 0});
    PS.state.log.unshift({t:"2026-11-29 12:00", bn:"নতুন অভিযোগ " + id + " জমা পড়েছে", en:"New report " + id + " submitted"});
    PS.save(); e.target.reset();
    document.getElementById("done").innerHTML = '<div class="notice ok"><b>' + PS.L("অভিযোগ জমা হয়েছে", "Report submitted") + '</b><br>' + PS.L("রেফারেন্স নম্বর: ", "Reference number: ") + id + '. ' + PS.L("আমাদের দল শীঘ্রই এটি পর্যালোচনা করবে।", "Our team will review it soon.") + '</div>';
    window.scrollTo({top:document.body.scrollHeight, behavior:"smooth"});
  });
});
