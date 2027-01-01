/* v27.14 — Edson: "a impressão dos envelopes está saindo tudo torto" (envelope de 17,2 x 19,2 cm, impressora HP 584) */
const {openApp,finish,CLOSE}=require('./_lib');const fs=require('fs');
(async()=>{const T=await openApp({viewport:{width:1000,height:900}});const {p,E,ok,b}=T;
/* arte de mentira na proporção da arte do campo, ou a de verdade em ENV_ARTE */
const arte=process.env.ENV_ARTE?'data:image/jpeg;base64,'+fs.readFileSync(process.env.ENV_ARTE).toString('base64'):await E('(function(){var c=document.createElement("canvas");c.width=1633;c.height=1800;var x=c.getContext("2d");x.fillStyle="#eee";x.fillRect(0,0,1633,1800);return c.toDataURL("image/jpeg",.5)})()');
const antigo={id:'velho',name:'Meu modelo',w:210,h:297,bg:arte,offX:2,offY:1,bgFree:true,bgX:4,bgY:3.5,bgW:167.3,bgH:184.4,bgRot:0,perTither:{t2:{fields:[],at:1}},fields:[{id:'a',kind:'t',text:'{nome}',x:99,y:20,pt:16,bold:true,italic:true,align:'right',rot:180,font:'arial',color:'#000'},{id:'b',kind:'qr',x:150,y:66,size:19},{id:'c',kind:'t',text:'2027',x:30,y:60,pt:60,bold:true,align:'center',rot:180},{id:'d',kind:'photo',x:143,y:33,w:18,h:27,rot:180},{id:'e',kind:'pix',key:'chave@teste.com',pname:'Igreja',city:'Paranagua',label:'PIX Dízimo',lpt:10,x:18,y:33,size:25,rot:180},{id:'f',kind:'t',text:'Envelope nº {envelope}',x:138,y:166,pt:14,align:'center'},{id:'g',kind:'t',text:'Livre',x:87.65,y:95.7,pt:12}]};
await E(CLOSE+'session={role:"admin_geral",realRole:"admin_geral",userId:"u1",identified:true,authBy:"master"};var P=priv();P.tithers=[{id:"t1",name:"Ana Teste da Silva",envelope:"1",status:"Ativo"},{id:"t2",name:"Maximiliano Bartolomeu Gonçalves de Albuquerque Vasconcelos",envelope:"2",status:"Ativo"}];P.envTpls=['+JSON.stringify(antigo)+'];["adalex_env_cal","adalex_env_papel","adalex_env_last"].forEach(function(k){localStorage.removeItem(k)});A.envEditor();0');
await p.waitForTimeout(600);await p.click('[data-ev=campo]');await p.waitForTimeout(500);
const V=JSON.parse(await E('JSON.stringify(priv().envTpls.map(function(t){var c=Object.assign({},t);delete c.bg;return c}))')),n=V[1];
const ant=Object.assign({},antigo);delete ant.bg;ok(V.length===2&&JSON.stringify(V[0])===JSON.stringify(ant),'o modelo que já existia continua igual');
const f=i=>n.fields.find(x=>x.id===i);
ok(n.w===172&&n.h===192&&!n.perTither&&n.offX===0&&f('b').x===142.8&&f('c').x===35&&f('e').key==='chave@teste.com'&&f('a').maxw===88,'modelo novo de 17,2 x 19,2 cm com os campos no lugar e a mesma chave PIX');
ok(Math.abs(f('g').x-87.8)<.2&&Math.abs(f('g').y-96)<.3,'campo livre acompanha a arte: '+f('g').x+','+f('g').y);
if(process.env.SHOT) await p.screenshot({path:'/tmp/env-ed.png'});
/* gera a folha e mede onde cai a tinta (mm) */
const med=(opt,fields,w)=>E('new Promise(function(ok){var t=JSON.parse(JSON.stringify(priv().envTpls[1]));'+(fields?'t.fields='+JSON.stringify(fields)+';':'')+'envBuild(t,[priv().tithers['+(w||0)+']],'+JSON.stringify(opt)+',function(bl,pg,P){var im=new Image();im.onload=function(){var c=document.createElement("canvas");c.width=im.width;c.height=im.height;var x=c.getContext("2d");x.drawImage(im,0,0);var d=x.getImageData(0,0,c.width,c.height).data,k=25.4/300,a=[1e9,1e9,-1,-1];for(var y=0;y<c.height;y++)for(var i=0;i<c.width;i++){if(d[(y*c.width+i)*4]<120){a[0]=Math.min(a[0],i);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],i);a[3]=Math.max(a[3],y);}}ok({b:a.map(function(v){return +(v*k).toFixed(1)}),P:P,w:+(im.width*k).toFixed(1)});};im.src=pg[0].url;});})');
const q=[{id:'q',kind:'qr',x:20,y:30,size:40}],perto=(r,x,y)=>Math.abs(r.b[0]-x)<1.6&&Math.abs(r.b[1]-y)<1.6;
let a=await med({papel:'env'},q);const X=a.b[0],Y=a.b[1];ok(a.P.w===172&&a.P.h===192&&perto(a,20,30),'papel na medida do envelope: campo no lugar '+JSON.stringify(a.b));
for(const [m,dx] of [['a4e',0],['a4c',19],['a4d',38]]){a=await med({papel:m},q);ok(a.P.w===210&&a.w===210&&Math.abs(a.b[0]-X-dx)<.3&&Math.abs(a.b[1]-Y)<.3,'A4 '+m+': envelope começa em '+dx+' mm');}
/* impressora que desloca 4 mm para a direita, 3 mm para cima e encolhe para 95%: com o acerto, a tinta cai no lugar */
const s=.95,sx=4,sy=-3;const c=await E('JSON.stringify(envCalCalc({w:172,h:192},'+(30*s+sx)+','+(30*s+sy)+','+(112*s)+'))');await E('envCalSet("a4e",{w:172,h:192},'+c+');0');
a=await med({papel:'a4e'},q);ok(Math.abs(a.b[0]*s+sx-X)<.3&&Math.abs(a.b[1]*s+sy-Y)<.3&&Math.abs((a.b[2]-a.b[0])*s-(40-2*(X-20)))<.8,'acerto da impressora corrige posição e escala: '+c);
ok(await E('envCalCalc({w:172,h:192},30,30,0)===null'),'medida faltando não é aceita');
a=await med({papel:'env'},[Object.assign({},f('a'))],1);ok(a.b[2]-a.b[0]<=88.5&&a.b[2]-a.b[0]>80&&Math.abs(a.b[2]-107.8)<1.5,'nome comprido diminui para caber, sem passar por cima da seta: '+JSON.stringify(a.b));
/* janela de impressão */
await E(CLOSE+'var t=priv().envTpls[1];t.perTither={t1:{fields:t.fields,at:1}};envGenDialog(t,priv().tithers.slice(),null);0');
ok(await E('!!document.querySelector("dialog[open] [data-eg-semov]")')&&/172 x 192/.test(await p.innerText('dialog[open] [data-eg-help]')),'avisa quem tem posição própria e diz qual papel escolher');
await p.selectOption('#eg_pp','a4e');ok(/A4/.test(await p.innerText('[data-eg-help]'))&&/acertado/.test(await p.innerText('[data-eg=cal]')),'troca do papel muda a orientação');
await p.click('[data-eg=print]');await p.waitForSelector('[data-eg=printgo]',{timeout:20000});
await E('window.__imp=null;envPrintPages=function(a,w,h){window.__imp=[a.length,w,h]};0');await p.click('[data-eg=printgo]');ok(await E('JSON.stringify(window.__imp)')==='[2,210,297]','imprime na folha escolhida');
if(process.env.SHOT) await p.screenshot({path:'/tmp/env-dlg.png'});
await p.click('[data-eg=cal]');await p.waitForSelector('#ec_a');await p.click('[data-ec=test]');ok(await E('JSON.stringify(window.__imp)')==='[1,210,297]','folha de teste');
await p.fill('#ec_a','32');await p.fill('#ec_b','31,5');await p.fill('#ec_c','112');if(process.env.SHOT) await p.screenshot({path:'/tmp/env-cal.png'});await p.click('[data-ec=save]');await p.waitForTimeout(400);
ok(await E('JSON.stringify(envCal("a4e",priv().envTpls[1]))')==='{"x":2,"y":1.5,"s":1}','acerto guardado pelas três medidas');
if(process.env.SHOT){const u=await E('new Promise(function(ok){var t=JSON.parse(JSON.stringify(priv().envTpls[1]));delete t.perTither;envBuild(t,[{id:"t1",name:"Ana Kelly Gonçalves Vieira Costa",envelope:"1"}],{bg:true,papel:"env"},function(b,p){ok(p[0].url)})})');fs.writeFileSync('/tmp/env-final.jpg',Buffer.from(u.split(',')[1],'base64'));}
await finish(T,'envelope-impressao');})();
