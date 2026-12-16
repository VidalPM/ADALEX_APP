/* v20.1: classes da EBD salvas na hora; quadro não fecha nem perde o que foi digitado */
const {openApp,finish,CLOSE}=require('./_lib');
(async()=>{const T=await openApp();const {p,E,ok}=T;
await E(CLOSE+'var a=(state.users.filter(function(u){return isAdminUser(u)})[0]||{}).id;session={role:"admin_geral",realRole:"admin_geral",userId:a,identified:true,authBy:"master"};ui.page="admin-panel";ui.adminTab="ebd_mat";render();0');
let has=await E('!!document.querySelector("[data-ebd-classes]")');
if(!has){const tabs=await E('ADMIN_TABS.map(function(t){return t[0]}).join(",")');console.log(tabs);}
ok(has,'quadro de classes aparece');
await p.click('[data-ebd-classes] summary');
ok(await E('ui.ebdClassesOpen===true'),'abrir o quadro fica lembrado');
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
await finish(T,'classes');})();
