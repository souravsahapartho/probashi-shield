document.addEventListener("psready", function(){
  var list = document.getElementById("list"), total = PS_STEPS.length;
  var synced = false, timer = 0, last = null;

  function cheer(n){
    if(n === total) return PS.L("দারুণ! সব ধাপ শেষ। নিরাপদ যাত্রা কামনা করি।", "Well done! Every step is finished. Have a safe journey.");
    if(n === 0) return PS.L("প্রথম ধাপ শেষ হলে টিক দিন। আমরা হিসাব রাখব।", "Tick the first step when it's done. We'll keep count.");
    if(n * 2 >= total) return PS.L("অর্ধেকের বেশি শেষ, এগিয়ে যান!", "More than half done, keep going!");
    return PS.L("ভালো শুরু, আর " + PS.n(total - n) + "টি ধাপ বাকি।", "Good start, " + (total - n) + " steps left.");
  }

  function paint(fresh){
    var done = PS.state.tracker || [];
    list.innerHTML = PS_STEPS.map(function(s, i){
      var d = done.indexOf(i) > -1;
      return '<li class="' + (d ? "done" : "") + (fresh === i ? " pop" : "") + '"><input type="checkbox" id="st' + i + '" data-i="' + i + '"' + (d ? " checked" : "") + '>' +
        '<div><label for="st' + i + '" style="margin:0">' + PS.n(i + 1) + '. ' + PS.L(s.bn, s.en) + '</label><div class="redflag"><b>' + PS.L("লাল সংকেত:", "Red flag:") + '</b> ' + PS.L(s.flag.bn, s.flag.en) + '</div></div></li>';
    }).join("");
    var p = Math.round(done.length / total * 100);
    document.getElementById("bar").style.width = p + "%";
    document.getElementById("prog").setAttribute("aria-valuenow", p);
    document.getElementById("prog").classList.toggle("full", done.length === total);
    document.getElementById("pct").textContent = PS.L(PS.n(total) + "টির মধ্যে " + PS.n(done.length) + "টি", done.length + " of " + total) + " (" + PS.n(p) + "%)";
    var c = document.getElementById("cheer");
    c.textContent = cheer(done.length);
    c.classList.toggle("win", done.length === total);
    if(fresh !== undefined && done.length === total){
      var panel = document.querySelector(".progpanel");
      panel.classList.remove("party"); void panel.offsetWidth; panel.classList.add("party");
    }
  }

  function push(){
    if(!synced) return;
    clearTimeout(timer);
    timer = setTimeout(function(){
      var body = (PS.state.tracker || []).slice();
      if(last === body.join()) return;
      PS.api("PUT", "/tracker", {done:body}).then(function(r){ last = r.done.join(); }, function(err){
        if(err.code === "offline") PS.toast(PS.L("সংযোগ নেই। অগ্রগতি এই ফোনে রাখা হলো।", "No connection. Progress is kept on this phone."));
      });
    }, 400);
  }

  list.addEventListener("change", function(e){
    var i = Number(e.target.dataset.i), done = PS.state.tracker || [];
    var at = done.indexOf(i);
    if(e.target.checked && at < 0) done.push(i);
    if(!e.target.checked && at > -1) done.splice(at, 1);
    done.sort(function(a, b){ return a - b; });
    PS.state.tracker = done; PS.save(); paint(e.target.checked ? i : -1); push();
    var el = document.getElementById("st" + i); if(el) el.focus();
  });
  document.getElementById("clear").onclick = function(){
    if((PS.state.tracker || []).length === 0) return;
    PS.confirm(PS.L("নতুন করে শুরু করবেন?", "Start over?"), PS.L("সব ধাপের টিক মুছে যাবে।", "Every tick will be cleared."), PS.L("হ্যাঁ, মুছুন", "Yes, clear"), function(){
      PS.state.tracker = []; PS.save(); paint(); push();
    }, true);
  };
  document.addEventListener("langchange", function(){ paint(); });
  paint();

  PS.online().then(function(ok){
    PS.modeNote(document.getElementById("mode"), ok, true);
    if(!ok || !PS.user) return;
    PS.api("GET", "/tracker").then(function(r){
      var all = (PS.state.tracker || []).slice();
      r.done.forEach(function(i){ if(all.indexOf(i) < 0) all.push(i); });
      all.sort(function(a, b){ return a - b; });
      synced = true;
      last = r.done.join();
      PS.state.tracker = all; PS.save(); paint();
      if(all.join() !== last) push();
    }, function(){});
  });
});
