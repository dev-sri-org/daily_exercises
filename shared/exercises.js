// Exercises tab. Each day in plans/exercises.json has tiles (warm-up, main, cool-down);
// "id" is the YouTube video ID, and "moves" lists exercises with sets and reps.
(function(){
const { isIOS, isAndroid } = FamilyApp;

// Open videos in the YouTube app (which has the Cast button) instead of the browser.
// Android: an app link that falls back to the website if YouTube isn't installed.
function ytAppLink(id){
  const web = "https://www.youtube.com/watch?v="+id;
  if(isAndroid) return "intent://www.youtube.com/watch?v="+id+"#Intent;scheme=https;package=com.google.android.youtube;S.browser_fallback_url="+encodeURIComponent(web)+";end";
  return web;
}
// iPhone/iPad: try the YouTube app; if it doesn't open, fall back to the website
document.addEventListener("click", e=>{
  const a = e.target.closest("a[data-yt]");
  if(!a || !isIOS) return;
  e.preventDefault();
  const id = a.dataset.yt;
  const fallback = setTimeout(()=>{ location.href = "https://www.youtube.com/watch?v="+id; }, 2500);
  document.addEventListener("visibilitychange", ()=>clearTimeout(fallback), { once:true });
  location.href = "youtube://www.youtube.com/watch?v="+id;
});

// The player needs our origin to report play/pause, but a file opened from disk has none
const ytOrigin = location.protocol.startsWith("http") ? "&origin="+encodeURIComponent(location.origin) : "";

const TEXT = {
  en: {
    cast: '<strong>To watch on the TV:</strong> tap "Watch on TV / YouTube", then tap the Cast icon at the top of the video.',
    watch: "Watch on TV / YouTube", mins: n => "About "+n+" minutes", howto: "How to ›"
  },
  te: {
    cast: '<strong>టీవీలో చూడాలంటే:</strong> "టీవీ / YouTube లో చూడండి" నొక్కి, వీడియో పైన ఉన్న Cast గుర్తును నొక్కండి. వీడియోలు ఇంగ్లీషులో ఉంటాయి.',
    watch: "టీవీ / YouTube లో చూడండి", mins: n => "సుమారు "+n+" నిమిషాలు", howto: "ఎలా చేయాలి ›"
  }
};

// A tile can have a video ("id"), a list of moves ("moves": [{name, dose, tip}]), or both.
// Each move gets a "How to" link that searches YouTube for its "q" (or its name).
// A move like { "group": "On the bench", "tip": "..." } is a heading that starts a new group; numbering carries on.
function moveList(moves){
  const t = FamilyApp.t, txt = TEXT[FamilyApp.lang()];
  let html = "", n = 0, open = false;
  moves.forEach(m=>{
    if(m.group){
      if(open) html += '</ol>';
      html += '<div class="move-group">'+t(m.group)+'</div>'+(m.tip ? '<div class="move-tip">'+t(m.tip)+'</div>' : '');
      open = false;
      return;
    }
    if(!open){ html += '<ol class="moves" start="'+(n+1)+'">'; open = true; }
    n++;
    const q = "https://www.youtube.com/results?search_query="+encodeURIComponent(m.q || t(m.name)+" how to");
    html += '<li><div class="move"><strong>'+t(m.name)+'</strong>'+(m.dose ? '<span class="dose">'+t(m.dose)+'</span>' : '')+'</div>'+
      (m.tip ? '<div class="move-tip">'+t(m.tip)+'</div>' : '')+
      '<a class="howto" href="'+q+'" target="_blank" rel="noopener">'+txt.howto+'</a></li>';
  });
  return html + (open ? '</ol>' : '');
}

// A tile can offer a choice instead, e.g. a workout at the gym or at home:
// "options": [{ label, title, mins, tip, moves }]. The phone remembers the last choice, so it opens on it next time.
const member = location.pathname.split("/").slice(-2, -1)[0];
const choiceKey = "choice-"+member;
const store = {
  get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } },
  set(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }
};
const optId = o => (o.label && typeof o.label==="object") ? o.label.en : o.label;

function tileText(x){
  const t = FamilyApp.t, txt = TEXT[FamilyApp.lang()];
  return '<h3 class="title">'+t(x.title)+'</h3>'+
    (x.mins ? '<div class="meta">'+txt.mins(x.mins)+'</div>' : '')+(x.tip ? '<div class="tip">'+t(x.tip)+'</div>' : '')+
    (x.moves ? moveList(x.moves) : '');
}

function optionsHtml(options){
  const t = FamilyApp.t, saved = store.get(choiceKey);
  const pick = Math.max(0, options.findIndex(o => optId(o)===saved));
  return '<div class="choice" role="group" style="--n:'+options.length+'">'+options.map((o,i)=>
      '<button type="button" data-choice="'+optId(o)+'" aria-pressed="'+(i===pick)+'">'+t(o.label)+'</button>').join("")+'</div>'+
    options.map((o,i)=> '<div class="pane" data-choice="'+optId(o)+'"'+(i===pick ? '' : ' hidden')+'>'+tileText(o)+'</div>').join("");
}

// Tapping Gym or Home switches every card on the page and is remembered for the other days
document.addEventListener("click", e=>{
  const b = e.target.closest(".choice button");
  if(!b) return;
  const id = b.dataset.choice;
  store.set(choiceKey, id);
  document.querySelectorAll("#content .card").forEach(card=>{
    if(!card.querySelector('.pane[data-choice="'+id+'"]')) return;
    card.querySelectorAll(".choice button").forEach(x => x.setAttribute("aria-pressed", x.dataset.choice===id));
    card.querySelectorAll(".pane").forEach(p => p.hidden = p.dataset.choice!==id);
  });
});

function renderDay(d){
  const t = FamilyApp.t, txt = TEXT[FamilyApp.lang()];
  const hasVideo = d.tiles.some(tile => tile.id);
  let html = '<div class="focus">'+FamilyApp.dayName(d.key, true)+": "+t(d.focus)+'</div>'+(d.note ? '<p class="focus-sub">'+t(d.note)+'</p>' : '')+
    (hasVideo ? '<p class="castnote">'+txt.cast+'</p>' : '')+'<div class="grid">';
  d.tiles.forEach(tile=>{
    html += '<article class="card">'+
      (tile.id ? '<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/'+tile.id+'?rel=0&playsinline=1&enablejsapi=1'+ytOrigin+'" title="'+t(tile.title)+'" allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>' : '')+
      '<div class="body"><div class="step">'+t(tile.step)+'</div>'+(tile.options ? optionsHtml(tile.options) : tileText(tile))+
      (tile.id ? '<div class="row"><a class="btn ghost" href="'+ytAppLink(tile.id)+'" data-yt="'+tile.id+'"'+(isAndroid?'':' target="_blank" rel="noopener"')+'>'+txt.watch+'</a></div>' : '')+
      '</div></article>';
  });
  return html + "</div>";
}

// Only one video plays at a time: when one starts, pause the others.
let players = [];
let ytReady = false;
window.onYouTubeIframeAPIReady = ()=>{ ytReady = true; hookPlayers(); };
function hookPlayers(){
  if(!ytReady) return;
  players = [...document.querySelectorAll("#content iframe")].map(f=> new YT.Player(f, { events:{
    onStateChange: e=>{
      if(e.data!==YT.PlayerState.PLAYING) return;
      players.forEach(p=>{ if(p!==e.target && p.pauseVideo) p.pauseVideo(); });
    }
  }}));
}

FamilyApp.addSection({
  id: "exercises",
  label: { en: "Exercises", te: "వ్యాయామాలు" },
  icon: "heart",
  themeColor: "#1f6f5c",
  plan: "plans/exercises.json",
  foot: {
    en: 'Videos are from YouTube creators and are not medical advice. If a video does not play here, use the "Watch on TV / YouTube" button.',
    te: 'వీడియోలు YouTube లోనివి, ఇవి వైద్య సలహా కాదు. వీడియో ఇక్కడ ప్లే కాకపోతే, "టీవీ / YouTube లో చూడండి" బటన్ వాడండి.'
  },
  renderDay,
  afterRender: hookPlayers
});

const api = document.createElement("script");
api.src = "https://www.youtube.com/iframe_api";
document.head.appendChild(api);
})();
