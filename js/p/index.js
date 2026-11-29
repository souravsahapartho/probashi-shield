document.addEventListener("psready", function(){
  var m = {i1:"search",i2:"coin",i3:"doc",i4:"list",i5:"wallet",i6:"flag",i7:"book"};
  Object.keys(m).forEach(function(k){ document.getElementById(k).innerHTML = PS.icon(m[k]); });
});
