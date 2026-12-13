(function(){
  var BN = "০১২৩৪৫৬৭৮৯", LOW = 40, HIGH = 70, M = null, ready = null;
  var PATTERN = {id:"pattern", bn:"লেখার ধরন আমাদের সংগ্রহে থাকা প্রতারণার বিজ্ঞাপনের সাথে মেলে", en:"The wording looks like the scam offers in our collection"};

  function norm(t){
    return t.normalize("NFC").toLowerCase()
      .replace(/[০-৯]/g, function(c){ return String(BN.indexOf(c)); })
      .replace(/[0-9]+/g, "0")
      .replace(/[^a-z0-9ঀ-৿]+/g, " ")
      .trim();
  }

  function fnv(s){
    var h = 2166136261;
    for (var ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
    return h;
  }

  function vector(text){
    var keys = {}, n = 0, words = norm(text).split(" ");
    words.forEach(function(w){
      if (!w) return;
      w = " " + w + " ";
      M.ngrams.forEach(function(k){
        for (var i = 0; i + k <= w.length; i++) {
          var h = fnv(w.slice(i, i + k)) % M.dim;
          if (!keys[h]) { keys[h] = 1; n++; }
        }
      });
    });
    return {keys:Object.keys(keys), v:n ? 1 / Math.sqrt(n) : 0};
  }

  function hits(text){
    return M.rules.filter(function(r){ return r.re.some(function(p){ return p.test(text); }); });
  }

  function init(rules, model){
    M = {dim:model.dim, ngrams:model.ngrams, bias:model.bias, w:model.weights, rw:model.rules,
      rules:rules.rules.map(function(r){ return Object.assign({}, r, {re:r.patterns.map(function(p){ return new RegExp(p, "i"); })}); })};
  }

  function check(text, top){
    top = top || 3;
    text = String(text || "").trim().slice(0, 4000);
    if (!text) return {score:0, level:"low", reasons:[], good:[]};
    var vec = vector(text), found = hits(text), z = M.bias;
    vec.keys.forEach(function(k){ z += (M.w[k] || 0) * vec.v; });
    found.forEach(function(r){ z += M.rw[r.id] || 0; });
    var score = Math.round(100 / (1 + Math.exp(-z)));
    var level = score >= HIGH ? "high" : (score >= LOW ? "medium" : "low");
    function pick(r){ return {id:r.id, bn:r.bn, en:r.en}; }
    var bad = found.filter(function(r){ return (M.rw[r.id] || 0) > 0; }).sort(function(a, b){ return b.weight - a.weight; });
    var good = found.filter(function(r){ return (M.rw[r.id] || 0) < 0; }).sort(function(a, b){ return a.weight - b.weight; });
    var reasons = level === "low" ? [] : bad.slice(0, top).map(pick);
    if (level !== "low" && !reasons.length) reasons = [PATTERN];
    return {score:score, level:level, reasons:reasons, good:good.slice(0, top).map(pick)};
  }

  function load(){
    if (!ready) ready = Promise.all(["/data/risk-rules.json", "/data/risk-model.json"].map(function(u){
      return fetch(u).then(function(r){ if (!r.ok) throw new Error(u); return r.json(); });
    })).then(function(d){ init(d[0], d[1]); }).catch(function(e){ ready = null; throw e; });
    return ready;
  }

  var api = {init:init, load:load, check:check, norm:norm, fnv:fnv};
  window.PSRisk = api;
})();
