'use strict';
/* Meu Mestre Musical v2 — detector estável (YIN + mediana + confirmação), sem apagar o existente.
   Compatível: localStorage 'mmm_songs' e 'mmm_voice_sequence' preservados. */
const app=document.querySelector('#app'),nav=document.querySelector('#nav');
const N=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const SOL=['Dó','Dó♯','Ré','Ré♯','Mi','Fá','Fá♯','Sol','Sol♯','Lá','Lá♯','Si'];
const FLATMAP={Db:'C#',Eb:'D#',Gb:'F#',Ab:'G#',Bb:'A#',Cb:'B',Fb:'E'};
function idx(n){let x=N.indexOf(n);if(x<0)x=N.indexOf(FLATMAP[n]||n);return Math.max(0,x)}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function transposeText(t,d){let dd=((d%12)+12)%12;return t.replace(/\[([A-G](?:#|b)?(?:m7|maj7|m|maj|min|dim|aug|sus2|sus4|sus|add9|6|7|9)?(?:\d+)?(?:\/[A-G](?:#|b)?)?)\]/g,(_,ch)=>'['+ch.replace(/^([A-G](?:#|b)?)/,r=>N[(idx(r)+dd)%12]).replace(/\/([A-G](?:#|b)?)/,(_,b)=>'/'+N[(idx(b)+dd)%12])+']')}
function toMidi(name){let m=String(name).match(/^([A-G](?:#|b)?)(-?\d+)$/);if(!m)return null;return (parseInt(m[2],10)+1)*12+idx(m[1])}
function midiToName(m){return N[((m%12)+12)%12]+(Math.floor(m/12)-1)}
function playToneHz(freq,dur,when,ctx,dest,type){try{let o=ctx.createOscillator(),g=ctx.createGain();o.type=type||'sine';o.frequency.value=freq;g.gain.setValueAtTime(.001,when);g.gain.exponentialRampToValueAtTime(.12,when+.02);g.gain.exponentialRampToValueAtTime(.001,when+dur);o.connect(g);g.connect(dest||ctx.destination);o.start(when);o.stop(when+dur+.03)}catch(e){}}
let page='home',songs=JSON.parse(localStorage.getItem('mmm_songs')||'[]'),tempo=80,clock=null,beat=0,audioCtx=null;
const $=id=>document.getElementById(id);
const settings=Object.assign({mode:'voice'},JSON.parse(localStorage.getItem('mmm_v2_settings')||'{}'));
function saveSettings(){try{localStorage.setItem('mmm_v2_settings',JSON.stringify(settings))}catch(e){}}
function go(p){page=p;document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.page===p));stopVoiceSilent();stopTunerSilent();if(clock){clearInterval(clock);clock=null}render();window.scrollTo({top:0,behavior:'smooth'})}
nav.addEventListener('click',e=>{let b=e.target.closest('[data-page]');if(b)go(b.dataset.page)});
function render(){({home,songs:songPage,transpose:transposePage,harmony:harmonyPage,gps:gpsPage,chords:chordsPage,scales:scalesPage,tools:toolsPage,voice:voicePage}[page]||home)()}
function home(){
  const tiles=[['songs','♫','Letras e cifras','Cadastre e organize suas músicas'],['transpose','⇄','Transposição','Mude o tom das cifras'],['harmony','◎','Campo harmônico','Tonalidades maiores e menores'],['gps','🧭','GPS Harmônico','Sequências e caminhos de acordes'],['chords','🎸','Dicionário de acordes','Violão, guitarra e teclado'],['scales','📈','Mapa de escalas','Escalas no braço e no teclado'],['tools','⏱','Metrônomo e afinador','Pratique no seu ritmo'],['voice','🎤','Notas da voz','Cante e descubra as notas']];
  app.innerHTML=`<section class="grid">${tiles.map(x=>`<button class="tile" data-go="${x[0]}"><span class="emoji">${x[1]}</span><b>${x[2]}</b><small>${x[3]}</small></button>`).join('')}</section><section class="panel" style="margin-top:14px"><h2>Bem-vindo ao seu estúdio! 🎶</h2><p class="muted">Suas músicas ficam salvas neste aparelho. Na página <b>Notas da voz</b>, a nota grande só muda depois de leituras estáveis — e o tom sugerido só aparece quando há notas suficientes.</p><span class="pill">${songs.length} música(s) salva(s)</span></section>`;
  app.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
}
function persist(){localStorage.setItem('mmm_songs',JSON.stringify(songs))}
function songPage(){
  app.innerHTML=`<section class="panel"><h2>♫ Minha biblioteca de cifras</h2><label class="field">Nome da música<input id="sname"></label><label class="field">Artista (opcional)<input id="artist"></label><label class="field">Tom original<select id="skey">${N.map(n=>`<option>${n}</option>`)}</select></label><label class="field">Letra com cifras<textarea id="lyrics" placeholder="[G]Deus é fiel&#10;[D]Sempre comigo"></textarea></label><button class="primary wide" id="save">Salvar música</button></section><section class="panel"><h2>Minhas músicas</h2><div id="list"></div></section>`;
  $('save').onclick=()=>{let name=$('sname').value.trim(),ly=$('lyrics').value.trim();if(!name||!ly){alert('Preencha o nome e a letra.');return}songs.push({id:Date.now(),name,artist:$('artist').value.trim(),key:$('skey').value,ly});persist();songPage()};
  drawSongs();
}
function drawSongs(){
  let el=$('list');if(!el)return;
  el.innerHTML=songs.length?songs.map(s=>`<article class="song"><strong>${esc(s.name)}</strong><small>${esc(s.artist||'Artista não informado')} · Tom ${s.key}</small><div class="row"><button class="btn" data-open="${s.id}">Abrir / editar</button><button class="btn" data-delete="${s.id}">Excluir</button></div></article>`).join(''):'<p class="muted">Nenhuma música cadastrada.</p>';
  el.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{
    let s=songs.find(x=>x.id==b.dataset.open);if(!s)return;
    app.innerHTML=`<section class="panel"><button class="btn" id="back">← Biblioteca</button><h2>${esc(s.name)}</h2><p class="muted">${esc(s.artist)} · Tom original ${s.key}</p><label class="field">Tom para tocar<select id="viewkey">${N.map(n=>`<option ${n===s.key?'selected':''}>${n}</option>`)}</select></label><div class="result" id="viewlyrics"></div><button class="btn" id="edit">Editar</button></section>`;
    let u=()=>{$('viewlyrics').textContent=transposeText(s.ly,(idx($('viewkey').value)-idx(s.key)+12)%12)};
    $('viewkey').onchange=u;u();$('back').onclick=songPage;
    $('edit').onclick=()=>{songPage();$('sname').value=s.name;$('artist').value=s.artist;$('skey').value=s.key;$('lyrics').value=s.ly;songs=songs.filter(x=>x.id!==s.id);persist()};
  });
  el.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{if(confirm('Excluir esta música?')){songs=songs.filter(s=>s.id!=b.dataset.delete);persist();drawSongs()}});
}
function transposePage(){
  app.innerHTML=`<section class="panel"><h2>⇄ Transposição de tonalidade</h2><div class="row"><label class="field">Tom original<select id="from">${N.map(n=>`<option>${n}</option>`)}</select></label><label class="field">Novo tom<select id="to">${N.map(n=>`<option>${n}</option>`)}</select></label></div><label class="field">Letra com cifras<textarea id="transLyrics" placeholder="[G]..."></textarea></label><button class="primary wide" id="do">Transpor cifras</button><div id="out"></div></section>`;
  $('do').onclick=()=>{let d=(idx($('to').value)-idx($('from').value)+12)%12;$('out').innerHTML=`<div class="result">${esc(transposeText($('transLyrics').value,d))}</div>`};
}
const MAJOR_STEPS=[0,2,4,5,7,9,11],MAJOR_SUF=['','m','m','','','m','dim'],NATURAL_MINOR_STEPS=[0,2,3,5,7,8,10],MINOR_SUF=['m','dim','','m','m','',''];
function harmonyPage(){
  app.innerHTML=`<section class="panel"><h2>◎ Campo harmônico</h2><p class="muted">Escolha a tonalidade. Esta página <b>não</b> altera a leitura do microfone.</p><label class="field">Tonalidade<select id="hr">${N.map(n=>`<option>${n}</option>`)}</select></label><div class="row"><button class="btn" id="major">Maior</button><button class="btn" id="minor">Menor natural</button></div><div id="harm"></div></section>`;
  let type='major';
  function u(){let st=type==='major'?MAJOR_STEPS:NATURAL_MINOR_STEPS,su=type==='major'?MAJOR_SUF:MINOR_SUF,root=idx($('hr').value)||0;
    $('major').classList.toggle('selected',type==='major');$('minor').classList.toggle('selected',type==='minor');
    $('harm').innerHTML=st.map((v,i)=>`<div class="chordline"><span>${['I','II','III','IV','V','VI','VII'][i]} grau</span><strong>${N[(root+v)%12]}${su[i]}</strong></div>`).join('')}
  $('hr').onchange=u;$('major').onclick=()=>{type='major';u()};$('minor').onclick=()=>{type='minor';u()};u();
}
const CHORD_RE=/^([A-G](?:#|b)?)(m7b5|m7|maj7|madd9|m6|m9|sus2|sus4|m|maj|dim|aug|add9|6|7|9)?$/;
function parseChord(tok){
  let m=String(tok).trim().match(CHORD_RE);if(!m)return null;
  let root=m[1],q=m[2]||'',pc=idx(root),iv;
  if(q==='m')iv=[0,3,7];else if(q==='m6')iv=[0,3,7,9];else if(q==='m7')iv=[0,3,7,10];else if(q==='madd9')iv=[0,3,7,14];else if(q==='m9')iv=[0,3,7,10,14];
  else if(q==='maj7')iv=[0,4,7,11];else if(q==='7')iv=[0,4,7,10];else if(q==='maj')iv=[0,4,7];
  else if(q==='sus2')iv=[0,2,7];else if(q==='sus4')iv=[0,5,7];
  else if(q==='dim')iv=[0,3,6];else if(q==='m7b5')iv=[0,3,6,10];else if(q==='aug')iv=[0,4,8];
  else if(q==='6')iv=[0,4,7,9];else if(q==='9')iv=[0,4,7,10,14];else if(q==='add9')iv=[0,4,7,14];else iv=[0,4,7];
  return {root,pc,q,raw:tok.trim(),notes:iv.map(i=>N[(pc+i)%12]),pcs:iv.map(i=>((pc+i)%12+12)%12)};
}
function gpsAnalyze(seq){
  let votes=new Array(12).fill(0);
  seq.forEach(c=>{MAJOR_STEPS.forEach((step,i)=>{let tonic=(c.pc-step+12)%12;let w=1;if(i===0)w=3;if(i===3||i===4)w=2;votes[tonic]+=w});votes[c.pc]+=0.5});
  let best=0;votes.forEach((v,i)=>{if(v>votes[best])best=i});
  let rows=seq.map(c=>{
    let rel=((c.pc-best)%12+12)%12,di=MAJOR_STEPS.indexOf(rel),inF=di>=0;
    let note='';
    if(inF){
      let suf=MAJOR_SUF[di],isMin=c.q.startsWith('m')&&c.q!=='maj7';
      if(suf==='dim')note='É o VII° do campo.';
      else if(suf==='m'&&!isMin&&c.q!=='m7')note='No campo, esse grau costuma ser menor (empréstimo/passagem pode funcionar).';
      else if(suf===''&&isMin)note='No campo, esse grau costuma ser maior (pode ser empréstimo modal).';
      else note='Pertence ao campo harmônico maior.';
    }else note='Fora do campo maior — pode ser passagem, empréstimo ou modulação.';
    return {raw:c.raw,deg:inF?['I','II','III','IV','V','VI','VII'][di]:'—',inField:inF,qualityNote:note,notes:c.notes};
  });
  return {tonic:N[best],rootPc:best,rows};
}
function suggestBetween(a,b,tonicPc){
  let relA=((a.pc-tonicPc)%12+12)%12,relB=((b.pc-tonicPc)%12+12)%12;
  let ia=MAJOR_STEPS.indexOf(relA),ib=MAJOR_STEPS.indexOf(relB),out=[];
  if(ia>=0&&ib>=0&&Math.abs(ib-ia)===2){let mid=(ia+ib)/2;out.push({chord:N[(tonicPc+MAJOR_STEPS[mid])%12]+MAJOR_SUF[mid],why:'acorde diatônico entre os dois (passagem de um grau)'})}
  if(relA===7&&relB===0)out.push({chord:N[b.pc]+' (I)',why:'V → I é a ligação mais comum; sem passagem necessária'});
  if(relA===5&&relB===7)out.push({chord:N[b.pc]+' (V)',why:'IV → V costuma ir direto'});
  if(relA===9&&relB===5)out.push({chord:N[(tonicPc+7)%12]+' (V)',why:'vi → V → IV ou vi → IV; V cria movimento'});
  if(!out.length){out.push({chord:N[((b.pc+11)%12)]+'7 (aproximação)',why:'dominante por aproximação (meio-tom antes do destino) — uma possibilidade, não regra'});out.push({chord:N[((a.pc+2)%12)]+' (passagem)',why:'passagem por grau conjunto'})}
  return out.slice(0,2);
}
function gpsPage(){
  app.innerHTML=`<section class="panel"><h2>🧭 GPS Harmônico</h2><p class="muted">Cole ou digite uma sequência, por exemplo <b>C - G - Am - F</b>. Indica o tom provável, quais acordes estão no campo e sugestões de passagem. Sugestão é possibilidade — não é a única resposta certa.</p><label class="field">Sequência de acordes<input id="gpsIn" value="C - G - Am - F"></label><div class="row"><button class="primary" id="gpsGo">Analisar</button><button class="btn" id="gpsDemo">Exemplo</button></div><div id="gpsOut"></div></section>`;
  function run(){
    let toks=$('gpsIn').value.trim().split(/[\s,]+/).map(s=>s.replace(/^-|-$/g,'')).filter(Boolean);
    let parsed=toks.map(parseChord);
    if(!parsed.length||parsed.some(p=>!p)){$('gpsOut').innerHTML=`<div class="result">Não reconheci algum acorde. Use nomes como C, G, Am, F, Dm7, Bb e tente de novo.</div>`;return}
    let res=gpsAnalyze(parsed);
    let fieldRows=res.rows.map(r=>`<div class="chordline"><span><strong>${esc(r.raw)}</strong> · ${r.deg} · ${r.notes.join(' · ')}</span><span class="pill ${r.inField?'in':'out'}">${r.inField?'no campo':'fora do campo'}</span></div><p class="muted" style="margin:2px 0 8px">${esc(r.qualityNote)}</p>`).join('');
    let links='';
    for(let i=0;i<parsed.length-1;i++){let s=suggestBetween(parsed[i],parsed[i+1],res.rootPc);links+=`<div class="chordline"><span><strong>${parsed[i].raw}</strong> → <strong>${parsed[i+1].raw}</strong></span></div><ul style="margin:4px 0 10px">${s.map(x=>`<li><b>${esc(x.chord)}</b> — ${esc(x.why)}</li>`).join('')}</ul>`}
    $('gpsOut').innerHTML=`<div class="result"><b>Tom provável: ${res.tonic} maior</b> <span class="muted">(baseado na sequência; com empréstimo ou modulação pode haver outro tom)</span>\n${fieldRows}${links}</div>`;
  }
  $('gpsGo').onclick=run;$('gpsDemo').onclick=()=>{$('gpsIn').value='C - G - Am - F';run()};run();
}
const CHORD_TYPES=[
  {k:'',label:'Maior',iv:[0,4,7],desc:'1 · 3 · 5'},{k:'m',label:'Menor',iv:[0,3,7],desc:'1 · ♭3 · 5'},
  {k:'7',label:'Sétima (7)',iv:[0,4,7,10],desc:'1 · 3 · 5 · ♭7'},{k:'maj7',label:'Sétima maior (maj7)',iv:[0,4,7,11],desc:'1 · 3 · 5 · 7'},
  {k:'m7',label:'Menor com sétima (m7)',iv:[0,3,7,10],desc:'1 · ♭3 · 5 · ♭7'},{k:'6',label:'Sexta (6)',iv:[0,4,7,9],desc:'1 · 3 · 5 · 6'},
  {k:'m6',label:'Menor com sexta (m6)',iv:[0,3,7,9],desc:'1 · ♭3 · 5 · 6'},{k:'add9',label:'Add9',iv:[0,4,7,14],desc:'1 · 3 · 5 · 9 (sem a 7ª)'},
  {k:'9',label:'Nona (9)',iv:[0,4,7,10,14],desc:'1 · 3 · 5 · ♭7 · 9'},{k:'sus2',label:'Sus2',iv:[0,2,7],desc:'1 · 2 · 5'},
  {k:'sus4',label:'Sus4',iv:[0,5,7],desc:'1 · 4 · 5'},{k:'dim',label:'Diminuto (°)',iv:[0,3,6],desc:'1 · ♭3 · ♭5'},
  {k:'m7b5',label:'Meio diminuto (m7♭5 / ø)',iv:[0,3,6,10],desc:'1 · ♭3 · ♭5 · ♭7'},{k:'aug',label:'Aumentado (+)',iv:[0,4,8],desc:'1 · 3 · ♯5'},
];
const GUITAR_POS={'C':['x32010'],'G':['320003'],'D':['xx0232'],'A':['x02220'],'E':['022100'],'F':['133211'],'B7':['x21202'],'Am':['x02210'],'Dm':['xx0231'],'Em':['022000'],'Gm':['355333'],'Bm':['x24432'],'C7':['x32310'],'G7':['320001'],'D7':['xx0212'],'A7':['x02020'],'E7':['020100'],'Cmaj7':['x32000'],'Gmaj7':['320002'],'Dm7':['xx0211'],'Am7':['x02010'],'Em7':['020000'],'Csus4':['x33011'],'Dsus4':['xx0233'],'Asus4':['x02230'],'Gsus4':['320013'],'Cadd9':['x32033'],'Gadd9':['300005'],'Dsus2':['xx0230'],'Asus2':['x02200']};
function guitarDiagram(posStr,label){
  if(!posStr||posStr.length!==6)return '';
  let frets=posStr.split('').map(c=>c==='x'?-1:parseInt(c,10));
  let nums=frets.filter(f=>f>0),maxF=Math.max(0,...frets),minF=nums.length?Math.min(...nums):1;
  let startFret=(minF<=1||maxF-minF<=2)?1:minF;
  let width=Math.min(5,Math.max(3,maxF-startFret+1||3));
  let strings=['E','A','D','G','B','e'];
  let html=`<div class="diag"><div class="cname">${esc(label)}</div><div class="topbar" style="width:${width*20}px;margin:0 auto"></div>`;
  for(let s=5;s>=0;s--){
    let f=frets[s];
    html+=`<div class="cstring"><span style="width:10px;text-align:right">${strings[s]}</span><span class="cgrid">`;
    if(f===-1)html+=`<span class="cdot mut" style="border:none;background:none">×</span>`;
    else if(f===0)html+=`<span class="cdot open" style="border:none;background:none">○</span>`;
    else html+=`<span style="width:0"></span>`;
    for(let fr=startFret;fr<startFret+width;fr++){let on=(f===fr);html+=`<span class="cdot ${on?'on':''}">${on?'●':''}</span>`}
    html+=`</span></div>`;
  }
  return html+`<div class="muted" style="font-size:11px">casas a partir da ${startFret}</div></div>`;
}
function keyboardHTML(rootPc,intervals,rootLabel){
  let whites=['C','D','E','F','G','A','B'],whitePc=[0,2,4,5,7,9,11],marked={};
  intervals.forEach(iv=>{marked[((rootPc+iv)%12+12)%12]=1});
  let w=100/7,html=`<div class="kbd">`;
  whites.forEach((wn,i)=>{let pc=whitePc[i];html+=`<div class="kwhite ${pc in marked?'on':''}" style="left:${i*w}%;width:${w}%">${wn}${pc===rootPc?' ★':''}</div>`});
  [[1,0],[3,1],[6,3],[8,4],[10,5]].forEach(([pc,wi])=>{html+=`<div class="kblack ${pc in marked?'on':''}" style="left:${(wi+1)*w-w*0.32}%;width:${w*0.64}%">${pc in marked?'●':''}</div>`});
  return html+`</div><p class="muted">★ = tônica (${esc(rootLabel||'')}).</p>`;
}
function chordsPage(){
  app.innerHTML=`<section class="panel"><h2>🎸 Dicionário de acordes</h2><p class="muted">Escolha a nota e o tipo. Notas, formação, violão/guitarra (posições abertas comuns) e teclado. Sem inventar 900 posições — só o que está correto.</p><label class="field">Nota fundamental<select id="root">${N.map(n=>`<option>${n}</option>`)}</select></label><label class="field">Tipo<select id="quality">${CHORD_TYPES.map(t=>`<option value="${t.k}">${t.label}</option>`)}</select></label><div id="chord"></div></section>`;
  function u(){
    let q=$('quality').value,rootName=$('root').value,rootPc=idx(rootName),t=CHORD_TYPES.find(x=>x.k===q)||CHORD_TYPES[0];
    let notes=t.iv.map(i=>N[(rootPc+i)%12]),full=rootName+q,pos=GUITAR_POS[full]||null;
    $('chord').innerHTML=`<div class="result center"><div class="big">${esc(full)}</div><b>${notes.join(' · ')}</b><div class="muted" style="margin-top:6px">Formação: ${esc(t.desc)}</div></div><h3>Violão / guitarra</h3><div class="fretboard">${pos?guitarDiagram(pos[0],full):'<p class="muted">Sem posição aberta cadastrada para este acorde. Toque as notas acima no braço.</p>'}</div><h3>Teclado</h3>${keyboardHTML(rootPc,t.iv,full)}`;
  }
  $('root').onchange=u;$('quality').onchange=u;u();
}
const SCALE_TYPES={major:{label:'Maior',steps:[0,2,4,5,7,9,11]},minor:{label:'Menor natural',steps:[0,2,3,5,7,8,10]},pentMaj:{label:'Pentatônica maior',steps:[0,2,4,7,9]},pentMin:{label:'Pentatônica menor',steps:[0,3,5,7,10]}};
const OPEN_MIDI=[40,45,50,55,59,64];
function scalesPage(){
  app.innerHTML=`<section class="panel"><h2>📈 Mapa de escalas</h2><label class="field">Tonalidade<select id="sroot">${N.map(n=>`<option>${n}</option>`)}</select></label><label class="field">Escala<select id="stype">${Object.entries(SCALE_TYPES).map(([k,v])=>`<option value="${k}">${v.label}</option>`)}</select></label><div id="sout"></div></section>`;
  function u(){
    let rootPc=idx($('sroot').value),sc=SCALE_TYPES[$('stype').value];
    let pcs=sc.steps.map(s=>((rootPc+s)%12+12)%12),names=pcs.map(pc=>N[pc]);
    let neck=`<div class="fneck">`;
    for(let f=0;f<=12;f++){neck+=`<div class="fcol"><div class="fnum">${f}</div>`;for(let s=0;s<6;s++){let midi=OPEN_MIDI[s]+f,pc=((midi%12)+12)%12,on=pcs.includes(pc),isRoot=(pc===rootPc);neck+=`<div class="cell ${isRoot?'rootc':on?'on':''}">${on?N[pc]:''}</div>`}neck+=`</div>`}
    neck+=`</div><p class="muted">Cordas (cima→baixo): E · A · D · G · B · e. Escuro = tônica.</p>`;
    $('sout').innerHTML=`<div class="result"><b>${esc($('sroot').value)} — ${esc(sc.label)}</b><br>Notas: ${names.join(' · ')}</div><h3>Teclado</h3>${keyboardHTML(rootPc,sc.steps,$('sroot').value+' '+sc.label)}<h3>Braço (casas 0–12)</h3>${neck}`;
  }
  $('sroot').onchange=u;$('stype').onchange=u;u();
}
function yinPitch(buf,sr){
  let n=buf.length,mean=0;for(let i=0;i<n;i++)mean+=buf[i];mean/=n;
  let energy=0;for(let i=0;i<n;i++){let v=buf[i]-mean;energy+=v*v}
  if(Math.sqrt(energy/n)<0.012)return 0;
  let minLag=Math.max(2,Math.floor(sr/1000)),maxLag=Math.min(Math.floor(sr/65),Math.floor(n/2)),span=n-maxLag;
  if(span<32)return 0;
  let diff=new Float64Array(maxLag+1);
  for(let lag=minLag;lag<=maxLag;lag++){let sum=0;for(let i=0;i<span;i++){let d=(buf[i]-mean)-(buf[i+lag]-mean);sum+=d*d}diff[lag]=sum}
  let running=0,cmnd=new Float64Array(maxLag+1);
  for(let lag=minLag;lag<=maxLag;lag++){running+=diff[lag];cmnd[lag]=running?diff[lag]*(lag-minLag+1)/running:1}
  let tau=minLag;while(tau<=maxLag&&cmnd[tau]>=0.15)tau++;
  if(tau>maxLag)return 0;
  while(tau+1<=maxLag&&cmnd[tau+1]<cmnd[tau])tau++;
  let a=cmnd[Math.max(minLag,tau-1)],b=cmnd[tau],c=cmnd[Math.min(maxLag,tau+1)],den=a-2*b+c,shift=Math.abs(den)>1e-12?.5*(a-c)/den:0,refined=tau+Math.max(-.5,Math.min(.5,shift));
  if(1-b<0.75||refined<=0)return 0;
  let f=sr/refined;
  return (f>=50&&f<=2000)?f:0;
}
function freqToMidi(f){return Math.round(69+12*Math.log2(f/440))}
function median(arr){if(!arr.length)return 0;let s=[...arr].sort((a,b)=>a-b),m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2}
let V=null,T=null;
function stopVoiceSilent(){if(V){V.running=false;if(V.raf)cancelAnimationFrame(V.raf);if(V.stream)V.stream.getTracks().forEach(t=>t.stop());if(V.ctx)V.ctx.close().catch(()=>{});V=null}}
function stopTunerSilent(){if(T){T.running=false;if(T.raf)cancelAnimationFrame(T.raf);if(T.stream)T.stream.getTracks().forEach(t=>t.stop());if(T.ctx)T.ctx.close().catch(()=>{});T=null}}
function suggestKeyFromHistory(hist){
  if(!hist||hist.length<12)return null;
  let counts=new Array(12).fill(0);hist.forEach(m=>{counts[((m%12)+12)%12]++});
  if(Object.values(counts).filter(v=>v>0).length<4)return null;
  let cand=[];
  for(let tonic=0;tonic<12;tonic++)for(let mode=0;mode<2;mode++){
    let steps=mode===0?MAJOR_STEPS:NATURAL_MINOR_STEPS,score=0,total=0;
    for(let pc=0;pc<12;pc++){let c=counts[pc];total+=c;let rel=((pc-tonic)%12+12)%12;if(steps.includes(rel))score+=c*(rel===0?2:1);else score-=c*0.5}
    if(counts[tonic]>0)score+=2;if(counts[(tonic+7)%12]>0)score+=1;
    cand.push({tonic,mode,score:score/Math.max(1,total)});
  }
  cand.sort((a,b)=>b.score-a.score);
  let top=cand[0],second=cand[1];
  if(!top||top.score<0.55)return null;
  if(second&&top.score-second.score<0.05&&counts[top.tonic]===0)return null;
  return {tonic:N[top.tonic],mode:top.mode===0?'maior':'menor natural',score:top.score,distinct:Object.values(counts).filter(v=>v>0).length,total:hist.length};
}
function voicePage(){
  let sequence=JSON.parse(localStorage.getItem('mmm_voice_sequence')||'[]');
  sequence=sequence.map(x=>{let s=String(x).trim().toUpperCase(),m=s.match(/^([A-G]#?)(-?\d+)?$/);return m?midiToName(toMidi(/\d/.test(s)?s:(m[1]+'4'))||60):null}).filter(Boolean);
  let firstNote='',fixed=false,lastAcceptedMidi=null,candidateMidi=null,candidateFrames=0,recentFreqs=[],recentMidis=[],silenceFrames=0,confirmedHistory=[],candidateFreqs=[];
  let stream=null,ctx=null,raf=null,running=false,analyser=null,dataArr=null;
  app.innerHTML=`
  <section class="panel"><h2>🎤 Detector de notas — voz e instrumento</h2>
  <p class="muted">A nota grande <b>só muda quando há leituras estáveis e próximas</b> (mediana + confirmação). Nada aqui é forçado pelo campo harmônico. Cante uma nota sustentada, em lugar silencioso.</p>
  <label class="field">Ouço melhor assim<select id="vMode"><option value="voice">Voz — cantando (80–1000 Hz)</option><option value="inst">Instrumento — violão/guitarra/teclado (50–2000 Hz)</option></select></label>
  <button class="primary wide" id="voiceStart">▶ Começar a escutar</button>
  <div class="result center" style="padding:18px 12px">
    <p class="muted">NOTA CONFIRMADA AGORA</p><div class="big" id="voiceNote">—</div><b id="voiceSolfege">Aguardando sua voz</b>
    <p class="muted" id="voiceHz">Frequência: —</p><p id="voiceCents" class="muted"></p>
    <div id="voiceStatus" class="pill">Microfone desligado</div>
    <div class="needle"><div class="needlefill" id="needleFill" style="display:none"></div></div>
    <p class="muted" style="font-size:12px">← abaixo · centro = afinado · acima →</p>
  </div>
  <div class="row"><button class="btn" id="fixFirst">Fixar como 1ª nota</button><div class="pill" id="firstPill">1ª nota: —</div></div></section>
  <section class="panel"><h2>🎵 Tom provável ao vivo</h2><p class="muted">Analisa as notas confirmadas ao longo do tempo. Com poucas notas, fica <b>analisando</b> — não inventa um tom com uma nota só.</p><div class="result" id="keyOut">Analisando — cante algumas notas para eu sugerir um tom.</div><p class="muted" id="keyHist"></p></section>
  <section class="panel"><h2>♫ Sequência que você cantou</h2><div id="sequence" class="result" style="min-height:52px"></div><div class="row"><button class="btn" id="playSequence">▶ Ouvir sequência</button><button class="btn" id="clearSequence">Limpar</button></div><button class="btn wide" id="copySequence" style="margin-top:9px">Copiar notas</button><p class="muted" id="sequenceMessage"></p></section>
  <section class="panel"><h2>Como usar bem</h2><ol><li>Permita o microfone (HTTPS + Chrome).</li><li>Cante/t toque <b>uma nota por vez</b>, sustentada, sem acompanhamento alto junto.</li><li>Se disser “sinal fraco”, aproxime o celular e diminua o ruído.</li></ol><p class="muted">Limite honesto: com acompanhamento junto, reverberação ou várias vozes, o microfone do celular pode confundir. Cante sozinho por alguns segundos.</p></section>`;
  $('vMode').value=settings.mode||'voice';
  $('vMode').onchange=e=>{settings.mode=e.target.value;saveSettings();recentFreqs=[];recentMidis=[];candidateMidi=null;candidateFrames=0;candidateFreqs=[]};
  function drawSeq(){$('sequence').innerHTML=sequence.length?sequence.map((n,i)=>`<span class="pill in">${i+1}. ${esc(n)}</span>`).join(''):'Ainda não há notas registradas.';try{localStorage.setItem('mmm_voice_sequence',JSON.stringify(sequence))}catch(e){}}
  function drawKey(){
    let s=suggestKeyFromHistory(confirmedHistory);
    $('keyOut').innerHTML=!s?`Analisando… ${confirmedHistory.length} nota(s) confirmada(s). Cante mais algumas notas diferentes para sugerir um tom com segurança.`:`<b>Sugestão (a confirmar ouvindo): ${esc(s.tonic)} ${esc(s.mode)}</b><br><span class="muted">Baseada em ${s.total} notas confirmadas, ${s.distinct} alturas diferentes. Se modulou ou usou notas fora do campo, confira tocando junto.</span>`;
    $('keyHist').textContent=confirmedHistory.length?('Notas consideradas: '+confirmedHistory.map(midiToName).join(' · ')):'';
  }
  drawSeq();drawKey();
  $('fixFirst').onclick=()=>{if(lastAcceptedMidi!=null){firstNote=midiToName(lastAcceptedMidi);fixed=true;$('firstPill').textContent='1ª nota fixada: '+firstNote;$('sequenceMessage').textContent='Primeira nota guardada: '+firstNote}else $('sequenceMessage').textContent='Cante até confirmar uma nota estável.'};
  $('clearSequence').onclick=()=>{sequence=[];confirmedHistory=[];lastAcceptedMidi=null;firstNote='';fixed=false;$('firstPill').textContent='1ª nota: —';$('voiceNote').textContent='—';drawSeq();drawKey();$('sequenceMessage').textContent='Sequência apagada.'};
  $('copySequence').onclick=async()=>{try{await navigator.clipboard.writeText(sequence.join(' - '));$('sequenceMessage').textContent='Notas copiadas.'}catch(e){$('sequenceMessage').textContent='Não foi possível copiar.'}};
  $('playSequence').onclick=async()=>{if(!sequence.length)return;let ac=new(window.AudioContext||window.webkitAudioContext)();await ac.resume();for(let n of sequence){let midi=toMidi(n);if(midi==null)continue;playToneHz(440*Math.pow(2,(midi-69)/12),.35,ac.currentTime,ac,ac.destination);await new Promise(r=>setTimeout(r,420))}ac.close().catch(()=>{})};
  function stopLocal(){running=false;if(V)V.running=false;if(raf)cancelAnimationFrame(raf);if(stream)stream.getTracks().forEach(t=>t.stop());if(ctx)ctx.close().catch(()=>{});stream=null;ctx=null;raf=null;analyser=null;V=null}
  V={running:false,stream:null,ctx:null,raf:null,stop:stopLocal};
  Object.defineProperty(V,'stream',{get:()=>stream});Object.defineProperty(V,'ctx',{get:()=>ctx});Object.defineProperty(V,'raf',{get:()=>raf});
  $('voiceStart').onclick=async()=>{
    if(running){stopLocal();$('voiceStart').textContent='▶ Começar a escutar';$('voiceStatus').textContent='Escuta encerrada';return}
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
      ctx=new(window.AudioContext||window.webkitAudioContext)();await ctx.resume();
      analyser=ctx.createAnalyser();analyser.fftSize=8192;analyser.smoothingTimeConstant=0;
      ctx.createMediaStreamSource(stream).connect(analyser);
      dataArr=new Float32Array(analyser.fftSize);
      running=true;V.running=true;V.stream=stream;V.ctx=ctx;
      recentFreqs=[];recentMidis=[];confirmedHistory=[];lastAcceptedMidi=null;candidateMidi=null;candidateFrames=0;candidateFreqs=[];silenceFrames=0;drawKey();
      $('voiceStart').textContent='■ Parar de escutar';$('voiceStatus').textContent='Escutando — aguardando nota estável';
    }catch(e){$('voiceStatus').textContent='Não consegui acessar o microfone';$('voiceCents').textContent='Permita o microfone no Chrome e abra pelo HTTPS (GitHub Pages).';stopLocal();return}
    function listen(){
      if(!running||!$('voiceNote')){stopLocal();return}
      analyser.getFloatTimeDomainData(dataArr);
      let rms=0;for(let i=0;i<dataArr.length;i++)rms+=dataArr[i]*dataArr[i];rms=Math.sqrt(rms/dataArr.length);
      let mode=$('vMode').value,lo=mode==='voice'?80:50,hi=mode==='voice'?1000:2000,thr=mode==='voice'?0.014:0.010;
      let f=(rms>thr)?yinPitch(dataArr,ctx.sampleRate):0;
      if(f>=lo&&f<=hi){
        let midiRaw=69+12*Math.log2(f/440),midiRounded=Math.round(midiRaw);
        if(Math.abs(midiRaw-midiRounded)*100>45){
          silenceFrames++;$('voiceStatus').textContent='Leitura entre notas — aguardando estabilizar';
        }else{
          silenceFrames=0;
          recentFreqs.push(f);if(recentFreqs.length>7)recentFreqs.shift();
          recentMidis.push(midiRounded);if(recentMidis.length>7)recentMidis.shift();
          let medF=median(recentFreqs),medMidi=freqToMidi(medF);
          if(medMidi===candidateMidi){candidateFrames++;candidateFreqs.push(medF)}else{candidateMidi=medMidi;candidateFrames=1;candidateFreqs=[medF]}
          let need=mode==='voice'?6:5;
          if(candidateFrames>=need){
            let confirmF=median(candidateFreqs.slice(-7)),confirmMidi=freqToMidi(confirmF);
            let ideal=440*Math.pow(2,(confirmMidi-69)/12),cents=Math.round(1200*Math.log2(confirmF/ideal));
            $('voiceNote').textContent=midiToName(confirmMidi);
            $('voiceSolfege').textContent=SOL[((confirmMidi%12)+12)%12]+' '+(Math.floor(confirmMidi/12)-1);
            $('voiceHz').textContent='Frequência: '+confirmF.toFixed(1)+' Hz';
            $('voiceCents').textContent=(cents>0?'+':'')+cents+' cents '+(Math.abs(cents)<=6?'· afinado':cents<0?'· um pouco abaixo':'· um pouco acima');
            let needle=$('needleFill');needle.style.display='block';
            needle.className='needlefill '+(cents<0?'flat':'sharp');
            let pct=Math.max(-50,Math.min(50,cents))/50;
            needle.style.width=(Math.abs(pct)*50)+'%';
            needle.style.transform=cents<0?'translateX(-100%)':'none';
            needle.style.transformOrigin=cents<0?'right':'left';
            $('voiceStatus').textContent=fixed?('Nota estável · 1ª fixada: '+firstNote):'Nota estável';
            if(confirmMidi!==lastAcceptedMidi){
              lastAcceptedMidi=confirmMidi;
              confirmedHistory.push(confirmMidi);if(confirmedHistory.length>120)confirmedHistory.shift();
              let name=midiToName(confirmMidi);
              if(sequence.length===0||sequence[sequence.length-1]!==name){sequence.push(name);drawSeq()}
              if(!firstNote){firstNote=name;$('firstPill').textContent='1ª nota: '+firstNote}
              $('sequenceMessage').textContent='Nota confirmada: '+name;drawKey();
              candidateFrames=0;candidateFreqs=[];candidateMidi=null;recentFreqs=[];recentMidis=[];
            }
          }else{$('voiceStatus').textContent='Estabilizando… ('+candidateFrames+'/'+need+' leituras)';$('voiceHz').textContent='Frequência (provisória): '+medF.toFixed(1)+' Hz'}
        }
      }else{
        silenceFrames++;
        if(silenceFrames>12){recentFreqs=[];recentMidis=[];candidateMidi=null;candidateFrames=0;candidateFreqs=[];$('voiceStatus').textContent='Sinal fraco/instável — cante mais perto, em lugar silencioso'}
        else if(silenceFrames>3)$('voiceStatus').textContent='Sinal fraco/instável — aguardando';
      }
      raf=requestAnimationFrame(listen);if(V)V.raf=raf;
    }
    listen();
  };
}
function toolsPage(){
  app.innerHTML=`<section class="panel"><h2>⏱ Metrônomo</h2><div class="big" id="bpm">${tempo}</div><p class="center muted">BPM (40–200)</p><input type="range" id="range" min="40" max="200" value="${tempo}"><div class="row"><button class="btn" id="less">− 5</button><button class="btn" id="more">+ 5</button></div><div class="center"><div class="beat" id="beats">● ○ ○ ○</div><button class="primary" id="toggle">▶ Iniciar</button></div></section>
  <section class="panel"><h2>🎤 Afinador por microfone</h2><p class="muted">Mesma leitura estável da página da voz (instrumentos).</p><button class="primary wide" id="tune">Ativar afinador</button><div class="big" id="note">—</div><p id="freq" class="center muted">Aguardando microfone</p><p id="cents" class="center"></p><div class="needle"><div class="needlefill" id="tneedle" style="display:none"></div></div></section>`;
  function st(v){tempo=Math.max(40,Math.min(200,v));$('bpm').textContent=tempo;$('range').value=tempo;if(clock){clearInterval(clock);clock=setInterval(tick,60000/tempo)}}
  function tick(){beat=(beat+1)%4;let b=$('beats');if(b)b.textContent=[0,1,2,3].map(i=>i===beat?'●':'○').join(' ');try{audioCtx=audioCtx||new(window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume();playToneHz(beat===0?1100:750,.06,audioCtx.currentTime,audioCtx,null,'square')}catch(e){}}
  $('range').oninput=e=>st(+e.target.value);$('less').onclick=()=>st(tempo-5);$('more').onclick=()=>st(tempo+5);
  $('toggle').onclick=()=>{if(clock){clearInterval(clock);clock=null;$('toggle').textContent='▶ Iniciar'}else{tick();clock=setInterval(tick,60000/tempo);$('toggle').textContent='■ Parar'}};
  $('tune').onclick=async()=>{
    if(T){stopTunerSilent();$('tune').textContent='Ativar afinador';$('freq').textContent='Afinador desligado';return}
    try{
      let s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
      let c=new(window.AudioContext||window.webkitAudioContext)();await c.resume();
      let a=c.createAnalyser();a.fftSize=8192;a.smoothingTimeConstant=0;c.createMediaStreamSource(s).connect(a);
      let d=new Float32Array(a.fftSize),rF=[],cand=null,candN=0,candFs=[];
      T={stream:s,ctx:c,analyser:a,raf:null,running:true};
      $('tune').textContent='■ Desligar afinador';
      function loop(){
        if(!T||!$('note')){stopTunerSilent();return}
        a.getFloatTimeDomainData(d);
        let rms=0;for(let i=0;i<d.length;i++)rms+=d[i]*d[i];rms=Math.sqrt(rms/d.length);
        let f=rms>0.010?yinPitch(d,c.sampleRate):0;
        if(f>=50&&f<=2000){
          let mr=69+12*Math.log2(f/440),midi=Math.round(mr);
          if(Math.abs(mr-midi)*100<=45){
            rF.push(f);if(rF.length>5)rF.shift();
            let med=median(rF),mm=freqToMidi(med);
            if(mm===cand){candN++;candFs.push(med)}else{cand=mm;candN=1;candFs=[med]}
            if(candN>=4){
              let cf=median(candFs.slice(-5)),cm=freqToMidi(cf);
              let ideal=440*Math.pow(2,(cm-69)/12),cents=Math.round(1200*Math.log2(cf/ideal));
              $('note').textContent=midiToName(cm)+' · '+SOL[((cm%12)+12)%12];
              $('freq').textContent=cf.toFixed(1)+' Hz';
              $('cents').textContent=(cents>0?'+':'')+cents+' cents '+(Math.abs(cents)<=6?'· afinado ✓':cents<0?'· abaixo — aperte':'· acima — afrouxe');
              let nd=$('tneedle');if(nd){nd.style.display='block';let pct=Math.max(-50,Math.min(50,cents))/50;nd.className='needlefill '+(cents<0?'flat':'sharp');nd.style.width=(Math.abs(pct)*50)+'%';nd.style.transform=cents<0?'translateX(-100%)':'none';nd.style.transformOrigin=cents<0?'right':'left'}
              candN=0;candFs=[];cand=null;rF=[];
            }else $('freq').textContent='Estabilizando… '+med.toFixed(1)+' Hz';
          }
        }
        if(T)T.raf=requestAnimationFrame(loop);
      }
      loop();
    }catch(e){$('freq').textContent='Permita o microfone e use HTTPS.'}
  };
}
let deferred;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;let i=document.querySelector('#install');if(i)i.classList.remove('hidden')});
let instBtn=document.querySelector('#install');
if(instBtn)instBtn.addEventListener('click',async()=>{if(deferred){deferred.prompt();await deferred.userChoice;deferred=null}});
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
render();
