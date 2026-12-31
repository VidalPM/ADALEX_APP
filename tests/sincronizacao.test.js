/* v22.0 — sincronização dos lançamentos entre aparelhos (Edson, 31/12):
   o servidor recusa gravar por cima do que outro aparelho acabou de enviar (conflito de versão),
   avisa quando nada mudou (conferência leve) e guarda tudo o que sai do arquivo, para poder devolver. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const files={},props={};let falhas=0;
function ok(c,m){console.log((c?'  ok  ':'  FALHA  ')+m);if(!c) falhas++;}
const ctx={console,Date,Math,JSON,String,Number,Array,Object,RegExp,Error,
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>{props[k]=v},deleteProperty:k=>{delete props[k]},getProperties:()=>Object.assign({},props)})},
  LockService:{getScriptLock:()=>({waitLock(){},tryLock(){return true},releaseLock(){}})},
  CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
  Utilities:{sleep(){}},Logger:{log(){}},Session:{getScriptTimeZone:()=>'America/Sao_Paulo'}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Codigo.gs'),'utf8'),ctx);
vm.runInContext("lerTxt_=function(n){return __f[n]||null};gravarTxt_=function(n,t){__f[n]=t};lerJson_=function(){return {church:{}}};autorizado_=function(st,s){return s==='certa'?{name:'Tesouraria'}:null};",Object.assign(ctx,{__f:files}));
const run=c=>vm.runInContext(c,ctx);
const J=o=>JSON.stringify(JSON.stringify(o));
let r=run("salvarPrivado('certa',"+J({contribs:[{id:'a',value:10}]})+",'')");
ok(r.ok&&r.ver,'primeira gravação devolve a versão');
const v1=r.ver;
r=run("lerPrivado('certa','"+v1+"')");ok(r.ok&&r.mesmo&&!r.txt,'conferência leve: nada mudou, não baixa o arquivo');
r=run("lerPrivado('certa','')");ok(r.ok&&r.txt&&r.ver===v1,'leitura completa traz o arquivo e a versão');
r=run("salvarPrivado('certa',"+J({contribs:[{id:'a',value:10},{id:'b',value:20}]})+",'"+v1+"')");ok(r.ok&&r.ver!==v1,'aparelho 1 grava a partir da versão atual');
const v2=r.ver;
r=run("salvarPrivado('certa',"+J({contribs:[{id:'a',value:10},{id:'c',value:30}]})+",'"+v1+"')");ok(!r.ok&&r.conflito,'aparelho 2 com versão velha é recusado (não apaga o lançamento b)');
ok(JSON.parse(files['adalex_privado.json']).contribs.some(x=>x.id==='b'),'lançamento b continua no Drive');
r=run("salvarPrivado('certa',"+J({contribs:[{id:'b',value:20}]})+",'"+v2+"')");ok(r.ok&&r.removidos===1,'exclusão de verdade é aceita e o registro retirado é guardado');
r=run("privRemovidosLer('certa')");ok(r.ok&&r.lista.length===1&&r.lista[0].grupos[0].itens[0].id==='a','gestor vê o lançamento retirado para devolver');
r=run("salvarPrivado('errada','{}','')");ok(!r.ok&&!r.conflito,'senha errada continua recusada');
r=run("salvarPrivado('certa',"+J({x:1})+")");ok(r.ok,'app antigo (sem versão) continua gravando');
/* app: a sincronização envia na hora e junta os dois lados */
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
ok(/gasRun\("salvarPrivado",\[pw,txt,b\?privVerGet\(\):""\]/.test(html),'app manda a versão em que se baseou');
ok(/r\.conflito&&n<5/.test(html),'app junta de novo e reenvia quando há conflito');
ok(/function privPull\(pw,quiet\)\{\n  privSyncPull\(/.test(html),'“Trazer do Drive” junta (não substitui) os lançamentos deste aparelho');
ok(/k:"teslanc"/.test(html)&&/A\.tesLanc=function/.test(html),'ferramenta Todos os lançamentos existe');
console.log(falhas?'\nSincronização: '+falhas+' falha(s).':'\nSincronização: tudo OK.');process.exit(falhas?1:0);
