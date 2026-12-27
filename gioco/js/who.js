/* Sblocco: questo file NON fa parte di "oggi giochiamo".
   Un telefono con il service worker vecchio (fino alla v35) apre /gioco/ e riceve la shell dell'app principale,
   che da qui chiede ./js/who.js. Rispondiamo con questo script: attiva il service worker nuovo (che lascia
   passare gioco/ alla rete) e ricarica, così compare la pagina giusta. Con la v36 in poi non viene più caricato. */
(function(){
  if(!('serviceWorker' in navigator))return;
  var sw=navigator.serviceWorker,done=false;
  function reload(){if(done)return;done=true;location.reload();}
  function skip(w){if(w)w.postMessage({type:'SKIP_WAITING'});}
  function watch(w){if(!w)return;w.addEventListener('statechange',function(){if(w.state==='installed')skip(w);});}
  sw.addEventListener('controllerchange',reload);
  sw.getRegistration().then(function(r){
    if(!r)return;
    if(r.waiting)skip(r.waiting);
    watch(r.installing);
    r.addEventListener('updatefound',function(){watch(r.installing);});
    if(r.update)r.update();
  });
})();
