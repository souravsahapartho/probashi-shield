document.addEventListener("psready", function(){
  var list = document.getElementById("list");
  function paint(){
    var done = PS.state.tracker || [];
    list.innerHTML = PS_STEPS.map(function(s, i){
      var d = done.indexOf(i) > -1;
      return '<li class="' + (d ? "done" : "") + '"><input type="checkbox" id="st' + i + '" data-i="' + i + '"' + (d ? " checked" : "") + ' aria-label="' + PS.esc(PS.L(s.bn, s.en)) + '">' +
        '<div><label for="st' + i + '" style="margin:0">' + PS.n(i + 1) + '. ' + PS.L(s.bn, s.en) + '</label><div class="redflag"><b>' + PS.L("লাল সংকেত:", "Red flag:") + '</b> ' + PS.L(s.flag.bn, s.flag.en) + '</div></div></li>';
    }).join("");
    var p = Math.round(done.length / PS_STEPS.length * 100);
    document.getElementById("bar").style.width = p + "%";
    document.getElementById("pct").textContent = PS.n(done.length) + " / " + PS.n(PS_STEPS.length) + " (" + PS.n(p) + "%)";
  }
  list.addEventListener("change", function(e){
    var i = Number(e.target.dataset.i), done = PS.state.tracker || [];
    var at = done.indexOf(i);
    if(e.target.checked && at < 0) done.push(i);
    if(!e.target.checked && at > -1) done.splice(at, 1);
    PS.state.tracker = done; PS.save(); paint();
  });
  document.getElementById("clear").onclick = function(){ PS.state.tracker = []; PS.save(); paint(); };
  document.addEventListener("langchange", paint);
  paint();
});
