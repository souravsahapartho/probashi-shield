document.addEventListener("psready", function(){
  var q = document.getElementById("q"), c = document.getElementById("c"), list = document.getElementById("list");
  function opts(){
    var cur = c.value, set = {};
    if(!PS.state.agents || !PS.state.agents.length) return;
    PS.state.agents.forEach(function(a){ a.countries.forEach(function(x){ set[x] = 1; }); });
    c.innerHTML = '<option value="">' + PS.L("সব দেশ", "All countries") + '</option>' + Object.keys(set).sort().map(function(x){ return '<option value="' + x + '">' + PS.country(x) + '</option>'; }).join("");
    c.value = cur;
  }
  var expanded = false, limit = window.innerWidth <= 760 ? 4 : 99;
  function paint(){
    var s = q.value.trim().toLowerCase(), cc = c.value;
    var rows = PS.state.agents.filter(function(a){
      return a.status === "verified" && (!cc || a.countries.indexOf(cc) > -1) &&
        (!s || (a.name + a.nameEn + a.rl).toLowerCase().indexOf(s) > -1);
    }).sort(function(a, b){ return b.rating - a.rating; });
    var shown = expanded ? rows : rows.slice(0, limit);
    list.innerHTML = rows.length ? shown.map(function(a){
      return '<article class="card"><div class="result-head" style="margin-bottom:6px"><h3 style="margin:0;font-size:1.05rem">' + PS.esc(PS.agentName(a)) + '</h3></div>' +
        PS.badge(a.status) + ' <span class="small muted">' + a.rl + '</span>' +
        '<dl class="kv" style="margin:12px 0 0;grid-template-columns:110px 1fr"><dt>' + PS.L("জেলা", "District") + '</dt><dd>' + PS.esc(PS.L(a.district, a.districtEn)) + '</dd><dt>' + PS.L("দেশ", "Countries") + '</dt><dd>' + PS.esc(a.countries.map(PS.country).join(", ")) + '</dd><dt>' + PS.L("রেটিং", "Rating") + '</dt><dd>' + PS.n(a.rating) + ' / ' + PS.n(5) + ' (' + PS.n(a.reviews) + ')</dd><dt>' + PS.L("অভিযোগ", "Complaints") + '</dt><dd>' + PS.n(a.complaints) + '</dd></dl></article>';
    }).join("") + (shown.length < rows.length ? '<div style="grid-column:1/-1;text-align:center"><button class="btn alt" id="moreBtn" type="button">' + PS.L("সব দেখান (", "Show all (") + PS.n(rows.length) + ")</button></div>" : "") : '<p class="muted">' + PS.L("কোনো এজেন্ট মেলেনি।", "No agents matched.") + '</p>';
    var mb = document.getElementById("moreBtn");
    if(mb) mb.onclick = function(){ expanded = true; paint(); };
  }
  q.addEventListener("input", paint); c.addEventListener("change", paint);
  document.addEventListener("langchange", function(){ opts(); paint(); });
  opts(); paint();
});
