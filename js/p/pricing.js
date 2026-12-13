document.addEventListener("psready", function(){
  document.querySelectorAll("[data-icon]").forEach(function(el){ el.innerHTML = PS.icon(el.dataset.icon); });
});
