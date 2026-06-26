/* In-Flight MD — app logic (vanilla JS, no dependencies, fully offline) */
(function(){
"use strict";

var byId = {};
COMPLAINTS.forEach(function(c){ byId[c.id] = c; });
var sorted = COMPLAINTS.slice().sort(function(a,b){ return (b.frequencyPercent||0)-(a.frequencyPercent||0); });

var hdr = document.getElementById("hdr");
var main = document.getElementById("main");
var tabsEl = document.getElementById("tabs");

function esc(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }

/* ---------- tabs ---------- */
var TABS = [
  {id:"home", icon:"🩺", label:"Protocols"},
  {id:"equipment", icon:"🧰", label:"Kit"},
  {id:"reference", icon:"📖", label:"Reference"},
  {id:"legal", icon:"⚖️", label:"Legal"}
];
function renderTabs(active){
  tabsEl.innerHTML = TABS.map(function(t){
    return '<button class="'+(t.id===active?"on":"")+'" onclick="location.hash=\'#/'+t.id+'\'">'+
      '<span class="ti">'+t.icon+'</span>'+t.label+'</button>';
  }).join("");
}

/* ---------- header ---------- */
function header(title, sub, opts){
  opts = opts || {};
  var h = '<h1>';
  if(opts.back){ h += '<span class="back" onclick="history.back()">‹</span>'; }
  h += esc(title)+'</h1>';
  if(sub){ h += '<div class="sub">'+sub+'</div>'; }
  if(opts.search){
    h += '<div class="search">🔍<input id="q" type="search" placeholder="Search symptom, condition, drug…" autocomplete="off" value="'+esc(opts.searchVal||"")+'"></div>';
  }
  hdr.innerHTML = h;
  if(opts.search){
    var q = document.getElementById("q");
    q.addEventListener("input", function(){ renderList(q.value); });
  }
}

/* ---------- severity badge ---------- */
function badge(sev){
  var label = sev==="red"?"Critical":sev==="yellow"?"Urgent":"Low risk";
  return '<span class="badge '+sev+'">'+label+'</span>';
}

/* ---------- home ---------- */
function searchFilter(term){
  if(!term || !term.trim()) return sorted;
  var t = term.trim().toLowerCase();
  return sorted.filter(function(c){
    if(c.title.toLowerCase().indexOf(t)>=0) return true;
    if(c.summary.toLowerCase().indexOf(t)>=0) return true;
    if(c.keywords.some(function(k){ return k.toLowerCase().indexOf(t)>=0 || t.indexOf(k.toLowerCase())>=0; })) return true;
    if(c.differentials.some(function(d){ return d.toLowerCase().indexOf(t)>=0; })) return true;
    return false;
  });
}
function renderList(term){
  var list = searchFilter(term);
  var el = document.getElementById("list");
  if(!el) return;
  el.innerHTML = list.length ? list.map(function(c){
    return '<div class="card" onclick="location.hash=\'#/c/'+c.id+'\'">'+
      '<div class="row"><div class="emoji">'+c.icon+'</div>'+
      '<div class="grow"><div class="title">'+esc(c.title)+'</div>'+
      '<div class="freq">'+esc(c.frequency)+'</div></div>'+
      badge(c.severity)+'<div class="chev">›</div></div></div>';
  }).join("") : '<div class="empty">No matches. Try "chest pain", "faint", "seizure"…</div>';
}
function viewHome(){
  header("In-Flight MD", offlineStatus(), {search:true});
  main.innerHTML =
    '<button class="cprbtn" onclick="location.hash=\'#/cpr\'">'+
      '<span class="icon">⛑️</span><span><div class="big">CARDIAC ARREST — CPR / AED</div>'+
      '<div class="small">One tap. No scrolling. Start compressions.</div></span></button>'+
    '<div id="list"></div>'+
    '<div class="disclaimer">For use by trained medical professionals as a memory aid during in-flight emergencies. '+
    'Not a substitute for clinical judgment or ground-based medical direction. Sources: NEJM, JAMA, AAFP reviews; FAA kit per 14 CFR 121 App. A. v'+APP_VERSION+'</div>';
  renderList("");
  renderTabs("home");
}

/* ---------- complaint detail ---------- */
function medHtml(m){
  return '<div class="med"><div class="mn">'+esc(m.name)+
    '<span class="kit '+(m.availableInKit?"in":"out")+'">'+(m.availableInKit?"IN KIT":"NOT IN KIT")+'</span></div>'+
    '<div class="md">'+esc(m.dose)+' — '+esc(m.route)+'</div>'+
    (m.notes?'<div class="mnotes">'+esc(m.notes)+'</div>':'')+'</div>';
}
function viewComplaint(id){
  var c = byId[id];
  if(!c){ location.hash = "#/home"; return; }
  header(c.icon+" "+c.title, badge(c.severity)+' &nbsp;<span style="color:var(--muted)">'+esc(c.frequency)+'</span>', {back:true});
  var h = "";
  h += '<div class="panel">'+esc(c.summary)+'</div>';
  h += '<div class="sect">⚡ Initial Assessment</div><div class="panel assess">'+esc(c.initialAssessment)+'</div>';
  h += '<div class="sect">📋 Management</div>';
  c.managementSteps.forEach(function(s,i){
    h += '<div class="step"><div class="n">'+(i+1)+'</div><div class="body">'+
      (s.condition?'<div class="cond">'+esc(s.condition)+'</div>':'')+
      esc(s.instruction)+
      (s.medications?s.medications.map(medHtml).join(""):"")+
      (s.notes?'<div class="notes">'+esc(s.notes)+'</div>':'')+
      '</div></div>';
  });
  h += '<div class="sect">❓ Key Questions</div><div class="panel"><ul class="clean">'+
    c.keyQuestions.map(function(q){return '<li>'+esc(q)+'</li>';}).join("")+'</ul></div>';
  h += '<div class="sect">🩺 Physical Exam</div><div class="panel"><ul class="clean">'+
    c.physicalExam.map(function(q){return '<li>'+esc(q)+'</li>';}).join("")+'</ul></div>';
  h += '<div class="sect">🔀 Differential Diagnosis</div><div class="panel"><ul class="clean">'+
    c.differentials.map(function(q){return '<li>'+esc(q)+'</li>';}).join("")+'</ul></div>';
  h += '<div class="sect">📡 Contact Ground Support</div>';
  c.groundSupportCriteria.forEach(function(g){
    h += '<div class="crit"><div class="dot '+g.urgency+'"></div><div>'+esc(g.criterion)+'</div></div>';
  });
  h += '<div class="sect">🛬 Diversion Criteria</div>';
  c.diversionCriteria.forEach(function(d){
    h += '<div class="crit"><div class="dot '+d.severity+'"></div><div>'+esc(d.criterion)+'</div></div>';
  });
  if(c.notes){ h += '<div class="sect">💡 Pearls</div><div class="panel note">'+esc(c.notes)+'</div>'; }
  if(c.relatedComplaintIds && c.relatedComplaintIds.length){
    h += '<div class="sect">🔗 Related</div><div>'+c.relatedComplaintIds.map(function(r){
      var rc = byId[r]; if(!rc) return "";
      return '<span class="pill" onclick="location.hash=\'#/c/'+r+'\'">'+rc.icon+' '+esc(rc.title)+'</span>';
    }).join("")+'</div>';
  }
  main.innerHTML = h;
  renderTabs("home");
  window.scrollTo(0,0);
}

/* ---------- CPR quick reference ---------- */
function viewCpr(){
  header("⛑️ "+CPR_QUICK.title, '<span style="color:var(--red);font-weight:700">Act now — details can wait</span>', {back:true});
  var h = "";
  CPR_QUICK.steps.forEach(function(s,i){
    h += '<div class="step"><div class="n" style="background:var(--red);color:#fff">'+(i+1)+'</div><div class="body" style="font-size:16.5px">'+esc(s)+'</div></div>';
  });
  h += '<div class="panel" style="margin-top:14px"><b>Full protocol:</b> <span class="pill" onclick="location.hash=\'#/c/cardiacArrest\'" style="margin-left:6px">💔 Cardiac Arrest</span></div>';
  main.innerHTML = h;
  renderTabs("home");
  window.scrollTo(0,0);
}

/* ---------- equipment ---------- */
function viewEquipment(){
  header("🧰 Emergency Medical Kit", "FAA-mandated contents (14 CFR 121, App. A) + common additions");
  var h = "";
  EQUIPMENT.forEach(function(cat){
    h += '<div class="sect">'+esc(cat.name)+'</div>';
    cat.items.forEach(function(it){
      h += '<div class="crit"><div class="dot '+(it.mandatedBy==="FAA"?"green":"yellow")+'"></div><div><b>'+esc(it.name)+'</b>'+
        '<span style="color:var(--muted);font-size:12.5px"> — '+(it.mandatedBy==="FAA"?"FAA-mandated":"airline discretion")+'</span>'+
        (it.notes?'<div class="note">'+esc(it.notes)+'</div>':'')+'</div></div>';
    });
  });
  h += '<div class="sect">AED</div><div class="panel note">'+esc(AED_INFO)+'</div>';
  h += '<div class="sect">Oxygen</div><div class="panel note">'+esc(OXYGEN_INFO)+'</div>';
  main.innerHTML = h;
  renderTabs("equipment");
  window.scrollTo(0,0);
}

/* ---------- reference ---------- */
function viewReference(){
  header("📖 Quick Reference", "Volunteer checklist · cabin physiology · sources");
  var h = '<div class="sect">✅ First-Response Checklist</div>';
  FIRST_RESPONSE.forEach(function(s,i){
    h += '<div class="step"><div class="n">'+(i+1)+'</div><div class="body">'+esc(s)+'</div></div>';
  });
  h += '<div class="sect">🛩 Cabin Physiology — Key Numbers</div><div class="panel"><table class="vt">'+
    CABIN_PHYSIOLOGY.map(function(r){ return '<tr><td>'+esc(r.k)+'</td><td>'+esc(r.v)+'</td></tr>'; }).join("")+
    '</table></div>';
  h += '<div class="sect">📚 Sources</div><div class="panel"><ul class="clean">'+
    SOURCES.map(function(s){ return '<li>'+esc(s)+'</li>'; }).join("")+'</ul></div>';
  h += '<div class="disclaimer">This app is a clinical memory aid for trained responders, built from peer-reviewed reviews of in-flight medical emergencies. It does not replace clinical judgment, ground-based medical direction, or local protocols. Drug doses are adult doses unless stated otherwise.</div>';
  main.innerHTML = h;
  renderTabs("reference");
  window.scrollTo(0,0);
}

/* ---------- legal ---------- */
function viewLegal(){
  header("⚖️ Legal Considerations", "Good Samaritan protections & responsibilities");
  var h = "";
  LEGAL.forEach(function(sec){
    h += '<div class="sect">'+esc(sec.title)+'</div><div class="panel"><p style="margin:0 0 8px">'+esc(sec.content)+'</p>'+
      '<ul class="clean">'+sec.keyPoints.map(function(k){ return '<li>'+esc(k)+'</li>'; }).join("")+'</ul></div>';
  });
  main.innerHTML = h;
  renderTabs("legal");
  window.scrollTo(0,0);
}

/* ---------- offline status ---------- */
var swReady = false;
function offlineStatus(){
  return swReady
    ? '<span class="offline-ok">✓ Saved for offline use — works in airplane mode</span>'
    : '<span class="offline-pending" id="offstat">Preparing offline copy…</span>';
}
function markReady(){
  swReady = true;
  var el = document.getElementById("offstat");
  if(el){ el.outerHTML = '<span class="offline-ok">✓ Saved for offline use — works in airplane mode</span>'; }
}

/* ---------- router ---------- */
function route(){
  var h = location.hash || "#/home";
  var parts = h.replace(/^#\//,"").split("/");
  switch(parts[0]){
    case "c": viewComplaint(parts[1]); break;
    case "cpr": viewCpr(); break;
    case "equipment": viewEquipment(); break;
    case "reference": viewReference(); break;
    case "legal": viewLegal(); break;
    default: viewHome();
  }
}
window.addEventListener("hashchange", route);
route();

/* ---------- service worker ---------- */
if("serviceWorker" in navigator){
  navigator.serviceWorker.register("sw.js").then(function(reg){
    if(reg.active){ markReady(); }
    reg.addEventListener("updatefound", function(){
      var nw = reg.installing;
      nw && nw.addEventListener("statechange", function(){
        if(nw.state==="activated"){ markReady(); }
      });
    });
    if(navigator.serviceWorker.controller){ markReady(); }
  }).catch(function(){ /* offline still works once cached */ });
}
})();
