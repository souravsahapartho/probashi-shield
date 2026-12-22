document.addEventListener("psready", function(){
  var box = document.getElementById("cdata");
  if(!box) return;
  var D = JSON.parse(box.textContent);
  var name = function(){ return PS.lang === "bn" ? D.bn : D.en; };

  function line(k, v){ return v ? k + ":" + String(v).replace(/[,;\\]/g, function(c){ return "\\" + c; }).replace(/\n/g, " ") + "\r\n" : ""; }
  function card(n, tels, mail, adr, url){
    var out = "BEGIN:VCARD\r\nVERSION:3.0\r\n" + line("FN", n) + line("ORG", n);
    tels.forEach(function(t, i){ out += "TEL;TYPE=" + (i ? "voice" : "work") + ":" + t + "\r\n"; });
    if(mail) out += line("EMAIL", mail);
    if(adr) out += "ADR;TYPE=work:;;" + String(adr).replace(/[,;]/g, " ") + ";;;;\r\n";
    if(url) out += line("URL", url);
    return out + "END:VCARD\r\n";
  }
  document.getElementById("cSave").onclick = function(){
    var text = D.missions.map(function(m){
      var tels = (m.emergency ? [m.emergency] : []).concat(m.phones);
      return tels.length ? card(m.name, tels, m.emails[0], m.address, m.web) : "";
    }).join("") + card("Probashi Bondhu call centre", [D.hotline.local, D.hotline.abroad], "", "", "");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/vcard" }));
    a.download = "bangladesh-embassy-" + D.slug + ".vcf";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 4000);
    PS.toast && PS.toast(PS.L("ফাইলটি খুললে নম্বরগুলো ফোনের কন্টাক্টে যোগ হবে।", "Open the file to add the numbers to your contacts."));
  };

  document.getElementById("cShare").onclick = function(){
    var m = D.missions.find(function(x){ return x.emergency || x.phones.length; });
    var msg = PS.L(name() + "তে বাংলাদেশ দূতাবাসের নম্বর", "Bangladesh embassy numbers in " + name()) +
      (m ? ": " + (m.emergency || m.phones[0]) : "") + ". " + PS.L("প্রবাসবন্ধু", "Probashi Bondhu") + " " + D.hotline.abroad;
    var url = location.origin + location.pathname;
    if(navigator.share){ navigator.share({ title: document.title, text: msg, url: url }).catch(function(){}); return; }
    var w = "https://wa.me/?text=" + encodeURIComponent(msg + " " + url);
    if(navigator.clipboard) navigator.clipboard.writeText(msg + " " + url).catch(function(){});
    window.open(w, "_blank", "noopener");
  };

  document.getElementById("cPrint").onclick = function(){
    var area = document.getElementById("printArea") || document.body.appendChild(Object.assign(document.createElement("div"), { id: "printArea" }));
    area.innerHTML = '<div class="pcard"><h2>' + PS.esc(PS.L(name() + "তে বিপদে পড়লে", "If you are in trouble in " + name())) + "</h2>" +
      D.missions.map(function(m){
        var t = (m.emergency ? [m.emergency] : []).concat(m.phones);
        return t.length ? "<p><b>" + PS.esc(PS.lang === "bn" ? m.nameBn : m.name) + "</b><br>" + PS.esc(t.join(", ")) + "</p>" : "";
      }).join("") +
      "<p><b>" + PS.esc(PS.L("প্রবাসবন্ধু কল সেন্টার", "Probashi Bondhu call centre")) + "</b><br>" + PS.esc(D.hotline.local + " / " + D.hotline.abroad) + "</p>" +
      '<p class="small">' + PS.esc(PS.L("দূতাবাসের সাহায্যে টাকা লাগে না। probashi-shield-bd.vercel.app", "Embassy help is free. probashi-shield-bd.vercel.app")) + "</p></div>";
    document.body.classList.add("printing");
    window.print();
    setTimeout(function(){ document.body.classList.remove("printing"); }, 500);
  };
});
