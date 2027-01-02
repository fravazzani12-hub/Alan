// mergeRemote: last-writer-wins su _updated, soft delete, audio locale mai sovrascritto, impostazioni condivise.
'use strict';
const assert=require('assert');
const {boot}=require('./stub');
(async()=>{
  const sent=[];
  const app=await boot({AlanSync:{init:()=>Promise.resolve({ok:true}),upsert:e=>{sent.push(['up',JSON.parse(JSON.stringify(e))]);return Promise.resolve(true);},remove:e=>{sent.push(['rm',e.id,e._updated]);return Promise.resolve(true);},status:()=>({family:'F'}),upsertSettings:s=>{sent.push(['set',JSON.parse(JSON.stringify(s))]);return Promise.resolve(true);},removeAudio:()=>Promise.resolve({}),setPresence(){}}});
  const {S}=app,mergeRemote=app.T('mergeRemote'),mergeRemoteSettings=app.T('mergeRemoteSettings'),byId=app.T('byId');
  const t0=Date.now()-3600e3;
  // nuovo evento remoto: entra così com'è
  mergeRemote([{id:'r1',k:'feed',t:t0,who:'Ilaria',ml:90,_updated:'2026-09-17T10:00:00.000Z'}]);
  const r1=byId('r1');assert.ok(r1);assert.strictEqual(r1.ml,90);assert.strictEqual(r1._deleted,undefined);
  // versione più vecchia: ignorata
  mergeRemote([{id:'r1',k:'feed',t:t0,who:'Ilaria',ml:50,_updated:'2026-09-17T09:59:59.999Z'}]);
  assert.strictEqual(byId('r1').ml,90);
  // stessa versione (eco del proprio upsert): ignorata
  mergeRemote([{id:'r1',k:'feed',t:t0,who:'Ilaria',ml:50,_updated:'2026-09-17T10:00:00.000Z'}]);
  assert.strictEqual(byId('r1').ml,90);
  // versione più nuova: applicata
  mergeRemote([{id:'r1',k:'feed',t:t0,who:'Ilaria',ml:110,_updated:'2026-09-17T10:00:01.000Z'}]);
  assert.strictEqual(byId('r1').ml,110);assert.strictEqual(byId('r1')._updated,'2026-09-17T10:00:01.000Z');
  // le voci dei tipi dismessi continuano ad arrivare e a restare salvate: non si buttano, non si mostrano
  mergeRemote([{id:'old1',k:'cry',t:t0,who:'Ilaria',label:'fame',_updated:'2026-09-17T10:00:00.000Z'}]);
  assert.ok(byId('old1'),'un vecchio pianto dall\'altro telefono resta nell\'archivio');
  app.els['#diary']._h='';app.T('renderDiary()');
  assert.ok(!/Pianto/.test(String(app.els['#diary']._h)),'ma non compare nel diario');
  // evento locale senza _updated (vecchia versione dell'app): il remoto vince
  S.events.push({id:'l1',k:'feed',t:t0,who:'Fabio',ml:90});
  mergeRemote([{id:'l1',k:'feed',t:t0,who:'Fabio',ml:100,_updated:'2026-09-17T10:00:00.000Z'}]);
  assert.strictEqual(byId('l1').ml,100);
  // soft delete: sparisce e la lista viene ridisegnata
  app.els['#diary']._h='';
  mergeRemote([{id:'r1',_deleted:true,_updated:'2026-09-17T10:00:02.000Z'}]);
  assert.strictEqual(byId('r1'),null);assert.ok(app.els['#diary']._h.length>0,'diario ridisegnato');
  // soft delete di una voce sconosciuta: nessun effetto, nessun errore
  const before=S.events.length;mergeRemote([{id:'nope',_deleted:true}]);assert.strictEqual(S.events.length,before);
  // cancellazione locale → removed() con _updated fresco (serve al pull incrementale dell'altro telefono)
  app.A.del('l1');const rm=sent.filter(x=>x[0]==='rm')[0];assert.ok(rm&&rm[1]==='l1');assert.ok(Date.now()-Date.parse(rm[2])<2000,'updated_at della cancellazione è adesso');
  assert.strictEqual(byId('l1'),null);
  // impostazioni: server vuoto → si spediscono le locali (una volta sola)
  mergeRemoteSettings(null);mergeRemoteSettings(null);
  assert.strictEqual(sent.filter(x=>x[0]==='set').length,1);assert.ok(S.settings._updated);
  // remoto più nuovo vince e aggiorna l'intestazione; più vecchio no
  const newer=new Date(Date.now()+5000).toISOString();
  mergeRemoteSettings({name:'Alan Jr',birth:'2026-08-01',_updated:newer});
  assert.strictEqual(S.settings.name,'Alan Jr');assert.strictEqual(S.settings.birth,'2026-08-01');assert.strictEqual(app.els['#hName'].textContent,'Alan Jr');
  mergeRemoteSettings({name:'Vecchio',birth:'2026-01-01',_updated:'2026-01-01T00:00:00.000Z'});
  assert.strictEqual(S.settings.name,'Alan Jr');
  // salvataggio locale → upsertSettings con _updated nuovo
  document.querySelector('#sName').value='Alan';document.querySelector('#sBirth').value='2026-08-20';app.A.saveSettings();
  const last=sent.filter(x=>x[0]==='set').pop();assert.strictEqual(last[1].name,'Alan');assert.ok(Date.parse(last[1]._updated)>Date.parse(newer)-10000);
  // primo accesso: le voci locali "Io" prendono il nome del profilo e vengono rispedite; un secondo cambio nome non le tocca
  S.events.push({id:'io1',k:'feed',t:t0,who:'Io',ml:90},{id:'io2',k:'other',t:t0+1,who:'',what:'ruttino'},{id:'r9',k:'feed',t:t0+2,who:'Fabio',ml:100});
  app.T("who='Io'");app.T("window.AlanSync.status=function(){return {family:'F',name:'Ilaria'};}");
  sent.length=0;app.T('syncWho()');
  assert.strictEqual(app.T('who'),'Ilaria');
  assert.strictEqual(byId('io1').who,'Ilaria');assert.strictEqual(byId('io2').who,'Ilaria');assert.strictEqual(byId('r9').who,'Fabio');
  assert.deepStrictEqual(sent.filter(x=>x[0]==='up').map(x=>x[1].id).sort(),['io1','io2']);
  assert.ok(/2 voci registrate senza accesso sono ora di Ilaria/.test(app.els['#toast'].textContent));
  S.events.push({id:'io3',k:'feed',t:t0+3,who:'Io',prep:120,ml:90});
  app.T("window.AlanSync.status=function(){return {family:'F',name:'Ilaria B'};}");sent.length=0;app.T('syncWho()');
  assert.strictEqual(byId('io3').who,'Io','senza transizione da Io nessuna rinomina');assert.strictEqual(sent.length,0);
  // intervallo pappe: scelto → norme e riquadri lo usano, viaggia nelle impostazioni; remoto null → torna per età
  app.A.setFeedH(4);assert.strictEqual(S.settings.feedH,4);assert.strictEqual(app.T('norms')(30).feedH,4);
  let sf=sent.filter(x=>x[0]==='set').pop();assert.strictEqual(sf[1].feedH,4);assert.ok(/ogni 4 h/.test(app.els['#toast'].textContent));
  mergeRemoteSettings({name:'Alan',birth:'2026-08-20',feedH:3.5,_updated:new Date(Date.now()+9000).toISOString()});assert.strictEqual(S.settings.feedH,3.5);assert.strictEqual(app.T('norms')(30).feedH,3.5);
  mergeRemoteSettings({name:'Alan',birth:'2026-08-20',feedH:null,_updated:new Date(Date.now()+10000).toISOString()});assert.strictEqual(S.settings.feedH,null);assert.strictEqual(app.T('norms')(30).feedH,3);
  mergeRemoteSettings({name:'Alan',birth:'2026-08-20',_updated:new Date(Date.now()+11000).toISOString()});assert.strictEqual(S.settings.feedH,null,'riga senza colonna: intervallo invariato');
  app.A.setFeedH(null);assert.strictEqual(S.settings.feedH,null);
  // tema: scuro/chiaro scrivono data-theme e localStorage, automatico li toglie
  app.A.setTheme('dark');assert.strictEqual(document.documentElement.getAttribute('data-theme'),'dark');assert.strictEqual(app.store['alan.theme'],'dark');
  app.A.setTheme('light');assert.strictEqual(document.documentElement.getAttribute('data-theme'),'light');
  app.A.setTheme('auto');assert.strictEqual(document.documentElement.getAttribute('data-theme'),null);assert.strictEqual(app.store['alan.theme'],undefined);
  app.A.setTheme('boh');assert.strictEqual(document.documentElement.getAttribute('data-theme'),null);
  // --- la libreria del sync arriva da internet con `async`: l'app non la aspetta per aprirsi (vedi index.html),
  //     e si collega quando è pronta. Finché sta arrivando la schermata lo dice, non grida che è mancata.
  const whenSyncLib=app.T('whenSyncLib');
  delete window.supabase;
  let esiti=[];
  whenSyncLib(ok=>esiti.push(ok));
  assert.deepStrictEqual(esiti,[false],'senza il tag nello <head> si decide subito');
  const sc=app.els['#sbjs']=app.T('document').createElement('script');
  sc._ev={};sc.addEventListener=(t,f)=>{(sc._ev[t]=sc._ev[t]||[]).push(f);};
  esiti=[];
  whenSyncLib(ok=>esiti.push(ok));
  assert.deepStrictEqual(esiti,[],'mentre arriva non si decide niente');
  app.T("window.AlanSync.status=function(){return {available:false,configured:true,lib:false};}");
  app.T('renderAccount()');
  assert.ok(/Sto caricando la libreria/.test(String(app.els['#account']._h)),'e la schermata lo dice: '+app.els['#account']._h);
  window.supabase={createClient(){return {};}};
  sc._ev.load.forEach(f=>f());
  assert.deepStrictEqual(esiti,[true],'arrivata: si collega');
  sc._ev.load.forEach(f=>f());
  assert.deepStrictEqual(esiti,[true],'un secondo evento non fa partire due volte');
  // non arrivata: si decide per il no, e la schermata offre di riprovare
  delete window.supabase;
  esiti=[];
  whenSyncLib(ok=>esiti.push(ok));
  sc._ev.error.slice(-1).forEach(f=>f());
  assert.deepStrictEqual(esiti,[false]);
  delete app.els['#sbjs'];
  // --- schermata Account: senza la libreria di sync c'è un modo per riprovare, non un vicolo cieco
  app.T("window.AlanSync.status=function(){return {available:false,configured:true,lib:false};}");
  app.T('renderAccount()');
  let acc=String(app.els['#account']._h);
  assert.ok(/non si è caricata/.test(acc)&&/A.loadSync\(this\)/.test(acc),'pulsante per ricaricare la libreria: '+acc);
  app.T("window.AlanSync.status=function(){return {available:false,configured:false,lib:false};}");
  app.T('renderAccount()');
  assert.ok(/Sync non configurato/.test(String(app.els['#account']._h)));
  app.T("window.AlanSync.status=function(){return {available:true,configured:true,lib:true,signedIn:false};}");
  app.T('renderAccount()');
  acc=String(app.els['#account']._h);
  assert.ok(/id="accEmail"/.test(acc)&&/id="accPass"/.test(acc)&&/A.login\(this\)/.test(acc),'il modulo di accesso c\'è');
  console.log('merge ok');
})().catch(e=>{console.error(e);process.exit(1);});
