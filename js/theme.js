(function(){
  try{
    var t = localStorage.getItem("ps_theme");
    if(t === "dark" || (!t && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches)) document.documentElement.classList.add("dark");
  }catch(e){}
})();
