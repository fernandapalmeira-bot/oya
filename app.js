import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {getAuth,onAuthStateChanged,GoogleAuthProvider,signInWithPopup,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,signOut} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {getFirestore,collection,doc,getDoc,setDoc,updateDoc,deleteDoc,deleteField,arrayUnion,arrayRemove,query,where,onSnapshot,writeBatch,getDocs,limit} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import {firebaseConfig} from './config.js';

/* ---------- utilidades ---------- */
const $=s=>document.querySelector(s);
const root=$('#root');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const AREAS=['Saúde e corpo','Trabalho','Dinheiro','Relações','Casa','Aprender','Viagem','Lazer','Espiritualidade','Outra'];
const COR_AREA={'Saúde e corpo':'light-dark(#b9c9a9,#a8b996)','Trabalho':'light-dark(#b4c3cc,#a2b3bd)','Dinheiro':'light-dark(#d6c98e,#c9bb7c)','Relações':'light-dark(#e0b0a6,#d49d92)','Casa':'light-dark(#d4b896,#c7a883)','Aprender':'light-dark(#c4b8d0,#b3a6c1)','Viagem':'light-dark(#a9cbc4,#97bcb4)','Lazer':'light-dark(#e8c39a,#dcb185)','Espiritualidade':'light-dark(#d2c2b0,#c2b19d)','Outra':'light-dark(#cfc8c0,#bdb5ad)'};
const corArea=a=>COR_AREA[a]||COR_AREA.Outra;
const CORES=['var(--mar)','var(--dende)','var(--fita)','var(--sol)','var(--folha)'];
const STATUS={nao_iniciada:['Não iniciada','s-neutro'],andamento:['Em andamento','s-info'],parte:['Parcialmente atingida','s-parte'],cumprida:['✓ Atingida','s-feito'],nao:['Não atingida','s-nao']};
const OPC=['nao_iniciada','andamento','parte','cumprida'];
const stDe=g=>STATUS[g.status]?g.status:'nao_iniciada';
const VIS={privada:'Só eu',algumas:'Algumas pessoas',grupo:'O grupo'};
const anoDasMetas=()=>{const d=new Date();return d.getMonth()===11?d.getFullYear()+1:d.getFullYear()};
const ANO=anoDasMetas();
const anoDe=g=>+g.ano||2027;
const acomp=g=>g.acompanhar!==false;
const iso=x=>x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');
const hoje=()=>iso(new Date());
const dt=d=>{const [y,m,dd]=d.split('-').map(Number);return new Date(y,m-1,dd)};
const fmtD=s=>dt(s).toLocaleDateString('pt-BR',{weekday:'short',day:'numeric',month:'short'}).replace('.','');
const rel=s=>{const n=Math.round((dt(hoje())-dt(s))/864e5);return n===0?'hoje':n===1?'ontem':n<7?`há ${n} dias`:fmtD(s)};
const inicioSem=d=>{const x=dt(d);x.setDate(x.getDate()-((x.getDay()+6)%7));return iso(x)};
const ordCk=l=>[...l].sort((a,b)=>b.d.localeCompare(a.d)).slice(0,400);
const corDe=id=>{let h=0;for(const c of String(id))h=(h*31+c.charCodeAt(0))>>>0;return CORES[h%5]};
const ini=n=>(n||'?').trim().split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase();
const normEmail=e=>String(e||'').trim().toLowerCase();
const novoId=()=>(crypto.randomUUID?.()||String(Date.now())+Math.random()).replace(/[^a-z0-9]/gi,'').slice(0,16);
const hashEmail=async e=>{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(normEmail(e)));return [...new Uint8Array(b)].slice(0,12).map(x=>x.toString(16).padStart(2,'0')).join('')};
const porData=(a,b)=>(a.criada||0)-(b.criada||0);
function semana(g){const ps=g.porSemana||1,dias=new Set((g.checkins||[]).map(c=>c.d)),i0=inicioSem(hoje()),lim=dt(i0);lim.setDate(lim.getDate()-21);
  return {ps,esta:[...dias].filter(d=>d>=i0).length,mes:[...dias].filter(d=>d>=iso(lim)).length}}
const ritmo=n=>n===7?'todo dia':n+'x por semana';
const lerLS=(k,d)=>{try{return localStorage.getItem(k)??d}catch{return d}};
const gravaLS=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};

/* metas anotadas no Claude, prontas pra mandar pra Duda */
const SEMENTE={apelido:'Duda',nome:'Maria Eduarda Crusoé',metas:[
  {titulo:'Passar na residência de anestesia',area:'Trabalho',porque:'Quer fazer a prova do SUS Bahia. O primeiro passo é começar a estudar.'},
  {titulo:'Voltar a trabalhar em enfermaria',area:'Trabalho',porque:'O quanto antes. Sente que o que precisa já está fazendo.'},
  {titulo:'Praticar atividade física toda semana',area:'Saúde e corpo',porque:'Pelo menos uma vez por semana, com musculação e canoa.',recorrente:true,porSemana:1},
  {titulo:'Começar uma atividade física nova',area:'Saúde e corpo',porque:'Opções: futevôlei, vôlei de praia ou beach tennis.'},
  {titulo:'Comer mais comida de verdade e não pular refeições',area:'Saúde e corpo',porque:'Faz parte de cuidar mais da saúde, com foco na alimentação.'},
  {titulo:'Responder mensagens',area:'Relações',porque:'Principalmente dos pais e da avó.'}]};

/* ---------- estado ---------- */
const S={base:[],privs:{},ano:ANO,fase:'carregando',user:null,email:'',admin:false,convidado:null,perfil:null,tab:'minhas',
  minhas:[],grupo:[],comigo:[],perfis:{},pendente:null,arquivo:[],convites:[],pendentes:[],
  aberta:null,mes:{},dia:{},diaDraft:{},ckDraft:{},novo:false,form:null,editando:null,confirma:null,erro:null,ok:null,
  login:{modo:'entrar',email:'',senha:'',msg:''},boas:lerLS('m27-boas','1')==='1',aviso:lerLS('m27-aviso','1')==='1',adm:{}};
const subs=[];const pararSubs=()=>{while(subs.length)try{subs.pop()()}catch{};try{for(const un of privSubs.values())un();privSubs.clear()}catch{}};

/* ---------- firebase ---------- */
const configurado=firebaseConfig&&firebaseConfig.apiKey&&!String(firebaseConfig.apiKey).startsWith('COLE');
let auth,db;
if(configurado){const app=initializeApp(firebaseConfig);auth=getAuth(app);db=getFirestore(app)}
const falha=(e,txt)=>{console.error(e);S.erro=txt||'Não consegui salvar agora. Confira a internet e tente de novo.';render()};
const metaRef=id=>doc(db,'metas',id);

/* ---------- render ---------- */
function render(){
  const a=document.activeElement,fid=a?.id,ss=a?.selectionStart,se=a?.selectionEnd;
  root.innerHTML=vTopo()+`<main>${S.erro?`<p class="aviso" role="alert">${esc(S.erro)} <button class="leve" id="x-erro">Fechar</button></p><div style="height:16px"></div>`:''}${S.ok?`<p class="aviso" style="background:var(--folha-c)">${esc(S.ok)} <button class="leve" id="x-ok">Fechar</button></p><div style="height:16px"></div>`:''}${vCorpo()}</main>`;
  if(fid){const el=document.getElementById(fid);if(el){el.focus();try{if(ss!=null)el.setSelectionRange(ss,se)}catch{}}}
}
function vTopo(){
  const tabs=S.fase==='app'?[['minhas','Minhas metas'],['mural','Mural do grupo'],['anos','Ano a ano'],...(S.admin?[['adm','Administração']]:[])]:[];
  return `<div class="fitas" aria-hidden="true"><i style="flex:3;background:var(--mar)"></i><i style="flex:1.4;background:var(--borda)"></i><i style="flex:2;background:var(--dende)"></i><i style="flex:1;background:var(--sol)"></i><i style="flex:2.4;background:var(--folha)"></i></div>
  <header data-ano="${S.ano}"><div class="row"><p class="rot sp" style="margin:0">Nossa tradição</p>${S.user?`<span class="meta">${esc(S.perfil?.apelido||S.email)}</span><button class="leve" id="b-sair" style="min-height:32px">Sair</button>`:''}</div>
  <h1 style="margin-top:6px">Oyá</h1><p class="rot" style="margin:4px 0 0;color:var(--suave)">Metas de ano novo</p><p class="lead">As metas do ano de cada um, pra acompanhar no seu ritmo, sem cobrança. Em dezembro, a gente confere junto o que cada um viveu e compara com os anos anteriores.</p>
  ${tabs.length?`<nav class="tabs" role="tablist">${tabs.map(([k,t])=>`<button role="tab" data-tab="${k}" aria-selected="${S.tab===k}">${t}</button>`).join('')}</nav>`:''}</header>`}
function vCorpo(){
  if(!configurado)return `<div class="card vazio"><p class="big">Falta conectar o Firebase.</p><p class="meta">Cole as chaves do seu projeto no arquivo config.js, como explica o passo a passo.</p></div>`;
  if(S.fase==='carregando')return `<div class="card vazio"><p class="big">Abrindo…</p></div>`;
  if(S.fase==='login')return vLogin();
  if(S.fase==='verificar')return `<div class="card stack login"><p class="rot">Quase lá</p><h2 style="margin:0">Confirme seu e-mail</h2><p style="margin:0">Mandamos um link pra <strong>${esc(S.email)}</strong>. Abra o e-mail, toque no link e depois volte aqui.</p><div class="row"><button class="pri" id="b-jaconf">Já confirmei</button><button class="leve" id="b-reenv">Mandar de novo</button></div></div>`;
  if(S.fase==='fora')return `<div class="card stack login"><p class="rot">Ainda não</p><h2 style="margin:0">Seu e-mail ainda não foi convidado</h2><p style="margin:0">Você entrou como <strong>${esc(S.email)}</strong>. Peça pra quem organiza adicionar esse e-mail e depois toque em “Tentar de novo”.</p><div class="row"><button class="pri" id="b-denovo">Tentar de novo</button></div></div>`;
  if(S.fase==='perfil')return `<form class="card stack login" id="f-perfil"><p class="rot">Boas-vindas</p><h2 style="margin:0">Como você quer aparecer no app?</h2><div><label for="pf-a">Nome ou apelido</label><input id="pf-a" maxlength="40" required value="${esc(S.user?.displayName?.split(' ')[0]||'')}"></div><button class="pri" type="submit">Continuar</button></form>`;
  if(S.tab==='mural')return vMural();if(S.tab==='anos')return vAnos();if(S.tab==='adm'&&S.admin)return vAdm();return vMinhas();
}
function vLogin(){const L=S.login,criar=L.modo==='criar';
  return `<div class="card stack login"><div><p class="rot">Entrar</p><h2 style="margin:0">Entre pra ver e anotar suas metas</h2><p class="meta" style="margin:6px 0 0">Use a conta Google ou o e-mail que você passou pra quem organiza.</p></div>
  <button class="gbtn" id="b-google"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4 7.1-10 7.1-17.5z"/><path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C1 16.5 0 20.1 0 24s1 7.5 2.6 10.8l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z"/></svg>Entrar com Google</button>
  <div class="sep">ou com e-mail</div>
  <form class="stack" id="f-login"><div><label for="lg-e">E-mail</label><input id="lg-e" type="email" autocomplete="email" required value="${esc(L.email)}"></div>
  <div><label for="lg-s">Senha</label><input id="lg-s" type="password" autocomplete="${criar?'new-password':'current-password'}" minlength="6" required value="${esc(L.senha)}"></div>
  <button class="pri" type="submit">${criar?'Criar conta':'Entrar'}</button></form>
  ${L.msg?`<p class="meta" style="margin:0;color:var(--fita-t)">${esc(L.msg)}</p>`:''}
  <div class="row"><button class="leve" id="b-modo">${criar?'Já tenho conta':'Primeira vez? Criar conta com e-mail'}</button>${criar?'':'<button class="leve" id="b-esqueci">Esqueci a senha</button>'}</div></div>`}

/* ---------- anos ---------- */
function vAnosChips(lista){const anos=[...new Set([ANO,...lista.map(anoDe)])].sort((a,b)=>b-a);
  if(anos.length<2)return '';
  return `<div class="row" role="group" aria-label="Ano" style="gap:6px">${anos.map(y=>`<button class="chip" data-ano="${y}" aria-pressed="${S.ano===y}">${y}</button>`).join('')}</div>`}

/* ---------- minhas metas ---------- */
function vMinhas(){
  const gs=S.minhas.filter(g=>anoDe(g)===S.ano).sort(porData);let h='<div class="stack">'+vAnosChips(S.minhas);
  if(S.boas)h+=`<div class="card stack" style="border-color:var(--mar)"><div><p class="rot">Boas-vindas</p><h2 style="margin:0 0 6px">Pra acompanhar, não pra cobrar</h2><p style="margin:0">Aqui você guarda as metas do ano e, se quiser, vai marcando o caminho. No final do ano, quem quiser se junta pra ver o que cada um viveu ou aproveita o momento de introspecção pra refletir sobre o ano que passou e o ano que virá.</p></div>
    <ol class="passos" style="margin:0"><li><strong>Escreva suas metas</strong> e escolha quem vê cada uma: só você, algumas pessoas ou o grupo.</li><li><strong>Ao incluir uma meta</strong>, escolha se você quer que o app te ajude nesse caminho.</li><li><strong>Veja o mural</strong> com as metas que o pessoal abriu pra você e não esqueça de apoiar os outros.</li></ol><div><button id="b-boas">Entendi</button></div></div>`;
  if(S.aviso)h+=`<div class="aviso stack" style="background:var(--sol-c)"><div><p class="rot" style="color:var(--dende-t)">Antes de escrever</p><p style="margin:0">Evite colocar aqui <strong>diagnósticos, dinheiro, senhas</strong> ou qualquer coisa que você não contaria a um amigo próximo.</p></div>
    <ul class="passos" style="margin:0;font-size:15px;line-height:1.55"><li>Só você edita as suas metas. Ninguém mais consegue mudar o que é seu.</li><li>“Só eu” fica visível só pra você, e “Algumas pessoas”, só pra quem você escolher.</li><li>Os dados ficam no Firebase, um serviço do Google.</li></ul><div><button id="b-aviso">Entendi</button></div></div>`;
  if(S.pendente?.metas?.length)h+=`<div class="card destaque quente stack"><div><p class="rot" style="color:var(--dende-t)">Metas anotadas pra você</p><h3>Quem organiza anotou ${S.pendente.metas.length} meta${S.pendente.metas.length>1?'s':''} sua${S.pendente.metas.length>1?'s':''}</h3></div><ul class="ck">${S.pendente.metas.map(g=>`<li><strong>${esc(g.titulo)}</strong>${g.porque?`<br><span class="meta">${esc(g.porque)}</span>`:''}</li>`).join('')}</ul><p class="meta" style="margin:0">Elas entram como “Só eu”. Depois você muda o que quiser.</p><div><button class="pri" id="b-importa">Trazer pras minhas metas</button></div></div>`;
  if(!gs.length&&!S.novo)h+=`<div class="card vazio"><p class="rot">Comece por aqui</p><p class="big">Qual é a primeira meta do seu ${S.ano}?</p><p class="meta" style="max-width:52ch">Pode ser grande ou pequena.</p><div style="height:12px"></div><button class="pri" id="b-novo">Escrever minha primeira meta</button></div>`;
  h+=gs.map(vGoal).join('');
  if(S.novo)h+=vForm();else if(gs.length)h+=`<div><button class="pri" id="b-novo">+ Nova meta</button></div>`;
  const cnt=v=>gs.filter(g=>g.vis===v).length;
  if(gs.length)h+=`<p class="meta">${gs.length} meta${gs.length>1?'s':''} · ${cnt('grupo')} pro grupo · ${cnt('algumas')} pra algumas pessoas · ${cnt('privada')} só sua${cnt('privada')!==1?'s':''}. <button class="leve" id="b-aviso-ver" style="min-height:32px;padding:0 4px">Sobre privacidade</button></p>`;
  return h+'</div>';
}
function vGoal(g){
  const st=STATUS[stDe(g)],ab=S.aberta===g.id,ck=g.checkins||[],p=g.progresso||0;
  const selo=g.vis==='grupo'?'<span class="selo s-info">Pro grupo</span>':g.vis==='algumas'?`<span class="selo s-parte">Algumas pessoas · ${(g.leitores||[]).length}</span>`:'<span class="selo s-neutro">Só eu</span>';
  return `<article class="card goal" style="--cor:${corArea(g.area)}"><div class="faixa"></div><button class="top" data-abre="${esc(g.id)}" aria-expanded="${ab}">
    <span class="row"><span class="sp gt">${esc(g.titulo)}</span>${selo}</span>
    <span class="row"><span class="bar" aria-hidden="true"><i style="width:${p}%"></i></span><span class="num">${p}%</span></span>
    <span class="row meta"><span class="area">${esc(g.area)}</span><span>${acomp(g)?`${g.recorrente?ritmo(g.porSemana||1)+' · ':''}${ck.length} dia${ck.length!==1?'s':''} marcado${ck.length!==1?'s':''}${ck[0]?` · último ${rel(ck[0].d)}`:''}`:'Sem acompanhamento'}</span><span class="sp"></span><span class="selo ${st[1]}">${st[0]}</span></span></button>${ab?vDet(g):''}</article>`}
function vDet(g){const id=g.id;
  let h=`<div class="det">${acomp(g)?'':`<section><p style="margin:0">Você escolheu não acompanhar essa meta pelo app. Ela fica aqui pra você revisar no fim do ano.</p><div style="margin-top:10px"><button class="leve" data-acomp="${esc(id)}|1">Quero que o app me ajude nessa meta</button></div></section>`}${!acomp(g)?'':`<section><div class="row"><h2 class="sp" style="margin:0">Calendário</h2>${(g.checkins||[])[0]?.d===hoje()?'<span class="selo s-feito">✓ Feito hoje</span>':''}</div>
    <p class="meta">Toque num dia pra marcar o que você fez. Tocando de novo, dá pra escrever o que foi ou desmarcar.</p>
    <div class="row"><input id="ck-${esc(id)}" maxlength="200" placeholder="O que você fez hoje (opcional)" value="${esc(S.ckDraft[id]||'')}" style="flex:1 1 200px"><button class="quente" data-ck="${esc(id)}">Fiz hoje</button></div>
    ${g.recorrente?(w=>`<div class="semana"><strong>Esta semana: ${w.esta} dia${w.esta!==1?'s':''} marcado${w.esta!==1?'s':''}</strong> · seu ritmo: ${ritmo(w.ps)}${w.mes?` · ${w.mes} dia${w.mes!==1?'s':''} nas últimas 4 semanas`:''}</div>`)(semana(g)):''}${vCal(g,true)}<div style="margin-top:10px"><button class="leve" data-acomp="${esc(id)}|0">Parar de acompanhar essa meta</button></div></section>`}
  <section><h2>Progresso e situação</h2><p class="meta" style="margin:-4px 0 10px">Só você vê o progresso e o calendário. Quem pode ver a meta enxerga só a situação.</p><div class="grid2"><div><label for="pg-${esc(id)}">Quanto já andou: <span id="pgv-${esc(id)}">${g.progresso||0}%</span></label><input type="range" min="0" max="100" step="5" id="pg-${esc(id)}" data-pg="${esc(id)}" value="${g.progresso||0}"></div>
    <div><label for="st-${esc(id)}">Como está</label><select id="st-${esc(id)}" data-st="${esc(id)}">${OPC.map(k=>`<option value="${k}"${stDe(g)===k?' selected':''}>${STATUS[k][0].replace(/^[✓✕] /,'')}</option>`).join('')}</select></div></div>
    ${(g.torcida||[]).length?`<p class="destaque" style="margin:16px 0 0;padding:12px 16px">Quem está apoiando você nessa meta: <strong>${(g.torcida||[]).map(u=>esc(nomeUid(u))).join(', ')}</strong></p>`:''}
    <div style="margin-top:16px"><label>Quem vê</label>${tog(id,g.vis,g.leitores)}</div>${g.porque?`<p class="meta" style="margin-top:12px"><strong>Detalhes:</strong> ${esc(g.porque)}</p>`:''}</section>
  <section><div class="row"><button class="leve" data-ed="${esc(id)}">Editar meta</button><span class="sp"></span>${S.confirma===id?`<span class="row"><span>Apagar de vez?</span><button class="quente" data-apaga="${esc(id)}">Sim, apagar</button><button class="leve" data-nao>Não</button></span>`:`<button class="leve" data-pre="${esc(id)}" style="color:var(--fita-t)">Apagar</button>`}</div>${S.editando===id?vEdit(g):''}</section></div>`;
  return h}
function tog(k,v,leit){return `<div class="toggle" role="group" aria-label="Quem vê">${Object.entries(VIS).map(([c,t])=>`<button type="button" class="${c==='privada'?'priv':c==='algumas'?'alg':''}" data-vis="${esc(k)}|${c}" aria-pressed="${v===c}">${t}</button>`).join('')}</div>${v==='algumas'?escolhe(k,leit||[]):''}`}
function escolhe(k,leit){const ps=Object.entries(S.perfis).filter(([u])=>u!==S.user.uid);
  if(!ps.length)return '<p class="meta" style="margin-top:10px">Ainda não tem ninguém pra escolher. Aparece aqui quem já entrou no app.</p>';
  return `<p class="meta" style="margin:10px 0 0">Toque em quem pode ver.</p><div class="chips">${ps.map(([u,p])=>`<button type="button" class="chip" data-leitor="${esc(k)}|${esc(u)}" aria-pressed="${leit.includes(u)}">${esc(p.apelido||'Alguém')}</button>`).join('')}</div>`}
function vCal(g,ed){const id=g.id,t=hoje(),m=S.mes[id]||t.slice(0,7),[y,mo]=m.split('-').map(Number);
  const marc=new Set((g.checkins||[]).map(c=>c.d)),off=(new Date(y,mo-1,1).getDay()+6)%7,n=new Date(y,mo,0).getDate(),sel=S.dia[id];
  const nome=new Date(y,mo-1,1).toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
  let h=`<div class="calhead"><button class="leve" data-mes="${esc(id)}|-1" aria-label="Mês anterior">‹</button><strong>${esc(nome.charAt(0).toUpperCase()+nome.slice(1))}</strong><button class="leve" data-mes="${esc(id)}|1" aria-label="Próximo mês" ${m>=t.slice(0,7)?'disabled':''}>›</button></div><div class="cal">${['S','T','Q','Q','S','S','D'].map(d=>`<span class="ds">${d}</span>`).join('')}${'<span></span>'.repeat(off)}`;
  for(let i=1;i<=n;i++){const d=m+'-'+String(i).padStart(2,'0'),on=marc.has(d);h+=`<button class="dia${d===t?' hj':''}${d===sel?' sel':''}" data-dia="${esc(id)}|${d}" aria-pressed="${on}" aria-label="${esc(fmtD(d))}${on?', feito':''}" ${d>t||(!ed&&!on)?'disabled':''}>${i}</button>`}
  h+=`</div><p class="meta" style="margin:6px 0 0">${[...marc].filter(d=>d.startsWith(m)).length} dia(s) marcado(s) neste mês</p>`;
  if(sel&&marc.has(sel)){const txt=(g.checkins||[]).filter(c=>c.d===sel).map(c=>c.t).filter(Boolean).join(' · ');
    h+=ed?`<div class="destaque" style="margin-top:10px"><p style="margin:0 0 8px"><strong>${esc(fmtD(sel))}</strong></p><label for="dn-${esc(id)}">O que você fez (opcional)</label><input id="dn-${esc(id)}" maxlength="200" placeholder="Ex.: musculação, 40 min" value="${esc(S.diaDraft[id]??txt)}"><div class="row" style="margin-top:10px"><button class="pri" data-nota="${esc(id)}|${sel}">Salvar</button><button class="leve" data-desmarca="${esc(id)}|${sel}">Desmarcar o dia</button></div></div>`
      :`<div class="destaque" style="margin-top:10px"><strong>${esc(fmtD(sel))}</strong>${txt?` · ${esc(txt)}`:''}</div>`}
  return h}
const acompCampo=(k,on)=>`<label style="display:flex;gap:10px;align-items:flex-start;margin:0;font-weight:400"><input type="checkbox" id="${k}-acomp" ${on?'checked':''} style="width:22px;min-height:22px;margin-top:2px;accent-color:var(--mar-t)"><span><strong>Quero que o app me ajude nesse caminho</strong><br><span class="meta">A meta ganha calendário pra marcar os dias e, se for de toda semana, o seu ritmo. Sem isso, ela fica só guardada pra revisão no fim do ano.</span></span></label>`;
const recCampos=(k,rec,ps)=>`<div class="grid2"><label style="display:flex;gap:10px;align-items:center;min-height:44px;margin:0"><input type="checkbox" id="${k}-rec" ${rec?'checked':''} style="width:22px;min-height:22px;accent-color:var(--mar-t)">Recorrente, de toda semana</label><div><label for="${k}-ps">Vezes por semana</label><select id="${k}-ps">${[1,2,3,4,5,6,7].map(n=>`<option value="${n}"${n===(ps||1)?' selected':''}>${n===7?'Todo dia':n+(n>1?' vezes':' vez')}</option>`).join('')}</select></div></div>`;
function vForm(){const f=S.form||(S.form={vis:'privada',leitores:[]});return `<form class="card stack" id="f-novo"><h2 style="margin:0">Nova meta</h2>
  <div><label for="f-t">A meta</label><input id="f-t" maxlength="120" required placeholder="Ex.: correr uma prova de 10 km" value="${esc(f.t||'')}"></div>
  <div><label for="f-p">Detalhes (opcional)</label><p class="meta" style="margin:-4px 0 6px">Onde, quando, primeiro passo. Só o que você contaria a um amigo próximo.</p><textarea id="f-p" maxlength="500">${esc(f.p||'')}</textarea></div>
  <div><label for="f-a">Área</label><select id="f-a">${AREAS.map(a=>`<option${a===f.a?' selected':''}>${a}</option>`).join('')}</select></div>${acompCampo('f',f.acomp!==false)}${f.acomp!==false?recCampos('f',f.rec,f.ps):''}
  <div><label>Quem vê</label>${tog('f',f.vis,f.leitores)}</div>
  <div class="row"><button class="pri" type="submit">Salvar meta</button><button type="button" class="leve" id="b-cancela">Cancelar</button></div></form>`}
function vEdit(g){return `<div class="stack" style="margin-top:12px"><div><label for="em-t">A meta</label><input id="em-t" maxlength="120" value="${esc(g.titulo)}"></div><div><label for="em-p">Detalhes</label><textarea id="em-p" maxlength="500">${esc(g.porque||'')}</textarea></div><div><label for="em-a">Área</label><select id="em-a">${AREAS.map(a=>`<option${a===g.area?' selected':''}>${a}</option>`).join('')}</select></div>${recCampos('em',g.recorrente,g.porSemana)}<div class="row"><button class="pri" data-salva="${esc(g.id)}">Salvar</button><button class="leve" data-ed="">Cancelar</button></div></div>`}

/* ---------- mural ---------- */
const nomeUid=u=>S.perfis[u]?.apelido||'Alguém';
function visiveis(){const m=new Map();for(const g of [...S.grupo,...S.comigo])m.set(g.id,g);for(const g of S.minhas)if(g.vis!=='privada')m.set(g.id,g);return [...m.values()]}
function vMural(){
  const todas=visiveis(),gs=todas.filter(g=>anoDe(g)===S.ano);if(!gs.length)return vAnosChips(todas)+`<div class="card vazio"><p class="rot">Mural do grupo · ${S.ano}</p><p class="big">Nenhuma meta aberta ainda.</p><p class="meta">Quando alguém abrir uma meta pro grupo, ou escolher você pra ver, ela aparece aqui.</p></div>`;
  const por={};for(const g of gs)(por[g.dono]=por[g.dono]||[]).push(g);
  const areas=[...new Set(gs.map(g=>g.area))];
  return `<div class="stack">${vAnosChips(todas)}${areas.length>1?`<div class="legareas">${AREAS.filter(a=>areas.includes(a)).map(a=>`<span class="area" style="--cor:${corArea(a)}">${esc(a)}</span>`).join('')}</div>`:''}<div><div class="stack">
    <p class="meta" style="margin:0">Aqui aparece só a situação de cada meta. O progresso e o calendário ficam só com a dona.</p>
    ${Object.entries(por).sort(([a],[b])=>(b===S.user.uid)-(a===S.user.uid)).map(([u,ms])=>`<article class="card pessoa"><div class="row" style="margin-bottom:6px"><span class="av" style="background:${corDe(u)}">${esc(ini(nomeUid(u)))}</span><h3 class="sp">${esc(nomeUid(u))}${u===S.user.uid?' <span class="meta">(você)</span>':''}</h3><span class="meta">${ms.length} meta${ms.length>1?'s':''}</span></div>
      ${ms.sort(porData).map(g=>{const k='m:'+g.id,ab=S.aberta===k,st=STATUS[stDe(g)];return `<div class="gl goal" style="--cor:${corArea(g.area)}"><button class="top" data-abre="${esc(k)}" aria-expanded="${ab}" style="padding:8px 4px"><span class="row"><strong class="sp">${esc(g.titulo)}</strong>${g.vis==='algumas'?`<span class="selo s-parte">${u===S.user.uid?'Algumas pessoas':'Pra poucos'}</span>`:''}<span class="selo ${st[1]}">${st[0]}</span></span>
        <span class="meta"><span class="area">${esc(g.area)}</span></span></button>
        <div class="row" style="padding:0 4px 8px">${u===S.user.uid?'':`<button class="cheer" data-apoia="${esc(g.id)}" aria-pressed="${(g.torcida||[]).includes(S.user.uid)}" style="min-height:38px;padding:6px 14px">${(g.torcida||[]).includes(S.user.uid)?'Você está apoiando':'Apoiar'}</button>`}</div>${ab?`<div style="padding:0 4px 12px">${g.porque?`<p class="meta" style="margin:0">${esc(g.porque)}</p>`:''}</div>`:''}</div>`}).join('')}</article>`).join('')}
  </div></div></div>`}

/* ---------- ano a ano ---------- */
const SEG=[['cumprida','var(--folha)','atingida'],['parte','var(--sol)','parcialmente atingida'],['andamento','var(--mar)','em andamento'],['nao_iniciada','var(--funda)','não iniciada'],['nao','var(--fita)','não atingida']];
const conta=(ms,k)=>ms.filter(g=>stDe(g)===k).length;
const pilha=ms=>`<div class="pilha" role="img" aria-label="${SEG.map(([k,,t])=>conta(ms,k)+' '+t).join(', ')}">${SEG.map(([k,c])=>conta(ms,k)?`<i style="flex:${conta(ms,k)};background:${c}"></i>`:'').join('')}</div>`;
const resumo=ms=>`${conta(ms,'cumprida')} de ${ms.length} atingida${conta(ms,'cumprida')!==1?'s':''}${conta(ms,'parte')?` · ${conta(ms,'parte')} em parte`:''}`;
function vAnos(){
  const P={},add=(key,nome,ano,ms)=>{if(!ms.length)return;const p=P[key]=P[key]||{nome,anos:{}};p.anos[ano]=(p.anos[ano]||[]).concat(ms)};
  const chave=(u,p)=>p?.eh?'e:'+p.eh:'u:'+u;const meuKey=chave(S.user.uid,S.perfil);
  const porAno=ms=>{const o={};for(const g of ms)(o[anoDe(g)]=o[anoDe(g)]||[]).push(g);return o};
  for(const [y,ms] of Object.entries(porAno(S.minhas)))add(meuKey,S.perfil?.apelido||'Você',y,ms);
  const outros={};for(const g of visiveis())if(g.dono!==S.user.uid)(outros[g.dono]=outros[g.dono]||[]).push(g);
  for(const [u,ms] of Object.entries(outros))for(const [y,gy] of Object.entries(porAno(ms)))add(chave(u,S.perfis[u]),nomeUid(u),y,gy);
  for(const a of S.arquivo)add(a.eh?'e:'+a.eh:'n:'+a.nome,a.nome,a.ano,(a.metas||[]).map((g,i)=>({...g,arq:a.id,i})));
  const ps=Object.values(P);if(!ps.length)return `<div class="card vazio"><p class="rot">Ano a ano</p><p class="big">O comparativo aparece aqui.</p></div>`;
  const anos=[...new Set(ps.flatMap(p=>Object.keys(p.anos)))].sort();
  return `<div class="stack"><div class="card"><h2>O grupo ano a ano</h2>${anos.map(y=>{const ms=ps.flatMap(p=>p.anos[y]||[]);return `<div class="ano"><strong>${y}</strong>${pilha(ms)}<span class="meta">${resumo(ms)}</span></div>`}).join('')}
    <div class="leg">${SEG.map(([,c,t])=>`<span><i style="background:${c}"></i>${t}</span>`).join('')}</div><p class="meta" style="margin:10px 0 0">Entram as suas metas e as que o pessoal abriu pra você.</p></div>
    ${ps.map(p=>`<article class="card"><div class="row"><span class="av" style="background:${corDe(p.nome)}">${esc(ini(p.nome))}</span><h3 class="sp">${esc(p.nome)}</h3></div>${Object.keys(p.anos).sort().map(y=>`<div class="ano"><strong>${y}</strong>${pilha(p.anos[y])}<span class="meta">${resumo(p.anos[y])}</span></div><details><summary>Ver as metas de ${y}</summary><ul class="ck">${p.anos[y].map(g=>`<li class="row"><span class="sp">${esc(g.titulo)}</span>${g.arq&&S.admin?`<select data-arq="${esc(g.arq)}|${g.i}" aria-label="Situação" style="width:auto;min-height:40px;padding:6px 10px">${Object.entries(STATUS).map(([k,v])=>`<option value="${k}"${(g.status||'andamento')===k?' selected':''}>${v[0].replace(/^[✓✕] /,'')}</option>`).join('')}</select>`:`<span class="selo ${STATUS[stDe(g)][1]}">${STATUS[stDe(g)][0]}</span>`}</li>`).join('')}</ul></details>`).join('')}</article>`).join('')}</div>`}

/* ---------- administração ---------- */
function vAdm(){const A=S.adm;
  const semente=!S.pendentes.some(p=>p.apelido===SEMENTE.apelido);
  return `<div class="stack">
  <div class="card stack"><div><p class="rot">Convites</p><h2 style="margin:0">Quem pode entrar</h2><p class="meta" style="margin:6px 0 0">Só entra quem estiver nesta lista. Cada pessoa edita apenas as próprias metas.</p></div>
    <form class="row" id="f-conv"><input id="cv-e" type="email" placeholder="e-mail da pessoa" required style="flex:1 1 220px"><button class="pri" type="submit">Convidar</button></form>
    ${S.convites.length?`<table class="tbl"><tbody>${S.convites.map(c=>`<tr><td>${esc(c.id)}</td><td style="text-align:right"><button class="leve" data-desconv="${esc(c.id)}" style="color:var(--fita-t)">Remover</button></td></tr>`).join('')}</tbody></table>`:'<p class="meta" style="margin:0">Ninguém convidado ainda.</p>'}</div>
  <div class="card stack"><div><p class="rot">Metas anotadas</p><h2 style="margin:0">Anotar metas pra alguém</h2><p class="meta" style="margin:6px 0 0">Quando a pessoa entrar com esse e-mail, ela traz as metas pra conta dela. Só ela e você veem antes disso.</p></div>
    ${semente?`<div class="destaque stack"><p style="margin:0"><strong>Metas da ${esc(SEMENTE.apelido)}</strong>, anotadas no Claude: ${SEMENTE.metas.map(m=>esc(m.titulo)).join(' · ')}.</p><div class="row"><input id="sd-e" type="email" placeholder="e-mail da ${esc(SEMENTE.apelido)}" style="flex:1 1 220px"><button class="pri" id="b-semente">Mandar pra ela</button></div></div>`:''}
    <form class="stack" id="f-pend"><div class="grid2"><div><label for="pd-e">E-mail</label><input id="pd-e" type="email" required></div><div><label for="pd-a">Apelido</label><input id="pd-a" maxlength="40"></div></div>
      <div><label for="pd-m">Metas, uma por linha</label><textarea id="pd-m" rows="5" placeholder="Correr 5 km | detalhes opcionais depois da barra"></textarea></div><button class="pri" type="submit">Salvar e convidar</button></form>
    ${S.pendentes.length?`<table class="tbl"><tbody>${S.pendentes.map(p=>`<tr><td><strong>${esc(p.apelido||p.id)}</strong><br><span class="meta">${esc(p.id)} · ${(p.metas||[]).length} meta(s) esperando</span></td><td style="text-align:right"><button class="leve" data-delpend="${esc(p.id)}" style="color:var(--fita-t)">Apagar</button></td></tr>`).join('')}</tbody></table>`:''}</div>
  <div class="card stack"><div><p class="rot">Anos anteriores</p><h2 style="margin:0">Metas de outros anos</h2><p class="meta" style="margin:6px 0 0">Ficam visíveis só pra você até você marcar “Mostrar pro grupo”. A situação de cada uma você marca na aba Ano a ano.</p></div>
    <form class="stack" id="f-arq"><div class="grid2"><div><label for="aq-n">Nome</label><input id="aq-n" required maxlength="60"></div><div><label for="aq-y">Ano</label><input id="aq-y" type="number" min="2000" max="${ANO}" value="${ANO-1}" required></div></div>
      <div><label for="aq-e">E-mail da pessoa (opcional)</label><input id="aq-e" type="email"><p class="meta" style="margin:4px 0 0">Com o e-mail, essas metas ficam na mesma linha das metas de ${ANO} dela.</p></div><div><label for="aq-m">Metas, uma por linha</label><textarea id="aq-m" rows="5" required></textarea></div><button class="pri" type="submit">Adicionar</button></form>
    ${S.arquivo.length?`<table class="tbl"><tbody>${S.arquivo.map(a=>`<tr><td><strong>${esc(a.nome)}</strong> · ${esc(a.ano)}<br><span class="meta">${(a.metas||[]).length} meta(s)</span></td><td style="text-align:right"><button class="leve" data-arqvis="${esc(a.id)}">${a.visivel?'Esconder do grupo':'Mostrar pro grupo'}</button><button class="leve" data-delarq="${esc(a.id)}" style="color:var(--fita-t)">Apagar</button></td></tr>`).join('')}</tbody></table>`:''}</div>
  </div>`}

/* ---------- ações ---------- */
function acha(id){return S.minhas.find(g=>g.id===id)}
const PRIV=['progresso','checkins'];
const privRef=id=>doc(db,'metas',id,'privado','acomp');
async function salvaMeta(id,patch){const g=acha(id);if(!g)return;Object.assign(g,patch);
  const pv={},mn={};for(const [k,v] of Object.entries(patch))(PRIV.includes(k)?pv:mn)[k]=v;
  if(Object.keys(pv).length)S.privs[id]={...(S.privs[id]||{}),...pv};render();
  try{if(Object.keys(pv).length)await setDoc(privRef(id),{dono:S.user.uid,...pv},{merge:true});
    if(Object.keys(mn).length)await updateDoc(metaRef(id),{...mn,atualizada:Date.now()})}catch(e){falha(e)}}
function metaNova(m,extra){return {dono:S.user.uid,titulo:String(m.titulo||'').slice(0,120),porque:String(m.porque||'').slice(0,500),area:AREAS.includes(m.area)?m.area:'Outra',recorrente:!!m.recorrente,porSemana:m.recorrente?(+m.porSemana||1):0,vis:'privada',leitores:[],status:'nao_iniciada',torcida:[],acompanhar:m.acompanhar!==false,ano:S.ano,criada:Date.now(),atualizada:Date.now(),...extra}}
const linhasMetas=t=>t.split('\n').map(l=>l.trim()).filter(Boolean).slice(0,30).map(l=>{const [a,...b]=l.split('|');return {titulo:a.trim(),porque:b.join('|').trim(),area:'Outra'}});

root.addEventListener('input',e=>{const t=e.target,id=t.id||'';
  if(S.form&&['f-t','f-p'].includes(id))S.form[id.slice(2)]=t.value;
  if(id==='lg-e')S.login.email=t.value;else if(id==='lg-s')S.login.senha=t.value;
  else if(id.startsWith('ck-'))S.ckDraft[id.slice(3)]=t.value;else if(id.startsWith('dn-'))S.diaDraft[id.slice(3)]=t.value;
  else if(t.dataset.pg){const o=document.getElementById('pgv-'+t.dataset.pg);if(o)o.textContent=t.value+'%'}});
root.addEventListener('change',e=>{const t=e.target;
  if(S.form&&t.id==='f-a')S.form.a=t.value;if(S.form&&t.id==='f-acomp'){S.form.acomp=t.checked;render()}if(S.form&&t.id==='f-rec')S.form.rec=t.checked;if(S.form&&t.id==='f-ps')S.form.ps=+t.value;
  if(t.dataset.pg)salvaMeta(t.dataset.pg,{progresso:+t.value});else if(t.dataset.st)salvaMeta(t.dataset.st,{status:t.value});
  else if(t.dataset.arq){const [id,i]=t.dataset.arq.split('|'),a=S.arquivo.find(x=>x.id===id);if(!a)return;const metas=(a.metas||[]).map((g,j)=>j===+i?{...g,status:t.value}:g);a.metas=metas;render();updateDoc(doc(db,'arquivo',id),{metas}).catch(falha)}});
root.addEventListener('keydown',e=>{const t=e.target;if(e.key!=='Enter')return;
  if(t.id?.startsWith('ck-')){e.preventDefault();root.querySelector(`[data-ck="${CSS.escape(t.id.slice(3))}"]`)?.click()}
  else if(t.id?.startsWith('dn-')){e.preventDefault();root.querySelector(`[data-nota^="${CSS.escape(t.id.slice(3))}|"]`)?.click()}});
root.addEventListener('submit',async e=>{e.preventDefault();const f=e.target;
  try{
  if(f.id==='f-login'){const L=S.login;L.msg='';const em=normEmail(L.email);
    try{if(L.modo==='criar'){const c=await createUserWithEmailAndPassword(auth,em,L.senha);await sendEmailVerification(c.user)}else await signInWithEmailAndPassword(auth,em,L.senha);L.senha=''}
    catch(err){L.msg={'auth/invalid-credential':'E-mail ou senha não conferem.','auth/wrong-password':'E-mail ou senha não conferem.','auth/user-not-found':'Não achei conta com esse e-mail. Toque em “Criar conta”.','auth/email-already-in-use':'Esse e-mail já tem conta. Toque em “Já tenho conta”.','auth/weak-password':'Use uma senha com pelo menos 6 caracteres.'}[err.code]||'Não deu certo. Confira os dados e tente de novo.';render()}}
  else if(f.id==='f-perfil'){const ap=$('#pf-a').value.trim().slice(0,40);if(!ap)return;const p={apelido:ap,criado:Date.now(),eh:await hashEmail(S.email)};await setDoc(doc(db,'perfis',S.user.uid),p,{merge:true});S.perfil=p;S.fase='app';ligar();render()}
  else if(f.id==='f-novo'){const t=$('#f-t').value.trim();if(!t)return;const ac=$('#f-acomp').checked,rec=ac&&!!$('#f-rec')?.checked,F=S.form||{vis:'privada',leitores:[]};
    const id=novoId(),g=metaNova({titulo:t,porque:$('#f-p').value,area:$('#f-a').value,recorrente:rec,porSemana:rec?+$('#f-ps').value:0,acompanhar:ac},{vis:F.vis,leitores:F.vis==='algumas'?F.leitores:[]});
    S.novo=false;S.form=null;S.aberta=id;render();const bt=writeBatch(db);bt.set(metaRef(id),g);bt.set(privRef(id),{dono:S.user.uid,progresso:0,checkins:[]});await bt.commit()}
  else if(f.id==='f-conv'){const em=normEmail($('#cv-e').value);if(!em)return;await setDoc(doc(db,'acesso',em),{em:Date.now()});S.ok=em+' foi convidado.';render()}
  else if(f.id==='f-pend'){const em=normEmail($('#pd-e').value),ms=linhasMetas($('#pd-m').value);if(!em||!ms.length)return;
    const b=writeBatch(db);b.set(doc(db,'pendentes',em),{apelido:$('#pd-a').value.trim(),metas:ms,em:Date.now()});b.set(doc(db,'acesso',em),{em:Date.now()});await b.commit();S.ok='Metas salvas e '+em+' convidado.';render()}
  else if(f.id==='f-arq'){const ms=linhasMetas($('#aq-m').value).map(m=>({titulo:m.titulo,status:'nao_iniciada'}));if(!ms.length)return;
    const ae=normEmail($('#aq-e').value);await setDoc(doc(db,'arquivo',novoId()),{nome:$('#aq-n').value.trim(),ano:+$('#aq-y').value,metas:ms,visivel:false,em:Date.now(),...(ae?{eh:await hashEmail(ae)}:{})});S.ok='Metas antigas adicionadas.';render()}
  }catch(err){falha(err)}});
root.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  try{
  if(d.tab){S.tab=d.tab;render()}
  else if(d.acomp){const [k,v]=d.acomp.split('|');salvaMeta(k,{acompanhar:v==='1'})}
  else if(d.apoia){const g=visiveis().find(x=>x.id===d.apoia);if(!g)return;const eu=S.user.uid,tem=(g.torcida||[]).includes(eu);g.torcida=tem?(g.torcida||[]).filter(x=>x!==eu):[...(g.torcida||[]),eu];render();await updateDoc(metaRef(g.id),{torcida:tem?arrayRemove(eu):arrayUnion(eu)})}
  else if(d.ano){S.ano=+d.ano;S.aberta=null;render()}
  else if(b.id==='x-erro'){S.erro=null;render()}else if(b.id==='x-ok'){S.ok=null;render()}
  else if(b.id==='b-google'){S.login.msg='';try{await signInWithPopup(auth,new GoogleAuthProvider())}catch(err){if(err.code!=='auth/popup-closed-by-user'){S.login.msg='Não deu certo entrar com Google. Tente de novo.';render()}}}
  else if(b.id==='b-modo'){S.login.modo=S.login.modo==='criar'?'entrar':'criar';S.login.msg='';render()}
  else if(b.id==='b-esqueci'){const em=normEmail(S.login.email);if(!em){S.login.msg='Escreva seu e-mail primeiro.';render();return}await sendPasswordResetEmail(auth,em);S.login.msg='Se esse e-mail tiver conta, chega um link pra criar uma senha nova.';render()}
  else if(b.id==='b-sair'){await signOut(auth)}
  else if(b.id==='b-jaconf'){await auth.currentUser.reload();await auth.currentUser.getIdToken(true);entrar(auth.currentUser)}
  else if(b.id==='b-reenv'){await sendEmailVerification(auth.currentUser);S.ok='Mandei o link de novo.';render()}
  else if(b.id==='b-denovo')entrar(auth.currentUser);
  else if(b.id==='b-boas'){S.boas=false;gravaLS('m27-boas','0');render()}
  else if(b.id==='b-aviso'){S.aviso=false;gravaLS('m27-aviso','0');render()}
  else if(b.id==='b-aviso-ver'){S.aviso=true;render();window.scrollTo({top:0})}
  else if(b.id==='b-novo'){S.novo=true;S.form={vis:'privada',leitores:[]};render();$('#f-t')?.focus()}
  else if(b.id==='b-cancela'){S.novo=false;S.form=null;render()}
  else if(b.id==='b-importa'){const ms=S.pendente.metas||[],bt=writeBatch(db),base=Date.now();
    ms.forEach((m,i)=>{const id=novoId();bt.set(metaRef(id),metaNova(m,{criada:base+i}));bt.set(privRef(id),{dono:S.user.uid,progresso:0,checkins:[]})});bt.delete(doc(db,'pendentes',S.email));await bt.commit();S.pendente=null;S.ok=ms.length+' metas trazidas pra sua conta.';render()}
  else if(d.abre!==undefined){S.aberta=S.aberta===d.abre?null:d.abre;S.editando=null;S.confirma=null;render()}
  else if(d.vis){const [k,v]=d.vis.split('|');if(k==='f'){S.form.vis=v;render()}else salvaMeta(k,{vis:v,...(v!=='algumas'?{leitores:[]}:{})})}
  else if(d.leitor){const [k,u]=d.leitor.split('|');const tg=l=>l.includes(u)?l.filter(x=>x!==u):[...l,u];if(k==='f'){S.form.leitores=tg(S.form.leitores);render()}else{const g=acha(k);if(g)salvaMeta(k,{leitores:tg(g.leitores||[])})}}
  else if(d.ck){const g=acha(d.ck);if(!g)return;const ant=(g.checkins||[]).find(x=>x.d===hoje());const c={d:hoje(),t:(S.ckDraft[d.ck]||'').trim().slice(0,200)||ant?.t||''};S.ckDraft[d.ck]='';salvaMeta(d.ck,{checkins:ordCk([c,...(g.checkins||[]).filter(x=>x.d!==c.d)])})}
  else if(d.mes){const [k,dx]=d.mes.split('|'),[y,m]=(S.mes[k]||hoje().slice(0,7)).split('-').map(Number);S.mes[k]=iso(new Date(y,m-1+(+dx),1)).slice(0,7);S.dia[k]=null;render()}
  else if(d.dia){const i=d.dia.lastIndexOf('|'),k=d.dia.slice(0,i),dd=d.dia.slice(i+1),g=acha(k);S.diaDraft[k]=undefined;
    if(!g||(g.checkins||[]).some(c=>c.d===dd)){S.dia[k]=S.dia[k]===dd?null:dd;render()}else{S.dia[k]=dd;salvaMeta(k,{checkins:ordCk([{d:dd,t:''},...(g.checkins||[])])})}}
  else if(d.nota){const i=d.nota.lastIndexOf('|'),k=d.nota.slice(0,i),dd=d.nota.slice(i+1),g=acha(k);if(!g)return;const t=(S.diaDraft[k]??'').trim().slice(0,200);S.diaDraft[k]=undefined;salvaMeta(k,{checkins:ordCk([{d:dd,t},...(g.checkins||[]).filter(c=>c.d!==dd)])})}
  else if(d.desmarca){const i=d.desmarca.lastIndexOf('|'),k=d.desmarca.slice(0,i),dd=d.desmarca.slice(i+1),g=acha(k);if(!g)return;S.dia[k]=null;salvaMeta(k,{checkins:(g.checkins||[]).filter(c=>c.d!==dd)})}
  else if(d.ed!==undefined){S.editando=d.ed||null;render()}
  else if(d.salva){const t=$('#em-t').value.trim();if(!t)return;const rec=$('#em-rec').checked;S.editando=null;salvaMeta(d.salva,{titulo:t,porque:$('#em-p').value.trim(),area:$('#em-a').value,recorrente:rec,porSemana:rec?+$('#em-ps').value:0})}
  else if(d.pre){S.confirma=d.pre;render()}else if(d.nao!==undefined){S.confirma=null;render()}
  else if(d.apaga){const id=d.apaga;S.base=S.base.filter(g=>g.id!==id);junta();S.confirma=null;S.aberta=null;render();const bt=writeBatch(db);bt.delete(privRef(id));bt.delete(metaRef(id));await bt.commit()}
  else if(d.desconv){await deleteDoc(doc(db,'acesso',d.desconv))}
  else if(d.delpend){await deleteDoc(doc(db,'pendentes',d.delpend))}
  else if(d.arqvis){const a=S.arquivo.find(x=>x.id===d.arqvis);if(a)await updateDoc(doc(db,'arquivo',a.id),{visivel:!a.visivel})}
  else if(d.delarq){await deleteDoc(doc(db,'arquivo',d.delarq))}
  else if(b.id==='b-semente'){const em=normEmail($('#sd-e').value);if(!em){S.erro='Escreva o e-mail da '+SEMENTE.apelido+'.';render();return}
    const bt=writeBatch(db);bt.set(doc(db,'pendentes',em),{apelido:SEMENTE.apelido,metas:SEMENTE.metas,em:Date.now()});bt.set(doc(db,'acesso',em),{em:Date.now()});await bt.commit();S.ok='Metas da '+SEMENTE.apelido+' salvas e '+em+' convidado.';render()}
  }catch(err){falha(err)}});

/* ---------- sessão ---------- */
const privSubs=new Map(),migrados=new Set();
function junta(){S.minhas=S.base.map(g=>{const p=S.privs[g.id];return {...g,progresso:p?.progresso??g.progresso??0,checkins:p?.checkins??g.checkins??[]}});render()}
function sincPriv(){const ids=new Set(S.base.map(g=>g.id));
  for(const [id,un] of privSubs)if(!ids.has(id)){try{un()}catch{}privSubs.delete(id)}
  for(const id of ids)if(!privSubs.has(id))privSubs.set(id,onSnapshot(privRef(id),sn=>{S.privs[id]=sn.exists()?sn.data():null;migra(id);junta()},e=>console.error(e)))}
async function migra(id){const g=S.base.find(x=>x.id===id);if(!g||migrados.has(id)||(!('progresso' in g)&&!('checkins' in g)))return;migrados.add(id);
  const p=S.privs[id]||{};try{const bt=writeBatch(db);bt.set(privRef(id),{dono:S.user.uid,progresso:p.progresso??g.progresso??0,checkins:p.checkins??g.checkins??[]},{merge:true});bt.update(metaRef(id),{progresso:deleteField(),checkins:deleteField()});await bt.commit()}catch(e){console.error(e)}}
function ligar(){
  pararSubs();const uid=S.user.uid,col=collection(db,'metas'),lista=sn=>sn.docs.map(d=>({...d.data(),id:d.id}));
  subs.push(onSnapshot(query(col,where('dono','==',uid)),sn=>{S.base=lista(sn);sincPriv();junta()},falha));
  subs.push(onSnapshot(query(col,where('vis','==','grupo')),sn=>{S.grupo=lista(sn);render()},falha));
  subs.push(onSnapshot(query(col,where('leitores','array-contains',uid)),sn=>{S.comigo=lista(sn);render()},falha));
  subs.push(onSnapshot(collection(db,'perfis'),sn=>{S.perfis=Object.fromEntries(sn.docs.map(d=>[d.id,d.data()]));render()},falha));
  subs.push(onSnapshot(S.admin?collection(db,'arquivo'):query(collection(db,'arquivo'),where('visivel','==',true)),sn=>{S.arquivo=lista(sn);render()},falha));
  getDoc(doc(db,'pendentes',S.email)).then(s=>{S.pendente=s.exists()?s.data():null;render()}).catch(()=>{});
  if(S.admin){subs.push(onSnapshot(collection(db,'acesso'),sn=>{S.convites=sn.docs.map(d=>({id:d.id}));render()},falha));
    subs.push(onSnapshot(collection(db,'pendentes'),sn=>{S.pendentes=lista(sn);render()},falha))}
}
async function entrar(u){
  pararSubs();S.user=u;S.erro=null;
  if(!u){S.fase='login';render();return}
  S.email=normEmail(u.email);S.admin=false;
  if(!u.emailVerified){S.fase='verificar';render();return}
  /* só a administradora consegue listar os convites: é assim que o app reconhece quem administra, sem e-mail no código */
  try{await getDocs(query(collection(db,'acesso'),limit(1)));S.admin=true}catch{S.admin=false}
  try{S.convidado=S.admin||(await getDoc(doc(db,'acesso',S.email))).exists()}catch{S.convidado=false}
  if(!S.convidado){S.fase='fora';render();return}
  try{const p=await getDoc(doc(db,'perfis',S.user.uid));S.perfil=p.exists()?p.data():null}catch{S.perfil=null}
  if(!S.perfil){S.fase='perfil';render();return}
  if(!S.perfil.eh){try{const eh=await hashEmail(S.email);await setDoc(doc(db,'perfis',S.user.uid),{eh},{merge:true});S.perfil.eh=eh}catch{}}
  S.fase='app';ligar();render();
}
render();
if(configurado)onAuthStateChanged(auth,entrar);
