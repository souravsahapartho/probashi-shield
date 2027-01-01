document.addEventListener("psready", function(){
  var q = document.getElementById("eq"), list = document.getElementById("elist"), count = document.getElementById("ecount"),
    chips = document.getElementById("eregion"), allBtn = document.getElementById("eall"), D = null, region = "", showAll = false, names = {};
  var TYPE = {
    emb: ["দূতাবাস", "Embassy"], hc: ["হাইকমিশন", "High Commission"], dhc: ["ডেপুটি হাইকমিশন", "Deputy High Commission"],
    ahc: ["সহকারী হাইকমিশন", "Assistant High Commission"], cg: ["কনস্যুলেট জেনারেল", "Consulate General"],
    con: ["কনস্যুলেট", "Consulate"], pm: ["স্থায়ী মিশন", "Permanent Mission"], visa: ["ভিসা আবেদন কেন্দ্র", "Visa application centre"]
  };
  var REG = [["", "সব অঞ্চল", "All regions"], ["me", "মধ্যপ্রাচ্য", "Middle East"], ["asia", "এশিয়া", "Asia"], ["europe", "ইউরোপ", "Europe"],
    ["africa", "আফ্রিকা", "Africa"], ["americas", "আমেরিকা", "Americas"], ["oceania", "ওশেনিয়া", "Oceania"]];
  var ICON = {
    pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    tel: '<path d="M5 4h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 6.1 6.1l1.4-2.3L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5C10.5 20 4 13.5 3.5 5.6A1.5 1.5 0 0 1 5 4z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5 12 13l8.5-6.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    sos: '<path d="M12 3 2.5 20h19z"/><path d="M12 10v4.5M12 17.5v.01"/>',
    web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/>'
  };
  var dn = {}, FIX = {BH: "বাহরাইন", GR: "গ্রিস", JO: "জর্ডান", MM: "মিয়ানমার"};
  function of(n){ return n + (/[\u0985-\u0994\u09be-\u09cc]$/.test(n) ? "র" : "ের"); }
  function cname(iso, lang){
    var k = lang + iso;
    if(names[k]) return names[k];
    var v = iso;
    try{
      if(!dn[lang]) dn[lang] = new Intl.DisplayNames([lang === "bn" ? "bn" : "en"], {type: "region"});
      v = dn[lang].of(iso) || iso;
    }catch(e){
      if(lang === "bn") v = cname(iso, "en");
    }
    if(lang === "bn" && v === iso) v = cname(iso, "en");
    if(iso === "PS") v = lang === "bn" ? "ফিলিস্তিন" : "Palestine";
    if(iso === "VA") v = lang === "bn" ? "ভ্যাটিকান সিটি" : "Vatican City";
    if(iso === "TR" && lang === "en") v = "Türkiye";
    if(lang === "bn" && FIX[iso]) v = FIX[iso];
    if(iso === "MM" && lang === "en") v = "Myanmar";
    names[k] = v;
    return v;
  }
  function flag(iso){
    return String.fromCodePoint.apply(null, iso.split("").map(function(c){ return 127397 + c.charCodeAt(0); }));
  }
  function ico(k){ return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + ICON[k] + "</svg>"; }
  function tel(p){ return p.replace(/[^\d+]/g, ""); }
  function fold(s){ return (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function links(arr, kind){
    return arr.map(function(x){
      return kind === "tel" ? '<a href="tel:' + tel(x) + '" dir="ltr">' + PS.esc(x) + "</a>" : '<a href="mailto:' + PS.esc(x) + '">' + PS.esc(x) + "</a>";
    }).join('<span class="sep" aria-hidden="true">·</span>');
  }
  function line(k, html, label){
    return '<li><span class="ei" title="' + label + '">' + ico(k) + '<span class="sr">' + label + "</span></span><span>" + html + "</span></li>";
  }
  function day(s){
    try{ return new Date(s + "T00:00:00").toLocaleDateString(PS.lang === "bn" ? "bn-BD" : "en-GB", {day: "numeric", month: "long", year: "numeric"}); }catch(e){ return s; }
  }
  function src(m){
    if(m.src === "site"){
      var old = m.updated && m.updated < "2025-01-01";
      return '<span class="esrc ' + (old ? "warn" : "ok") + '">' + PS.L("মিশনের নিজস্ব ওয়েবসাইট থেকে নেওয়া", "From the mission's own website") +
        (m.updated ? PS.L(", পাতাটি শেষ হালনাগাদ " + day(m.updated), ", page last updated " + day(m.updated)) : "") +
        (old ? PS.L("। তথ্য পুরোনো হতে পারে, যাওয়ার আগে ফোন করে নিশ্চিত হোন", ". It may be out of date, call to confirm before you go") : "") + "</span>";
    }
    if(m.src === "mixed") return '<span class="esrc warn">' + PS.L("ফোন ও অফিসের সময় মিশনের ওয়েবসাইট থেকে, ঠিকানা পুরোনো তালিকা থেকে। যাওয়ার আগে ফোন করে নিশ্চিত হোন", "Phone and hours from the mission's website, address from an older list. Call to confirm before you go") + "</span>";
    if(m.src === "gov") return '<span class="esrc ok">' + PS.L("সরকারি ওয়েবসাইটে অফিসের নিজের পাতা থেকে, ১ জানুয়ারি ২০২৭ দেখা", "From the office's own page on an official government website, read 1 January 2027") + "</span>";
    if(m.src === "govphone") return '<span class="esrc warn">' + PS.L("ফোন ও ইমেইল সরকারি ওয়েবসাইট থেকে (১ জানুয়ারি ২০২৭), ঠিকানা সেখানে পাওয়া যায়নি। যাওয়ার আগে ফোন করে নিশ্চিত হোন", "Phone and email from an official government website (1 January 2027), the address was not shown there. Call to confirm before you go") + "</span>";
    if(m.src === "county") return '<span class="esrc ok">' + PS.L("মায়ামি-ডেড কাউন্টির সরকারি কনস্যুলেট তালিকা থেকে, ১ জানুয়ারি ২০২৭ দেখা", "From Miami-Dade County's official list of consulates, read 1 January 2027") + "</span>";
    if(m.src === "own") return '<span class="esrc ok">' + PS.L("অফিসের নিজস্ব ওয়েবসাইট থেকে, ১৫ ডিসেম্বর ২০২৬ দেখা", "From the office's own website, read 15 December 2026") + "</span>";
    if(m.src === "ownerd") return '<span class="esrc ok">' + PS.L("ফোন ও ইমেইল অফিসের ওয়েবসাইট থেকে, ঠিকানা সরকারের ইআরডি তালিকা থেকে", "Phone and email from the office's website, address from the government ERD list") + "</span>";
    if(m.src === "erd") return '<span class="esrc warn">' + PS.L("বাংলাদেশ সরকারের ইআরডি তালিকা (এপ্রিল ২০২৫)। যাওয়ার আগে ফোন করে নিশ্চিত হোন", "Government of Bangladesh ERD list (April 2025). Call to confirm before you go") + "</span>";
    if(m.src === "mofa") return '<span class="esrc ok">' + PS.L("পররাষ্ট্র মন্ত্রণালয়ের মিশন পাতা", "Ministry of Foreign Affairs mission page") + "</span>";
    if(m.src === "old") return '<span class="esrc warn">' + PS.L("পুরোনো তালিকা (প্রায় ২০১৮), যাওয়ার আগে ফোন করে নিশ্চিত হোন", "Older list (about 2018), call to confirm before you go") + "</span>";
    if(m.src === "labour") return '<span class="esrc">' + PS.L("শুধু শ্রম উইংয়ের তথ্য পাওয়া গেছে", "Only labour wing details were found") + "</span>";
    return '<span class="esrc">' + PS.L("যোগাযোগের তথ্য এখনো পাওয়া যায়নি", "Contact details not found yet") + "</span>";
  }
  function card(m){
    var t = TYPE[m.type], title = PS.lang === "bn" ? m.nameBn : m.name, rows = "";
    if(m.address) rows += line("pin", PS.esc(m.address), PS.L("ঠিকানা", "Address"));
    if(m.phones) rows += line("tel", links(m.phones, "tel"), PS.L("ফোন", "Phone"));
    if(m.emergency) rows += line("sos", '<b class="eurg">' + PS.L("জরুরি", "Emergency") + "</b> " + links([m.emergency], "tel"), PS.L("জরুরি নম্বর", "Emergency number"));
    if(m.emails) rows += line("mail", links(m.emails, "mail"), PS.L("ইমেইল", "Email"));
    if(m.hours) rows += line("clock", PS.esc(PS.lang === "bn" ? m.hoursBn : m.hours), PS.L("অফিসের সময়", "Office hours"));
    if(m.web) rows += line("web", '<a href="' + PS.esc(m.web) + '" target="_blank" rel="noopener noreferrer">' + PS.esc(m.web.replace(/^https?:\/\//, "")) + '<span class="sr">' + PS.L(" (নতুন ট্যাবে খুলবে)", " (opens in a new tab)") + "</span></a>", PS.L("ওয়েবসাইট", "Website"));
    if(!rows && m.bd) rows = '<li class="enone">' + PS.L("এই অফিসের ঠিকানা ও ফোন আমরা এখনো যাচাই করতে পারিনি। প্রবাসবন্ধু কল সেন্টারে ফোন করে জেনে নিন।", "We could not verify this office's address and phone yet. Call the Probashi Bondhu call centre to find out.") + "</li>";
    if(!rows) rows = '<li class="enone">' + PS.L("এই মিশনের ঠিকানা ও ফোন আমরা এখনো যাচাই করতে পারিনি। পররাষ্ট্র মন্ত্রণালয়ের ওয়েবসাইটে দেখুন বা প্রবাসবন্ধু কল সেন্টারে ফোন করুন।", "We could not verify this mission's address and phone yet. Check the Ministry of Foreign Affairs website or call the Probashi Bondhu call centre.") + "</li>";
    var lab = "";
    if(m.labour){
      var lr = "";
      if(m.labour.phones.length) lr += line("tel", links(m.labour.phones, "tel"), PS.L("ফোন", "Phone"));
      if(m.labour.emails.length) lr += line("mail", links(m.labour.emails, "mail"), PS.L("ইমেইল", "Email"));
      lab = '<div class="elab"><b>' + PS.L("শ্রম উইং (প্রবাসী কর্মীদের সহায়তা)", "Labour wing (help for migrant workers)") + '</b><ul class="elines">' + lr + "</ul></div>";
    }
    return '<article class="card emb" data-id="' + m.id + '"><div class="etop"><span class="etype">' + (PS.lang === "bn" ? t[0] : t[1]) + "</span>" +
      '<span class="ecity">' + PS.esc(PS.lang === "bn" ? m.cityBn : m.city) + "</span></div>" +
      "<h3>" + PS.esc(title) + "</h3>" + (PS.lang === "bn" ? '<p class="een" lang="en">' + PS.esc(m.name) + "</p>" : "") +
      '<ul class="elines">' + rows + "</ul>" + lab +
      '<div class="efoot">' + src(m) + ((m.address || m.phones || m.emails || m.labour) ? '<button type="button" class="btn sm soft js-copy" data-id="' + m.id + '">' + PS.L("কপি করুন", "Copy") + "</button>" : "") + "</div></article>";
  }
  function text(m){
    var out = [m.name];
    if(m.address) out.push(m.address);
    if(m.phones) out.push("Phone: " + m.phones.join(", "));
    if(m.emergency) out.push("Emergency: " + m.emergency);
    if(m.emails) out.push("Email: " + m.emails.join(", "));
    if(m.hours) out.push("Hours: " + m.hours);
    if(m.web) out.push(m.web);
    if(m.labour){
      if(m.labour.phones.length) out.push("Labour wing phone: " + m.labour.phones.join(", "));
      if(m.labour.emails.length) out.push("Labour wing email: " + m.labour.emails.join(", "));
    }
    return out.join("\n");
  }
  function copy(s){
    if(navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(s);
    return new Promise(function(ok, no){
      var t = document.createElement("textarea");
      t.value = s; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.top = "-1000px"; t.style.fontSize = "16px";
      document.body.appendChild(t); t.select(); t.setSelectionRange(0, s.length);
      try{ document.execCommand("copy") ? ok() : no(); }catch(e){ no(e); }
      document.body.removeChild(t);
    });
  }
  function chipsPaint(){
    chips.innerHTML = REG.map(function(r){
      return '<button type="button" class="chip" data-r="' + r[0] + '" aria-pressed="' + (region === r[0]) + '">' + PS.L(r[1], r[2]) + "</button>";
    }).join("");
  }
  function by(){
    var m = {};
    D.missions.forEach(function(x){ (m[x.iso] = m[x.iso] || []).push(x); byId[x.id] = x; });
    (D.inbd || []).forEach(function(x){ x.bd = 1; (bd[x.iso] = bd[x.iso] || []).push(x); byId[x.id] = x; });
    return m;
  }
  var groups = null, bd = {}, byId = {};
  function hay(iso){
    var s = [iso, cname(iso, "bn"), cname(iso, "en")];
    (groups[iso] || []).concat(bd[iso] || []).forEach(function(m){ s.push(m.city, m.cityBn, m.name, m.nameBn); });
    return fold(s.join(" "));
  }
  function has(h, terms){ return terms.every(function(t){ return h.indexOf(t) > -1; }); }
  function pick(iso, terms){
    var ms = groups[iso] || [];
    if(!terms.length || has(fold([iso, cname(iso, "bn"), cname(iso, "en")].join(" ")), terms)) return ms;
    var hit = ms.filter(function(m){ return has(fold([cname(iso, "bn"), cname(iso, "en"), m.city, m.cityBn, m.name, m.nameBn].join(" ")), terms); });
    return hit.length ? hit : ms;
  }
  var hays = {};
  function paint(){
    if(!D) return;
    var s = fold(q.value.trim()), terms = s.split(/\s+/).filter(Boolean);
    var isos = D.countries.filter(function(iso){
      if(region && D.regions[iso] !== region) return false;
      if(!terms.length && !showAll && !groups[iso]) return false;
      var h = hays[iso] || (hays[iso] = hay(iso));
      return has(h, terms);
    }).sort(function(a, b){ return cname(a, PS.lang).localeCompare(cname(b, PS.lang), PS.lang === "bn" ? "bn" : "en"); });
    var nm = 0;
    var shown = {};
    var no = 0;
    isos.forEach(function(iso){ shown[iso] = pick(iso, terms); nm += shown[iso].length; no += (bd[iso] || []).length; });
    count.textContent = isos.length ? PS.L(PS.n(isos.length) + "টি দেশ, " + PS.n(nm) + "টি মিশন" + (no ? ", বাংলাদেশে " + PS.n(no) + "টি বিদেশি অফিস" : ""), isos.length + (isos.length === 1 ? " country, " : " countries, ") + nm + (nm === 1 ? " mission" : " missions") + (no ? ", " + no + (no === 1 ? " office" : " offices") + " in Bangladesh" : "")) : PS.L("কিছু মেলেনি", "Nothing matched");
    if(!isos.length){
      list.innerHTML = '<div class="eempty"><p><b>' + PS.L("এই নামে কোনো দেশ বা শহর পাওয়া যায়নি।", "No country or city matched.") + "</b></p><p class=\"muted\">" +
        PS.L("বানান একটু বদলে দেখুন, অথবা ইংরেজিতে দেশের নাম লিখুন। যেমন: সৌদি, Malaysia, Dubai।", "Try another spelling, or type the country in Bangla. For example: Saudi, মালয়েশিয়া, Dubai.") +
        '</p><button type="button" class="btn alt sm" id="eclear">' + PS.L("সার্চ মুছুন", "Clear search") + "</button></div>";
      document.getElementById("eclear").onclick = function(){ q.value = ""; region = ""; chipsPaint(); paint(); q.focus(); };
      return;
    }
    list.innerHTML = isos.map(function(iso){
      var ms = shown[iso], body;
      if(ms.length){
        body = '<div class="egrid">' + ms.map(card).join("") + "</div>";
      }else{
        body = '<p class="enomission">' + PS.L("এই দেশে বাংলাদেশের কোনো দূতাবাস বা মিশন নেই। পাশের দেশের বাংলাদেশ মিশন এই দেশের দায়িত্বে থাকতে পারে। প্রবাসবন্ধু কল সেন্টারে ফোন করে জেনে নিন।", "Bangladesh has no embassy or mission in this country. A Bangladesh mission in a nearby country may cover it. Call the Probashi Bondhu call centre to find out.") + "</p>";
      }
      return '<section class="ec' + (ms.length ? "" : " none") + '" id="c-' + iso + '"><h2><span class="eflag" aria-hidden="true">' + flag(iso) + "</span><span>" + PS.esc(cname(iso, PS.lang)) + "</span>" +
        (PS.lang === "bn" ? '<small lang="en">' + PS.esc(cname(iso, "en")) + "</small>" : "") +
        '<span class="ecount">' + (ms.length ? PS.L(PS.n(ms.length) + "টি মিশন", ms.length + (ms.length === 1 ? " mission" : " missions")) : PS.L("মিশন নেই", "No mission")) + "</span>" + (D.pages && D.pages[iso] ? '<a class="emore" href="/embassy/' + D.pages[iso] + '">' + PS.L("পুরো পাতা", "Full page") + "</a>" : "") + "</h2>" + body + home(iso, ms.length) + "</section>";
    }).join("");
  }
  function home(iso, any){
    var os = bd[iso] || [], c = cname(iso, PS.lang), f = D.inbdFrom && D.inbdFrom[iso], h, b;
    if(!os.length && !f && !any) return "";
    h = '<h3 class="ebdh">' + PS.L("বাংলাদেশে " + of(c) + " দূতাবাস ও অফিস", "Offices of " + c + " in Bangladesh") + "</h3>";
    if(os.length) b = '<div class="egrid">' + os.map(card).join("") + "</div>";
    else if(f) b = '<p class="enomission">' + PS.L("বাংলাদেশে এই দেশের কোনো দূতাবাস নেই। প্রকাশ্য তালিকা অনুযায়ী " + of(f.cityBn) + " দূতাবাস বাংলাদেশের দায়িত্বে, তবে আমরা নিশ্চিত হতে পারিনি।", "This country has no embassy in Bangladesh. A public list says its embassy in " + f.city + " covers Bangladesh, but we could not confirm it.") + "</p>";
    else b = '<p class="enomission">' + PS.L("বাংলাদেশে এই দেশের কোনো দূতাবাস বা অফিসের তথ্য আমরা খুঁজে পাইনি।", "We found no embassy or office of this country in Bangladesh.") + "</p>";
    return '<div class="ebd">' + h + b + "</div>";
  }
  function allPaint(){
    allBtn.setAttribute("aria-pressed", String(showAll));
    allBtn.textContent = PS.L("মিশন নেই এমন দেশও দেখান", "Also show countries with no mission");
  }
  var timer;
  q.addEventListener("input", function(){ clearTimeout(timer); timer = setTimeout(paint, 120); });
  q.addEventListener("keydown", function(e){ if(e.key === "Enter"){ e.preventDefault(); q.blur(); } });
  chips.addEventListener("click", function(e){
    var b = e.target.closest(".chip"); if(!b) return;
    region = b.getAttribute("data-r"); chipsPaint(); paint();
  });
  allBtn.addEventListener("click", function(){ showAll = !showAll; allPaint(); paint(); });
  list.addEventListener("click", function(e){
    var b = e.target.closest(".js-copy"); if(!b) return;
    var m = byId[+b.getAttribute("data-id")];
    copy(text(m)).then(function(){
      b.textContent = PS.L("কপি হয়েছে", "Copied"); b.classList.add("done");
    }, function(){
      b.textContent = PS.L("কপি হয়নি", "Could not copy");
    }).then(function(){
      setTimeout(function(){ b.textContent = PS.L("কপি করুন", "Copy"); b.classList.remove("done"); }, 2000);
    });
  });
  document.addEventListener("langchange", function(){ chipsPaint(); allPaint(); paint(); });
  var pq = new URLSearchParams(location.search).get("q");
  if(pq) q.value = pq.slice(0, 60);
  chipsPaint(); allPaint();
  if(!list.children.length) list.innerHTML = '<p class="muted">' + PS.L("তালিকা লোড হচ্ছে…", "Loading the list…") + "</p>";
  fetch("/data/embassies.json").then(function(r){ if(!r.ok) throw new Error(r.status); return r.json(); }).then(function(d){
    D = d; groups = by(); paint();
  }).catch(function(){
    if(list.querySelector(".card.emb")){ count.textContent = ""; return; }
    list.innerHTML = '<div class="notice bad">' + PS.L("তালিকাটি লোড করা যায়নি। ইন্টারনেট সংযোগ দেখে পাতাটি আবার খুলুন।", "The list could not load. Check your connection and open the page again.") + "</div>";
    count.textContent = "";
  });
});
