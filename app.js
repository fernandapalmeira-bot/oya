import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {getAuth,onAuthStateChanged,GoogleAuthProvider,signInWithPopup,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,signOut} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {getFirestore,collection,doc,getDoc,setDoc,updateDoc,deleteDoc,deleteField,arrayUnion,arrayRemove,query,where,onSnapshot,writeBatch,getDocs,limit,increment} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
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
STATUS.mudou=['Mudou de rumo','s-mudou'];
const FINAIS=['cumprida','parte','nao','mudou'];
const FIM_TXT={cumprida:'Realizada',parte:'Em parte',nao:'Não dessa vez',mudou:'Mudou de rumo'};
const PONTO_FIM={cumprida:'var(--folha)',parte:'var(--sol)',nao:'var(--fita)',mudou:'var(--dende)'};
const comecou=g=>!!g.antecipada||hoje()>=`${anoDe(g)}-01-01`;
const stDe=g=>comecou(g)&&STATUS[g.status]?g.status:'nao_iniciada';
const VIS={privada:'Só eu',algumas:'Algumas pessoas',grupo:'O grupo'};
const anoDasMetas=()=>{const d=new Date();return d.getMonth()===11?d.getFullYear()+1:d.getFullYear()};
const ANO=anoDasMetas();
/* em dezembro, fecha-se o ano que termina; o gradil segue sendo o desse ano (o jogo começou em 2027) */
const ANO_FECHA=new Date().getMonth()===11?ANO-1:null;
const GRADIL_ANO=(new Date().getMonth()===11&&ANO-1>=2027)?ANO-1:ANO;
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
/* tipos de meta */
const TIPOS={uma:['Fazer uma vez','Uma conquista ou entrega, com prazo se quiser'],quantidade:['Chegar a um número','Ex.: ler 12 livros'],frequencia:['Com frequência','Todo dia, toda semana ou todo mês'],etapas:['Por etapas','Uma lista de passos até chegar lá'],deixar:['Deixar de fazer','Marcar os dias em que conseguiu']};
const tipoDe=g=>TIPOS[g.tipo]?g.tipo:(g.recorrente?'frequencia':'uma');
const freqDe=g=>['dia','semana','mes'].includes(g.freq)?g.freq:'semana';
const vezesDe=g=>freqDe(g)==='dia'?1:Math.max(1,+g.vezes||+g.porSemana||1);
const ritmoDe=g=>{const f=freqDe(g),v=vezesDe(g);return f==='dia'||(f==='semana'&&v===7)?'todo dia':f==='semana'?(v===1?'1x por semana':v+'x por semana'):(v===1?'1x por mês':v+'x por mês')};
const dLonga=d=>d.toLocaleDateString('pt-BR',{day:'numeric',month:'short',year:'numeric'}).replace('.','');
const quando=ms=>ms?dLonga(new Date(ms)):'';
const prazoTxt=p=>{if(!p)return '';const n=Math.round((dt(p)-dt(hoje()))/864e5),d=dLonga(dt(p));
  return n>60?`até ${d} · faltam ${Math.round(n/30)} meses`:n>1?`até ${d} · faltam ${n} dias`:n===1?`até ${d} · falta 1 dia`:n===0?`até hoje`:`prazo era ${d}`};
const LOCK=['titulo','porque','area','tipo','alvo','unid','prazo','freq','vezes','recorrente','porSemana'];
/* resumo do tipo, como aparece na revisão e nos pedidos */
function resumoTipo(g){const t=tipoDe(g);
  if(t==='quantidade')return `${TIPOS[t][0]} · ${g.alvo||'?'}${g.unid?' '+g.unid:''}`;
  if(t==='frequencia')return `${TIPOS[t][0]} · ${ritmoDe(g)}`;
  if(t==='uma')return TIPOS[t][0]+(g.prazo?` · até ${dLonga(dt(g.prazo))}`:'');
  return TIPOS[t][0]}
/* progresso em %, ou null quando o tipo não tem barra */
function prog(g){const t=tipoDe(g);
  if(t==='quantidade')return Math.min(100,Math.round((g.conta||0)/(g.alvo||1)*100));
  if(t==='etapas'){const s=g.subtarefas||[];return s.length?Math.round(s.filter(x=>x.f).length/s.length*100):0}
  if(t==='uma')return g.progresso||0;return null}
function periodo(g){const f=freqDe(g),v=vezesDe(g),t=hoje(),ds=new Set((g.checkins||[]).map(c=>c.d));
  const i0=f==='dia'?t:f==='semana'?inicioSem(t):t.slice(0,8)+'01',n=[...ds].filter(d=>d>=i0&&d<=t).length;
  return f==='dia'?(n?'Hoje: feito ✓':'Hoje: ainda não marcado'):`${f==='semana'?'Esta semana':'Este mês'}: ${n} de ${v}`}
/* linha curta do cartão */
function linha(g){const t=tipoDe(g),ck=g.checkins||[],s=g.subtarefas||[];
  if(!comecou(g))return `Começa em 1º de jan de ${anoDe(g)}`+(t==='etapas'&&s.length?` · ${s.length} etapa${s.length>1?'s':''} planejada${s.length>1?'s':''}`:'');
  if(t==='etapas')return s.length?`${s.filter(x=>x.f).length} de ${s.length} etapas`:'Escreva as etapas';
  if(!acomp(g))return 'Sem acompanhamento'+(g.prazo?' · '+prazoTxt(g.prazo):'');
  if(t==='quantidade')return `${g.conta||0} de ${g.alvo||'?'}${g.unid?' '+g.unid:''}`;
  if(t==='frequencia')return `${ritmoDe(g)} · ${periodo(g)}`;
  if(t==='deixar')return `${ck.length} dia${ck.length!==1?'s':''} em que você conseguiu`;
  return [g.prazo?prazoTxt(g.prazo):'',`${ck.length} dia${ck.length!==1?'s':''} marcado${ck.length!==1?'s':''}`].filter(Boolean).join(' · ')}
/* limpa os campos de uma meta vindos do formulário */
function campos(f){const tipo=TIPOS[f.tipo]?f.tipo:'uma',freq=['dia','semana','mes'].includes(f.freq)?f.freq:'semana';
  const vz=freq==='dia'?1:Math.min(freq==='semana'?7:31,Math.max(1,parseInt(f.vezes)||1));
  return {titulo:String(f.t||'').trim().slice(0,120),porque:String(f.p||'').trim().slice(0,500),area:AREAS.includes(f.a)?f.a:'Outra',tipo,
    alvo:tipo==='quantidade'?Math.min(100000,Math.max(1,parseInt(f.alvo)||0)):0,unid:tipo==='quantidade'?String(f.unid||'').trim().slice(0,24):'',
    prazo:tipo==='uma'&&/^\d{4}-\d{2}-\d{2}$/.test(f.prazo||'')?f.prazo:'',freq:tipo==='frequencia'?freq:'',vezes:tipo==='frequencia'?vz:0,
    recorrente:tipo==='frequencia',porSemana:tipo==='frequencia'?(freq==='dia'?7:freq==='semana'?vz:0):0}}
const deMeta=g=>({t:g.titulo,p:g.porque||'',a:g.area,tipo:tipoDe(g),alvo:g.alvo||'',unid:g.unid||'',prazo:g.prazo||'',freq:freqDe(g),vezes:vezesDe(g)});
const lerLS=(k,d)=>{try{return localStorage.getItem(k)??d}catch{return d}};
const gravaLS=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};

/* metas anotadas no Claude, prontas pra mandar pra Duda */
const SEMENTE={apelido:'Duda',nome:'Maria Eduarda Crusoé',metas:[
  {titulo:'Passar na residência de anestesia',area:'Trabalho',porque:'Quer fazer a prova do SUS Bahia. O primeiro passo é começar a estudar.'},
  {titulo:'Voltar a trabalhar em enfermaria',area:'Trabalho',porque:'O quanto antes. Sente que o que precisa já está fazendo.'},
  {titulo:'Praticar atividade física toda semana',area:'Saúde e corpo',porque:'Pelo menos uma vez por semana, com musculação e canoa.',tipo:'frequencia',freq:'semana',vezes:1},
  {titulo:'Começar uma atividade física nova',area:'Saúde e corpo',porque:'Opções: futevôlei, vôlei de praia ou beach tennis.'},
  {titulo:'Comer mais comida de verdade e não pular refeições',area:'Saúde e corpo',porque:'Faz parte de cuidar mais da saúde, com foco na alimentação.'},
  {titulo:'Responder mensagens',area:'Relações',porque:'Principalmente dos pais e da avó.'}]};

/* ---------- estado ---------- */
const S={base:[],privs:{},ano:ANO,fase:'carregando',user:null,email:'',admin:false,convidado:null,perfil:null,tab:'minhas',
  minhas:[],grupo:[],comigo:[],perfis:{},pendente:null,arquivo:[],convites:[],pendentes:[],
  aberta:null,mes:{},dia:{},diaDraft:{},ckDraft:{},subDraft:{},novo:false,form:null,ped:null,meusPed:{},pedidos:[],minhasSug:[],sugs:[],sug:{tipo:'ideia',t:''},sugResp:{},resp:{},confirma:null,erro:null,ok:null,
  login:{modo:'entrar',email:'',senha:'',msg:''},boas:lerLS('m27-boas','1')==='1',aviso:lerLS('m27-aviso','1')==='1',adm:{}};
const subs=[];const pararSubs=()=>{while(subs.length)try{subs.pop()()}catch{};try{for(const un of privSubs.values())un();privSubs.clear()}catch{}};

/* ---------- firebase ---------- */
const configurado=firebaseConfig&&firebaseConfig.apiKey&&!String(firebaseConfig.apiKey).startsWith('COLE');
let auth,db;
if(configurado){const app=initializeApp(firebaseConfig);auth=getAuth(app);db=getFirestore(app)}
const falha=(e,txt)=>{console.error(e);S.erro=txt||(e?.code==='permission-denied'?'O app não deixou salvar isso (permissão). Tire um print e mande pra Nanda.':'Não consegui salvar agora. Confira a internet e tente de novo.')+(e?.code&&!txt?` (código: ${e.code})`:'');render()};
const metaRef=id=>doc(db,'metas',id);

/* ---------- render ---------- */
function render(){
  if(S.ap&&S.fase==='app'){const f=document.activeElement?.id;root.innerHTML=vApres();document.body.classList.add('travado');S._gvAberta=false;const el=f&&document.getElementById(f);if(el)el.focus();else (root.querySelector('#b-approx:not([disabled])')||root.querySelector('#b-apvai')||root.querySelector('#b-apant'))?.focus({preventScroll:true});return}
  const a=document.activeElement,fid=a?.id,ss=a?.selectionStart,se=a?.selectionEnd;
  root.innerHTML=vTopo()+`<main>${S.erro?`<p class="aviso" role="alert">${esc(S.erro)} <button class="leve" id="x-erro">Fechar</button></p><div style="height:16px"></div>`:''}${S.ok?`<p class="aviso" style="background:var(--folha-c)">${esc(S.ok)} <button class="leve" id="x-ok">Fechar</button></p><div style="height:16px"></div>`:''}${vCorpo()}</main>`+vGaveta()+(S.toast?`<div class="toast" role="status">${esc(S.toast)}</div>`:'');
  const aberta=!!root.querySelector('.gaveta');document.body.classList.toggle('travado',aberta);
  if(aberta&&!S._gvAberta){S._gvAberta=true;if(!fid||!document.getElementById(fid)){const x=document.querySelector(S.novo?'#novo-t':'#gv-x');x?.focus({preventScroll:true});return}}else if(!aberta){if(S._gvAberta&&S._gvVolta){document.querySelector(`[data-abre="${CSS.escape(S._gvVolta)}"]`)?.focus({preventScroll:true})}S._gvAberta=false}
  if(fid){const el=document.getElementById(fid);if(el){el.focus();try{if(ss!=null)el.setSelectionRange(ss,se)}catch{}}}
}
function vTopo(){const app=S.fase==='app',nAdm=app&&S.admin?pedAbertos().length+S.sugs.filter(x=>!x.lida).length:0;
  return `<div class="fitas" aria-hidden="true"><i style="flex:3;background:var(--mar)"></i><i style="flex:1.4;background:var(--borda)"></i><i style="flex:2;background:var(--dende)"></i><i style="flex:1;background:var(--sol)"></i><i style="flex:2.4;background:var(--folha)"></i></div>
  <header data-ano="${S.ano}"><div class="row" style="gap:10px;flex-wrap:nowrap"><div class="sp"><p class="rot" style="margin:0">Nossa tradição · metas de ano novo</p><h1 style="margin-top:4px">Oyá</h1></div>
  ${S.user?`<span class="meta topo-nome">${esc(S.perfil?.apelido||S.email)}</span>`:''}${app&&S.admin?`<button class="engrenagem" data-tab="adm" aria-label="Administração${nAdm?`, ${nAdm} novidade${nAdm>1?'s':''}`:''}"${S.tab==='adm'?' aria-current="page"':''}>${GEAR}${nAdm?`<span class="badge">${nAdm}</span>`:''}</button>`:''}${S.user?'<button class="leve" id="b-sair" style="min-height:44px">Sair</button>':''}</div>
  ${app?'':'<p class="lead">As metas do ano de cada um, pra acompanhar no seu ritmo, sem cobrança. Em dezembro, a gente confere junto o que cada um viveu.</p>'}</header>`+(app?vNav():'')}
function vCorpo(){
  if(!configurado)return `<div class="card vazio"><p class="big">Falta conectar o Firebase.</p><p class="meta">Cole as chaves do seu projeto no arquivo config.js, como explica o passo a passo.</p></div>`;
  if(S.fase==='carregando')return `<div class="card vazio"><p class="big">Abrindo…</p></div>`;
  if(S.fase==='login')return vLogin();
  if(S.fase==='verificar')return `<div class="card stack login"><p class="rot">Quase lá</p><h2 style="margin:0">Confirme seu e-mail</h2><p style="margin:0">Mandamos um link pra <strong>${esc(S.email)}</strong>. Abra o e-mail, toque no link e depois volte aqui.</p><div class="row"><button class="pri" id="b-jaconf">Já confirmei</button><button class="leve" id="b-reenv">Mandar de novo</button></div></div>`;
  if(S.fase==='fora')return `<div class="card stack login"><p class="rot">Ainda não</p><h2 style="margin:0">${S.conviteRuim?'Esse link de convite não vale mais':'Falta o convite'}</h2><p style="margin:0">Você entrou como <strong>${esc(S.email)}</strong>. ${S.conviteRuim?'Peça o link novo pra quem organiza, abra ele e entre de novo.':'Pra entrar, abra o link de convite que o grupo recebeu. Se você já abriu, toque em “Tentar de novo”.'}</p><div class="row"><button class="pri" id="b-denovo">Tentar de novo</button></div></div>`;
  if(S.fase==='perfil')return `<form class="card stack login" id="f-perfil"><p class="rot">Boas-vindas</p><h2 style="margin:0">Como você quer aparecer no app?</h2><div><label for="pf-a">Nome ou apelido</label><input id="pf-a" maxlength="40" required value="${esc(S.user?.displayName?.split(' ')[0]||'')}"></div><button class="pri" type="submit">Continuar</button></form>`;
  if(S.tab==='nos'||S.tab==='mural'||S.tab==='vento')return vNos();if(S.tab==='anos')return vAnos();if(S.tab==='adm'&&S.admin)return vAdm();return vMinhas();
}
function vLogin(){const L=S.login,criar=L.modo==='criar';
  return `<div class="card stack login"><div><p class="rot">Entrar</p><h2 style="margin:0">${lerLS('oya-convite','')?'Boas-vindas ao Oyá':'Entre pra ver e anotar suas metas'}</h2><p class="meta" style="margin:6px 0 0">${lerLS('oya-convite','')?'Você chegou pelo convite do grupo. Entre com Google ou crie uma senha com seu e-mail.':'Use a conta Google ou crie uma senha com seu e-mail.'}</p></div>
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
    <ul class="passos" style="margin:0;font-size:15px;line-height:1.55"><li><strong>Revise antes de enviar.</strong> Dá pra ajustar a meta depois, mas o app guarda a versão original e cada ajuste, com as datas. Quem vê a meta também vê o histórico.</li><li>As subtarefas, a situação e quem vê você muda quando quiser, sem histórico. Pra apagar uma meta, você pede a quem organiza.</li><li>“Só eu” fica visível só pra você, e “Algumas pessoas”, só pra quem você escolher.</li><li>Os dados ficam no Firebase, um serviço do Google.</li></ul><div><button id="b-aviso">Entendi</button></div></div>`;
  if(S.pendente?.metas?.length)h+=`<div class="card destaque quente stack"><div><p class="rot" style="color:var(--dende-t)">Metas anotadas pra você</p><h3>Quem organiza anotou ${S.pendente.metas.length} meta${S.pendente.metas.length>1?'s':''} sua${S.pendente.metas.length>1?'s':''}</h3></div><ul class="ck">${S.pendente.metas.map(g=>`<li><strong>${esc(g.titulo)}</strong>${g.porque?`<br><span class="meta">${esc(g.porque)}</span>`:''}</li>`).join('')}</ul><p class="meta" style="margin:0">Elas entram como “Só eu”, com a data de hoje. Se alguma estiver errada, você ajusta depois, e o app guarda a versão original.</p><div><button class="pri" id="b-importa">Trazer pras minhas metas</button></div></div>`;
  const podeNova=S.ano===ANO;
  if(!gs.length&&S.ano===ANO)h+=vEpoca(gs);
  if(!gs.length&&!S.novo)h+=podeNova?`<div class="card vazio"><p class="rot">Comece por aqui</p><p class="big">Qual é a primeira meta do seu ${S.ano}?</p><p class="meta" style="max-width:52ch">Pode ser grande ou pequena. Dá pra incluir metas novas ao longo do ano, e cada uma guarda a data em que entrou.</p><div style="height:12px"></div><button class="pri" id="b-novo">Escrever minha primeira meta</button></div>`:`<div class="card vazio"><p class="big">Nenhuma meta sua em ${S.ano}.</p></div>`;
  if(gs.length){const vis=S.filtro?gs.filter(g=>g.area===S.filtro):gs;h+=(S.ano===ANO?vEpoca(gs):'')+vResumo(gs)+`<div class="tiles">${vis.map(vTile).join('')}${podeNova?`<button class="tile tile-nova" id="b-novo"><span aria-hidden="true">＋</span>Nova meta</button>`:''}</div>`}
  const cnt=v=>gs.filter(g=>g.vis===v).length;
  if(gs.length)h+=`<p class="meta">${gs.length} meta${gs.length>1?'s':''} · ${cnt('grupo')} pro grupo · ${cnt('algumas')} pra algumas pessoas · ${cnt('privada')} só sua${cnt('privada')!==1?'s':''}. <button class="leve" id="b-aviso-ver" style="min-height:32px;padding:0 4px">Sobre privacidade</button></p>`;
  h+=vSugestao();
  return h+'</div>';
}
/* sugestões pro app: só quem escreveu e quem organiza leem */
const SUGT={ideia:'Ideia pro app',outro:'Outra consideração'};
function vSugestao(){const f=S.sug,ms=[...S.minhasSug].sort((a,b)=>(b.em||0)-(a.em||0));
  return `<details class="card" style="margin-top:24px"${f.t||S.sugAberta?' open':''}><summary><strong>Tem uma ideia pro app?</strong> <span class="meta">Sugestões e outras considerações pra Nanda (não é aqui que escreve as metas)</span></summary><div class="stack" style="margin-top:12px"><div><p class="rot">Ideias pro Oyá</p><h2 style="margin:0">Sugestões e outras considerações</h2><p class="meta" style="margin:6px 0 0">Uma ideia pra próxima versão, algo que não funcionou bem ou qualquer outra coisa. Só quem organiza lê, e pode responder aqui.</p></div>
  <div class="chips" role="group" aria-label="Tipo">${Object.entries(SUGT).map(([k,n])=>`<button type="button" class="chip" data-sugtipo="${k}" aria-pressed="${f.tipo===k}">${n}</button>`).join('')}</div>
  <div><label for="sg-t">Sua mensagem</label><textarea id="sg-t" maxlength="2000" placeholder="${f.tipo==='ideia'?'Ex.: seria bom ter lembrete no celular':'Escreva o que quiser'}">${esc(f.t)}</textarea></div>
  <div><button class="pri" id="b-sug">Enviar</button></div>
  ${ms.length?`<details><summary>Suas mensagens · ${ms.length}</summary><ul class="ck" style="margin:8px 0 0">${ms.map(x=>`<li><span class="meta">${esc(SUGT[x.tipo]||'Mensagem')} · ${esc(quando(x.em))}${x.lida?' · lida':''}</span><br>${esc(x.texto)}${x.resposta?`<br><span class="meta">Resposta: ${esc(x.resposta)}</span>`:''}</li>`).join('')}</ul></details>`:''}</div></details>`}
function vGoal(g){
  const st=STATUS[stDe(g)],ab=S.aberta===g.id,p=prog(g),pd=S.meusPed[g.id];
  const selo=g.vis==='grupo'?'<span class="selo s-info">Pro grupo</span>':g.vis==='algumas'?`<span class="selo s-parte">Algumas pessoas · ${(g.leitores||[]).length}</span>`:'<span class="selo s-neutro">Só eu</span>';
  return `<article class="card goal" style="--cor:${corArea(g.area)}"><div class="faixa"></div><button class="top" data-abre="${esc(g.id)}" aria-expanded="${ab}">
    <span class="row"><span class="sp gt">${esc(g.titulo)}</span>${selo}</span>
    ${p!=null?`<span class="row"><span class="bar" aria-hidden="true"><i style="width:${p}%"></i></span><span class="num">${p}%</span></span>`:''}
    <span class="row meta"><span class="area">${esc(g.area)}</span><span>${esc(linha(g))}</span><span class="sp"></span>${pd?`<span class="selo s-parte">${pd.estado==='recusado'?'Pedido respondido':'Ajuste pedido'}</span>`:''}<span class="selo ${st[1]}">${st[0]}</span></span></button>${ab?vDet(g):''}</article>`}
/* ---------- metas em blocos + gaveta ---------- */
const icoArea=a=>fitaSvg(corArea(a),12,28);
const VIS_ICO={grupo:['grupo','Pro grupo'],algumas:['algumas','Algumas pessoas'],privada:['só eu','Só eu']};
const feitoHoje=g=>(g.checkins||[]).some(c=>c.d===hoje());
/* o que o anel mostra: fração de 0 a 1 e o texto do meio */
function anel(g){const t=tipoDe(g);
  if(!comecou(g))return {f:0,txt:'jan',sub:'começa'};
  if(t==='frequencia'){const f=freqDe(g),v=vezesDe(g),ds=new Set((g.checkins||[]).map(c=>c.d)),h=hoje();
    const i0=f==='dia'?h:f==='semana'?inicioSem(h):h.slice(0,8)+'01',n=[...ds].filter(d=>d>=i0&&d<=h).length;
    return {f:Math.min(1,n/v),txt:f==='dia'?(n?'✓':'·'):`${n}/${v}`,sub:f==='dia'?'hoje':f==='semana'?'semana':'mês'}}
  if(t==='deixar'){const m=hoje().slice(0,7),n=(g.checkins||[]).filter(c=>c.d.startsWith(m)).length,dias=+hoje().slice(8,10);
    return {f:Math.min(1,n/dias),txt:String(n),sub:n===1?'dia':'dias'}}
  if(t==='quantidade')return {f:Math.min(1,(g.conta||0)/(g.alvo||1)),txt:`${g.conta||0}`,sub:`de ${g.alvo||'?'}`};
  if(t==='etapas'){const s=g.subtarefas||[],k=s.filter(x=>x.f).length;return {f:s.length?k/s.length:0,txt:`${k}/${s.length}`,sub:'etapas'}}
  const p=g.progresso||0;return {f:p/100,txt:`${p}%`,sub:''}}
function svgAnel(a){const r=26,c=2*Math.PI*r,o=c*(1-a.f);
  return `<span class="anel" aria-hidden="true"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="${r}" class="anel-f"/><circle cx="32" cy="32" r="${r}" class="anel-p" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${o.toFixed(1)}"/></svg><span class="anel-t"><b>${esc(a.txt)}</b>${a.sub?`<small>${esc(a.sub)}</small>`:''}</span></span>`}
/* botão rápido no bloco */
function acaoRapida(g){const t=tipoDe(g),id=esc(g.id);
  if(!comecou(g)||t==='etapas'||!acomp(g))return '';
  if(t==='quantidade')return `<button class="tile-acao" data-conta="${id}|1" aria-label="Somar 1 em ${esc(g.titulo)}">+1</button>`;
  const on=feitoHoje(g);return `<button class="tile-acao${on?' on':''}" data-hoje="${id}" aria-pressed="${on}" aria-label="${t==='deixar'?'Consegui hoje':'Fiz hoje'}: ${esc(g.titulo)}">${on?'✓ hoje':(t==='deixar'?'Consegui':'Fiz hoje')}</button>`}
function vTile(g){const st=STATUS[stDe(g)],a=anel(g),[vi,vt]=VIS_ICO[g.vis]||VIS_ICO.privada,pd=S.meusPed[g.id];
  return `<article class="tile" style="--cor:${corArea(g.area)}"><button class="tile-abre" data-abre="${esc(g.id)}" aria-haspopup="dialog">
    <span class="tile-topo"><span class="tile-ico" aria-hidden="true">${icoArea(g.area)}</span><span class="tile-area">${esc(g.area)}</span><span class="tile-vis" title="${vt}" aria-label="${vt}">${vi}</span></span>
    <span class="tile-meio">${svgAnel(a)}<span class="tile-tit">${esc(g.titulo)}</span></span>
    <span class="tile-pe"><span class="selo ${st[1]}">${st[0]}</span>${pd?'<span class="selo s-parte">Pedido</span>':''}</span></button>${acaoRapida(g)}</article>`}
function vResumo(gs){if(!gs.length)return '';
  const tot=gs.length,c=k=>gs.filter(g=>stDe(g)===k).length,seg=[['cumprida','var(--folha)'],['parte','var(--sol)'],['andamento','var(--mar)'],['nao_iniciada','var(--funda)']];
  const areas=[...new Set(gs.map(g=>g.area))];
  return `<div class="resumo"><div class="row" style="gap:8px"><strong class="sp">Seu ${S.ano}</strong><span class="meta">${tot} meta${tot>1?'s':''}</span></div>
  <div class="pilha" style="margin-top:8px" role="img" aria-label="${seg.map(([k])=>`${c(k)} ${STATUS[k][0].replace(/^[✓✕] /,'').toLowerCase()}`).join(', ')}">${seg.filter(([k])=>c(k)).map(([k,cor])=>`<i style="flex:${c(k)};background:${cor}"></i>`).join('')}</div>
  ${areas.length>1?`<div class="chips" role="group" aria-label="Filtrar por área"><button class="chip" data-filtro="" aria-pressed="${!S.filtro}">Todas</button>${areas.map(a=>`<button class="chip" data-filtro="${esc(a)}" aria-pressed="${S.filtro===a}" style="--cor:${corArea(a)}">${icoArea(a)} ${esc(a)}</button>`).join('')}</div>`:''}</div>`}
/* gaveta: abre por cima, com abas */
function vGaveta(){
  let tit='',corpo='',cor='var(--mar)',ico='',icoBg='';
  if(S.tab==='minhas'&&S.fa){tit='Fechar o '+ANO_FECHA;cor='var(--folha)';corpo=vFecha()}
  else if(S.tab==='minhas'&&S.ce){tit='Como está? · '+nomeMes(mesAgora()).toLowerCase();cor='var(--dende)';corpo=vComoEsta()}
  else if((S.tab==='nos'||S.tab==='mural')&&S.aberta?.startsWith('m:')){const g=visiveis().find(x=>'m:'+x.id===S.aberta);if(!g)return '';tit=g.titulo;cor=corArea(g.area);ico=icoArea(g.area);corpo=vDetMural(g)}
  else if(S.tab==='anos'&&S.aberta?.startsWith('p:')){const pp=pessoasAnos().find(x=>'p:'+x.key===S.aberta);if(!pp)return '';tit=pp.nome;cor=corDe(pp.nome);ico=esc(ini(pp.nome));icoBg=corDe(pp.nome);corpo=vDetPessoa(pp)}
  else if(S.tab!=='minhas')return '';
  else if(S.novo){tit=S.form?.rev?'Confira antes de enviar':'Nova meta';corpo=S.form?.rev?vRevisa():vForm()}
  else{const g=acha(S.aberta);if(!g)return '';tit=g.titulo;cor=corArea(g.area);ico=icoArea(g.area);corpo=vDet(g)}
  return `<div class="veu${S._gvAberta?'':' entra'}" data-fecha></div><section class="gaveta${S._gvAberta?'':' entra'}" role="dialog" aria-modal="true" aria-labelledby="gv-t" style="--cor:${cor}">
    <div class="gv-topo"><span class="gv-puxa" aria-hidden="true"></span><div class="row" style="gap:10px;flex-wrap:nowrap">${ico?`<span class="tile-ico" aria-hidden="true"${icoBg?` style="background:${icoBg}"`:''}>${ico}</span>`:''}<h2 id="gv-t" class="sp" style="margin:0;color:var(--tinta)">${esc(tit)}</h2><button class="leve" id="gv-x" data-fecha aria-label="Fechar">✕</button></div></div>
    <div class="gv-corpo">${corpo}</div></section>`}
function vDet(g){const id=g.id,t=tipoDe(g),usaCal=['uma','frequencia','deixar'].includes(t),ini=comecou(g);
  const liv=ehLivros(g),nl=(g.livros||[]).length,aba=S.aba||(liv?'estante':t==='etapas'?'plan':'acomp'),ns=(g.subtarefas||[]).length;
  const abas=[...(liv?[['estante','Estante'+(nl?` · ${nl}`:'')]]:[]),['acomp','Acompanhar'],['plan',(t==='etapas'?'Etapas':'Planejar')+(ns?` · ${ns}`:'')],['sobre','Sobre a meta']];
  let h=`<div class="gv-abas" role="tablist">${abas.map(([k,n])=>`<button role="tab" data-aba="${k}" aria-selected="${aba===k}">${n}</button>`).join('')}</div><div class="det">`;
  if(aba==='estante')h+=vEstante(g);
  else if(aba==='acomp'){
    if(!ini)h+=`<section class="destaque"><p style="margin:0"><strong>Começa em 1º de janeiro.</strong> Até lá, a meta fica como “Não iniciada”, e dá pra ir planejando na aba ${t==='etapas'?'Etapas':'Planejar'}.</p><p class="meta" style="margin:8px 0 0">Se você já quer começar, pode antecipar. O app registra a data.</p><div style="margin-top:8px"><button class="quente" data-antecipa="${esc(id)}">Começar agora</button></div></section>`;
    if(ini&&t!=='etapas'&&!acomp(g))h+=`<section><p style="margin:0">Você escolheu não acompanhar essa meta pelo app. Ela fica aqui pra você revisar no fim do ano.</p><div style="margin-top:10px"><button class="leve" data-acomp="${esc(id)}|1">Quero que o app me ajude nessa meta</button></div></section>`;
    if(ini&&t==='quantidade'&&acomp(g)){const a=anel(g);h+=`<section class="contador"><button class="redondo" data-conta="${esc(id)}|-1" aria-label="Tirar um" ${(g.conta||0)<=0?'disabled':''}>−</button>${svgAnel(a).replace('class="anel"','class="anel grande"')}<button class="redondo quente" data-conta="${esc(id)}|1" aria-label="Somar um">+</button></section><p class="meta" style="text-align:center;margin:4px 0 0">${g.conta||0} de ${g.alvo||'?'}${g.unid?' '+esc(g.unid):''}</p>${(g.conta||0)>=(g.alvo||1)?'<p class="destaque" style="margin:12px 0 0;padding:10px 14px">Você chegou ao número. Se quiser, marque a situação como atingida.</p>':''}`}
    if(ini&&usaCal&&acomp(g)){const deixar=t==='deixar';
      h+=`<section>${t==='frequencia'?`<div class="semana" style="margin-top:0"><strong>${esc(periodo(g))}</strong> · seu ritmo: ${esc(ritmoDe(g))}</div>`:''}${g.prazo?`<div class="semana">${esc(prazoTxt(g.prazo))}</div>`:''}
      <div class="row" style="margin-top:12px"><input id="ck-${esc(id)}" maxlength="200" placeholder="${g.modelo==='ativ'?'O que você fez e por quanto tempo (ex.: canoa, 1h)':deixar||g.modelo==='comida'?'Uma nota sobre o dia (opcional)':'O que você fez hoje (opcional)'}" value="${esc(S.ckDraft[id]||'')}" style="flex:1 1 180px"><button class="quente" data-ck="${esc(id)}">${feitoHoje(g)?'✓ Salvar nota':deixar?'Consegui hoje':'Fiz hoje'}</button></div>
      <p class="meta" style="margin:10px 0 0">${g.modelo==='comida'?'Sem contar calorias nem peso. ':''}${deixar?'Marque os dias em que você conseguiu. Os outros ficam em branco, sem marca de erro.':'Toque num dia pra marcar. Tocando de novo, dá pra escrever o que foi ou desmarcar.'}</p>${vCal(g,true)}</section>`}
    if(ini)h+=`<section><div class="grid2">${t==='uma'?`<div><label for="pg-${esc(id)}">Quanto já andou: <span id="pgv-${esc(id)}">${g.progresso||0}%</span></label><input type="range" min="0" max="100" step="5" id="pg-${esc(id)}" data-pg="${esc(id)}" value="${g.progresso||0}"></div>`:''}
      <div><label for="st-${esc(id)}">Como está</label><select id="st-${esc(id)}" data-st="${esc(id)}">${OPC.map(k=>`<option value="${k}"${stDe(g)===k?' selected':''}>${STATUS[k][0].replace(/^[✓✕] /,'')}</option>`).join('')}</select></div></div>
      ${g.antecipada?`<p class="meta" style="margin:8px 0 0">Você começou antes, em ${esc(quando(g.antecipada))}.</p>`:''}
      ${t!=='etapas'&&acomp(g)?`<div style="margin-top:6px"><button class="leve" data-acomp="${esc(id)}|0" style="padding-left:0">Parar de acompanhar essa meta</button></div>`:''}</section>`;
    if((g.torcida||[]).length)h+=`<p class="destaque" style="margin:16px 0 0;padding:12px 16px">Apoiando você nessa meta: <strong>${(g.torcida||[]).map(u=>esc(nomeUid(u))).join(', ')}</strong></p>`;
    h+=`<p class="meta" style="margin:16px 0 0">Só você vê o progresso, o calendário e o planejamento. Quem pode ver a meta enxerga só a situação.</p>`}
  else if(aba==='plan')h+=vSubs(g);
  else{h+=`<section style="padding-top:12px"><p class="meta" style="margin:0">${icoArea(g.area)} ${esc(g.area)} · ${esc(resumoTipo(g))} · incluída em ${esc(quando(g.criada))}${g.ajustada?` · ajustada em ${esc(quando(g.ajustada))}`:''}</p>${g.porque?`<p style="margin:8px 0 0">${esc(g.porque)}</p>`:''}${vHist(g)}</section>
    <section><label>Quem vê</label>${tog(id,g.vis,g.leitores)}</section><section>${vAjuste(g)}</section>`}
  return h+'</div>'}
function vSubs(g){const id=g.id,s=g.subtarefas||[],et=tipoDe(g)==='etapas';
  return `<section><h2>${et?'Etapas':'Subtarefas'}</h2><p class="meta" style="margin:-4px 0 10px">${et?'Os passos até chegar lá. O progresso acompanha as etapas feitas.':'Seu planejamento pra essa meta.'} Você muda quando quiser. <strong>Só você vê ${et?'as etapas':'as subtarefas'}, mesmo quando a meta está aberta pro grupo ou pra algumas pessoas.</strong></p>
    ${s.length?`<ul class="ck subs" style="list-style:none;padding:0;margin:0 0 10px">${s.map(x=>`<li class="row" style="gap:8px;margin-bottom:6px"><input type="checkbox" data-subf="${esc(id)}|${esc(x.id)}" ${x.f?'checked':''} aria-label="Feita" style="width:22px;min-height:22px;accent-color:var(--mar-t)"><input id="sx-${esc(id)}-${esc(x.id)}" data-subt="${esc(id)}|${esc(x.id)}" value="${esc(x.t)}" maxlength="140" aria-label="Texto" style="flex:1 1 160px${x.f?';text-decoration:line-through;color:var(--suave)':''}"><button class="leve" data-subx="${esc(id)}|${esc(x.id)}" aria-label="Tirar ${esc(x.t)}" style="min-height:40px;padding:0 10px">×</button></li>`).join('')}</ul>`:''}
    <div class="row"><input id="sb-${esc(id)}" maxlength="140" placeholder="${et?'Nova etapa':'Nova subtarefa'}" value="${esc(S.subDraft[id]||'')}" style="flex:1 1 200px"><button data-subadd="${esc(id)}">Adicionar</button></div></section>`}
/* histórico: a versão original e cada ajuste, com as datas */
const VKEYS=['titulo','porque','area','tipo','alvo','unid','prazo','freq','vezes'];
const versao=(c,em,nota)=>{const v={em};for(const k of VKEYS)v[k]=c[k]??'';if(nota)v.nota=nota;return v};
const versoesDe=g=>Array.isArray(g.versoes)&&g.versoes.length?g.versoes:[versao(campos(deMeta(g)),g.criada||Date.now())];
function vHist(g){const vs=g.versoes||[];if(vs.length<2)return '';
  return `<details style="margin-top:10px"><summary>Histórico da meta · ${vs.length} versões</summary><ol class="ck" style="margin:8px 0 0">${vs.map((v,i)=>`<li><span class="meta">${i===0?'Original':'Ajuste '+i} · ${esc(quando(v.em))}${i===vs.length-1?' · versão atual':''}</span><br><strong>${esc(v.titulo)}</strong>${v.porque?`<br><span class="meta">${esc(v.porque)}</span>`:''}<br><span class="meta">${esc(v.area)} · ${esc(resumoTipo(v))}</span>${v.nota?`<br><span class="meta">Por que mudou: ${esc(v.nota)}</span>`:''}</li>`).join('')}</ol></details>`}
function vAjuste(g){const id=g.id,pd=S.meusPed[id],P=S.ped?.id===id?S.ped:null;
  if(pd&&!P){
    if(pd.estado==='recusado')return `<div class="destaque stack" style="padding:12px 16px"><p style="margin:0">Quem organiza não apagou essa meta.${pd.resposta?` Recado: “${esc(pd.resposta)}”`:''}</p><div><button class="leve" data-pedok="${esc(id)}">Ok</button></div></div>`;
    return `<div class="destaque stack" style="padding:12px 16px"><p style="margin:0">Você pediu pra apagar essa meta. Agora é com quem organiza.</p><div><button class="leve" data-pedcancela="${esc(id)}">Cancelar o pedido</button></div></div>`}
  if(!P)return `<div class="row"><button class="leve" data-pede="${esc(id)}|ajuste">Ajustar a meta</button><span class="sp"></span><button class="leve" data-pede="${esc(id)}|apagar" style="color:var(--fita-t)">${S.admin?'Apagar':'Pedir pra apagar'}</button></div>`;
  if(P.acao==='apagar')return `<div class="stack"><h3 style="margin:0">${S.admin?'Apagar essa meta?':'Pedir pra apagar'}</h3>${S.admin?'<p style="margin:0">A meta, o histórico, o calendário e as subtarefas somem de vez.</p>':`<p class="meta" style="margin:0">Apagar tira a meta e o histórico dela, por isso passa por quem organiza. Se for só mudar, use “Ajustar a meta”.</p><div data-fk="ped"><label for="pm-m">Por quê? (opcional)</label><textarea id="pm-m" data-f="m" maxlength="300">${esc(P.f.m||'')}</textarea></div>`}
    <div class="row"><button class="quente" data-pedenv="${esc(id)}">${S.admin?'Sim, apagar':'Enviar pedido'}</button><button class="leve" data-pedfecha>Cancelar</button></div></div>`;
  return `<div class="stack" data-fk="ped"><h3 style="margin:0">Ajustar a meta</h3><p class="meta" style="margin:0">O app guarda a versão de antes e esta nova, com as datas. Quem vê a meta também vê o histórico.</p>
    ${vCampos('ped',P.f)}<div><label for="pm-m">Por que mudou? (opcional)</label><textarea id="pm-m" data-f="m" maxlength="300">${esc(P.f.m||'')}</textarea></div>
    <div class="row"><button class="pri" data-pedenv="${esc(id)}">Salvar ajuste</button><button class="leve" data-pedfecha>Cancelar</button></div></div>`}
function tog(k,v,leit){return `<div class="toggle" role="group" aria-label="Quem vê">${Object.entries(VIS).map(([c,t])=>`<button type="button" class="${c==='privada'?'priv':c==='algumas'?'alg':''}" data-vis="${esc(k)}|${c}" aria-pressed="${v===c}">${t}</button>`).join('')}</div>${v==='algumas'?escolhe(k,leit||[]):''}`}
function escolhe(k,leit){const ps=Object.entries(S.perfis).filter(([u])=>u!==S.user.uid);
  if(!ps.length)return '<p class="meta" style="margin-top:10px">Ainda não tem ninguém pra escolher. Aparece aqui quem já entrou no app.</p>';
  return `<p class="meta" style="margin:10px 0 0">Toque em quem pode ver.</p><div class="chips">${ps.map(([u,p])=>`<button type="button" class="chip" data-leitor="${esc(k)}|${esc(u)}" aria-pressed="${leit.includes(u)}">${esc(p.apelido||'Alguém')}</button>`).join('')}</div>`}
function vCal(g,ed){const id=g.id,t=hoje(),m=S.mes[id]||t.slice(0,7),[y,mo]=m.split('-').map(Number);
  const marc=new Set((g.checkins||[]).map(c=>c.d)),off=(new Date(y,mo-1,1).getDay()+6)%7,n=new Date(y,mo,0).getDate(),sel=S.dia[id];
  const nome=new Date(y,mo-1,1).toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
  let h=`<div class="calhead"><button class="leve" data-mes="${esc(id)}|-1" aria-label="Mês anterior">‹</button><strong>${esc(nome.charAt(0).toUpperCase()+nome.slice(1))}</strong><button class="leve" data-mes="${esc(id)}|1" aria-label="Próximo mês" ${m>=t.slice(0,7)?'disabled':''}>›</button></div><div class="cal">${['S','T','Q','Q','S','S','D'].map(d=>`<span class="ds">${d}</span>`).join('')}${'<span></span>'.repeat(off)}`;
  for(let i=1;i<=n;i++){const d=m+'-'+String(i).padStart(2,'0'),on=marc.has(d);h+=`<button class="dia${d===t?' hj':''}${d===sel?' sel':''}" data-dia="${esc(id)}|${d}" aria-pressed="${on}" aria-label="${esc(fmtD(d))}${on?', marcado':''}" ${d>t||(!ed&&!on)?'disabled':''}>${i}</button>`}
  h+=`</div><p class="meta" style="margin:6px 0 0">${[...marc].filter(d=>d.startsWith(m)).length} dia(s) marcado(s) neste mês</p>`;
  if(sel&&marc.has(sel)){const txt=(g.checkins||[]).filter(c=>c.d===sel).map(c=>c.t).filter(Boolean).join(' · ');
    h+=ed?`<div class="destaque" style="margin-top:10px"><p style="margin:0 0 8px"><strong>${esc(fmtD(sel))}</strong></p><label for="dn-${esc(id)}">Nota (opcional)</label><input id="dn-${esc(id)}" maxlength="200" placeholder="Ex.: musculação, 40 min" value="${esc(S.diaDraft[id]??txt)}"><div class="row" style="margin-top:10px"><button class="pri" data-nota="${esc(id)}|${sel}">Salvar</button><button class="leve" data-desmarca="${esc(id)}|${sel}">Desmarcar o dia</button></div></div>`
      :`<div class="destaque" style="margin-top:10px"><strong>${esc(fmtD(sel))}</strong>${txt?` · ${esc(txt)}`:''}</div>`}
  return h}
/* campos da meta, usados na meta nova e no pedido de ajuste */
function vCampos(fk,f){const t=TIPOS[f.tipo]?f.tipo:'uma',freq=['dia','semana','mes'].includes(f.freq)?f.freq:'semana';
  let h=`<div><label for="${fk}-t">A meta</label><input id="${fk}-t" data-f="t" maxlength="120" required placeholder="Ex.: correr uma prova de 10 km" value="${esc(f.t||'')}"></div>
  <div><label for="${fk}-p">Detalhes (opcional)</label><p class="meta" style="margin:-4px 0 6px">Onde, quando, primeiro passo. Só o que você contaria a um amigo próximo.</p><textarea id="${fk}-p" data-f="p" maxlength="500">${esc(f.p||'')}</textarea></div>
  <div><label for="${fk}-a">Área</label><select id="${fk}-a" data-f="a">${AREAS.map(a=>`<option${a===f.a?' selected':''}>${a}</option>`).join('')}</select></div>
  <div><label>Como é essa meta?</label><div class="chips" role="group" aria-label="Tipo de meta">${Object.entries(TIPOS).map(([k,[n]])=>`<button type="button" class="chip" data-tipo="${fk}|${k}" aria-pressed="${t===k}">${n}</button>`).join('')}</div><p class="meta" style="margin:6px 0 0">${TIPOS[t][1]}.</p></div>`;
  if(t==='uma')h+=`<div><label for="${fk}-prazo">Prazo (opcional)</label><input id="${fk}-prazo" data-f="prazo" type="date" value="${esc(f.prazo||'')}" style="max-width:220px"></div>`;
  if(t==='quantidade')h+=`<div class="grid2"><div><label for="${fk}-alvo">Quanto</label><input id="${fk}-alvo" data-f="alvo" type="number" min="1" max="100000" inputmode="numeric" required value="${esc(f.alvo||'')}" placeholder="12"></div><div><label for="${fk}-unid">De quê (opcional)</label><input id="${fk}-unid" data-f="unid" maxlength="24" value="${esc(f.unid||'')}" placeholder="livros"></div></div>`;
  if(t==='frequencia')h+=`<div class="grid2"><div><label for="${fk}-freq">De quanto em quanto tempo</label><select id="${fk}-freq" data-f="freq" data-rr>${[['dia','Todo dia'],['semana','Toda semana'],['mes','Todo mês']].map(([k,n])=>`<option value="${k}"${freq===k?' selected':''}>${n}</option>`).join('')}</select></div>${freq==='dia'?'':`<div><label for="${fk}-vezes">Quantas vezes ${freq==='semana'?'por semana':'por mês'}</label><select id="${fk}-vezes" data-f="vezes">${Array.from({length:freq==='semana'?7:10},(_,i)=>i+1).map(n=>`<option value="${n}"${n===(+f.vezes||1)?' selected':''}>${n===1?'1 vez':n+' vezes'}</option>`).join('')}</select></div>`}</div>`;
  if(t==='etapas')h+=`<p class="meta" style="margin:0">As etapas você escreve depois de enviar, e pode mudar quando quiser.</p>`;
  if(t==='deixar')h+=`<p class="meta" style="margin:0">No calendário você marca os dias em que conseguiu. Os outros dias ficam em branco, sem marca de erro.</p>`;
  return h}
const acompCampo=on=>`<label style="display:flex;gap:10px;align-items:flex-start;margin:0;font-weight:400"><input type="checkbox" id="novo-acomp" data-f="acomp" ${on?'checked':''} style="width:22px;min-height:22px;margin-top:2px;accent-color:var(--mar-t)"><span><strong>Quero que o app me ajude nesse caminho</strong><br><span class="meta">A meta ganha calendário ou contador, conforme o tipo. Sem isso, ela fica guardada pra revisão no fim do ano. Você muda isso depois, se quiser.</span></span></label>`;
function vForm(){const f=S.form;return `<form class="card stack" id="f-novo" data-fk="novo" novalidate><h2 style="margin:0">Nova meta</h2>
  ${vModelos(f)}${vCampos('novo',f)}${f.tipo==='etapas'?'':acompCampo(f.acomp!==false)}
  <div><label>Quem vê</label>${tog('f',f.vis,f.leitores)}</div>
  ${f.msg?`<p class="meta" role="alert" style="margin:0;color:var(--fita-t)">${esc(f.msg)}</p>`:''}
  <div class="row"><button class="pri" type="submit">Revisar e enviar</button><button type="button" class="leve" id="b-cancela">Cancelar</button></div></form>`}
function vRevisa(){const f=S.form,c=campos(f),lin=(r,v)=>v?`<tr><td class="meta" style="width:9ch;vertical-align:top">${r}</td><td>${esc(v)}</td></tr>`:'';
  const quem=f.vis==='algumas'?'Algumas pessoas: '+((f.leitores||[]).map(nomeUid).join(', ')||'ninguém escolhido ainda'):VIS[f.vis];
  return `<div class="card stack" style="border-color:var(--dende)"><div><p class="rot" style="color:var(--dende-t)">Confira antes de enviar</p><h2 style="margin:0">${esc(c.titulo)}</h2></div>
  <table class="tbl"><tbody>${lin('Detalhes',c.porque)}${lin('Área',c.area)}${lin('Tipo',resumoTipo(c))}${tipoDe(c)==='etapas'?'':lin('Ajuda',f.acomp!==false?'Com acompanhamento do app':'Sem acompanhamento')}${lin('Quem vê',quem)}</tbody></table>
  <p class="aviso" style="background:var(--sol-c);margin:0"><strong>Esta vira a versão original da meta.</strong> Se mudar depois, o app guarda a original e cada ajuste, com as datas, e quem vê a meta também vê o histórico. As subtarefas, a situação e quem vê você muda quando quiser.</p>
  <div class="row"><button class="pri" id="b-envia">Enviar meta</button><button class="leve" id="b-volta">Voltar e ajustar</button></div></div>`}

/* ---------- o gradil: cada passo amarra uma fita ---------- */
const TOKEN_AREA={'Saúde e corpo':'folha','Trabalho':'sol','Dinheiro':'sol','Relações':'fitinha','Casa':'dende','Aprender':'mar','Viagem':'folha','Lazer':'dende','Espiritualidade':'fitinha','Outra':'mar'};
const FITA_COR={mar:'var(--mar)',dende:'var(--dende)',fitinha:'var(--fita)',sol:'var(--sol)',folha:'var(--folha)'};
const pessoasNoApp=()=>Math.max(1,Object.keys(S.perfis||{}).length);
const mesAgora=()=>hoje().slice(0,7);
const nomeMes=m=>{const s=new Date(+m.slice(0,4),+m.slice(5,7)-1,1).toLocaleDateString('pt-BR',{month:'long'});return s.charAt(0).toUpperCase()+s.slice(1)};
const fitaSvg=(cor,w=14,h=34,rompida=false)=>`<svg class="fita${rompida?' rompida':''}" width="${w}" height="${h}" viewBox="0 0 16 40" aria-hidden="true"><circle cx="8" cy="5" r="4.5" style="fill:${cor}"/>${rompida?`<path d="M5 8 L4 19 L12 19 L11 8 Z" style="fill:${cor}"/><path class="cai" d="M6 25 L3 39 L8 35 L13 39 L12 25 Z" style="fill:${cor}" transform="rotate(12 8 30)"/>`:`<path d="M5 8 L3 39 L8 34 L13 39 L11 8 Z" style="fill:${cor}"/>`}</svg>`;
const FITAS_COMO=['Contar como está uma meta no “Como está?” do mês','Marcar um dia (“Fiz hoje”, “Consegui”) ou dar +1','Concluir uma subtarefa ou etapa','Registrar um livro na estante','Apoiar a meta de alguém','Meta parcialmente atingida','Meta atingida: a fita se rompe'];
function metaDoId(id){return acha(id)||visiveis().find(x=>x.id===id)}
/* amarra uma fita uma vez só por acontecimento: desmarcar não desamarra, remarcar não amarra de novo */
async function ganha(key){
  if(!S.user||S.pontos?.ev?.[key])return;
  const id=key.split(':')[1],g=metaDoId(id),tk=TOKEN_AREA[g?.area]||'mar',rompe=/^sit:.*:cumprida$/.test(key),m=mesAgora(),novoMes=!S.pontos?.ev?.['m:'+m];
  const ev={[key]:1,...(novoMes?{['m:'+m]:1}:{})};
  S.pontos={...(S.pontos||{}),total:(S.pontos?.total||0)+1,ev:{...(S.pontos?.ev||{}),...ev}};
  const P=S.placar||{};
  S.placar={...P,total:(P.total||0)+1,rompidas:(P.rompidas||0)+(rompe?1:0),cores:{...(P.cores||{}),[tk]:(P.cores?.[tk]||0)+1},meses:{...(P.meses||{}),[m]:(P.meses?.[m]||0)+1},pessoas:{...(P.pessoas||{}),[m]:(P.pessoas?.[m]||0)+(novoMes?1:0)}};
  S.toast=rompe?'Uma fita se rompeu: meta realizada!':'Uma fita amarrada no gradil do grupo';clearTimeout(S._tt);S._tt=setTimeout(()=>{S.toast=null;render()},2600);render();
  const bt=writeBatch(db);
  bt.set(doc(db,'pontos',S.user.uid+'_'+GRADIL_ANO),{uid:S.user.uid,ano:GRADIL_ANO,total:increment(1),ev},{merge:true});
  bt.set(doc(db,'placar',String(GRADIL_ANO)),{total:increment(1),cores:{[tk]:increment(1)},meses:{[m]:increment(1)},...(rompe?{rompidas:increment(1)}:{}),...(novoMes?{pessoas:{[m]:increment(1)}}:{})},{merge:true});
  try{await bt.commit()}catch(e){console.warn('fita',e)}}
/* desenha até 96 fitas, nas cores que o grupo usou, num arranjo que não muda a cada visita */
function fitasDoGradil(){const P=S.placar||{},tot=P.total||0,mostra=Math.min(tot,96),cores=P.cores||{};
  const ks=Object.keys(FITA_COR),soma=ks.reduce((s,k)=>s+(cores[k]||0),0)||1,lista=[];
  ks.forEach(k=>{const n=Math.round((cores[k]||0)/soma*mostra);for(let i=0;i<n;i++)lista.push(k)});
  while(lista.length<mostra)lista.push('mar');lista.length=mostra;
  let s=7;const rnd=()=>(s=(s*9301+49297)%233280)/233280;
  for(let i=lista.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[lista[i],lista[j]]=[lista[j],lista[i]]}
  const rp=Math.min(P.rompidas||0,mostra),passo=rp?mostra/rp:0,rset=new Set(Array.from({length:rp},(_,i)=>Math.floor(i*passo+passo/2)));
  return {tot,mostra,lista:lista.map((k,i)=>({cor:FITA_COR[k],rompida:rset.has(i),gira:Math.round(rnd()*12-6)}))}}
function vGradil(){const G=fitasDoGradil(),linhas=Math.max(2,Math.ceil(G.mostra/16)),slots=[];
  for(let i=0;i<linhas*16;i++)slots.push(G.lista[i]||null);const r=S.placar?.rompidas||0;
  return `<div class="gradil" role="img" aria-label="Gradil com ${G.tot} fita${G.tot!==1?'s':''} amarrada${G.tot!==1?'s':''}, ${r} rompida${r!==1?'s':''}">${Array.from({length:linhas},(_,l)=>`<div class="gr-linha">${slots.slice(l*16,l*16+16).map(f=>`<span class="gr-slot">${f?`<span class="gr-fita" style="transform:rotate(${f.gira}deg)">${fitaSvg(f.cor,13,40,f.rompida)}</span>`:''}</span>`).join('')}</div>`).join('')}</div>`}
/* ---------- nós ---------- */
function vNos(){const P=S.placar||{},m=mesAgora(),pm=P.pessoas?.[m]||0,np=pessoasNoApp(),eu=S.pontos?.total||0,tot=P.total||0,rp=P.rompidas||0;
  let h=`<div class="stack">`;
  if(S.ano===ANO||S.ano===GRADIL_ANO){
    h+=`<div class="card stack"><div class="row" style="gap:8px"><h2 class="sp" style="margin:0">O gradil de ${GRADIL_ANO}</h2><span class="meta">${tot} fita${tot!==1?'s':''} · ${rp} rompida${rp!==1?'s':''}</span></div>${vGradil()}
      ${tot>96?`<p class="meta" style="margin:0">E mais ${tot-96} fitas amarradas.</p>`:''}${tot?'':'<p style="margin:0">O gradil ainda está vazio. A primeira fita pode ser sua.</p>'}
      <p class="meta" style="margin:0">Cada fita é um passo que alguém deu. Fita rompida é meta realizada: no Bonfim, é assim que o pedido se cumpre. Ninguém vê de quem é cada fita.</p>
      <details><summary>Como amarrar fitas</summary><ul class="ck">${FITAS_COMO.map(a=>`<li>${a}</li>`).join('')}</ul><p class="meta" style="margin:8px 0 0">Cada coisa amarra uma fita uma vez só. Fitas nunca se perdem, e dia em branco não tira nada. Metas “Só eu” também amarram fitas, sem dizer de quem.</p></details></div>
      <div class="card stack mes-gente"><strong class="mes-tit">${nomeMes(m)}: ${pm} de ${np} pessoa${np!==1?'s':''} já ${pm===1?'amarrou':'amarraram'} fita</strong><div class="bolinhas" role="img" aria-label="${pm} de ${np}">${Array.from({length:np},(_,i)=>`<span class="${i<pm?'on':''}"></span>`).join('')}</div><p class="meta" style="margin:0">A meta do mês é todo mundo passar por aqui pelo menos uma vez. Sua parte: ${eu} fita${eu!==1?'s':''} este ano (só você vê).</p></div>`;
    if(S.clubes?.length)h+=`<div class="card stack"><div class="row" style="gap:8px"><h3 class="sp" style="margin:0">Suas conversas de livro</h3><span class="meta">${S.clubes.length}</span></div><div>${S.clubes.map(c=>`<button class="linha-clube" data-clube="${esc(c.id)}"><span class="lombada" style="background:${FITA_COR[corLivro(c.id)]}"></span><span class="sp"><strong>${esc(c.titulo||'Livro')}</strong><br><span class="meta">${(c.membros||[]).length} pessoa${(c.membros||[]).length!==1?'s':''} na conversa</span></span><span aria-hidden="true">›</span></button>`).join('')}</div></div>`}
  return h+vMural()+'</div>'}
/* ---------- épocas e o "Como está?" do mês ---------- */
function epocaAtual(){const mm=+hoje().slice(5,7);if(mm===12)return 'revisar';if(mm===1)return 'virada';return 'viver'}
const PONTO_ST={nao_iniciada:'var(--funda)',andamento:'var(--mar)',parte:'var(--sol)',cumprida:'var(--folha)'};
const metasCE=()=>S.minhas.filter(g=>anoDe(g)===ANO&&comecou(g)).sort(porData);
function vEpoca(gs){const e=epocaAtual(),m=mesAgora(),comec=gs.filter(comecou);
  const pill=(k,t)=>`<span class="ep${e===k?' on':''}"${e===k?' aria-current="true"':''}>${t}</span>`;
  let h=`<div class="epoca" role="group" aria-label="Época do ano">${pill('virada','Virada')}${pill('viver','Viver o ano')}${pill('revisar','Revisar')}</div>`;
  const its=itensFecha(ANO_FECHA);
  if(its.length){const ok=its.filter(x=>FINAIS.includes(x.st)).length,rp=its.filter(x=>x.st==='cumprida').length;
    h+=ok<its.length?`<button class="cartao-ce cartao-fa" id="b-fa"><span class="ce-fitas" aria-hidden="true">${its.slice(0,3).map(x=>fitaSvg(corArea(x.area),14,36,x.st==='cumprida')).join('')}</span><span class="sp"><strong>Fechar o seu ${ANO_FECHA}</strong><br><span class="meta">${ok?`${ok} de ${its.length} já fechada${ok>1?'s':''}. `:''}Como terminou cada meta e, se quiser, uma frase sobre o que você viveu.</span></span><span class="seta" aria-hidden="true">›</span></button>`
      :`<button class="cartao-ce feito" id="b-fa"><span class="sp"><strong>Seu ${ANO_FECHA} está fechado</strong><br><span class="meta">${rp===1?'1 fita rompida':rp+' fitas rompidas'}. Toque pra rever.</span></span><span class="seta" aria-hidden="true">›</span></button>`}
  if(comec.length){const feitas=comec.filter(g=>S.pontos?.ev?.[`ce:${g.id}:${m}`]).length;
    h+=feitas<comec.length?`<button class="cartao-ce" id="b-ce"><span class="ce-fitas" aria-hidden="true">${comec.slice(0,3).map(g=>fitaSvg(corArea(g.area),14,36)).join('')}</span><span class="sp"><strong>Como está? · ${nomeMes(m).toLowerCase()}</strong><br><span class="meta">Um minuto pra contar como andam ${comec.length===1?'sua meta':'suas '+comec.length+' metas'}. Cada uma amarra uma fita no gradil do grupo.</span></span><span class="seta" aria-hidden="true">›</span></button>`
      :`<div class="cartao-ce feito"><span class="sp"><strong>Como está? de ${nomeMes(m).toLowerCase()}: feito</strong><br><span class="meta">Suas fitas do mês já estão no gradil. Até o mês que vem.</span></span></div>`}
  else if(e==='virada'||e==='revisar')h+=`<div class="cartao-ce"><span class="sp"><strong>${e==='virada'?'Virada':'Hora de escrever '+ANO}</strong><br><span class="meta">Tempo de escrever as metas de ${ANO}. Elas começam em 1º de janeiro, e o “Como está?” do mês aparece aqui.</span></span></div>`;
  return h}
function vComoEsta(){const m=mesAgora(),gs=metasCE(),C=S.ce,i=C.i,n=gs.length;
  if(i>=n){const q=C.feitas;return `<div class="det stack" style="padding-top:12px"><div class="row" style="gap:6px" aria-hidden="true">${C.cores.map(c=>fitaSvg(c.cor,20,52,c.rompe)).join('')}</div><h3 style="margin:0">${q?`Pronto! ${q===1?'1 fita amarrada':q+' fitas amarradas'}`:'Tudo bem, fica pra depois'}</h3><p style="margin:0">${q?'Suas fitas já estão no gradil do grupo, junto com as do pessoal. Até o mês que vem.':'Você pode voltar quando quiser. Nada se perde.'}</p>${C.cores.some(c=>c.rompe)?'<p class="destaque" style="margin:0;padding:10px 14px;background:var(--folha-c);color:var(--folha-t)"><strong>Uma fita se rompeu: meta realizada!</strong></p>':''}<div class="row"><button class="pri" data-tab="nos">Ver o gradil do grupo</button><button class="leve" data-fecha>Fechar</button></div></div>`}
  const g=gs[i],k=C.esc[g.id]||stDe(g);
  return `<div class="det stack" style="padding-top:10px"><div class="row" style="gap:10px"><div class="bar sp"><i style="width:${Math.round(i/n*100)}%"></i></div><span class="meta">${i+1} de ${n}</span></div>
    <div class="row" style="gap:12px;flex-wrap:nowrap;align-items:flex-start">${fitaSvg(corArea(g.area),18,44)}<div><span class="meta">${esc(g.area)}</span><h3 style="margin:0">${esc(g.titulo)}</h3><span class="meta">${esc(linha(g))}</span></div></div>
    <p style="margin:0;font-weight:600">Como está essa meta?</p><div class="opcoes">${OPC.map(x=>`<button class="opcao" data-cesel="${x}" aria-pressed="${k===x}"><span class="ponto" style="background:${PONTO_ST[x]}"></span>${STATUS[x][0].replace(/^[✓✕] /,'')}</button>`).join('')}</div>
    <div class="row"><button class="leve" id="b-cepula">Pular</button><span class="sp"></span><button class="pri" id="b-cesegue">${i===n-1?'Terminar':'Próxima'}</button></div>
    <p class="meta" style="margin:0">Cada meta que você conta amarra uma fita no gradil do grupo. Ninguém vê de quem é cada fita.</p></div>`}
/* ---------- dezembro: fechar o ano ---------- */
function itensFecha(Y){if(!Y||!S.user)return [];const r=[];
  for(const g of S.minhas.filter(g=>anoDe(g)===Y).sort(porData))r.push({k:'m:'+g.id,titulo:g.titulo,area:g.area,linha:linha(g),st:stDe(g),frase:g.fim?.frase||'',meta:g});
  for(const a of S.arquivo.filter(a=>+a.ano===Y&&(a.para||[]).includes(S.email)).sort((a,b)=>(a.em||0)-(b.em||0)))
    (a.metas||[]).forEach((g,i)=>r.push({k:'a:'+a.id+':'+i,titulo:g.titulo,area:g.area||'',linha:g.porque||'',st:a.estados?.[i]||g.status||'nao_iniciada',frase:a.frases?.[i]||'',arq:a,i}));
  return r}
const fimDe=st=>FINAIS.includes(st)?FIM_TXT[st]:'Sem resposta';
const seloFim=st=>`<span class="selo ${FINAIS.includes(st)?STATUS[st][1]:'s-neutro'}">${fimDe(st)}</span>`;
async function salvaFecha(){const F=S.fa,x=itensFecha(ANO_FECHA)[F?.i];if(!x)return;
  const k=F.sel[x.k]||(FINAIS.includes(x.st)?x.st:null),fr=String(F.fr[x.k]??x.frase).trim().slice(0,200);
  if((!k||k===x.st)&&fr===x.frase)return;
  if(x.meta){const patch={fim:{frase:fr,em:Date.now()}};if(k)patch.status=k;await salvaMeta(x.meta.id,patch);if(k==='cumprida'||k==='parte')ganha(`sit:${x.meta.id}:${k}`)}
  else{const a=x.arq,up={['frases.'+x.i]:fr};a.frases={...(a.frases||{}),[x.i]:fr};if(k){up['estados.'+x.i]=k;a.estados={...(a.estados||{}),[x.i]:k}}
    await updateDoc(doc(db,'arquivo',a.id),up)}}
function vFecha(){const Y=ANO_FECHA,its=itensFecha(Y),F=S.fa,n=its.length;
  if(!n)return `<div class="det"><p>Nada pra fechar por aqui.</p></div>`;
  if(F.i>=n){const rp=its.filter(x=>x.st==='cumprida').length;
    return `<div class="det stack" style="padding-top:12px"><div class="row" style="gap:6px" aria-hidden="true">${its.slice(0,14).map(x=>fitaSvg(corArea(x.area),16,44,x.st==='cumprida')).join('')}</div><h3 style="margin:0">Seu ${Y} em fitas</h3>
      <ul class="fa-lista">${its.map(x=>`<li><span class="fa-cor" style="background:${corArea(x.area)}"></span><span class="sp">${esc(x.titulo)}${x.frase?`<br><span class="meta">${esc(x.frase)}</span>`:''}</span>${seloFim(x.st)}</li>`).join('')}</ul>
      <p style="margin:0">${rp===1?'1 fita rompida':rp+' fitas rompidas'} em ${Y}. As outras seguem com você, sem cobrança.</p>
      <p class="meta" style="margin:0">No encontro, o ano de cada um passa na tela: entram as metas que estão abertas pro grupo, com a sua frase.</p>
      <div class="row"><button class="leve" id="b-fa0">Rever</button><span class="sp"></span>${S.admin?'<button class="leve" data-apres="1">Modo apresentação</button>':''}<button class="pri" data-fecha>Pronto</button></div></div>`}
  const x=its[F.i],k=F.sel[x.k]||(FINAIS.includes(x.st)?x.st:null),fr=F.fr[x.k]??x.frase;
  return `<div class="det stack" style="padding-top:10px"><div class="row" style="gap:10px"><div class="bar sp"><i style="width:${Math.round(F.i/n*100)}%"></i></div><span class="meta">${F.i+1} de ${n}</span></div>
    <div class="row" style="gap:12px;flex-wrap:nowrap;align-items:flex-start">${fitaSvg(corArea(x.area),18,44,k==='cumprida')}<div>${x.area?`<span class="meta">${esc(x.area)}</span>`:''}<h3 style="margin:0">${esc(x.titulo)}</h3>${x.linha?`<span class="meta">${esc(x.linha)}</span>`:''}</div></div>
    <p style="margin:0;font-weight:600">Como terminou?</p>
    <div class="opcoes">${FINAIS.map(s=>`<button class="opcao" data-fasel="${s}" aria-pressed="${k===s}"><span class="ponto" style="background:${PONTO_FIM[s]}"></span>${FIM_TXT[s]}</button>`).join('')}</div>
    ${k==='cumprida'?'<p class="destaque" role="status" style="margin:0;padding:10px 14px;background:var(--folha-c);color:var(--folha-t)"><strong>A fita se rompeu. Pedido cumprido!</strong></p>':''}
    <div><label for="fa-fr">Uma frase sobre o que você viveu (opcional)</label><textarea id="fa-fr" rows="2" maxlength="200" placeholder="Ex.: virou o meu momento do dia">${esc(fr)}</textarea></div>
    <div class="row">${F.i?'<button class="leve" id="b-favolta">‹ Voltar</button>':''}<span class="sp"></span><button class="pri" id="b-fasegue">${F.i===n-1?'Fechar o ano':'Próxima'}</button></div>
    <p class="meta" style="margin:0">A frase fica junto com a meta, pra quem pode ver essa meta.</p></div>`}

/* ---------- modo apresentação (só a administradora): o ano de cada um, na tela do encontro ---------- */
function anosApres(){return [...new Set([...S.arquivo.map(a=>+a.ano),...[...S.minhas,...visiveis()].filter(g=>g.vis==='grupo').map(anoDe)])].filter(y=>y&&y<=ANO).sort((a,b)=>b-a)}
function pessoasApres(Y){const P={},add=(key,nome,ms)=>{if(!ms.length)return;(P[key]=P[key]||{key,nome,metas:[]}).metas.push(...ms)};
  const vistos=new Set(),gs=[...S.minhas,...visiveis()].filter(g=>{if(vistos.has(g.id))return false;vistos.add(g.id);return g.vis==='grupo'&&anoDe(g)===Y});
  const dono={};for(const g of gs)(dono[g.dono]=dono[g.dono]||[]).push(g);
  for(const [u,ms] of Object.entries(dono)){const p=u===S.user.uid?S.perfil:S.perfis[u];add(p?.eh?'e:'+p.eh:'u:'+u,u===S.user.uid?(S.perfil?.apelido||'Você'):nomeUid(u),ms.sort(porData).map(g=>({titulo:g.titulo,area:g.area,st:stDe(g),frase:g.fim?.frase||''})))}
  for(const a of S.arquivo.filter(a=>+a.ano===Y))add(a.eh?'e:'+a.eh:'n:'+a.nome,a.nome,(a.metas||[]).map((g,i)=>({titulo:g.titulo,area:g.area||'',st:a.estados?.[i]||g.status||'nao_iniciada',frase:a.frases?.[i]||''})));
  return Object.values(P).sort((a,b)=>a.nome.localeCompare(b.nome,'pt'))}
const TOKEN_COR=a=>FITA_COR[TOKEN_AREA[a]||'mar'];
function abreApres(){const ys=anosApres(),Y=ANO_FECHA&&ys.includes(ANO_FECHA)?ANO_FECHA:ys[0];if(!Y){S.erro='Ainda não há metas abertas pro grupo pra apresentar.';render();return}
  S.ap={ano:Y,k:-1,fora:{},sorteia:false,ordem:null};S.aberta=null;S.novo=false;S.fa=null;S.ce=null;render()}
function slidesApres(){const A=S.ap,ps=pessoasApres(A.ano).filter(p=>!A.fora[p.key]);
  if(A.ordem){const o=A.ordem;ps.sort((a,b)=>(o.indexOf(a.key)+1||999)-(o.indexOf(b.key)+1||999))}
  return ['capa',...ps,'final']}
function vApres(){const A=S.ap,Y=A.ano;
  if(A.k<0){const ps=pessoasApres(Y),ys=anosApres();
    return `<div class="ap-prep"><div class="card stack" style="max-width:640px;margin:0 auto"><div class="row"><div class="sp"><p class="rot">Encontro de fim de ano</p><h2 style="margin:0">Modo apresentação</h2></div><button class="leve" id="b-apsai">Sair</button></div>
      <p class="meta" style="margin:0">Pra passar na TV ou no notebook, uma pessoa por vez. Entram as metas abertas pro grupo e as dos anos anteriores que você anotou. As “Só eu” e as que alguém abriu só pra você ficam de fora.</p>
      ${ys.length>1?`<div class="row" role="group" aria-label="Ano" style="gap:6px">${ys.map(y=>`<button class="chip" data-apano="${y}" aria-pressed="${y===Y}">${y}</button>`).join('')}</div>`:''}
      <fieldset class="ap-quem"><legend>Quem entra (${ps.filter(p=>!A.fora[p.key]).length} de ${ps.length})</legend>${ps.map(p=>`<label class="ap-p"><input type="checkbox" data-apquem="${esc(p.key)}"${A.fora[p.key]?'':' checked'}><span class="av mini" style="background:${corDe(p.nome)}">${esc(ini(p.nome))}</span><span class="sp">${esc(p.nome)}</span><span class="meta">${p.metas.length} meta${p.metas.length!==1?'s':''}</span></label>`).join('')||'<p class="meta">Ninguém com metas nesse ano.</p>'}</fieldset>
      <label class="ap-p"><input type="checkbox" id="ap-sorteia"${A.sorteia?' checked':''}><span class="sp">Sortear a ordem das pessoas</span></label>
      <div class="row"><span class="sp"></span><button class="pri" id="b-apvai"${ps.some(p=>!A.fora[p.key])?'':' disabled'}>Começar</button></div>
      <p class="meta" style="margin:0">Na apresentação: setas do teclado ou os botões pra passar, Esc pra sair.</p></div></div>`}
  const sl=slidesApres(),k=Math.min(A.k,sl.length-1),cur=sl[k],todas=sl.filter(x=>typeof x==='object').flatMap(p=>p.metas);
  let corpo='';
  if(cur==='capa'){const np=sl.length-2,rp=todas.filter(m=>m.st==='cumprida').length;let sd=11;const rnd=()=>(sd=(sd*9301+49297)%233280)/233280;
    corpo=`<div class="ap-capa"><p class="ap-rot">Encontro de fim de ano</p><h1 class="ap-h1">Nosso ${Y} em fitas</h1>
      <div class="ap-gradil" aria-hidden="true">${todas.slice(0,120).map(m=>`<span style="transform:rotate(${Math.round(rnd()*12-6)}deg)">${fitaSvg(TOKEN_COR(m.area),20,52,m.st==='cumprida')}</span>`).join('')}</div>
      <p class="ap-lead">${np} pessoa${np!==1?'s':''}, ${todas.length} meta${todas.length!==1?'s':''} e ${rp} fita${rp!==1?'s':''} rompida${rp!==1?'s':''}. Bora ver o ano de cada um.</p></div>`}
  else if(cur==='final')corpo=`<div class="ap-fim"><p class="ap-rot">E agora</p><h1 class="ap-h1">Que venha ${Y+1}</h1><p class="ap-lead">A partir de hoje, cada um já pode escrever as metas de ${Y+1}. As de ${Y} ficam guardadas em Anos.</p></div>`;
  else{const p=cur,rp=p.metas.filter(m=>m.st==='cumprida').length,n=p.metas.length;
    corpo=`<div class="ap-pessoa"><div class="ap-quem-topo"><span class="ap-av" style="background:${corDe(p.nome)}">${esc(ini(p.nome))}</span><div class="sp"><p class="ap-rot">O ano de</p><h1 class="ap-nome">${esc(p.nome)}</h1></div><span class="ap-resumo">${rp===1?'1 fita rompida':rp+' fitas rompidas'}</span></div>
      <div class="ap-metas${n>4?' n5':''}${n>6?' n7':''}${n>9?' n10':''}">${p.metas.map(m=>`<div class="ap-meta"><span class="ap-barra" style="background:${corArea(m.area)}"></span><div class="sp"><div class="ap-mtopo"><strong>${esc(m.titulo)}</strong>${seloFim(m.st)}</div>${m.frase?`<p class="ap-frase">${esc(m.frase)}</p>`:''}</div></div>`).join('')}</div></div>`}
  return `<div class="ap" role="region" aria-roledescription="apresentação" aria-label="O ano de ${Y}"><div class="fitas" aria-hidden="true"><i style="flex:3;background:var(--mar)"></i><i style="flex:1.4;background:var(--borda)"></i><i style="flex:2;background:var(--dende)"></i><i style="flex:1;background:var(--sol)"></i><i style="flex:2.4;background:var(--folha)"></i></div>
    <div class="ap-ano" aria-hidden="true">${Y}</div><button class="ap-x leve" id="b-apsai" aria-label="Sair da apresentação">Sair</button>
    <div class="ap-slide" aria-live="polite">${corpo}</div>
    <div class="ap-nav"><button class="ap-b" id="b-apant" aria-label="Anterior"${k?'':' disabled'}>‹</button><div class="ap-pontos" aria-hidden="true">${sl.map((_,i)=>`<span class="${i===k?'on':''}"></span>`).join('')}</div><span class="sr-only">${k+1} de ${sl.length}</span><button class="ap-b pri" id="b-approx" aria-label="Próximo"${k<sl.length-1?'':' disabled'}>›</button></div></div>`}
function apPassa(d){const A=S.ap;if(!A||A.k<0)return;const n=slidesApres().length;A.k=Math.max(0,Math.min(n-1,A.k+d));render()}
function apSai(){S.ap=null;try{if(document.fullscreenElement)document.exitFullscreen()}catch{}render()}
document.addEventListener('keydown',e=>{if(!S.ap||S.ap.k<0||e.target.closest?.('input,textarea,select'))return;
  if(['ArrowRight','PageDown',' '].includes(e.key)){e.preventDefault();apPassa(1)}else if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();apPassa(-1)}else if(e.key==='Escape'){e.preventDefault();apSai()}});

/* ---------- metas prontas ---------- */
const MODELOS=[['livros','Ler livros','Lazer','Estante e clube do livro',{t:'Ler mais livros',tipo:'frequencia',freq:'mes',vezes:1}],
  ['ativ','Atividade física','Saúde e corpo','Registro de treinos',{t:'Fazer atividade física',tipo:'frequencia',freq:'semana',vezes:3}],
  ['comida','Alimentação','Saúde e corpo','Dias de comida de verdade',{t:'Comer comida de verdade, com calma',tipo:'frequencia',freq:'dia',vezes:1}],
  ['aprender','Aprender algo novo','Aprender','Etapas e anotações',{t:'Aprender ',tipo:'etapas'}]];
const MODELO_TXT={livros:'Vem com uma estante pra registrar cada livro e uma conversa por livro com quem do grupo também leu.',ativ:'O calendário pede o que você fez e por quanto tempo, tipo “canoa, 1h”.',comida:'Um calendário pra marcar os dias em que você comeu do jeito que queria. Sem contar calorias nem peso.',aprender:'Por etapas. Cada etapa tem espaço pra uma anotação ou um link.'};
function vModelos(f){return `<div><label>Comece por uma meta pronta (opcional)</label><div class="modelos">${MODELOS.map(([k,n,a,j])=>`<button type="button" class="modelo" data-modelo="${k}" aria-pressed="${f.modelo===k}"><span class="modelo-n">${icoArea(a)}<strong>${n}</strong></span><span class="meta">${j}</span></button>`).join('')}</div>${f.modelo?`<p class="aviso" style="background:var(--sol-c);margin:8px 0 0">${MODELO_TXT[f.modelo]}</p>`:''}</div>`}
/* ---------- estante de livros e clube do livro ---------- */
const ehLivros=g=>g.modelo==='livros'||/livro/i.test(g.titulo||'');
const slugLivro=t=>String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'livro';
const REAC=['Amei','Gostei','Ok','Larguei'];
const corLivro=k=>Object.keys(FITA_COR)[[...String(k)].reduce((s,c)=>s+c.charCodeAt(0),0)%5];
function vEstante(g){const id=g.id,ls=[...(g.livros||[])].sort((a,b)=>(b.em||0)-(a.em||0)),F=S.lv?.id===id?S.lv:null,ano=ls.length;
  let h=`<section style="padding-top:12px"><div class="row" style="gap:12px;flex-wrap:nowrap">${svgAnel({f:Math.min(1,ano/12),txt:String(ano),sub:ano===1?'livro':'livros'})}<div><strong>${ano} livro${ano!==1?'s':''} na estante</strong><br><span class="meta">Registrar um livro amarra uma fita no gradil${tipoDe(g)==='frequencia'?' e marca o dia no calendário':''}.</span></div></div></section>`;
  if(!F)h+=`<section><button class="pri" data-lvnovo="${esc(id)}">Registrar um livro</button></section>`;
  else h+=`<section class="stack"><h3 style="margin:0">Terminei um livro</h3><div><label for="lv-t">Título</label><input id="lv-t" maxlength="120" value="${esc(F.t)}"></div><div><label for="lv-a">Quem escreveu (opcional)</label><input id="lv-a" maxlength="80" value="${esc(F.a)}"></div>
    <div><label>Como foi?</label><div class="chips" role="group" aria-label="Como foi" style="margin-top:0">${REAC.map(r=>`<button type="button" class="chip" data-lvreac="${r}" aria-pressed="${F.r===r}">${r}</button>`).join('')}</div></div>
    <label class="check"><input type="checkbox" id="lv-c" ${F.c?'checked':''}><span>Entrar na conversa do grupo sobre esse livro</span></label>
    <div class="row"><button class="pri" data-lvsalva="${esc(id)}">Pôr na estante</button><button class="leve" data-lvcancela>Cancelar</button></div></section>`;
  h+=`<section><h3 style="margin:0 0 8px">Sua estante</h3>${ls.length?ls.map(l=>vLivro(g,l)).join(''):'<p class="meta" style="margin:0">Nenhum livro ainda. O primeiro que você terminar aparece aqui.</p>'}<p class="meta" style="margin:10px 0 0">A estante aparece pra quem pode ver essa meta. Cada conversa de livro reúne só quem leu e quis entrar.</p></section>`;
  return h}
function vLivro(g,l){const ab=S.lvAberto===l.id,k=slugLivro(l.t);
  let h=`<div class="livro"><button class="livro-topo" data-lvabre="${esc(g.id)}|${esc(l.id)}" aria-expanded="${ab}"><span class="lombada" style="background:${FITA_COR[corLivro(k)]}"></span><span class="sp"><strong>${esc(l.t)}</strong><br><span class="meta">${l.a?esc(l.a)+' · ':''}terminei em ${esc(nomeMes(l.mes||mesAgora()).toLowerCase())}</span></span>${l.r?`<span class="selo s-parte">${esc(l.r)}</span>`:''}</button>`;
  if(ab){h+=`<div class="livro-papo">`;
    if(!l.c)h+=`<p style="margin:0">Você não entrou na conversa desse livro. Ninguém do grupo sabe que você leu.</p><div><button data-lventra="${esc(g.id)}|${esc(l.id)}">Entrar na conversa do grupo</button></div>`;
    else{const P=S.papo?.key===k?S.papo:{msgs:[],membros:0};
      h+=`<p class="meta" style="margin:0;font-weight:600;color:var(--dende-t)">Conversa do grupo sobre esse livro${P.membros?` · ${P.membros} pessoa${P.membros!==1?'s':''}`:''}</p>`;
      h+=P.msgs.length?`<div class="chat" style="margin:0">${P.msgs.map(m=>{const eu=m.uid===S.user.uid,ver=!m.sp||eu||S.vistos?.[m.id];return `<div class="msg ${eu?'u':'a'}"><span class="meta" style="display:block;font-size:12px;line-height:16px">${esc(eu?'Você':nomeUid(m.uid))}</span>${ver?esc(m.txt):`<button class="leve" data-spver="${esc(m.id)}" style="padding:0;min-height:32px">Spoiler · toque pra ver</button>`}</div>`}).join('')}</div>`:'<p class="meta" style="margin:0">Ninguém escreveu ainda. Começa você?</p>';
      h+=`<div class="row"><label for="pp-t" class="sr-only">Mensagem sobre ${esc(l.t)}</label><input id="pp-t" maxlength="1000" placeholder="Escreva sobre o livro" value="${esc(S.papoDraft||'')}" style="flex:1 1 180px"><button data-ppenvia="${esc(k)}">Enviar</button></div>
        <label class="check"><input type="checkbox" id="pp-sp" ${S.papoSp?'checked':''}><span>Tem spoiler (fica escondida até tocarem)</span></label><div><button class="leve" data-lvsai="${esc(g.id)}|${esc(l.id)}" style="padding-left:0">Sair da conversa</button></div>`}
    h+='</div>'}
  return h+'</div>'}
let papoSubs=[];
function fechaPapo(){papoSubs.forEach(u=>{try{u()}catch{}});papoSubs=[];S.papo=null}
function abrePapo(k){fechaPapo();S.papo={key:k,msgs:[],membros:0};
  papoSubs.push(onSnapshot(query(collection(db,'clube',k,'msgs'),limit(300)),sn=>{if(S.papo?.key!==k)return;S.papo.msgs=sn.docs.map(d=>({...d.data(),id:d.id})).sort((a,b)=>(a.em||0)-(b.em||0));render()},e=>console.warn('papo',e)));
  papoSubs.push(onSnapshot(doc(db,'clube',k),sn=>{if(S.papo?.key!==k)return;S.papo.membros=(sn.data()?.membros||[]).length;render()},e=>console.warn('clube',e)))}
/* entra na conversa do livro: cria se ainda não existe; o título fica com quem abriu */
async function entraClube(k,t,a){const ref=doc(db,'clube',k),uid=S.user.uid;
  await setDoc(ref,{membros:arrayUnion(uid)},{merge:true});
  try{const s=await getDoc(ref);if(!s.data()?.titulo)await updateDoc(ref,{titulo:t,autor:a||''})}catch(e){console.warn('clube título',e)}}
const saiClube=k=>updateDoc(doc(db,'clube',k),{membros:arrayRemove(S.user.uid)});
/* ---------- convite por link ---------- */
const linkConvite=()=>S.convite?.token?`${location.origin}${location.pathname}?c=${S.convite.token}`:'';
function vConviteAdm(){const url=linkConvite();
  return `<div class="card stack"><div><p class="rot">Link de convite</p><h2 style="margin:0">Quem tiver o link entra sozinho</h2><p class="meta" style="margin:6px 0 0">Mande no grupo. A pessoa entra com Google ou cria uma senha, sem você precisar cadastrar o e-mail. Se o link vazar, troque: o antigo para de funcionar, e quem já entrou continua.</p></div>
  ${url?`<div class="row"><label for="cv-link" class="sr-only">Link de convite</label><input id="cv-link" readonly value="${esc(url)}" style="flex:1 1 220px"><button class="pri" id="b-cvcopia">Copiar</button></div><div><button class="leve" id="b-cvnovo" style="padding-left:0">Trocar o link</button></div>`:`<div><button class="pri" id="b-cvnovo">Criar o link de convite</button></div>`}</div>`}
/* ---------- navegação ---------- */
const ICO_NAV={minhas:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',nos:'<circle cx="8" cy="9" r="3.5"/><circle cx="17" cy="9" r="3"/><path d="M2 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><path d="M15 14.5c3.3 0 6 2 6 5.5"/>',anos:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'};
const svgNav=k=>`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO_NAV[k]}</svg>`;
const GEAR='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
function vNav(){const atual=S.tab==='mural'||S.tab==='vento'?'nos':S.tab;
  return `<nav class="navbaixo" aria-label="Navegação principal">${[['minhas','Eu'],['nos','Nós'],['anos','Anos']].map(([k,t])=>`<button data-tab="${k}"${atual===k?' aria-current="page"':''}>${svgNav(k)}<span>${t}</span></button>`).join('')}</nav>`}
/* ---------- mural ---------- */
const nomeUid=u=>S.perfis[u]?.apelido||'Alguém';
function visiveis(){const m=new Map();for(const g of [...S.grupo,...S.comigo])m.set(g.id,g);for(const g of S.minhas)if(g.vis!=='privada')m.set(g.id,g);return [...m.values()]}
const apoiando=g=>(g.torcida||[]).includes(S.user.uid);
function mTile(g,u){const st=STATUS[stDe(g)],eu=u===S.user.uid;
  return `<article class="tile mtile" style="--cor:${corArea(g.area)}"><button class="tile-abre" data-abre="m:${esc(g.id)}" aria-haspopup="dialog">
    <span class="tile-topo"><span class="tile-ico" aria-hidden="true">${icoArea(g.area)}</span><span class="tile-area">${esc(g.area)}</span>${g.vis==='algumas'?`<span class="tile-vis">${eu?'algumas':'pra poucos'}</span>`:''}</span>
    <span class="tile-tit">${esc(g.titulo)}</span><span class="tile-pe"><span class="selo ${st[1]}">${st[0]}</span></span></button>
    ${eu?'':`<button class="tile-acao cheer" data-apoia="${esc(g.id)}" aria-pressed="${apoiando(g)}">${apoiando(g)?'Apoiando':'Apoiar'}</button>`}</article>`}
function vMural(){
  const todas=visiveis(),gs=todas.filter(g=>anoDe(g)===S.ano);if(!gs.length)return vAnosChips(todas)+`<div class="card vazio"><p class="rot">Mural do grupo · ${S.ano}</p><p class="big">Nenhuma meta aberta ainda.</p><p class="meta">Quando alguém abrir uma meta pro grupo, ou escolher você pra ver, ela aparece aqui.</p></div>`
  const por={};for(const g of gs)(por[g.dono]=por[g.dono]||[]).push(g);
  const pessoas=Object.entries(por).sort(([a],[b])=>(b===S.user.uid)-(a===S.user.uid));
  const sel=S.mPessoa&&por[S.mPessoa]?S.mPessoa:null;
  return `<div class="stack">${vAnosChips(todas)}
    <div class="resumo"><div class="row" style="gap:8px"><strong class="sp">Metas abertas · ${S.ano}</strong><span class="meta">${pessoas.length} pessoa${pessoas.length>1?'s':''} · ${gs.length} meta${gs.length>1?'s':''}</span></div>${pilha(gs)}
    ${pessoas.length>1?`<div class="chips" role="group" aria-label="Ver de quem"><button class="chip" data-mpessoa="" aria-pressed="${!sel}">Todo mundo</button>${pessoas.map(([u])=>`<button class="chip chip-av" data-mpessoa="${esc(u)}" aria-pressed="${sel===u}"><span class="av mini" style="background:${corDe(u)}">${esc(ini(nomeUid(u)))}</span>${esc(nomeUid(u))}${u===S.user.uid?' (você)':''}</button>`).join('')}</div>`:''}
    <p class="meta" style="margin:10px 0 0">Aqui aparece só a situação de cada meta. O progresso, o calendário e o planejamento ficam só com a dona. Toque num bloco pra ver os detalhes.</p></div>
    ${pessoas.filter(([u])=>!sel||u===sel).map(([u,ms])=>`<section class="faixa-pessoa"><div class="row" style="gap:10px"><span class="av" style="background:${corDe(u)}">${esc(ini(nomeUid(u)))}</span><h3 class="sp" style="margin:0">${esc(nomeUid(u))}${u===S.user.uid?' <span class="meta">(você)</span>':''}</h3><span class="meta">${ms.length} meta${ms.length>1?'s':''}</span></div>
      <div class="faixa-tiles">${ms.sort(porData).map(g=>mTile(g,u)).join('')}</div></section>`).join('')}</div>`}
function vDetMural(g){const st=STATUS[stDe(g)],eu=g.dono===S.user.uid,ls=ehLivros(g)?[...(g.livros||[])].sort((a,b)=>(b.em||0)-(a.em||0)):[];
  return `<div class="det">${ls.length?`<section style="padding-top:12px"><h3 style="margin:0 0 8px">Estante · ${ls.length} livro${ls.length!==1?'s':''}</h3>${ls.slice(0,30).map(l=>`<div class="livro-topo" style="cursor:default"><span class="lombada" style="background:${FITA_COR[corLivro(slugLivro(l.t))]}"></span><span class="sp"><strong>${esc(l.t)}</strong>${l.a?`<br><span class="meta">${esc(l.a)}</span>`:''}</span>${l.r?`<span class="selo s-parte">${esc(l.r)}</span>`:''}</div>`).join('')}</section>`:''}<section style="padding-top:12px"><div class="row" style="gap:10px"><span class="av" style="background:${corDe(g.dono)}">${esc(ini(nomeUid(g.dono)))}</span><span class="sp"><strong>${esc(nomeUid(g.dono))}</strong>${eu?' <span class="meta">(você)</span>':''}</span><span class="selo ${st[1]}">${st[0]}</span></div>
    <p class="meta" style="margin:12px 0 0">${icoArea(g.area)} ${esc(g.area)} · ${esc(resumoTipo(g))}</p>${g.porque?`<p style="margin:8px 0 0">${esc(g.porque)}</p>`:''}
    <p class="meta" style="margin:8px 0 0">Incluída em ${esc(quando(g.criada))}${g.ajustada?` · ajustada em ${esc(quando(g.ajustada))}`:''}</p>${vHist(g)}</section>
    ${eu?`<section><p class="meta" style="margin:0">Pra mexer nessa meta, abra em “Minhas metas”.</p></section>`:`<section><button class="cheer" data-apoia="${esc(g.id)}" aria-pressed="${apoiando(g)}">${apoiando(g)?'Você está apoiando':'Apoiar essa meta'}</button><p class="meta" style="margin:8px 0 0">Só ${esc(nomeUid(g.dono))} vê quem apoiou. Ninguém vê contagem.</p></section>`}</div>`}

/* ---------- ano a ano ---------- */
const SEG=[['cumprida','var(--folha)','atingida'],['parte','var(--sol)','parcialmente atingida'],['andamento','var(--mar)','em andamento'],['nao_iniciada','var(--funda)','não iniciada'],['nao','var(--fita)','não atingida'],['mudou','var(--dende)','mudou de rumo']];
const conta=(ms,k)=>ms.filter(g=>stDe(g)===k).length;
const pilha=ms=>`<div class="pilha" style="margin-top:8px" role="img" aria-label="${SEG.map(([k,,t])=>conta(ms,k)+' '+t).join(', ')}">${SEG.map(([k,c])=>conta(ms,k)?`<i style="flex:${conta(ms,k)};background:${c}"></i>`:'').join('')}</div>`;
const resumo=ms=>`${conta(ms,'cumprida')} de ${ms.length} atingida${conta(ms,'cumprida')!==1?'s':''}${conta(ms,'parte')?` · ${conta(ms,'parte')} em parte`:''}`;
/* anel de atingidas: meia parcial conta meio */
const anelAno=(ms,cor)=>svgAnel({f:ms.length?(conta(ms,'cumprida')+conta(ms,'parte')/2)/ms.length:0,txt:`${conta(ms,'cumprida')}/${ms.length}`,sub:'atingidas'}).replace('class="anel"',`class="anel" style="--cor:${cor||'var(--folha)'}"`);
function pessoasAnos(){
  const P={},add=(key,nome,ano,ms)=>{if(!ms.length)return;const p=P[key]=P[key]||{key,nome,anos:{}};p.anos[ano]=(p.anos[ano]||[]).concat(ms)};
  const chave=(u,p)=>p?.eh?'e:'+p.eh:'u:'+u;const meuKey=chave(S.user.uid,S.perfil);
  const porAno=ms=>{const o={};for(const g of ms)(o[anoDe(g)]=o[anoDe(g)]||[]).push(g);return o};
  for(const [y,ms] of Object.entries(porAno(S.minhas)))add(meuKey,S.perfil?.apelido||'Você',y,ms);
  const outros={};for(const g of visiveis())if(g.dono!==S.user.uid)(outros[g.dono]=outros[g.dono]||[]).push(g);
  for(const [u,ms] of Object.entries(outros))for(const [y,gy] of Object.entries(porAno(ms)))add(chave(u,S.perfis[u]),nomeUid(u),y,gy);
  for(const a of S.arquivo)add(a.eh?'e:'+a.eh:'n:'+a.nome,a.nome,a.ano,(a.metas||[]).map((g,i)=>({...g,status:a.estados?.[i]||g.status,ano:+a.ano,antecipada:1,arq:a.id,i,podeMudar:S.admin||(a.para||[]).includes(S.email)})));
  const ps=Object.values(P);ps.forEach(p=>{if(p.key===meuKey)p.eu=true});
  return ps.sort((a,b)=>(b.eu?1:0)-(a.eu?1:0)||a.nome.localeCompare(b.nome,'pt'))}
function vAnos(){
  const ps=pessoasAnos(),apr=S.admin?`<div class="card row" style="gap:12px"><div class="sp"><strong>Modo apresentação</strong><br><span class="meta">Pro encontro de fim de ano: o ano de cada um na tela, uma pessoa por vez.</span></div><button class="pri" data-apres="1">Abrir</button></div>`:'';
  if(apr&&ps.length)return `<div class="stack">${apr}${vAnosCorpo(ps)}</div>`;
  return vAnosCorpo(ps)}
function vAnosCorpo(ps){if(!ps.length)return `<div class="card vazio"><p class="rot">Ano a ano</p><p class="big">O comparativo aparece aqui.</p></div>`;
  const anos=[...new Set(ps.flatMap(p=>Object.keys(p.anos)))].sort();
  return `<div class="stack"><div class="resumo"><strong>O grupo ano a ano</strong>
    <div class="anos-grupo">${anos.map(y=>{const ms=ps.flatMap(p=>p.anos[y]||[]),n=ps.filter(p=>p.anos[y]).length;return `<div class="ano-card">${anelAno(ms)}<div><strong class="ano-y">${y}</strong><br><span class="meta">${n} pessoa${n>1?'s':''} · ${ms.length} metas</span><br><span class="meta">${resumo(ms)}</span></div></div>`}).join('')}</div>
    <div class="leg" style="margin-top:12px">${SEG.map(([,c,t])=>`<span><i style="background:${c}"></i>${t}</span>`).join('')}</div><p class="meta" style="margin:8px 0 0">Entram as suas metas e as que o pessoal abriu pra você. Toque numa pessoa pra ver as metas de cada ano.</p></div>
    <div class="tiles">${ps.map(p=>`<article class="tile ptile" style="--cor:color-mix(in srgb,${corDe(p.nome)} 70%,var(--cartao))"><button class="tile-abre" data-abre="p:${esc(p.key)}" aria-haspopup="dialog">
      <span class="tile-topo"><span class="av mini" style="background:${corDe(p.nome)}">${esc(ini(p.nome))}</span><span class="tile-area" style="color:var(--tinta);font-size:15px">${esc(p.nome)}${p.eu?' <span class="meta">(você)</span>':''}</span></span>
      ${Object.keys(p.anos).sort().map(y=>`<span class="ano-linha"><b>${y}</b><span class="sp">${pilha(p.anos[y]).replace('style="margin-top:8px" ','')}</span><span class="meta">${conta(p.anos[y],'cumprida')}/${p.anos[y].length}</span></span>`).join('')}</button></article>`).join('')}</div></div>`}
function vDetPessoa(p){
  return `<div class="det">${Object.keys(p.anos).sort().reverse().map(y=>{const ms=p.anos[y];return `<section><div class="row" style="gap:12px">${anelAno(ms)}<div class="sp"><h3 style="margin:0">${y}</h3><span class="meta">${resumo(ms)}</span></div></div>
    <ul class="ck">${ms.map(g=>`<li class="row" style="gap:8px"><span class="tile-ico" aria-hidden="true" style="width:26px;height:26px;font-size:14px;background:${g.area?corArea(g.area):'var(--funda)'}">${g.area?icoArea(g.area):'•'}</span><span class="sp">${esc(g.titulo)}${g.arq&&g.porque?`<br><span class="meta">${esc(g.porque)}</span>`:''}</span>${g.arq&&g.podeMudar?`<select data-arq="${esc(g.arq)}|${g.i}" aria-label="Situação de ${esc(g.titulo)}" style="width:auto;min-height:40px;padding:6px 10px">${Object.entries(STATUS).map(([k,v])=>`<option value="${k}"${(g.status||'nao_iniciada')===k?' selected':''}>${v[0].replace(/^[✓✕] /,'')}</option>`).join('')}</select>`:`<span class="selo ${STATUS[stDe(g)][1]}">${STATUS[stDe(g)][0]}</span>`}</li>`).join('')}</ul></section>`}).join('')}</div>`}

/* ---------- administração ---------- */
const pedAbertos=()=>S.pedidos.filter(p=>p.estado!=='recusado'&&p.acao==='apagar').sort((a,b)=>(a.em||0)-(b.em||0));
function vPedidos(){const ps=pedAbertos();
  const camposPed=[['Meta',g=>g.titulo],['Detalhes',g=>g.porque],['Área',g=>g.area],['Tipo',g=>resumoTipo(g)]];
  return `<div class="card stack"${ps.length?' style="border-color:var(--dende)"':''}><div><p class="rot">Pedidos pra apagar</p><h2 style="margin:0">${ps.length?`${ps.length} pedido${ps.length>1?'s':''} esperando você`:'Nenhum pedido agora'}</h2><p class="meta" style="margin:6px 0 0">Ajustes a pessoa faz sozinha, com histórico. Apagar passa por você. Você vê só o que está no pedido, e as metas “Só eu” continuam fechadas pra você.</p></div>
  ${ps.map(p=>{const a=p.antes||{},n=p.novo||{};
    const difs=p.acao==='apagar'?'':camposPed.map(([r,f])=>{const x=f(a)||'',y=f(n)||'';return x===y?'':`<tr><td class="meta" style="vertical-align:top;width:9ch">${r}</td><td><s style="color:var(--suave)">${esc(x)||'(vazio)'}</s><br>${esc(y)||'(vazio)'}</td></tr>`}).join('');
    return `<div class="destaque stack" style="padding:14px 16px"><p style="margin:0"><strong>${esc(nomeUid(p.dono))}</strong> pede pra ${p.acao==='apagar'?'<strong>apagar</strong>':'ajustar'} a meta “${esc(a.titulo)}” · ${esc(quando(p.em))}</p>
      ${difs?`<table class="tbl"><tbody>${difs}</tbody></table>`:p.acao==='apagar'?'':'<p class="meta" style="margin:0">Nada mudou no pedido.</p>'}${p.motivo?`<p style="margin:0">Por quê: “${esc(p.motivo)}”</p>`:''}
      <div class="row"><button class="${p.acao==='apagar'?'quente':'pri'}" data-pedapl="${esc(p.id)}">${p.acao==='apagar'?'Apagar a meta':'Aplicar o ajuste'}</button><span class="sp"></span><input id="rs-${esc(p.id)}" maxlength="200" placeholder="Recado (opcional)" value="${esc(S.resp[p.id]||'')}" style="flex:1 1 160px"><button class="leve" data-pedrec="${esc(p.id)}">Não fazer</button></div></div>`}).join('')}</div>`}
function vSugsAdm(){const ss=[...S.sugs].sort((a,b)=>(a.lida?1:0)-(b.lida?1:0)||(b.em||0)-(a.em||0)),nov=ss.filter(x=>!x.lida).length;
  return `<div class="card stack"><div><p class="rot">Ideias pro Oyá</p><h2 style="margin:0">${nov?`${nov} mensage${nov>1?'ns':'m'} nova${nov>1?'s':''}`:'Sugestões e considerações'}</h2><p class="meta" style="margin:6px 0 0">O que o pessoal escreveu pra você no fim de “Minhas metas”.</p></div>
  ${ss.length?ss.map(x=>`<div class="destaque stack" style="padding:12px 16px${x.lida?';opacity:.75':''}"><p class="meta" style="margin:0"><strong>${esc(nomeUid(x.dono))}</strong> · ${esc(SUGT[x.tipo]||'Mensagem')} · ${esc(quando(x.em))}</p><p style="margin:0;white-space:pre-wrap">${esc(x.texto)}</p>
    ${x.resposta?`<p class="meta" style="margin:0">Sua resposta: ${esc(x.resposta)}</p>`:''}
    <div class="row"><input id="sr-${esc(x.id)}" maxlength="500" placeholder="Responder (opcional)" value="${esc(S.sugResp[x.id]||'')}" style="flex:1 1 180px"><button class="leve" data-sugok="${esc(x.id)}">${x.lida?'Salvar resposta':'Marcar como lida'}</button></div></div>`).join(''):'<p class="meta" style="margin:0">Nada por enquanto.</p>'}</div>`}
function vAdm(){const A=S.adm;
  const semente=!S.pendentes.some(p=>p.apelido===SEMENTE.apelido);
  return `<div class="stack">${vConviteAdm()}${vPedidos()}${vSugsAdm()}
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
    ${S.arquivo.length?`<table class="tbl"><tbody>${S.arquivo.map(a=>`<tr><td><strong>${esc(a.nome)}</strong> · ${esc(a.ano)}<br><span class="meta">${(a.metas||[]).length} meta(s)${a.visivel?' · o grupo vê':''}${(a.para||[]).length?` · também vê: ${(a.para||[]).map(esc).join(', ')}`:''}</span>${S.arqPara===a.id?`<div class="row" style="margin-top:8px"><input id="ap-e" type="email" placeholder="e-mail da pessoa" style="flex:1 1 180px"><button class="pri" data-arqparaok="${esc(a.id)}">Liberar</button></div>${(a.para||[]).map(e=>`<button class="leve" data-arqparatira="${esc(a.id)}|${esc(e)}">Tirar ${esc(e)}</button>`).join('')}`:''}</td><td style="text-align:right"><button class="leve" data-arqvis="${esc(a.id)}">${a.visivel?'Esconder do grupo':'Mostrar pro grupo'}</button><button class="leve" data-arqpara="${esc(a.id)}">Mostrar pra alguém</button><button class="leve" data-delarq="${esc(a.id)}" style="color:var(--fita-t)">Apagar</button></td></tr>`).join('')}</tbody></table>`:''}</div>
  </div>`}

/* ---------- ações ---------- */
function acha(id){return S.minhas.find(g=>g.id===id)}
const PRIV=['progresso','checkins','conta','subtarefas'];
const privRef=id=>doc(db,'metas',id,'privado','acomp');
const privNovo=()=>({dono:S.user.uid,progresso:0,checkins:[],conta:0,subtarefas:[]});
const pedRef=id=>doc(db,'pedidos',id);
async function salvaMeta(id,patch){const g=acha(id);if(!g)return;Object.assign(g,patch);
  const pv={},mn={};for(const [k,v] of Object.entries(patch))(PRIV.includes(k)?pv:mn)[k]=v;
  if(Object.keys(pv).length)S.privs[id]={...(S.privs[id]||{}),...pv};render();
  try{if(Object.keys(pv).length)await setDoc(privRef(id),{dono:S.user.uid,...pv},{merge:true});
    if(Object.keys(mn).length)await updateDoc(metaRef(id),{...mn,atualizada:Date.now()})}catch(e){falha(e)}}
function metaNova(c,extra){const agora=extra?.criada||Date.now();return {dono:S.user.uid,...c,versoes:[versao(c,agora)],vis:'privada',leitores:[],status:'nao_iniciada',torcida:[],acompanhar:true,ano:S.ano,criada:agora,atualizada:agora,...extra}}
const deAnotada=m=>campos({t:m.titulo,p:m.porque,a:m.area,tipo:m.tipo||(m.recorrente?'frequencia':'uma'),freq:m.freq||'semana',vezes:m.vezes||m.porSemana||1,alvo:m.alvo,unid:m.unid,prazo:m.prazo});
const linhasMetas=t=>t.split('\n').map(l=>l.trim()).filter(Boolean).slice(0,30).map(l=>{const [a,...b]=l.split('|');return {titulo:a.trim(),porque:b.join('|').trim(),area:'Outra'}});
const novoForm=()=>({a:AREAS[0],tipo:'uma',freq:'semana',vezes:1,acomp:true,vis:'privada',leitores:[]});
const FK=fk=>fk==='novo'?S.form:fk==='ped'?S.ped?.f:null;
const par=v=>{const i=v.lastIndexOf('|');return [v.slice(0,i),v.slice(i+1)]};
const valorF=t=>t.type==='checkbox'?t.checked:t.value;

root.addEventListener('input',e=>{const t=e.target,id=t.id||'';
  if(t.dataset.f){const o=FK(t.closest('[data-fk]')?.dataset.fk);if(o)o[t.dataset.f]=valorF(t)}
  if(id==='lg-e')S.login.email=t.value;else if(id==='lg-s')S.login.senha=t.value;
  else if(id.startsWith('ck-'))S.ckDraft[id.slice(3)]=t.value;else if(id.startsWith('dn-'))S.diaDraft[id.slice(3)]=t.value;
  else if(id==='sg-t')S.sug.t=t.value;else if(id.startsWith('sr-'))S.sugResp[id.slice(3)]=t.value;
  else if(id.startsWith('sb-'))S.subDraft[id.slice(3)]=t.value;else if(id.startsWith('rs-'))S.resp[id.slice(3)]=t.value;
  else if(id==='lv-t'&&S.lv)S.lv.t=t.value;else if(id==='lv-a'&&S.lv)S.lv.a=t.value;else if(id==='pp-t')S.papoDraft=t.value;else if(id==='fa-fr'&&S.fa){const x=itensFecha(ANO_FECHA)[S.fa.i];if(x)S.fa.fr[x.k]=t.value}
  else if(t.dataset.pg){const o=document.getElementById('pgv-'+t.dataset.pg);if(o)o.textContent=t.value+'%'}});
root.addEventListener('change',e=>{const t=e.target;
  if(t.dataset.apquem&&S.ap){S.ap.fora[t.dataset.apquem]=!t.checked;render();return}if(t.id==='ap-sorteia'&&S.ap){S.ap.sorteia=t.checked;return}
  if(t.id==='lv-c'&&S.lv){S.lv.c=t.checked;return}if(t.id==='pp-sp'){S.papoSp=t.checked;return}
  if(t.dataset.f){const o=FK(t.closest('[data-fk]')?.dataset.fk);if(o){o[t.dataset.f]=valorF(t);if(t.dataset.rr!==undefined||t.type==='checkbox')render()}return}
  if(t.dataset.pg)salvaMeta(t.dataset.pg,{progresso:+t.value});else if(t.dataset.st){if(t.value==='parte'||t.value==='cumprida')ganha(`sit:${t.dataset.st}:${t.value}`,t.value==='cumprida'?10:5);salvaMeta(t.dataset.st,{status:t.value})}
  else if(t.dataset.subf){const [k,s]=par(t.dataset.subf),g=acha(k);if(g&&t.checked)ganha(`st:${k}:${s}`,2);if(g)salvaMeta(k,{subtarefas:(g.subtarefas||[]).map(x=>x.id===s?{...x,f:t.checked}:x)})}
  else if(t.dataset.subt){const [k,s]=par(t.dataset.subt),g=acha(k),v=t.value.trim().slice(0,140);if(g&&v)salvaMeta(k,{subtarefas:(g.subtarefas||[]).map(x=>x.id===s?{...x,t:v}:x)})}
  else if(t.dataset.arq){const [id,i]=t.dataset.arq.split('|'),a=S.arquivo.find(x=>x.id===id);if(!a||!STATUS[t.value])return;a.estados={...(a.estados||{}),[i]:t.value};render();updateDoc(doc(db,'arquivo',id),{['estados.'+i]:t.value}).catch(falha)}});
root.addEventListener('keydown',e=>{const t=e.target;if(e.key!=='Enter')return;
  if(t.id?.startsWith('ck-')){e.preventDefault();root.querySelector(`[data-ck="${CSS.escape(t.id.slice(3))}"]`)?.click()}
  else if(t.id?.startsWith('dn-')){e.preventDefault();root.querySelector(`[data-nota^="${CSS.escape(t.id.slice(3))}|"]`)?.click()}
  else if(t.id?.startsWith('sb-')){e.preventDefault();root.querySelector(`[data-subadd="${CSS.escape(t.id.slice(3))}"]`)?.click()}
  else if(t.dataset.subt!==undefined){e.preventDefault();t.blur()}
  else if(t.id==='pp-t'){e.preventDefault();root.querySelector('[data-ppenvia]')?.click()}});
root.addEventListener('submit',async e=>{e.preventDefault();const f=e.target;
  try{
  if(f.id==='f-login'){const L=S.login;L.msg='';const em=normEmail(L.email);
    try{if(L.modo==='criar'){const c=await createUserWithEmailAndPassword(auth,em,L.senha);await sendEmailVerification(c.user)}else await signInWithEmailAndPassword(auth,em,L.senha);L.senha=''}
    catch(err){L.msg={'auth/invalid-credential':'E-mail ou senha não conferem.','auth/wrong-password':'E-mail ou senha não conferem.','auth/user-not-found':'Não achei conta com esse e-mail. Toque em “Criar conta”.','auth/email-already-in-use':'Esse e-mail já tem conta. Toque em “Já tenho conta”.','auth/weak-password':'Use uma senha com pelo menos 6 caracteres.'}[err.code]||'Não deu certo. Confira os dados e tente de novo.';render()}}
  else if(f.id==='f-perfil'){const ap=$('#pf-a').value.trim().slice(0,40);if(!ap)return;const p={apelido:ap,criado:Date.now(),eh:await hashEmail(S.email)};await setDoc(doc(db,'perfis',S.user.uid),p,{merge:true});S.perfil=p;S.fase='app';ligar();render()}
  else if(f.id==='f-novo'){const F=S.form,c=campos(F);
    F.msg=!c.titulo?'Escreva a meta.':c.tipo==='quantidade'&&!(parseInt(F.alvo)>0)?'Escreva quanto, em número.':'';
    if(!F.msg)F.rev=true;render();if(F.rev)root.querySelector('#b-envia')?.closest('.card')?.scrollIntoView({block:'start',behavior:'smooth'})}
  else if(f.id==='f-conv'){const em=normEmail($('#cv-e').value);if(!em)return;await setDoc(doc(db,'acesso',em),{em:Date.now()});S.ok=em+' foi convidado.';render()}
  else if(f.id==='f-pend'){const em=normEmail($('#pd-e').value),ms=linhasMetas($('#pd-m').value);if(!em||!ms.length)return;
    const b=writeBatch(db);b.set(doc(db,'pendentes',em),{apelido:$('#pd-a').value.trim(),metas:ms,em:Date.now()});b.set(doc(db,'acesso',em),{em:Date.now()});await b.commit();S.ok='Metas salvas e '+em+' convidado.';render()}
  else if(f.id==='f-arq'){const ms=linhasMetas($('#aq-m').value).map(m=>({titulo:m.titulo,status:'nao_iniciada'}));if(!ms.length)return;
    const ae=normEmail($('#aq-e').value);await setDoc(doc(db,'arquivo',novoId()),{nome:$('#aq-n').value.trim(),ano:+$('#aq-y').value,metas:ms,visivel:false,em:Date.now(),...(ae?{eh:await hashEmail(ae)}:{})});S.ok='Metas antigas adicionadas.';render()}
  }catch(err){falha(err)}});
const confirmaTroca=()=>{if(S._trocaOk&&Date.now()-S._trocaOk<6000){S._trocaOk=0;return true}S._trocaOk=Date.now();S.ok='Toque de novo em “Trocar o link” pra confirmar. O link antigo vai parar de funcionar.';render();return false};
const fechaGaveta=()=>{S.fa=null;S.aberta=null;S.novo=false;S.form=null;S.ped=null;S.aba=null;S.ce=null;S.lv=null;S.lvAberto=null;fechaPapo();render()};
root.addEventListener('click',e=>{if(e.target.closest('[data-fecha]')){e.stopImmediatePropagation();fechaGaveta()}},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&root.querySelector('.gaveta')){e.preventDefault();fechaGaveta()}});
root.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  try{
  if(d.tab){S.tab=d.tab;S.fa=null;S.aberta=null;S.novo=false;S.ped=null;S.aba=null;S.ce=null;S.lv=null;S.lvAberto=null;fechaPapo();render();scrollTo(0,0)}
  /* fechar o ano */
  else if(b.id==='b-fa'){const its=itensFecha(ANO_FECHA),pend=its.findIndex(x=>!FINAIS.includes(x.st));S.fa={i:pend<0?its.length:pend,sel:{},fr:{}};S.aberta=null;S.novo=false;S.ce=null;render()}
  else if(d.fasel){const x=itensFecha(ANO_FECHA)[S.fa?.i];if(x){const ta=document.getElementById('fa-fr');if(ta)S.fa.fr[x.k]=ta.value;S.fa.sel[x.k]=d.fasel;render()}}
  else if(b.id==='b-fasegue'||b.id==='b-favolta'){const ta=document.getElementById('fa-fr'),x=itensFecha(ANO_FECHA)[S.fa.i];if(ta&&x)S.fa.fr[x.k]=ta.value;
    b.disabled=true;await salvaFecha();S.fa.i+=b.id==='b-fasegue'?1:-1;render();document.querySelector('.gaveta')?.scrollTo?.(0,0)}
  else if(b.id==='b-fa0'){S.fa={i:0,sel:{},fr:{}};render()}
  /* modo apresentação */
  else if(d.apres){fechaPapo();abreApres()}
  else if(b.id==='b-apsai'){apSai()}
  else if(d.apano){S.ap.ano=+d.apano;S.ap.fora={};render()}
  else if(b.id==='b-apvai'){const A=S.ap;if(A.sorteia){const ks=pessoasApres(A.ano).map(p=>p.key);for(let i=ks.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ks[i],ks[j]]=[ks[j],ks[i]]}A.ordem=ks}else A.ordem=null;
    A.k=0;try{document.documentElement.requestFullscreen?.().catch(()=>{})}catch{}render()}
  else if(b.id==='b-apant'){apPassa(-1)}
  else if(b.id==='b-approx'){apPassa(1)}
  /* "Como está?" do mês */
  else if(b.id==='b-ce'){S.ce={i:0,esc:{},feitas:0,cores:[]};S.aberta=null;S.novo=false;render()}
  else if(d.cesel){const g=metasCE()[S.ce?.i];if(g){S.ce.esc[g.id]=d.cesel;render()}}
  else if(b.id==='b-cepula'){S.ce.i++;render()}
  else if(b.id==='b-cesegue'){const C=S.ce,g=metasCE()[C.i];if(!g)return;const k=C.esc[g.id]||stDe(g),m=mesAgora();
    if(k!==g.status)salvaMeta(g.id,{status:k});ganha(`ce:${g.id}:${m}`);if(k==='parte'||k==='cumprida')ganha(`sit:${g.id}:${k}`);
    C.feitas++;C.cores.push({cor:corArea(g.area),rompe:k==='cumprida'});C.i++;render()}
  /* metas prontas */
  else if(d.modelo){const M=MODELOS.find(x=>x[0]===d.modelo);if(!M||!S.form)return;
    if(S.form.modelo===M[0])S.form.modelo=null;else S.form={...S.form,modelo:M[0],a:M[2],...M[4]};render()}
  /* estante e clube do livro */
  else if(d.lvnovo){S.lv={id:d.lvnovo,t:'',a:'',r:'Gostei',c:true};render();$('#lv-t')?.focus()}
  else if(d.lvcancela!==undefined){S.lv=null;render()}
  else if(d.lvreac){if(S.lv){S.lv.r=d.lvreac;render()}}
  else if(d.lvsalva){const id=d.lvsalva,g=acha(id),F=S.lv;if(!g||!F)return;const t=String(F.t||'').trim().slice(0,120);if(!t){S.erro='Escreva o título do livro.';render();return}
    const a=String(F.a||'').trim().slice(0,80),lid=novoId().slice(0,10),k=slugLivro(t);
    const patch={livros:[...(g.livros||[]),{id:lid,t,a,r:F.r||'',mes:mesAgora(),em:Date.now(),c:!!F.c}].slice(-200)},tp=tipoDe(g);
    if(tp==='quantidade')patch.conta=(g.conta||0)+1;else if(tp==='frequencia'&&!feitoHoje(g))patch.checkins=ordCk([{d:hoje(),t:'Terminei '+t},...(g.checkins||[])]);
    S.lv=null;S.lvAberto=lid;ganha(`lv:${id}:${lid}`);await salvaMeta(id,patch);
    if(F.c){try{await entraClube(k,t,a)}catch(err){falha(err)}abrePapo(k);render()}}
  else if(d.lvabre){const [gid,lid]=par(d.lvabre),g=acha(gid),l=(g?.livros||[]).find(x=>x.id===lid);if(!l)return;
    if(S.lvAberto===lid){S.lvAberto=null;fechaPapo()}else{S.lvAberto=lid;if(l.c)abrePapo(slugLivro(l.t));else fechaPapo()}render()}
  else if(d.lventra){const [gid,lid]=par(d.lventra),g=acha(gid),l=(g?.livros||[]).find(x=>x.id===lid);if(!l)return;const k=slugLivro(l.t);
    await salvaMeta(gid,{livros:g.livros.map(x=>x.id===lid?{...x,c:true}:x)});await entraClube(k,l.t,l.a);abrePapo(k);S.ok='Você entrou na conversa sobre '+l.t+'.';render()}
  else if(d.lvsai){const [gid,lid]=par(d.lvsai),g=acha(gid),l=(g?.livros||[]).find(x=>x.id===lid);if(!l)return;
    await saiClube(slugLivro(l.t)).catch(()=>{});fechaPapo();await salvaMeta(gid,{livros:g.livros.map(x=>x.id===lid?{...x,c:false}:x)});S.ok='Você saiu da conversa.';render()}
  else if(d.ppenvia){const t=String(S.papoDraft||'').trim().slice(0,1000);if(!t)return;const k=d.ppenvia,sp=!!S.papoSp;S.papoDraft='';S.papoSp=false;render();
    await setDoc(doc(db,'clube',k,'msgs',novoId()),{uid:S.user.uid,txt:t,sp,em:Date.now()});$('#pp-t')?.focus()}
  else if(d.spver){S.vistos={...(S.vistos||{}),[d.spver]:true};render()}
  else if(d.clube){const k=d.clube;for(const g of S.minhas){const l=(g.livros||[]).find(x=>slugLivro(x.t)===k);if(l){S.tab='minhas';S.aberta=g.id;S._gvVolta=g.id;S.aba='estante';S.lvAberto=l.id;abrePapo(k);render();return}}}
  /* link de convite */
  else if(b.id==='b-cvnovo'){const tinha=!!S.convite?.token;if(tinha&&!confirmaTroca()){return}const token=(novoId()+novoId()).replace(/[^a-z0-9]/gi,'').slice(0,32);await setDoc(doc(db,'config','convite'),{token,em:Date.now()});S.ok=tinha?'Link trocado. O antigo não funciona mais.':'Link de convite criado.';render()}
  else if(b.id==='b-cvcopia'){try{await navigator.clipboard.writeText(linkConvite());S.ok='Link copiado. É só colar no grupo.'}catch{$('#cv-link')?.select();S.ok='Selecionei o link: copie e cole no grupo.'}render()}
  else if(b.id==='b-plmeta'){const v=parseInt($('#pl-meta')?.value);if(!(v>=10)){S.erro='Coloque um número a partir de 10.';render();return}await setDoc(doc(db,'placar',String(ANO)),{metaMes:v},{merge:true});S.ok='Meta do mês salva.';render()}
  else if(b.id==='b-plauto'){await setDoc(doc(db,'placar',String(ANO)),{metaMes:deleteField()},{merge:true});S.ok='Meta do mês no automático.';render()}
  else if(d.mpessoa!==undefined){S.mPessoa=d.mpessoa||null;render()}
  else if(d.acomp){const [k,v]=d.acomp.split('|');salvaMeta(k,{acompanhar:v==='1'})}
  else if(d.apoia){const g=visiveis().find(x=>x.id===d.apoia);if(!g)return;const eu=S.user.uid,tem=(g.torcida||[]).includes(eu);if(!tem)ganha(`ap:${g.id}`,1);g.torcida=tem?(g.torcida||[]).filter(x=>x!==eu):[...(g.torcida||[]),eu];render();await updateDoc(metaRef(g.id),{torcida:tem?arrayRemove(eu):arrayUnion(eu)})}
  else if(d.ano){S.ano=+d.ano;S.aberta=null;S.novo=false;render()}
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
  else if(b.id==='b-novo'){S.aberta=null;S._gvVolta=null;S.novo=true;S.form=novoForm();render();$('#novo-t')?.focus()}
  else if(b.id==='b-cancela'){S.novo=false;S.form=null;render()}
  else if(b.id==='b-volta'){S.form.rev=false;render();$('#novo-t')?.focus()}
  else if(b.id==='b-envia'){const F=S.form,c=campos(F),id=novoId();
    const g=metaNova(c,{acompanhar:c.tipo==='etapas'||F.acomp!==false,vis:F.vis,leitores:F.vis==='algumas'?F.leitores:[],...(F.modelo?{modelo:F.modelo}:{})});
    S.novo=false;S.form=null;S.aberta=id;S.ok=c.tipo==='etapas'?'Meta enviada. Agora escreva as etapas.':'Meta enviada.';render();
    const bt=writeBatch(db);bt.set(metaRef(id),g);bt.set(privRef(id),privNovo());await bt.commit()}
  else if(b.id==='b-importa'){const ms=S.pendente.metas||[],bt=writeBatch(db),base=Date.now();
    ms.forEach((m,i)=>{const id=novoId();bt.set(metaRef(id),metaNova(deAnotada(m),{criada:base+i,atualizada:base+i}));bt.set(privRef(id),privNovo())});bt.delete(doc(db,'pendentes',S.email));await bt.commit();S.pendente=null;S.ok=ms.length+' metas trazidas pra sua conta.';render()}
  else if(d.tipo){const [fk,k]=par(d.tipo),o=FK(fk);if(o){o.tipo=k;render()}}
  else if(d.abre!==undefined){const ja=S.aberta===d.abre;S.aberta=ja?null:d.abre;S._gvVolta=d.abre;S.ped=null;S.aba=null;render()}
  else if(d.aba){S.aba=d.aba;S.ped=null;render()}
  else if(d.filtro!==undefined){S.filtro=d.filtro||null;render()}
  else if(d.hoje){const g=acha(d.hoje);if(!g)return;const h=hoje();if(!feitoHoje(g))ganha(`ck:${g.id}:${h}`,1);salvaMeta(d.hoje,{checkins:feitoHoje(g)?(g.checkins||[]).filter(c=>c.d!==h):ordCk([{d:h,t:''},...(g.checkins||[])])})}
  else if(d.vis){const [k,v]=d.vis.split('|');if(k==='f'){S.form.vis=v;render()}else salvaMeta(k,{vis:v,...(v!=='algumas'?{leitores:[]}:{})})}
  else if(d.leitor){const [k,u]=d.leitor.split('|');const tg=l=>l.includes(u)?l.filter(x=>x!==u):[...l,u];if(k==='f'){S.form.leitores=tg(S.form.leitores);render()}else{const g=acha(k);if(g)salvaMeta(k,{leitores:tg(g.leitores||[])})}}
  else if(d.antecipa){S.ok='Meta começada hoje.';salvaMeta(d.antecipa,{antecipada:Date.now()})}
  else if(d.conta){const [k,dx]=par(d.conta),g=acha(k);if(!g)return;const n=Math.max(0,(g.conta||0)+(+dx));if(+dx>0)ganha(`ct:${k}:${n}`,1);salvaMeta(k,{conta:n})}
  else if(d.subadd){const k=d.subadd,g=acha(k),t=(S.subDraft[k]||'').trim().slice(0,140);if(!g||!t)return;S.subDraft[k]='';
    await salvaMeta(k,{subtarefas:[...(g.subtarefas||[]),{id:novoId().slice(0,10),t,f:false}].slice(0,60)});document.getElementById('sb-'+k)?.focus()}
  else if(d.subx){const [k,s]=par(d.subx),g=acha(k);if(g)salvaMeta(k,{subtarefas:(g.subtarefas||[]).filter(x=>x.id!==s)})}
  else if(d.ck){const g=acha(d.ck);if(!g)return;ganha(`ck:${g.id}:${hoje()}`,1);const ant=(g.checkins||[]).find(x=>x.d===hoje());const c={d:hoje(),t:(S.ckDraft[d.ck]||'').trim().slice(0,200)||ant?.t||''};S.ckDraft[d.ck]='';salvaMeta(d.ck,{checkins:ordCk([c,...(g.checkins||[]).filter(x=>x.d!==c.d)])})}
  else if(d.mes){const [k,dx]=d.mes.split('|'),[y,m]=(S.mes[k]||hoje().slice(0,7)).split('-').map(Number);S.mes[k]=iso(new Date(y,m-1+(+dx),1)).slice(0,7);S.dia[k]=null;render()}
  else if(d.dia){const [k,dd]=par(d.dia),g=acha(k);S.diaDraft[k]=undefined;
    if(!g||(g.checkins||[]).some(c=>c.d===dd)){S.dia[k]=S.dia[k]===dd?null:dd;render()}else{S.dia[k]=dd;ganha(`ck:${k}:${dd}`,1);salvaMeta(k,{checkins:ordCk([{d:dd,t:''},...(g.checkins||[])])})}}
  else if(d.nota){const [k,dd]=par(d.nota),g=acha(k);if(!g)return;const t=(S.diaDraft[k]??'').trim().slice(0,200);S.diaDraft[k]=undefined;salvaMeta(k,{checkins:ordCk([{d:dd,t},...(g.checkins||[]).filter(c=>c.d!==dd)])})}
  else if(d.desmarca){const [k,dd]=par(d.desmarca),g=acha(k);if(!g)return;S.dia[k]=null;salvaMeta(k,{checkins:(g.checkins||[]).filter(c=>c.d!==dd)})}
  /* ajustar: a própria dona muda, e o app guarda a versão de antes. Apagar passa por quem organiza. */
  else if(d.pede){const [k,acao]=par(d.pede),g=acha(k);if(!g)return;S.ped={id:k,acao,f:{...deMeta(g),m:''}};render();if(acao==='ajuste')$('#ped-t')?.focus()}
  else if(d.pedfecha!==undefined){S.ped=null;render()}
  else if(d.pedenv){const k=d.pedenv,g=acha(k),P=S.ped;if(!g||!P||P.id!==k)return;
    if(P.acao==='ajuste'){const antes=campos(deMeta(g)),novo=campos(P.f);
      if(!novo.titulo){S.erro='A meta não pode ficar sem texto.';render();return}
      if(novo.tipo==='quantidade'&&!(parseInt(P.f.alvo)>0)){S.erro='Escreva quanto, em número.';render();return}
      if(JSON.stringify(novo)===JSON.stringify(antes)){S.erro='Nada mudou ainda.';render();return}
      const agora=Date.now(),versoes=[...versoesDe(g),versao(novo,agora,String(P.f.m||'').trim().slice(0,300))];
      S.ped=null;S.ok='Meta ajustada. A versão de antes ficou no histórico.';render();
      await updateDoc(metaRef(k),{...novo,versoes,atualizada:agora,ajustada:agora})}
    else if(S.admin){S.ped=null;S.base=S.base.filter(x=>x.id!==k);junta();S.aberta=null;S.ok='Meta apagada.';render();const bt=writeBatch(db);bt.delete(privRef(k));bt.delete(metaRef(k));bt.delete(pedRef(k));await bt.commit()}
    else{S.ped=null;S.ok='Pedido enviado pra quem organiza.';render();
      await setDoc(pedRef(k),{dono:S.user.uid,meta:k,acao:'apagar',antes:campos(deMeta(g)),novo:null,motivo:String(P.f.m||'').trim().slice(0,300),em:Date.now(),estado:'aberto',resposta:''})}}
  else if(d.pedcancela||d.pedok){await deleteDoc(pedRef(d.pedcancela||d.pedok))}
  else if(d.pedapl){const p=S.pedidos.find(x=>x.id===d.pedapl);if(!p)return;const bt=writeBatch(db);
    if(p.acao==='apagar'){bt.delete(privRef(p.meta));bt.delete(metaRef(p.meta))}
    bt.delete(pedRef(p.id));await bt.commit();S.ok=p.acao==='apagar'?'Meta apagada.':'Pedido fechado.';render()}
  else if(d.sugtipo){S.sug.tipo=d.sugtipo;S.sugAberta=true;render()}
  else if(b.id==='b-sug'){const t=S.sug.t.trim().slice(0,2000);if(!t){S.erro='Escreva sua mensagem antes de enviar.';render();return}
    await setDoc(doc(db,'sugestoes',novoId()),{dono:S.user.uid,tipo:S.sug.tipo,texto:t,em:Date.now(),lida:false,resposta:''});S.sug={tipo:S.sug.tipo,t:''};S.sugAberta=true;S.ok='Mensagem enviada pra Nanda. Obrigada!';render()}
  else if(d.sugok){const x=S.sugs.find(y=>y.id===d.sugok);if(!x)return;const r=(S.sugResp[x.id]??'').trim().slice(0,500);S.sugResp[x.id]='';
    await updateDoc(doc(db,'sugestoes',x.id),{lida:true,...(r?{resposta:r}:{})});S.ok=r?'Resposta salva.':'Marcada como lida.';render()}
  else if(d.pedrec){await updateDoc(pedRef(d.pedrec),{estado:'recusado',resposta:String(S.resp[d.pedrec]||'').trim().slice(0,200)});S.resp[d.pedrec]='';S.ok='Pedido respondido.';render()}
  else if(d.desconv){await deleteDoc(doc(db,'acesso',d.desconv))}
  else if(d.delpend){await deleteDoc(doc(db,'pendentes',d.delpend))}
  else if(d.arqpara){S.arqPara=S.arqPara===d.arqpara?null:d.arqpara;render();$('#ap-e')?.focus()}
  else if(d.arqparaok){const em=normEmail($('#ap-e')?.value||'');if(!em){S.erro='Escreva o e-mail.';render();return}await updateDoc(doc(db,'arquivo',d.arqparaok),{para:arrayUnion(em)});S.arqPara=null;S.ok='Liberado pra '+em+'.';render()}
  else if(d.arqparatira){const [id,em]=par(d.arqparatira);await updateDoc(doc(db,'arquivo',id),{para:arrayRemove(em)});S.ok='Tirado.';render()}
  else if(d.arqvis){const a=S.arquivo.find(x=>x.id===d.arqvis);if(a)await updateDoc(doc(db,'arquivo',a.id),{visivel:!a.visivel})}
  else if(d.delarq){await deleteDoc(doc(db,'arquivo',d.delarq))}
  else if(b.id==='b-semente'){const em=normEmail($('#sd-e').value);if(!em){S.erro='Escreva o e-mail da '+SEMENTE.apelido+'.';render();return}
    const bt=writeBatch(db);bt.set(doc(db,'pendentes',em),{apelido:SEMENTE.apelido,metas:SEMENTE.metas,em:Date.now()});bt.set(doc(db,'acesso',em),{em:Date.now()});await bt.commit();S.ok='Metas da '+SEMENTE.apelido+' salvas e '+em+' convidado.';render()}
  }catch(err){falha(err)}});

/* ---------- sessão ---------- */
const privSubs=new Map(),migrados=new Set();
function junta(){S.minhas=S.base.map(g=>{const p=S.privs[g.id];return {...g,progresso:p?.progresso??g.progresso??0,checkins:p?.checkins??g.checkins??[],conta:p?.conta??0,subtarefas:p?.subtarefas??[]}});render()}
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
  if(S.admin)subs.push(onSnapshot(collection(db,'arquivo'),sn=>{S.arquivo=lista(sn);render()},falha));
  else{const junta=()=>{const m=new Map([...(S._arqG||[]),...(S._arqP||[])].map(a=>[a.id,a]));S.arquivo=[...m.values()];render()};
    subs.push(onSnapshot(query(collection(db,'arquivo'),where('visivel','==',true)),sn=>{S._arqG=lista(sn);junta()},falha));
    subs.push(onSnapshot(query(collection(db,'arquivo'),where('para','array-contains',S.email)),sn=>{S._arqP=lista(sn);junta()},falha))}
  subs.push(onSnapshot(doc(db,'placar',String(GRADIL_ANO)),sn=>{S.placar=sn.exists()?sn.data():null;render()},e=>console.warn('placar',e)));
  subs.push(onSnapshot(doc(db,'pontos',uid+'_'+GRADIL_ANO),sn=>{S.pontos=sn.exists()?sn.data():null;render()},e=>console.warn('pontos',e)));
  subs.push(onSnapshot(query(collection(db,'clube'),where('membros','array-contains',uid)),sn=>{S.clubes=lista(sn);render()},e=>console.warn('clubes',e)));
  if(S.admin)subs.push(onSnapshot(doc(db,'config','convite'),sn=>{S.convite=sn.exists()?sn.data():null;render()},e=>console.warn('convite',e)));
  subs.push(onSnapshot(query(collection(db,'sugestoes'),where('dono','==',uid)),sn=>{S.minhasSug=lista(sn);render()},falha));
  subs.push(onSnapshot(query(collection(db,'pedidos'),where('dono','==',uid)),sn=>{S.meusPed=Object.fromEntries(sn.docs.map(d=>[d.id,{...d.data(),id:d.id}]));render()},falha));
  getDoc(doc(db,'pendentes',S.email)).then(s=>{S.pendente=s.exists()?s.data():null;render()}).catch(()=>{});
  if(S.admin){subs.push(onSnapshot(collection(db,'acesso'),sn=>{S.convites=sn.docs.map(d=>({id:d.id}));render()},falha));
    subs.push(onSnapshot(collection(db,'pendentes'),sn=>{S.pendentes=lista(sn);render()},falha));
    subs.push(onSnapshot(collection(db,'pedidos'),sn=>{S.pedidos=lista(sn);render()},falha));
    subs.push(onSnapshot(collection(db,'sugestoes'),sn=>{S.sugs=lista(sn);render()},falha))}
}
async function entrar(u){
  pararSubs();S.user=u;S.erro=null;
  if(!u){S.fase='login';render();return}
  S.email=normEmail(u.email);S.admin=false;
  if(!u.emailVerified){S.fase='verificar';render();return}
  /* só a administradora consegue listar os convites: é assim que o app reconhece quem administra, sem e-mail no código */
  try{await getDocs(query(collection(db,'acesso'),limit(1)));S.admin=true}catch{S.admin=false}
  try{S.convidado=S.admin||(await getDoc(doc(db,'acesso',S.email))).exists()}catch{S.convidado=false}
  if(!S.convidado){const tk=lerLS('oya-convite','');S.conviteRuim=false;
    if(tk){try{await setDoc(doc(db,'acesso',S.email),{em:Date.now(),convite:tk});S.convidado=true;try{localStorage.removeItem('oya-convite')}catch{}}catch(e){S.conviteRuim=true}}}
  if(!S.convidado){S.fase='fora';render();return}
  try{const p=await getDoc(doc(db,'perfis',S.user.uid));S.perfil=p.exists()?p.data():null}catch{S.perfil=null}
  if(!S.perfil){S.fase='perfil';render();return}
  if(!S.perfil.eh){try{const eh=await hashEmail(S.email);await setDoc(doc(db,'perfis',S.user.uid),{eh},{merge:true});S.perfil.eh=eh}catch{}}
  S.fase='app';ligar();render();
}
{const c=new URLSearchParams(location.search).get('c');if(c&&/^[a-z0-9]{12,64}$/i.test(c)){gravaLS('oya-convite',c);history.replaceState(null,'',location.pathname)}}
render();
if(configurado)onAuthStateChanged(auth,entrar);
