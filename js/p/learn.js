document.addEventListener("psready", function(){
  var G = [
    {ic:"search",t:["এজেন্ট কীভাবে যাচাই করবেন","How to check an agent"],ex:["রহিমকে এক দালাল বলল, “আমাদের এজেন্সি সরকারি অনুমোদিত।” রহিম RL নম্বর চাইল, নম্বর লিখে দেখল লাইসেন্সের মেয়াদ শেষ। তিনি টাকা দেননি।","A dalal told Rahim, “Our agency is government approved.” Rahim asked for the RL number, typed it in and saw the licence had lapsed. He did not pay."],s:[
      ["এজেন্টের কাছ থেকে লাইসেন্স (RL) নম্বর চেয়ে নিন।","Ask the agent for their licence (RL) number."],
      ["“এজেন্ট যাচাই” পাতায় নম্বরটি লিখুন।","Type the number on the Check agent page."],
      ["সবুজ “যাচাইকৃত” দেখালে এগোন। অন্য কিছু দেখালে টাকা দেবেন না।","If it shows green Verified, go on. Anything else, do not pay."]]},
    {ic:"coin",t:["দাম ন্যায্য কি না কীভাবে দেখবেন","How to know if the price is fair"],ex:["রহিমের কাছে সৌদি আরবের জন্য ৫ লাখ টাকা চাওয়া হলো। খরচ যাচাইয়ে দেখা গেল রেফারেন্স খরচের চেয়ে অনেক বেশি। তিনি লিখিতভাবে খরচের হিসাব চাইলেন।","Rahim was asked 5 lakh taka for Saudi Arabia. Cost check showed this was far above the reference cost. He asked for the breakdown in writing."],s:[
      ["এজেন্ট কত টাকা চেয়েছে তা লিখে নিন।","Write down what the agent asked."],
      ["“খরচ যাচাই” পাতায় দেশ বেছে টাকা দিন।","On the Cost check page pick the country and enter the amount."],
      ["লাল হলে থামুন। কেন এত বেশি, লিখিতভাবে জিজ্ঞেস করুন।","If it is red, stop. Ask in writing why it is so high."]]},
    {ic:"alert",t:["পাঁচটি কাজ কখনো করবেন না","Five things never to do"],ex:["সালমাকে বলা হলো পাসপোর্ট রেখে যেতে, “ভিসা হলে ফেরত দেব।” তিনি শুধু ফটোকপি দিলেন, আসল পাসপোর্ট নিজের কাছে রাখলেন।","Salma was told to leave her passport, “you will get it back with the visa.” She gave only a photocopy and kept the original."],s:[
      ["নগদে বা কারও ব্যক্তিগত মোবাইল নম্বরে টাকা দেবেন না।","Never pay cash or to a personal mobile number."],
      ["আসল পাসপোর্ট কারও কাছে জমা রাখবেন না।","Never leave your original passport with anyone."],
      ["ট্যুরিস্ট ভিসায় কাজের প্রস্তাব নেবেন না।","Never accept a work offer on a tourist visa."],
      ["“ভিসা গ্যারান্টি” বা “লাইসেন্স লাগবে না” শুনলে সরে যান।","Walk away from “visa guaranteed” or “no licence needed”."],
      ["রসিদ ছাড়া কোনো টাকা দেবেন না।","Never pay without a receipt."]]},
    {ic:"phone",t:["অনলাইন চাকরির ফাঁদ","Online job traps"],ex:["ফেসবুকে বিজ্ঞাপন: “ডেটা এন্ট্রি, মাসে ২ লাখ টাকা, অভিজ্ঞতা লাগবে না।” কামাল অফার স্ক্যান করে উচ্চ ঝুঁকি দেখে আবেদন করেননি।","A Facebook ad said: “Data entry, 2 lakh taka a month, no experience needed.” Kamal scanned the offer, saw high risk and did not apply."],s:[
      ["অভিজ্ঞতা ছাড়া অনেক বেশি বেতনের ডেটা এন্ট্রি বা অনলাইন কাজ সন্দেহজনক।","Very high pay for data-entry or online work with no experience is suspicious."],
      ["কিছু প্রতারক মানুষকে বিদেশে নিয়ে সাইবার-প্রতারণার কাজে আটকে রাখে।","Some scammers take people abroad and force them into online fraud."],
      ["যে দেশে বাংলাদেশের দূতাবাস নেই সেখানকার প্রস্তাবে বিশেষ সতর্ক হোন।","Be extra careful with offers for countries with no Bangladesh embassy."]]},
    {ic:"wallet",t:["দেশে টাকা পাঠানো","Sending money home"],ex:["হুন্ডিতে রেট একটু বেশি দেখে রুবেল প্রলোভিত হয়েছিলেন। শেষে ব্যাংকে পাঠালেন, রসিদ পেলেন, আর সরকারি প্রণোদনাও পেলেন।","Rubel was tempted by a slightly better hundi rate. He sent through a bank instead, got a receipt and the government incentive too."],s:[
      ["ব্যাংক বা অনুমোদিত মোবাইল ব্যাংকিং ব্যবহার করুন।","Use a bank or an approved mobile money service."],
      ["পাঠানোর আগে ফি ও বিনিময় হার জিজ্ঞেস করুন।","Ask about the fee and exchange rate before sending."],
      ["হুন্ডি এড়িয়ে চলুন। এতে টাকা হারানোর ঝুঁকি আছে।","Avoid hundi. You can lose your money."]]},
    {ic:"flag",t:["প্রতারিত হলে কী করবেন","If you have been cheated"],ex:["জসিম ৩ লাখ টাকা দিয়ে ভিসা পাননি। রসিদ খাতায় সব পেমেন্ট লেখা ছিল, তাই অভিযোগ জানাতে গিয়ে প্রমাণ সাজানো ছিল।","Jashim paid 3 lakh and got no visa. Every payment was in his receipt book, so his proof was ready when he made the complaint."],s:[
      ["সব রসিদ, মেসেজ ও কল রেকর্ড সংরক্ষণ করুন।","Keep all receipts, messages and call records."],
      ["“অভিযোগ” পাতায় রিপোর্ট করুন যাতে অন্যরা সতর্ক হয়।","Report on the Report page so others are warned."],
      ["বিএমইটি ও স্থানীয় DEMO অফিসেও অভিযোগ জানান।","Also report to BMET and your local DEMO office."]]}
  ];
  var GL = [
    ["RL নম্বর","RL number","প্রতিটি লাইসেন্সপ্রাপ্ত রিক্রুটিং এজেন্সির একটি রেজিস্ট্রেশন নম্বর থাকে।","Every licensed recruiting agency has a registration number."],
    ["বিএমইটি (BMET)","BMET","জনশক্তি, কর্মসংস্থান ও প্রশিক্ষণ ব্যুরো। বিদেশগামী কর্মীদের নিবন্ধন ও ছাড়পত্র দেয়।","Bureau of Manpower, Employment and Training. It registers and clears workers who go abroad."],
    ["বায়রা (BAIRA)","BAIRA","বাংলাদেশ অ্যাসোসিয়েশন অব ইন্টারন্যাশনাল রিক্রুটিং এজেন্সিজ। এজেন্সিদের সংগঠন।","Bangladesh Association of International Recruiting Agencies. The agencies’ association."],
    ["DEMO","DEMO","জেলা কর্মসংস্থান ও জনশক্তি অফিস। আপনার জেলার অফিসে অভিযোগ জানাতে পারেন।","District Employment and Manpower Office. You can complain at the office in your district."],
    ["ফ্রি ভিসা","Free visa","এমন ভিসা যেখানে আসলে কোনো নিয়োগকর্তা থাকে না। কর্মী গিয়ে কাজ পায় না, বিপদে পড়ে।","A visa with no real employer behind it. The worker arrives with no job and gets into trouble."],
    ["দালাল","Dalal (sub-agent)","এজেন্সির হয়ে গ্রামে মানুষ জোগাড় করা মধ্যস্থতাকারী। অনেক প্রতারণা এদের মাধ্যমে হয়।","A middleman who recruits people for an agency. Many scams happen through them."]
  ];
  var FQ = [
    ["এই অ্যাপ কি সরকারি?","Is this app official?","না। এটি একটি স্বাধীন সহায়ক টুল। সরকারি তথ্য ও যাচাইয়ের বিকল্প নয়।","No. It is an independent helper tool and does not replace official information or checks."],
    ["এটি ব্যবহার করতে কি টাকা লাগে?","Does it cost anything?","কর্মীদের জন্য সম্পূর্ণ বিনামূল্যে।","It is completely free for workers."],
    ["আমার তথ্য কি নিরাপদ?","Is my information safe?","লগইন না করলে আপনার তথ্য শুধু এই ফোনে থাকে। লগইন করলে তা আমাদের সার্ভারে আপনার অ্যাকাউন্টে থাকে, অন্য কেউ দেখতে পায় না। অভিযোগের ছবি শুধু পর্যালোচনা দল দেখে।","Without logging in, your entries stay on this phone. When logged in they are kept in your account on our server, and nobody else can see them. Report photos are seen only by the review team."]
  ];
  var wrapG = document.getElementById("guides"), gl = document.getElementById("gloss"), fq = document.getElementById("faq");
  function paint(){
    wrapG.innerHTML = G.map(function(g, i){
      return '<article class="card tutorial"><div class="art">' + PS.icon(g.ic) + '</div><div><h3>' + PS.L(g.t[0], g.t[1]) + '</h3><ol class="steps" style="gap:8px">' +
        g.s.map(function(x){ return '<li style="min-height:0;padding-top:10px;padding-bottom:10px">' + PS.L(x[0], x[1]) + '</li>'; }).join("") +
        '</ol><div class="story ex"><b>' + PS.L("বাস্তব উদাহরণ", "A real example") + '</b><p>' + PS.L(g.ex[0], g.ex[1]) + '</p></div>' +
        '<div class="acts"><button class="btn" data-play="' + i + '" type="button">' + PS.L("ধাপে ধাপে দেখুন", "Go step by step") + '</button><button class="btn alt listen" data-g="' + i + '" type="button">' + PS.L("শুনুন", "Listen") + '</button></div></div></article>';
    }).join("");
    gl.innerHTML = GL.map(function(x){ return '<details class="acc"><summary>' + PS.L(x[0], x[1]) + '</summary><div class="body">' + PS.L(x[2], x[3]) + '</div></details>'; }).join("");
    fq.innerHTML = FQ.map(function(x){ return '<details class="acc"><summary>' + PS.L(x[0], x[1]) + '</summary><div class="body">' + PS.L(x[2], x[3]) + '</div></details>'; }).join("");
  }
  var player = null, at = 0, gi = 0, opener = null;
  function frame(){
    var g = G[gi], last = g.s.length;
    var body = at < last ? '<div class="pic">' + PS.icon(g.ic) + '</div><p class="big">' + PS.L(g.s[at][0], g.s[at][1]) + '</p>' : '<div class="pic ok">' + PS.icon("check") + '</div><p class="big">' + PS.L("শেষ! মনে রাখুন:", "Done! Remember:") + '</p><p>' + PS.L(g.ex[0], g.ex[1]) + '</p>';
    var pb = player.querySelector(".pbody");
    pb.innerHTML = body;
    pb.style.animation = "none"; void pb.offsetWidth; pb.style.animation = "";
    player.querySelector(".ptitle").textContent = PS.L(g.t[0], g.t[1]);
    player.querySelector(".dots").innerHTML = g.s.concat([0]).map(function(_, k){ return '<i class="' + (k === at ? "on" : k < at ? "seen" : "") + '"></i>'; }).join("");
    player.querySelector(".pcount").textContent = at < last ? PS.L(PS.n(last) + "টির মধ্যে " + PS.n(at + 1) + " নম্বর ধাপ", "Step " + (at + 1) + " of " + last) : PS.L("সব ধাপ দেখা হয়েছে", "All steps seen");
    player.querySelector("[data-back]").disabled = at === 0;
    var nx = player.querySelector("[data-next]");
    nx.textContent = at < last ? PS.L("পরের ধাপ", "Next step") : PS.L("শেষ করুন", "Finish");
    nx.focus();
  }
  function closePlayer(){ player.classList.remove("open"); document.body.classList.remove("menu-open"); if(opener) opener.focus(); }
  function openPlayer(i, btn){
    if(!player){
      player = document.createElement("div"); player.className = "modal-bg"; player.id = "guidePlayer";
      player.innerHTML = '<div class="modal player" role="dialog" aria-modal="true" aria-labelledby="ptitle"><div class="phead"><b class="ptitle" id="ptitle"></b><button type="button" class="tbtn" data-close>✕</button></div><div class="dots" aria-hidden="true"></div><p class="pcount muted small" aria-live="polite"></p><div class="pbody"></div><div class="row pnav"><button type="button" class="btn alt" data-back></button><button type="button" class="btn" data-next></button></div></div>';
      document.body.appendChild(player);
      player.addEventListener("click", function(e){
        if(e.target === player || e.target.closest("[data-close]")){ closePlayer(); return; }
        if(e.target.closest("[data-back]")){ at = Math.max(0, at - 1); frame(); }
        if(e.target.closest("[data-next]")){ if(at >= G[gi].s.length){ closePlayer(); return; } at++; frame(); }
      });
      player.addEventListener("keydown", function(e){
        if(e.key === "Escape") closePlayer();
        if(e.key === "ArrowRight" && at < G[gi].s.length){ at++; frame(); }
        if(e.key === "ArrowLeft" && at > 0){ at--; frame(); }
        if(e.key === "Tab"){
          var f = [].slice.call(player.querySelectorAll("button:not([disabled])")), a = f[0], z = f[f.length - 1];
          if(e.shiftKey && document.activeElement === a){ e.preventDefault(); z.focus(); }
          else if(!e.shiftKey && document.activeElement === z){ e.preventDefault(); a.focus(); }
        }
      });
    }
    player.querySelector("[data-back]").textContent = PS.L("আগের ধাপ", "Back");
    player.querySelector("[data-close]").setAttribute("aria-label", PS.L("বন্ধ করুন", "Close"));
    gi = i; at = 0; opener = btn;
    player.classList.add("open"); document.body.classList.add("menu-open");
    frame();
  }
  wrapG.addEventListener("click", function(e){
    var pl = e.target.closest("[data-play]"); if(pl){ openPlayer(Number(pl.dataset.play), pl); return; }
    var b = e.target.closest("[data-g]"); if(!b) return;
    var g = G[Number(b.dataset.g)];
    PS.listen(PS.L(g.t[0], g.t[1]) + ". " + g.s.map(function(x){ return PS.L(x[0], x[1]); }).join(" "), "/audio/guide-" + b.dataset.g + ".mp3", b);
  });
  document.addEventListener("langchange", paint);
  paint();
});
