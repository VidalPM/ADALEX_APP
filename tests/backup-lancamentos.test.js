/* v26.0 — um backup no Drive a cada lançamento, só os 5 últimos; ao abrir, vem sempre o mais atual. */
const fs=require('fs'),path=require('path'),vm=require('vm');const {openApp,finish}=require('./_lib.js');
const files={},props={};let bk=[],pastaErro=false;
const mk=(n,t)=>({n,t,lixo:false,getName(){return n},getSize(){return t.length},isTrashed(){return this.lixo},setTrashed(v){this.lixo=v},getBlob(){return {getDataAsString:()=>t}}});
const ctx={console,Date,Math,JSON,String,Number,Array,Object,RegExp,Error,__f:files,
  __p:{createFile:(n,t)=>{if(pastaErro) throw new Error('cota');bk.push(mk(n,t));},getFiles:()=>{const L=bk.slice();return {hasNext:()=>L.length>0,next:()=>L.shift()};}},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>{props[k]=v},deleteProperty:k=>{delete props[k]}})},
  LockService:{getScriptLock:()=>({waitLock(){},tryLock(){return true},releaseLock(){}})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
  Utilities:{sleep(){},formatDate:d=>d.toISOString().slice(0,19).replace('T','_').replace(/:/g,'')},Logger:{log(){}},Session:{getScriptTimeZone:()=>'America/Sao_Paulo'}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Codigo.gs'),'utf8'),ctx);
vm.runInContext("lerTxt_=function(n){return __f[n]||null};gravarTxt_=function(n,t){__f[n]=t};lerJson_=function(){return {church:{}}};autorizado_=function(s,p){return p==='certa'?{name:'T'}:null};pasta_=function(){return {}};pastaUnica_=function(){return __p};",ctx);
const api=(fn,...a)=>vm.runInContext('apiFns_()',ctx)[fn](...a),vivos=()=>bk.filter(f=>!f.lixo),dorme=()=>new Promise(r=>setTimeout(r,3));
(async()=>{const T=await openApp();const {E,ok}=T;
  bk.push(mk('outro-arquivo.json','{}'));
  const C=[];for(let i=1;i<=7;i++){C.push({id:'c'+i,value:i});ok(api('salvarPrivado','certa',JSON.stringify({contribs:C}),'').ok,'lançamento '+i+' salvo');await dorme();}
  let L=api('lancBackupsListar','certa').lista;
  ok(L.length===5&&vivos().length===6,'ficam só os 5 últimos backups, sem mexer em outros arquivos');
  ok(JSON.parse(api('lancBackupLer','certa',L[0].id).txt).contribs.length===7&&JSON.parse(api('lancBackupLer','certa',L[4].id).txt).contribs.length===3,'a lista vem do mais atual para o mais antigo');
  const n=bk.length;C[0].sg={at:'x'};api('salvarPrivado','certa',JSON.stringify({contribs:C,ebdCalls:[{id:1}]}),'');ok(bk.length===n,'marca do Sigloc ou outra área não gasta um backup');
  C[0].value=99;api('salvarPrivado','certa',JSON.stringify({contribs:C}),'');ok(bk.length===n+1,'editar um lançamento também faz backup');
  api('salvarPrivado','certa',JSON.stringify({contribs:[]}),'');ok(bk.length===n+1,'envio vazio não empurra os backups bons');
  files['adalex_privado.json']='{quebrado';let r=api('lerPrivado','certa','');ok(JSON.parse(r.txt).contribs[0].value===99,'arquivo principal danificado: o app recebe o backup mais atual');
  delete files['adalex_privado.json'];r=api('lerPrivado','certa','');ok(JSON.parse(r.txt).contribs.length===7,'arquivo principal sumido: idem');
  pastaErro=true;ok(api('salvarPrivado','certa',JSON.stringify({contribs:C.slice(1)}),'').ok,'falha no backup não impede salvar o lançamento');
  ok(!api('lancBackupsListar','errada').ok&&!api('lancBackupLer','errada',L[0].id).ok,'sem senha não vê os backups');
  /* aparelho: ao abrir puxa o mais atual e junta com o que ainda não foi enviado */
  const o=JSON.parse(await E(`(function(){var g=gasRun,ch=[];gasRun=function(f,a,cb){ch.push(f);if(f==="lerPrivado") cb({ok:true,ver:"v9",txt:JSON.stringify({contribs:[{id:"drive",value:5}]})});};
    var h=HAS_SERVER,k=syncKey,s=syncCanSee,q=scheduleAutoSync;HAS_SERVER=function(){return true};syncKey=function(){return "x"};syncCanSee=function(){return true};scheduleAutoSync=function(){};
    state.priv={contribs:[{id:"local",value:1}]};setBase(BASE_PRIV,{contribs:[]});AS.privBusy=false;rsync.busy=false;try{remoteSync(true);}catch(e){}
    var out=JSON.stringify({ch:ch,ids:state.priv.contribs.map(function(c){return c.id}).sort()});gasRun=g;HAS_SERVER=h;syncKey=k;syncCanSee=s;scheduleAutoSync=q;return out;})()`));
  ok(o.ch.includes('lerPrivado')&&o.ids.join()==='drive,local','ao abrir, traz o mais atual do Drive sem perder o que o aparelho ainda não enviou '+JSON.stringify(o));
  await finish(T,'backup-lancamentos');})();
