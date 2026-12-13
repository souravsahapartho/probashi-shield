(function(){
  var BASE = "/vendor/tesseract-7.0.0/", DATA = "/vendor/tessdata-fast-4.1.0";
  var SIMD = new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]);
  var lib = null, worker = null, workerLangs = "";

  function supported(){
    try{ return typeof WebAssembly === "object" && WebAssembly.validate(SIMD) && typeof Worker === "function"; }catch(e){ return false; }
  }

  function loadLib(){
    if(lib) return lib;
    lib = new Promise(function(ok, fail){
      var s = document.createElement("script");
      s.src = BASE + "tesseract.min.js"; s.async = true;
      s.onload = function(){ ok(window.Tesseract); };
      s.onerror = function(){ lib = null; fail(new Error("load")); };
      document.head.appendChild(s);
    });
    return lib;
  }

  function loadImage(src){
    return new Promise(function(ok, fail){
      var im = new Image();
      im.onload = function(){ ok(im); };
      im.onerror = function(){ fail(new Error("image")); };
      im.src = src;
    });
  }

  function canvas(w, h){
    var c = document.createElement("canvas"); c.width = w; c.height = h; return c;
  }

  function gray(im){
    var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
    var tw = w < 1200 ? 1600 : (w > 2400 ? 2000 : w), th = Math.round(h * tw / w);
    var c = canvas(tw, th), x = c.getContext("2d");
    x.imageSmoothingQuality = "high";
    x.drawImage(im, 0, 0, tw, th);
    var d = x.getImageData(0, 0, tw, th).data, g = new Float32Array(tw * th);
    for(var i = 0; i < g.length; i++) g[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
    return {g:g, w:tw, h:th};
  }

  function flatten(p){
    var w = p.w, h = p.h, g = p.g, r = Math.max(8, Math.floor(w / 30)), W = w + 1;
    var s = new Float64Array(W * (h + 1));
    for(var y = 0; y < h; y++){
      var row = 0;
      for(var x = 0; x < w; x++){ row += g[y * w + x]; s[(y + 1) * W + x + 1] = s[y * W + x + 1] + row; }
    }
    var out = new Float32Array(w * h);
    for(y = 0; y < h; y++){
      var y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      for(x = 0; x < w; x++){
        var x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
        var sum = s[y1 * W + x1] - s[y0 * W + x1] - s[y1 * W + x0] + s[y0 * W + x0];
        var bg = sum / ((y1 - y0) * (x1 - x0));
        out[y * w + x] = Math.min(255, g[y * w + x] / Math.max(bg, 1) * 235);
      }
    }
    p.g = out;
  }

  function hist(g){
    var h = new Float64Array(256);
    for(var i = 0; i < g.length; i++) h[Math.max(0, Math.min(255, Math.round(g[i])))]++;
    return h;
  }

  function stretch(p){
    var h = hist(p.g), n = p.g.length, acc = 0, lo = 0, hi = 255;
    for(var i = 0; i < 256; i++){ acc += h[i]; if(acc >= n * 0.01){ lo = i; break; } }
    acc = 0;
    for(i = 255; i >= 0; i--){ acc += h[i]; if(acc >= n * 0.01){ hi = i; break; } }
    if(hi - lo < 1) return;
    for(i = 0; i < n; i++) p.g[i] = Math.max(0, Math.min(255, (p.g[i] - lo) * 255 / (hi - lo)));
  }

  function otsu(p){
    var h = hist(p.g), n = p.g.length, sum = 0, i;
    for(i = 0; i < 256; i++) sum += i * h[i];
    var w0 = 0, m0 = 0, best = -1, t = 127;
    for(i = 0; i < 256; i++){
      w0 += h[i]; m0 += i * h[i];
      var w1 = n - w0;
      if(!w0 || !w1) continue;
      var b = Math.pow(sum * w0 / n - m0, 2) / (w0 * w1 / n);
      if(b > best){ best = b; t = i; }
    }
    var c = canvas(p.w, p.h), x = c.getContext("2d"), img = x.createImageData(p.w, p.h), d = img.data;
    for(i = 0; i < n; i++){
      var v = Math.round(p.g[i]) > t ? 255 : 0;
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  function rotated(src, deg, w, h){
    var rad = -deg * Math.PI / 180, cos = Math.abs(Math.cos(rad)), sin = Math.abs(Math.sin(rad));
    var ow = w || Math.ceil(src.width * cos + src.height * sin), oh = h || Math.ceil(src.width * sin + src.height * cos);
    var c = canvas(ow, oh), x = c.getContext("2d");
    x.fillStyle = "#fff"; x.fillRect(0, 0, ow, oh);
    x.translate(ow / 2, oh / 2); x.rotate(rad);
    x.drawImage(src, -src.width / 2, -src.height / 2);
    return c;
  }

  function skew(bw){
    var sw = 600, sh = Math.max(1, Math.round(bw.height * sw / bw.width));
    var small = canvas(sw, sh); small.getContext("2d").drawImage(bw, 0, 0, sw, sh);
    var best = 0, bestScore = -1;
    for(var a = -6; a <= 6.001; a += 0.5){
      var r = rotated(small, a, sw, sh), d = r.getContext("2d").getImageData(0, 0, sw, sh).data;
      var rows = new Float64Array(sh), mean = 0, v = 0;
      for(var y = 0; y < sh; y++){
        var c = 0;
        for(var x = 0; x < sw; x++) if(d[(y * sw + x) * 4] < 128) c++;
        rows[y] = c; mean += c;
      }
      mean /= sh;
      for(y = 0; y < sh; y++) v += (rows[y] - mean) * (rows[y] - mean);
      if(v > bestScore){ bestScore = v; best = a; }
    }
    return best;
  }

  function clean(im){
    var p = gray(im);
    flatten(p); stretch(p);
    var bw = otsu(p), a = skew(bw);
    return {canvas:a ? rotated(bw, a) : bw, angle:a};
  }

  function blob(c){
    return new Promise(function(ok){ c.toBlob(ok, "image/png"); });
  }

  function getWorker(T, langs, progress){
    if(worker && workerLangs === langs) return Promise.resolve(worker);
    var old = worker; worker = null;
    return Promise.resolve(old && old.terminate()).then(function(){
      return T.createWorker(langs.split("+"), 1, {
        workerPath:BASE + "worker.min.js",
        corePath:BASE + "tesseract-core-simd-lstm.js",
        langPath:DATA,
        gzip:true,
        workerBlobURL:false,
        logger:function(m){ if(progress && m.status) progress(m.status, m.progress || 0); }
      });
    }).then(function(w){ worker = w; workerLangs = langs; return w; });
  }

  window.PSOCR = {
    supported:supported,
    clean:clean,
    read:function(src, langs, progress){
      if(!supported()) return Promise.reject(new Error("unsupported"));
      var started = Date.now(), angle = 0;
      progress = progress || function(){};
      progress("prepare", 0);
      return Promise.all([loadLib(), loadImage(src)]).then(function(r){
        var T = r[0], c = clean(r[1]); angle = c.angle;
        return Promise.all([getWorker(T, langs, progress), blob(c.canvas)]);
      }).then(function(r){
        return r[0].setParameters({tessedit_pageseg_mode:"6", preserve_interword_spaces:"1"}).then(function(){ return r[0].recognize(r[1]); });
      }).then(function(res){
        var text = (res.data.text || "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
        return {text:text, confidence:Math.round(res.data.confidence || 0), angle:angle, ms:Date.now() - started};
      });
    }
  };
})();
