document.addEventListener("psready", function(){
  var S = [
    ["The Daily Star: 252 new agencies, record 2,646, BMET complaint counts","https://www.thedailystar.net/news/overseas-manpower-recruitment-approval-252-agencies-raises-red-flags-4084581"],
    ["The Daily Star: average recruitment cost Tk 4.17 lakh (BBS)","https://images.thedailystar.net/node/2959876"],
    ["The Daily Star: Qatar fixed cost vs Tk 6.5 lakh case","https://www.thedailystar.net/node/1328224"],
    ["The Daily Star editorial: OKUP study, 75% no contract, 36% returned in 3 months","https://www.thedailystar.net/opinion/editorial/news/protect-migrant-workers-fraudulent-recruitment-3937181"],
    ["Daily Sun: Malaysia migration cost fixed at Tk 1.54 lakh","https://www.daily-sun.com/bangladesh/908814"],
    ["BSS: workers sent abroad in 2025","https://www.bssnews.net/news/340246/print"],
    ["Global Voices: Bangladeshi migrants and Cambodia (BMET data)","https://globalvoices.org/2026/09/22/technology-facilitated-trafficking-how-bangladeshi-migrants-become-victims-of-recruitment-in-cambodia/"],
    ["TBS: scams and cyber-scam compounds (BRAC Migration Programme)","https://www.tbsnews.net/bangladesh/migration/scams-smuggling-battlefields-how-flawed-vetting-sent-our-workers-harms-way"],
    ["Wego: how to check a BMET licence, BAIRA as a second check","https://blog.wego.com/bmet-verify-recruitment-agency/"],
    ["Dhaka Tribune: fixed costs by country, 2016","https://www.dhakatribune.com/bangladesh/399203/highest-costs-lowest-returns-bangladeshi"]
  ];
  document.getElementById("src").innerHTML = S.map(function(s){ return '<li><a href="' + s[1] + '" target="_blank" rel="noopener">' + s[0] + '</a></li>'; }).join("");
});
