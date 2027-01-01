/* Ajudante comum dos testes automáticos: abre uma cópia do index.html num Chromium sem internet,
   com um gancho window.__E(código) para executar código dentro do app. */
const fs=require('fs'),os=require('os'),path=require('path');
const {chromium}=require('playwright');
const SRC=process.env.ADX_SRC||path.join(__dirname,'..','index.html');
const HOOK='var A=window.appActions;';
const FIXTURE_USERS='if(!state.users.length){state.users=['+
  '{id:"u1",name:"Gestor Teste",role:"admin_geral",cpf:cpfHash("11144477735"),memberCode:"1",accessPassword:"",functions:[]},'+
  '{id:"u_t2",name:"Ana Teste da Silva",role:"membro",cpf:cpfHash("52998224725"),memberCode:"1002",accessPassword:"",functions:[]},'+
  '{id:"u_t3",name:"Bruno Teste Souza",role:"membro",cpf:"",memberCode:"1003",accessPassword:"",functions:[]},'+
  '{id:"u_t4",name:"Carla Teste Lima",role:"diretoria",cpf:"",memberCode:"1004",accessPassword:"",functions:[]}];delete state._publico;}0';
const CLOSE='document.querySelectorAll("dialog").forEach(function(d){d._allowClose=true;try{d.close()}catch(e){}if(d.parentNode) d.parentNode.removeChild(d)});';
async function openApp(opts){
  opts=opts||{};
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'adx-t-'));
  let html=fs.readFileSync(SRC,'utf8');
  if(!html.includes(HOOK)) throw new Error('marcador "'+HOOK+'" não encontrado no index.html');
  html=html.replace(HOOK,HOOK+'window.__E=function(c){return eval(c)};');
  fs.writeFileSync(path.join(dir,'index.html'),html);
  for(const f of ['logo.png','sw.js']){try{fs.copyFileSync(path.join(__dirname,'..',f),path.join(dir,f));}catch(e){}}
  const b=await chromium.launch();
  const p=await b.newPage({viewport:opts.viewport||{width:420,height:900}});
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  p.on('dialog',d=>d.dismiss().catch(()=>{}));
  await p.route(/^https?:/,r=>r.abort());
  const t0=Date.now();
  await p.goto('file://'+path.join(dir,'index.html'));
  await p.waitForFunction(()=>typeof window.__E==='function',null,{timeout:30000});
  const loadMs=Date.now()-t0;
  await p.waitForTimeout(opts.settle||2000);
  const E=(c)=>p.evaluate(c=>window.__E(c),c);
  /* v13.0: o index.html não traz mais a lista de membros (chega do servidor depois do login).
     Os testes usam cadastros de mentira, colocados só nesta cópia temporária. */
  if(!opts.semCadastros) await E(FIXTURE_USERS);
  /* nos dias 30 e 31 o lembrete do dízimo abriria sozinho no meio de qualquer teste (ele tem teste próprio, com data fixa) */
  await E('localStorage.setItem("adalex_dzlemb_dia",todayISO())');
  /* janelas que abrem sozinhas depois do login, em hora variável, e cobriam cliques: o usuário de teste já aceitou o termo de uso e já viu os avisos de hoje a mensagem de atualização e o lembrete da lição do trimestre */
  await E('localStorage.setItem(UPD_SEEN_K,UPD_GS_VER);localStorage.setItem("adalex_ebdq_"+ebdQKey()+"_"+nfToday(),"1");termsOk=function(){return true};todayAfterLogin=function(){};0');
  let fails=0;const results=[];
  const ok=(c,m)=>{results.push([!!c,m]);if(c) console.log('  ok  '+m);else{fails++;console.log('  FALHA  '+m);}};
  return {b,p,E,ok,errs,loadMs,CLOSE,fails:()=>fails,dir};
}
function finish(T,label){
  T.ok(T.errs.length===0,'sem erros de JavaScript'+(T.errs.length?': '+T.errs.slice(0,3).join(' | '):''));
  const f=T.fails();
  console.log(f?('\n'+f+' FALHA(S) em '+label+' — NÃO fazer merge.'):('\n'+label+': tudo OK.'));
  return T.b.close().then(()=>process.exit(f?1:0));
}
module.exports={openApp,finish,CLOSE,FIXTURE_USERS};
