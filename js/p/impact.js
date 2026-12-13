document.addEventListener("psready", function(){
  var L = PS.L, box = document.getElementById("impact");
  var CARDS = [
    ["scans", "shield", "অফার স্ক্যান হয়েছে", "Job offers scanned"],
    ["highRiskScans", "alert", "বিপদের অফার ধরা পড়েছে", "Risky offers caught"],
    ["workers", "users", "কর্মী যুক্ত হয়েছেন", "Workers signed up"],
    ["receipts", "wallet", "রসিদ সংরক্ষণ", "Receipts kept"],
    ["stepsDone", "check", "ট্র্যাকারের ধাপ শেষ", "Tracker steps done"],
    ["reportsReviewed", "flag", "অভিযোগ পর্যালোচনা", "Reports reviewed"],
    ["agenciesListed", "list", "এজেন্সি তালিকায়", "Agencies on the list"],
    ["agenciesVerified", "doc", "এজেন্সির কাগজ যাচাই", "Agencies with checked papers"]
  ];
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function countUp(el, to){
    if(still || to < 2){ el.textContent = PS.n(to); return; }
    var start = null, dur = 900;
    function step(t){
      if(start === null) start = t;
      var p = Math.min(1, (t - start) / dur), eased = 1 - Math.pow(1 - p, 3);
      el.textContent = PS.n(Math.round(to * eased));
      if(p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function paint(d){
    box.innerHTML = CARDS.map(function(c){
      var v = d ? d[c[0]] : undefined;
      var shown = v === null ? '&lt;' + PS.n(5) : (v === undefined ? "—" : "0");
      return '<div class="counter"><span class="ico" aria-hidden="true">' + PS.icon(c[1]) + '</span><b data-to="' + (typeof v === "number" ? v : "") + '">' + shown + '</b><span>' + L(c[2], c[3]) + '</span></div>';
    }).join("");
    box.querySelectorAll("b[data-to]").forEach(function(b){ if(b.dataset.to !== "") countUp(b, +b.dataset.to); });
  }

  PS.online().then(function(ok){
    if(!ok){
      paint(null);
      document.getElementById("asof").textContent = L("লাইভ সংখ্যা সার্ভার চালু থাকলে দেখা যাবে। এখন সার্ভারে পৌঁছানো যাচ্ছে না।", "Live numbers show when the server is reachable. It can't be reached right now.");
      return;
    }
    PS.api("GET", "/impact").then(function(d){
      paint(d);
      document.getElementById("asof").textContent = L("সংখ্যাগুলো প্রতি মিনিটে হালনাগাদ হয়।", "These numbers refresh every minute.");
    }, function(){ paint(null); });
  });
});
