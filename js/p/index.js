document.addEventListener("psready", function(){
  var m = {i1:"search",i2:"coin",i3:"doc",i4:"list",i5:"wallet",i6:"flag",i7:"book"};
  Object.keys(m).forEach(function(k){ document.getElementById(k).innerHTML = PS.icon(m[k]); });

  var seen = false;
  try{ seen = !!localStorage.getItem("ps_tour_v1"); }catch(e){ seen = true; }
  if(seen || /[?&]notour\b/.test(location.search) || navigator.webdriver) return;
  var T = [
    ["search", "টাকা দেওয়ার আগে এজেন্ট যাচাই করুন", "Check the agent before you pay", "লাইসেন্স নম্বর লিখলেই দেখবেন লাইসেন্স বৈধ কি না, আর কতগুলো নিশ্চিত অভিযোগ আছে।", "Type the licence number to see if it is valid and how many confirmed reports it has.", "/check-agent"],
    ["coin", "চাওয়া টাকা ন্যায্য কি না দেখুন", "See if the price is fair", "দেশ বেছে টাকার পরিমাণ দিন। রেফারেন্স খরচের চেয়ে বেশি হলে লাল দেখাবে।", "Pick the country and enter the amount. It turns red if it is above the reference cost.", "/cost-check"],
    ["wallet", "প্রতিটি পেমেন্ট লিখে রাখুন", "Write down every payment", "রসিদ খাতায় তারিখ, টাকা আর রসিদের ছবি রাখুন। বিপদে পড়লে এটাই আপনার প্রমাণ।", "Keep the date, amount and a receipt photo in the receipt book. If things go wrong, this is your proof.", "/vault"]
  ];
  var at = 0, box = document.createElement("div");
  box.className = "modal-bg open"; box.id = "tour";
  box.innerHTML = '<div class="modal player" role="dialog" aria-modal="true" aria-labelledby="tourT"><div class="phead"><b id="tourT"></b><button type="button" class="btn ghost tourskip" data-skip></button></div><div class="dots" aria-hidden="true"></div><div class="pbody"></div><div class="row pnav"><a class="btn alt" data-try></a><button type="button" class="btn" data-next></button></div></div>';
  document.body.appendChild(box);
  document.body.classList.add("menu-open");
  function done(){
    try{ localStorage.setItem("ps_tour_v1", "1"); }catch(e){}
    box.classList.remove("open"); document.body.classList.remove("menu-open");
  }
  function paint(){
    var t = T[at];
    box.querySelector("#tourT").textContent = PS.L("৩টি সহজ কাজ, প্রবাসে নিরাপদে যেতে", "3 simple habits for safe migration");
    box.querySelector("[data-skip]").textContent = PS.L("এড়িয়ে যান", "Skip");
    box.querySelector(".dots").innerHTML = T.map(function(_, k){ return '<i class="' + (k === at ? "on" : k < at ? "seen" : "") + '"></i>'; }).join("");
    var pb = box.querySelector(".pbody");
    pb.innerHTML = '<div class="pic">' + PS.icon(t[0]) + '</div><p class="big">' + PS.n(at + 1) + '. ' + PS.L(t[1], t[2]) + '</p><p class="muted">' + PS.L(t[3], t[4]) + '</p>';
    pb.style.animation = "none"; void pb.offsetWidth; pb.style.animation = "";
    var tr = box.querySelector("[data-try]");
    tr.href = t[5]; tr.textContent = PS.L("এখনই চেষ্টা করুন", "Try it now");
    var nx = box.querySelector("[data-next]");
    nx.textContent = at < T.length - 1 ? PS.L("পরেরটি", "Next") : PS.L("শুরু করুন", "Let's start");
    nx.focus();
  }
  box.addEventListener("click", function(e){
    if(e.target.closest("[data-skip]") || e.target.closest("[data-try]")){ done(); return; }
    if(e.target.closest("[data-next]")){ if(at < T.length - 1){ at++; paint(); } else done(); }
  });
  box.addEventListener("keydown", function(e){
    if(e.key === "Escape") done();
    if(e.key === "Tab"){
      var f = [].slice.call(box.querySelectorAll("button,a")), a = f[0], z = f[f.length - 1];
      if(e.shiftKey && document.activeElement === a){ e.preventDefault(); z.focus(); }
      else if(!e.shiftKey && document.activeElement === z){ e.preventDefault(); a.focus(); }
    }
  });
  document.addEventListener("langchange", function(){ if(box.classList.contains("open")) paint(); });
  paint();
});
