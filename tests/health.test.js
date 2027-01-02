// Salute: curve OMS (LMS → percentile), grafico, misure, temperatura, medicine, visite (+ .ics, tappe), riepilogo della notte, rigurgito.
'use strict';
const assert=require('assert');
const {boot}=require('./stub');
const MIN=6e4,H=36e5;
(async()=>{
  const app=await boot({ext:['stats']});const {A,S,T,txt}=app;
  const pctOf=T('pctOf'),xOfZ=T('xOfZ'),lmsAt=T('lmsAt'),niceTicks=T('niceTicks'),growthChart=T('growthChart'),icsFor=T('icsFor'),milestonesDue=T('milestonesDue'),nextAppt=T('nextAppt'),describe=T('describe');
  S.settings.birth='2026-08-20';
  // --- OMS: valori noti delle tabelle (maschi): mediana a 0 giorni 3,35 kg, a 365 giorni 9,65 kg, lunghezza 49,9 → 75,7 cm
  assert.ok(Math.abs(lmsAt('wfa',0)[1]-3.3464)<1e-6);assert.ok(Math.abs(lmsAt('wfa',364)[1]-9.646)<0.05,'mediana 12 mesi');
  assert.strictEqual(pctOf('wfa',0,3.3464),50);assert.strictEqual(pctOf('lhfa',0,49.8842),50);
  assert.ok(pctOf('wfa',30,4.5)>=50&&pctOf('wfa',30,4.5)<=56,'4,5 kg a 1 mese ≈ 53°');
  assert.ok(pctOf('wfa',30,3.4)<=5,'3,4 kg a 1 mese è basso');assert.ok(pctOf('wfa',30,5.7)>=95,'5,7 kg a 1 mese è alto');
  assert.strictEqual(pctOf('wfa',0,0),null,'valore nullo');assert.ok(lmsAt('wfa',5000),'oltre la tabella: ultimo valore');
  // interpolazione fra campioni settimanali: monotona
  assert.ok(lmsAt('wfa',3)[1]>lmsAt('wfa',0)[1]&&lmsAt('wfa',3)[1]<lmsAt('wfa',7)[1]);
  // percentile → valore → percentile chiude il cerchio
  for(const p of [3,15,50,85,97]){const v=xOfZ('wfa',60,T('ZP')[p]);assert.strictEqual(pctOf('wfa',60,v),p);}
  assert.deepStrictEqual(niceTicks(2.7,6.2,4),[3,4,5,6]);
  assert.strictEqual(T('METRICS').w.fmt(4180),'4,18 kg');assert.strictEqual(T('METRICS').w.fmt(4183),'4,183 kg','grammi esatti visibili');
  // --- grafico: senza misure ha bande e mediana, con misure ha i punti e l'etichetta dell'ultimo
  let svg=growthChart('w');assert.ok(/class="band b1"/.test(svg)&&/class="mid"/.test(svg)&&/mesi/.test(svg));assert.ok(!/class="pt/.test(svg));
  // --- percorso misure: peso con stepper, lunghezza saltata, "ieri"
  A.flow('measure');assert.ok(/Peso\?/.test(txt('#screenInner')));
  A.hstep('w',100);A.hstep('w',-10);assert.strictEqual(app.T('flow').data.w,3590);
  // valore esatto scritto a mano: grammi interi, entro i limiti, decimale per la lunghezza; "quando" fino a una settimana fa
  assert.ok(/tocca per scrivere/.test(txt('#screenInner')));A.hexact('w');assert.ok(/Peso esatto in g/.test(txt('#screenInner')));
  A.hexactSet('w','4183');assert.strictEqual(app.T('flow').data.w,4183);A.hexactSet('w','12');assert.strictEqual(app.T('flow').data.w,4183,'fuori limite ignorato');A.hexactSet('w','abc');assert.strictEqual(app.T('flow').data.w,4183);
  A.hexact(null);assert.ok(/4,183 kg/.test(txt('#screenInner')));A.hstep('w',-100);A.hstep('w',7);assert.strictEqual(app.T('flow').data.w,4090);A.hexactSet('w','3590');
  assert.ok(/una settimana fa/.test(txt('#screenInner')));A.hdate(T('isoDay')(Date.now()-7*864e5));assert.strictEqual(app.T('flow').data.date,T('isoDay')(Date.now()-7*864e5));
  A.hdate(T('isoDay')(Date.now()-864e5));A.hkeep('w');
  A.hexact('l');A.hexactSet('l','52,5');assert.strictEqual(app.T('flow').data.l,52.5);A.hexact(null);assert.ok(/52,5 cm/.test(txt('#screenInner')));assert.ok(/Lunghezza\?/.test(txt('#screenInner')));A.hkeep('l');
  assert.ok(/Salvo peso 3,59 kg, lunghezza 52,5 cm/.test(txt('#screenInner')),txt('#screenInner'));assert.ok(/percentile OMS/.test(txt('#screenInner')));
  A.finish(1);
  let m=S.events.filter(e=>e.k==='measure');assert.strictEqual(m.length,1);assert.strictEqual(m[0].w,3590);assert.strictEqual(m[0].l,52.5);
  assert.strictEqual(T('dayKey')(m[0].t),T('dayKey')(Date.now()-864e5),'data = ieri');assert.ok(/percentile/.test(app.els['#toast'].textContent));
  S.events.push({id:'m0',k:'measure',t:Date.now()-8*864e5,who:'Fabio',w:3300,l:50});
  svg=growthChart('w');assert.strictEqual((svg.match(/class="pt/g)||[]).length,2);
  assert.ok(/>4,0</.test(svg)&&/>6,0</.test(svg)&&!/>0,0</.test(svg),'asse del peso in kg attorno ai valori OMS (2–8 kg), non a zero');
  // la mediana a 0 mesi (3,35 kg) sta sotto il punto di Alan a 0 giorni (3,30 kg)? no: 3,30 < 3,35, quindi il punto è più in basso (y maggiore)
  const midY=+svg.match(/class="mid" d="M[\d.]+ ([\d.]+)/)[1],ptY=+svg.match(/class="pt" cx="[\d.]+" cy="([\d.]+)"/)[1];assert.ok(ptY>midY&&ptY-midY<12,'punto 3,30 kg appena sotto la mediana 3,35: '+midY+' vs '+ptY);assert.ok(/class="pt last"/.test(svg)&&/3,59 kg/.test(svg)&&/class="me"/.test(svg));
  assert.ok(/\+290 g in 7 giorni \(290 g a settimana\)/.test(T('growthHero')('w')),T('growthHero')('w'));
  assert.strictEqual(Object.keys(T('METRICS')).join(),'w,l','solo peso e lunghezza');assert.strictEqual(T('window').WHO_BOYS.hcfa,undefined,'niente tabella cranio');
  // --- temperatura: chip, stepper, avviso sotto i 3 mesi solo da 38
  // la bandiera rossa dipende dall'età di oggi: per provare la regola (e non il calendario) nasce un mese fa
  const birth0=S.settings.birth;
  S.settings.birth=T('isoDay')(Date.now()-30*864e5);
  A.flow('temp');A.htemp(37.5);assert.ok(!/Febbre/.test(txt('#screenInner')));A.htemp(38.2);assert.ok(/Febbre: temperatura rettale/.test(txt('#screenInner')));
  A.finish(38.2);const tt=S.events.filter(e=>e.k==='temp');assert.strictEqual(tt.length,1);assert.strictEqual(tt[0].c,38.2);assert.strictEqual(app.els['#toast'].textContent,'Temperatura 38,2 °C');
  assert.deepStrictEqual(describe(tt[0],null),['Temperatura','<span class="detail">38,2 °C</span>']);
  // oltre i 3 mesi la bandiera rossa non compare più: è la regola, non un errore
  S.settings.birth=T('isoDay')(Date.now()-100*864e5);
  A.flow('temp');A.htemp(38.2);assert.ok(!/Febbre: temperatura rettale/.test(txt('#screenInner')),'sopra i 3 mesi niente bandiera');
  A.home();S.settings.birth=birth0;
  // --- medicine di ogni giorno: vitamina D e ferro con un tap, "altro" con nome; righe in Home
  assert.deepStrictEqual(T('DAILY').map(d=>[d[0],d[1],d[3]]),[['vitd','Vitamina D',null],['ferro','Ferro',10]],'vitamina D e ferro, il ferro alle 10');
  assert.strictEqual(app.T('everMed')('vitd'),false);assert.strictEqual(app.T('everMed')('ferro'),false);
  /* il ferro ha un'ora fissa: il promemoria c'è dal primo giorno, anche prima di averlo mai dato.
     La vitamina D non ha un'ora e compare dopo il primo uso, così chi non la dà non se la trova. */
  T('renderNext()');let nx0=String(app.els['#next']._h);
  assert.ok(/Ferro di oggi/.test(nx0)&&/A.quickMed\('ferro',this\)/.test(nx0),'il ferro c\'è da subito: '+nx0);
  assert.ok(!/Vitamina D/.test(nx0),'la vitamina D aspetta il primo uso');
  // prima delle 10 "alle 10", dopo "dalle 10": un fatto, non un allarme
  const at9=new Date();at9.setHours(9,0,0,0);const at11=new Date();at11.setHours(11,0,0,0);
  assert.ok(/alle 10/.test(T('coreNextRows')(at9.getTime()))&&!/dalle 10/.test(T('coreNextRows')(at9.getTime())));
  assert.ok(/dalle 10/.test(T('coreNextRows')(at11.getTime())));
  assert.ok(!/ritardo|dovete|allarme/i.test(T('coreNextRows')(at11.getTime())),'nessun allarme');
  T('renderHealth()');let hc=String(app.els['#health']._h);
  assert.ok(/<h3>Vitamina D, ferro e medicine<\/h3>/.test(hc),'una scheda sola: '+(hc.match(/<h3>[^<]*<\/h3>/g)||[]).join(' | '));
  assert.ok(/A.quickMed\('vitd',this\)">Vitamina D data adesso/.test(hc)&&/A.quickMed\('ferro',this\)">Ferro dato adesso/.test(hc),'un tap per ciascuna');
  assert.strictEqual((hc.match(/class="dots"/g)||[]).length,2,'sette pallini per ciascuna');
  A.flow('med');A.hmed('vitd');let meds=S.events.filter(e=>e.k==='med');assert.strictEqual(meds.length,1);assert.strictEqual(meds[0].name,'Vitamina D');
  T('renderNext()');assert.ok(/Prossime tappe/.test(app.els['#next']._h)&&/Vitamina D data oggi/.test(app.els['#next']._h),'riga della vitamina D data oggi');
  // ferro: con un tap, poi la riga dice "alle 10" finché non è dato
  A.quickMed('ferro');
  let fe=S.events.filter(e=>e.k==='med'&&e.what==='ferro');
  assert.strictEqual(fe.length,1);assert.strictEqual(fe[0].name,'Ferro');
  assert.strictEqual(app.els['#toast'].textContent,'Ferro segnato','il ferro è maschile');
  T('renderNext()');assert.ok(/Ferro dato oggi/.test(app.els['#next']._h),'dato oggi: '+app.els['#next']._h);
  T('renderHealth()');hc=String(app.els['#health']._h);
  assert.ok(/<b>Ferro dato oggi<\/b>/.test(hc)&&/<b>Vitamina D data oggi<\/b>/.test(hc),'in Salute il fatto, con l\'ora');
  // ieri: la riga torna da fare, con l'ora abituale
  fe[0].t=Date.now()-864e5;
  T('renderNext()');const nx=String(app.els['#next']._h);
  assert.ok(/Ferro di oggi/.test(nx)&&/alle 10/.test(nx)&&/A.quickMed\('ferro',this\)/.test(nx),'da fare, alle 10, con Segna: '+nx);
  assert.ok(!/dose|mg|gocce al giorno|dovete/i.test(nx),'nessun dosaggio e nessun consiglio');
  fe[0].t=Date.now();
  A.flow('med');A.hmed('altro');assert.ok(/Quale\?/.test(txt('#screenInner')));app.T('flow').data.name='Gocce';A.finish('altro');
  meds=S.events.filter(e=>e.k==='med'&&e.what==='altro');assert.strictEqual(meds[0].name,'Gocce');
  const nMed=S.events.filter(e=>e.k==='med').length;
  A.flow('med');A.hmed('altro');A.finish('altro');assert.strictEqual(S.events.filter(e=>e.k==='med').length,nMed,'senza nome non salva');
  // --- visite: percorso, prossima, .ics, fatta; il vaccino dei 3 mesi copre la tappa
  /* nascita a 61 giorni fa: la tappa dei 3 mesi cade esattamente fra 30 giorni, come la visita che segue.
     Con una nascita fissa il test avrebbe smesso di provare la regola appena Alan fosse cresciuto. */
  const birth1=S.settings.birth;S.settings.birth=T('isoDay')(Date.now()-61*864e5);
  A.flow('appt');A.hset('kind','vaccino');app.T('flow').step=1;T('renderFlow()');assert.ok(/Vaccino/.test(txt('#screenInner')));
  /* la visita è fra 30 giorni rispetto a oggi: una data fissa invecchierebbe e il test comincerebbe a mentire */
  const apptDay=T('isoDay')(Date.now()+30*864e5);
  app.T('flow').data.date=apptDay;app.T('flow').data.time='10:30';app.T('flow').data.place='ASL Nord';A.finish(1);
  const ap=S.events.filter(e=>e.k==='appt');assert.strictEqual(ap.length,1);assert.strictEqual(new Date(ap[0].t).getHours(),10);assert.strictEqual(ap[0].title,'Vaccino');assert.strictEqual(ap[0].done,false);
  assert.strictEqual(nextAppt().id,ap[0].id);
  const ics=icsFor(ap[0]);assert.ok(/BEGIN:VCALENDAR/.test(ics)&&new RegExp('DTSTART:'+apptDay.replace(/-/g,'')+'T').test(ics)&&/SUMMARY:Alan · Vaccino/.test(ics)&&/LOCATION:ASL Nord/.test(ics)&&/TRIGGER:-P1D/.test(ics));
  const due=milestonesDue();assert.ok(due.length>=1&&due.length<=4);assert.ok(!due.some(s=>s.kind==='vaccino'&&s.months===3),'tappa dei 3 mesi coperta dal vaccino programmato');
  assert.ok(due.some(s=>s.kind==='bilancio'),'bilancio suggerito');
  T('renderNext()');assert.ok(!/Vaccino/.test(app.els['#next']._h),'in Home solo se entro 14 giorni');
  A.apptDone(ap[0].id);assert.strictEqual(ap[0].done,true);assert.strictEqual(nextAppt(),null);
  S.settings.birth=birth1;
  T('renderDiary()');assert.ok(!/Visita/.test(txt('#diary')),'le visite non stanno nel diario');assert.ok(/Misure/.test(txt('#diary'))&&/Vitamina D/.test(txt('#diary')));
  // --- rigurgito: si registra da "Altro" e si conta in Pattern
  S.events.push({id:'f9',k:'feed',t:Date.now()-10*MIN,who:'Fabio',ml:100});
  A.flow('other');assert.ok(/Rigurgito/.test(txt('#screenInner')));A.finish('rigurgito');
  assert.strictEqual(S.events.filter(e=>e.k==='other'&&e.what==='rigurgito').length,1);
  T('renderStats()');assert.ok(/Rigurgiti: 1 in 7 giorni, 1 entro 30 min da una pappa/.test(txt('#stats')),txt('#stats').match(/Rigurgiti[^.]*|Pappa[^.]{0,120}/g));
  // --- pannello: si disegna con tutto dentro, nessun errore
  T('renderHealth()');const hh=txt('#health');assert.ok(/Crescita/.test(hh)&&/Vitamina D data/.test(hh)&&/38,2 °C/.test(hh)&&/Tappe in arrivo/.test(hh)&&/1 visita fatta/.test(hh));
  console.log('health ok');
})().catch(e=>{console.error(e);process.exit(1);});
