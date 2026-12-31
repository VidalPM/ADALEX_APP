/* v20.1: classes da EBD salvas na hora; quadro não fecha nem perde o que foi digitado */
const {openApp,finish,CLOSE}=require('./_lib');
(async()=>{const T=await openApp();const {p,E,ok}=T;
await E(CLOSE+'var a=(state.users.filter(function(u){return isAdminUser(u)})[0]||{}).id;session={role:"admin_geral",realRole:"admin_geral",userId:a,identified:true,authBy:"master"};ui.page="admin-panel";ui.adminTab="ebd_mat";render();0');
/* "Avisos de hoje" abre sozinho depois do login nos dias com culto ou aniversário (depende da data em que o teste roda)
   e tomava o clique no meio do teste. Este teste não usa essa janela. */
await E('todayDialog=function(){};0');
let has=await E('!!document.querySelector("[data-ebd-classes]")');
if(!has){const tabs=await E('ADMIN_TABS.map(function(t){return t[0]}).join(",")');console.log(tabs);}
ok(has,'quadro de classes aparece');
/* espera até 3 s (no GitHub a máquina é mais lenta e o evento de abrir chega depois) */
const waitE=async(c,ms)=>{const t=Date.now();while(Date.now()-t<(ms||3000)){if(await E(c)) return true;await p.waitForTimeout(100);}return !!(await E(c));};
await E(CLOSE+'0');await p.click('[data-ebd-classes] summary');
ok(await waitE('ui.ebdClassesOpen===true'),'abrir o quadro fica lembrado');
const id=await E('document.querySelector("[data-cl]").getAttribute("data-cl")');
ok(await E('!!document.querySelector("[data-cl] [data-act=ebdClassSaveOne]")'),'botão 💾 em cada classe');
await p.fill('[data-cl="'+id+'"] [data-clf=name]','Classe Digitada X');
await p.fill('[data-cl="'+id+'"] [data-clt]','Prof Fulano');
await p.waitForTimeout(900);
await E('render();0'); // simula algo que redesenha a tela (clicar fora)
ok(await E('document.querySelector("[data-ebd-classes]").open'),'quadro continua aberto depois de redesenhar');
ok(await E('priv().ebdClasses.filter(function(c){return c.id=='+JSON.stringify(id)+'})[0].name==="Classe Digitada X"'),'nome salvo na hora');
ok(await E('document.querySelector(\'[data-cl="'+id+'"] [data-clf=name]\').value==="Classe Digitada X"'),'texto continua na tela');
ok(await E('JSON.stringify(JSON.parse(localStorage.getItem(KEY))).indexOf("Prof Fulano")>=0'),'professor gravado no aparelho');
await p.click('[data-cl="'+id+'"] [data-act=ebdClassSaveOne]');
ok(await E('priv().ebdClasses.filter(function(c){return c.id=='+JSON.stringify(id)+'})[0].teacher==="Prof Fulano"'),'💾 salva a classe');

/* v20.2: alunos da classe */
await E('var P=priv();P.ebdEnroll=P.ebdEnroll||[];P.ebdEnroll.push({id:"enA",num:"9001",name:"Aluno Alfa",classId:"",status:"Ativo"},{id:"enB",num:"9002",name:"Aluno Beta",classId:P.ebdClasses[1].id,status:"Ativo"});ui.ebdClassesOpen=true;render();0');
const c0=await E('priv().ebdClasses[0].id'),c1=await E('priv().ebdClasses[1].id');
ok(await E('!!document.querySelector(\'[data-cls-al="'+c0+'"]\')'),'lista “Alunos da classe” em cada classe');
await p.click('[data-cls-al="'+c0+'"] summary');
await p.check('[data-cls-al="'+c0+'"] [data-cla="enA"]');
ok(!(await p.isVisible('[data-cls-al="'+c0+'"] [data-cla="enB"]')),'aluno de outra classe não aparece para escolher');
await p.click('[data-cls-al="'+c1+'"] summary');
ok(!(await p.isVisible('[data-cls-al="'+c1+'"] [data-cla="enA"]')),'aluno escolhido numa classe some da lista das outras');
ok(await p.isVisible('[data-cls-al="'+c1+'"] [data-cla="enB"]'),'aluno aparece na lista da própria classe');
ok(await E('priv().ebdEnroll.filter(function(e){return e.id==="enA"})[0].classId==='+JSON.stringify(c0)),'marcar aluno sem classe coloca na classe');
await p.uncheck('[data-cls-al="'+c0+'"] [data-cla="enA"]');
ok(await E('priv().ebdEnroll.filter(function(e){return e.id==="enA"})[0].classId===""'),'desmarcar deixa sem classe');
ok(await p.isVisible('[data-cls-al="'+c1+'"] [data-cla="enA"]'),'desmarcado volta a aparecer nas outras classes');
ok(await E('JSON.parse(localStorage.getItem(KEY)).priv.ebdEnroll.filter(function(e){return e.id==="enA"})[0].classId===""'),'gravado no aparelho');
await E('render();0');
ok(await E('document.querySelector(\'[data-cls-al="'+c0+'"]\').open'),'lista continua aberta depois de redesenhar');

/* v20.3: matrículas com id repetido (dados antigos) — cada uma salva separado */
await E('var P=priv();P.ebdEnroll.push({id:"enDup",name:"Dup Um",classId:"",status:"Ativo"},{id:"enDup",name:"Dup Dois",classId:"",status:"Ativo"},{id:"enDup",name:"Dup Tres",classId:"clNaoExiste",status:"Ativo"});ui.ebdClsAl={};ui.ebdClsAl['+JSON.stringify(c0)+']=true;render();0');
ok(await E('new Set(priv().ebdEnroll.map(function(e){return e.id})).size===priv().ebdEnroll.length'),'ids repetidos consertados (nenhuma matrícula apagada: '+await E('priv().ebdEnroll.length')+')');
for(const nm of ['Dup Um','Dup Dois','Dup Tres']){await p.locator('[data-cls-al="'+c0+'"] [data-cla-row]',{hasText:nm}).locator('input').check();}
ok(await E('priv().ebdEnroll.filter(function(e){return /^Dup/.test(e.name)&&e.classId==='+JSON.stringify(c0)+'}).length===3'),'as 3 matrículas repetidas foram salvas na classe');
await p.click('[data-cls-al="'+c1+'"] summary').catch(()=>{});await E('ui.ebdClsAl['+JSON.stringify(c1)+']=true;render();0');
ok(await E('[].filter.call(document.querySelectorAll(\'[data-cls-al="'+c1+'"] [data-cla-row]\'),function(r){return /Dup/.test(r.textContent)&&r.style.display!=="none"}).length===0'),'e não aparecem mais em outras classes');

/* v20.4: caminho real (tela por cima da página EBD) + sincronização com o Drive (servidor simulado) */
await E(CLOSE+`var a=(state.users.filter(function(u){return isAdminUser(u)})[0]||{}).id;session={role:"admin_geral",realRole:"admin_geral",userId:a,identified:true,authBy:"master"};
var P=priv();P.ebdEnroll=[];for(var i=0;i<6;i++)P.ebdEnroll.push({id:"enX",name:"Aluno "+i,classId:"",status:"Ativo"});P.updatedAt=1;
window.__SRV=JSON.stringify(P);setBase(BASE_PRIV,JSON.parse(window.__SRV));localStorage.setItem(KEY,JSON.stringify(state));
try{localStorage.setItem(UPD_SEEN_K,UPD_GS_VER)}catch(e){}HAS_SERVER=function(){return true};syncCred=function(){return "x"};publishNow=function(pw,a,cb){cb({ok:true})};pubDirty=function(){return false};
gasRun=function(fn,args,ok,fail){setTimeout(function(){window.__LOG=(window.__LOG||[]).concat(fn);if(fn==="lerPrivado") ok({ok:true,txt:window.__SRV});else if(fn==="salvarPrivado"){window.__SRV=args[1];ok({ok:true});}else ok({ok:false});},50)};
ui.page="ebd";render();openInline("ebd_mat");0`);

await p.waitForTimeout(600);await E(CLOSE+'0');
ok(await E('!!document.querySelector("[data-ie-ov] [data-ebd-classes]")'),'Matrículas abre por cima da página EBD');
const s0=await E('priv().ebdClasses[0].id');
if(!(await E('document.querySelector("[data-ie-ov] [data-ebd-classes]").open'))) await p.click('[data-ie-ov] [data-ebd-classes] summary');
if(!(await E('document.querySelector(\'[data-ie-ov] [data-cls-al="'+s0+'"]\').open'))) await p.click('[data-ie-ov] [data-cls-al="'+s0+'"] summary');
const popups=[];
for(let i=0;i<4;i++){const dl=await E('[].map.call(document.querySelectorAll("dialog[open]"),function(d){return d.innerText.replace(/\\s+/g," ").slice(0,60)}).join(" | ")');if(dl) popups.push(dl);await E(CLOSE+'0');
  await p.locator('[data-ie-ov] [data-cls-al="'+s0+'"] [data-cla-row]',{hasText:'Aluno '+i}).click();await p.waitForTimeout(120);}
if(popups.length) console.log('    (janelas que apareceram no teste e foram fechadas: '+popups.join(' || ')+')');
ok(await E('/salvo/.test(document.body.innerText)'),'aparece o aviso de salvo ao marcar');
/* fecha o aviso “O app foi atualizado!” que aparece no teste; ele pode surgir com atraso e cobrir o botão, então tenta de novo */
for(let t=0;t<6;t++){await E(CLOSE+'0');try{await p.click('[data-ie-ov] [data-cl="'+s0+'"] [data-act=ebdClassSaveOne]',{timeout:4000});break;}catch(e){if(t===5) throw e;await p.waitForTimeout(500);}}
await p.waitForTimeout(4500);
const want='["enX:'+s0+'","enX_2:'+s0+'","enX_3:'+s0+'","enX_4:'+s0+'","enX_5:","enX_6:"]';
ok(await E('JSON.stringify(priv().ebdEnroll.map(function(e){return e.id+":"+e.classId}))')===want,'os 4 marcados ficam salvos no aparelho');
ok(await E('JSON.stringify(JSON.parse(window.__SRV).ebdEnroll.map(function(e){return e.id+":"+e.classId}))')===want,'e vão para o Drive');
await E('privSyncPull();0');await p.waitForTimeout(500);await E('state=load();0');
ok(await E('JSON.stringify(priv().ebdEnroll.map(function(e){return e.id+":"+e.classId}))')===want,'continuam salvos depois de trazer do Drive e reabrir');
await finish(T,'classes');})();
