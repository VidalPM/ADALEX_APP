/* GERADO por tests/gerar-robo.js — não edite aqui, edite ADALEX_SIGLOC_ROBO no index.html */
if(window.__adxRoboPode&&window.__adxRoboPode()){window.__ADXV="v27.13";(function ADALEX_SIGLOC_ROBO(){
  var K="adalexRoboSigloc",W=window,D=document;
  function ld(){try{return JSON.parse(localStorage.getItem(K)||"null")||{fila:[],feitos:[],i:0};}catch(e){return {fila:[],feitos:[],i:0};}}
  function sv(o){try{localStorage.setItem(K,JSON.stringify(o));}catch(e){}}
  function norm(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\s+/g," ").trim();}
  function vis(el){return !!(el&&!(el.closest&&el.closest("#adxRobo"))&&(el.offsetWidth||el.offsetHeight||el.getClientRects().length));}
  function field(re){
    var Ls=[].slice.call(D.querySelectorAll("label")),i,l,el;
    for(i=0;i<Ls.length;i++){l=Ls[i];if(l.closest("#adxRobo")||!re.test(norm(l.textContent))) continue;
      if(l.htmlFor){el=D.getElementById(l.htmlFor);if(el&&vis(el)) return el;}
      el=l.querySelector("input,select,textarea");if(el) return el;
      var p=l.parentElement;for(var k=0;k<3&&p;k++){var c=[].slice.call(p.querySelectorAll("input:not([type=hidden]):not([type=button]):not([type=submit]),select,textarea")).filter(function(e){return vis(e)&&(l.compareDocumentPosition(e)&4);});if(c.length){return c[0];}p=p.parentElement;}}
    /* v25.0: só vale o campo que vem DEPOIS do rótulo (antes pegava o primeiro do bloco, e a descrição caía no fornecedor) */
    var all=[].slice.call(D.querySelectorAll("input,select,textarea")).filter(vis);
    for(i=0;i<all.length;i++){el=all[i];if(re.test(norm((el.placeholder||"")+" "+(el.name||"")+" "+(el.id||"")+" "+(el.getAttribute("aria-label")||"")))) return el;}
    return null;}
  function fire(el,ev){try{el.dispatchEvent(new W.Event(ev,{bubbles:true}));}catch(e){}}
  function setV(el,v){if(!el) return false;
    if(el.type==="checkbox"){if(el.checked!==!!v){el.click();}return true;}
    var pr=el.tagName==="TEXTAREA"?W.HTMLTextAreaElement.prototype:W.HTMLInputElement.prototype,ds=Object.getOwnPropertyDescriptor(pr,"value");
    el.focus();if(ds&&ds.set) ds.set.call(el,v);else el.value=v;["input","keyup","change"].forEach(function(e){fire(el,e);});
    try{if(W.jQuery) W.jQuery(el).trigger("input").trigger("keyup").trigger("change");}catch(e){}
    return true;}
  function pick(el,wants){if(!el||el.tagName!=="SELECT") return false;var O=[].slice.call(el.options),best=null,bs=0;
    (Array.isArray(wants)?wants:[wants]).some(function(w){if(!w) return false;var nw=norm(w);
      O.forEach(function(o){var t=norm(o.text);if(!t) return;var s=t===nw?100:(t.indexOf(nw)>=0?60+nw.length/ (t.length||1):(nw.indexOf(t)>=0&&t.length>3?40:0));if(s>bs){bs=s;best=o;}});
      return bs>=100;});
    if(!best||bs<40) return false;el.value=best.value;fire(el,"change");try{if(W.jQuery) W.jQuery(el).val(best.value).trigger("change");}catch(e){}return best.text;}
  function br(d){var p=String(d||"").split("-");return p.length===3?p[2]+"/"+p[1]+"/"+p[0]:d;}
  function money(v){return (Math.round((+v||0)*100)/100).toFixed(2);}
  function formaOpts(p){p=norm(p);if(/pix/.test(p)) return ["Pix"];if(/cart/.test(p)) return ["Cartão de Crédito","Débito"];if(/transf/.test(p)) return ["Transferência"];if(/boleto/.test(p)) return ["Boleto"];if(/dep/.test(p)) return ["Depósito"];if(/cheque/.test(p)) return ["Cheque"];return ["Dinheiro"];}
  function tela(){
    if(field(/^tipo despesa|tipo de despesa/)) return "saida";
    if(field(/^tipo dizimo/)) return "dizimo";if(field(/^tipo oferta/)) return "oferta";return "";}
  function alvo(x){return x.k==="out"?"saida":(x.diz?"dizimo":"oferta");}
  var NOME={dizimo:"Dízimos → Adicionar",oferta:"Ofertas → Adicionar",saida:"Financeiro → Saída (Adicionar Despesa)"};
  /* campos de busca do Sigloc (fornecedor, membro, tipo de despesa): digita um termo curto, espera a lista do próprio Sigloc
     e escolhe dela. O que o usuário escolher fica guardado (adalexRoboMapa) para a próxima vez. */
  var MK="adalexRoboMapa3",ESC={};/* v27.4: memória nova (a anterior guardou fornecedor e tipo errados) */function mapa(){try{return JSON.parse(localStorage.getItem(MK)||"{}")||{};}catch(e){return {};}}
  function lembrar(k,v){if(!k||!v) return;var m=mapa();m[k]=v;try{localStorage.setItem(MK,JSON.stringify(m));}catch(e){}}
  var PARAS=/^(conta|contas|pagamento|pagto|compra|compras|referente|ref|mes|para|com|dos|das|del|de|da|do|e|a|o|valor|despesa|despesas)$/;
  function termos(s){s=String(s||"").trim();var t=[],p=s.split(/\s+[-–—]\s+|\s*\/\s*|\s*:\s*/).map(function(x){return x.trim();}).filter(Boolean);
    if(p.length>1) t.push(p[p.length-1],p[0]);
    s.split(/[\s\-–—\/,.():]+/).filter(function(w){return w.length>=3&&!PARAS.test(norm(w));}).sort(function(a,b){return b.length-a.length;}).slice(0,3).forEach(function(w){t.push(w);});
    if(s) t.push(s);var u=[];t.forEach(function(x){if(x&&u.indexOf(x)<0) u.push(x);});return u;}
  var SUG=".ui-autocomplete li,.ui-menu-item,.tt-suggestion,.typeahead li,.autocomplete-suggestion,.select2-results__option,.easy-autocomplete-container li,.awesomplete li,[role=option],.dropdown-menu.show li,.dropdown-menu.show a,.list-group-item-action";
  function sugest(el){var out=[];
    if(el.list&&el.list.options){[].forEach.call(el.list.options,function(o){out.push({t:o.value||o.text,dl:o.value||o.text});});if(out.length) return out;}
    [].forEach.call(D.querySelectorAll(SUG),function(e){if(vis(e)&&!e.closest("#adxRobo")&&(e.textContent||"").trim()) out.push({t:e.textContent.trim(),el:e});});
    return out;}
  /* v24.1 — no Sigloc os nomes vêm em CAIXA ALTA e com a matrícula ao lado: compara só as letras do nome,
     sem acento, sem maiúscula/minúscula, sem números e sem pontuação */
  function limpo(s){return norm(s).replace(/[0-9]+/g," ").replace(/[^a-z ]+/g," ").replace(/\s+/g," ").trim();}
  function semAc(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\s+/g," ").trim();}
  function escore(a,b){a=limpo(a);b=limpo(b);if(!a||!b) return 0;if(a===b) return 100;
    var A=b.split(" ").filter(function(w){return w.length>=3;}),B=a.split(" ");
    if(A.length&&A.every(function(w){return B.indexOf(w)>=0;})) return 90;
    var s=0;if(a.indexOf(b)>=0||b.indexOf(a)>=0) s+=50;
    A.forEach(function(w){if(B.some(function(z){return z.indexOf(w)===0||w.indexOf(z)===0&&z.length>=3;})) s+=10;});return s;}
  /* v27.4 — Edson: "Josiane Neri dos Santos Duarte - MEI" virou DISTRIBUIDORA DE BEBIDAS MEIRA (o robô buscou "MEI").
     Fornecedor e membro só valem quando o NOME confere; na dúvida o robô deixa em branco e pede para escolher. */
  var SOC=/^(ltda|mei|me|epp|eireli|cia|sa|cnpj|cpf)$/;
  function sig(t){return limpo(String(t||"").replace(/\bS\s*[.\/]\s*A\b\.?/gi," ")).split(" ").filter(function(w){return w.length>=2&&!PARAS.test(w)&&!SOC.test(w);});}
  function confere(o,alvo){var a=sig(o),b=sig(alvo);if(!a.length||!b.length) return 0;if(a.join(" ")===b.join(" ")) return 100;
    if(b.every(function(w){return a.indexOf(w)>=0;})) return 90;
    if(a.length>=2&&a.every(function(w){return b.indexOf(w)>=0;})) return 80;return 0;}
  /* v27.11 — Edson: "use sempre o primeiro nome e o primeiro sobrenome, pois quando há mais de um primeiro nome igual o robô se perde" */
  var TRAT=/^(pr|pra|pastor|pastora|ir|irmao|irma|dc|pb|ev|miss)$/;
  function pess(t){var w=sig(t);while(w.length>2&&TRAT.test(w[0])) w.shift();return w;}
  function confereM(o,alvo){var a=pess(o),b=pess(alvo);if(!a.length||!b.length) return 0;if(a.join(" ")===b.join(" ")) return 100;
    if(a[0]!==b[0]||a.length<2||b.length<2||a[1]!==b[1]) return 0;return confere(a.join(" "),b.join(" "));}
  function tipoOk(o,alvo){function f(t){return sig(t).map(function(w){return w.replace(/s$/,"");});}var a=f(o),b=f(alvo);if(!a.length||!b.length) return 0;
    if(a.join(" ")===b.join(" ")) return 100;if(b.every(function(w){return a.indexOf(w)>=0;})) return 90;return a.every(function(w){return b.indexOf(w)>=0;})?80:0;}
  function semSoc(t){t=String(t||"").trim();var u;do{u=t;t=t.replace(/[\s\-–—,.]+(mei|me|epp|eireli|ltda|s\s*[.\/]?\s*a)\.?\s*$/i,"").trim();}while(t!==u);return t;}
  /* v27.13 — Edson: "faça com que o robô aprenda com minha escolha e que nos outros lançamentos já acerte".
     A escolha vale para: o mesmo nome; a mesma descrição sem mês/número; e, no tipo de despesa, a mesma categoria. */
  var MES=/^(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|parcela|parc|n|nr)$/;
  function semMes(t){return limpo(t).split(" ").filter(function(w){return w&&!MES.test(w)&&!PARAS.test(w);}).join(" ");}
  function chaves(it){var K=[it.key];(it.mais||[]).forEach(function(k){if(k&&K.indexOf(k)<0) K.push(k);});return K;}
  function nums(t){return (String(t).match(/\d[\d.]*\d/g)||[]).map(function(n){return n.replace(/\.$/,"");}).filter(function(n){return n.length>=3;});}
  function notaLem(t,lem,pes){if(norm(t)===norm(lem)) return 210;var a=sig(t),b=sig(lem),na=nums(t),nb=nums(lem);
    if(limpo(t)===limpo(lem)) return na.some(function(n){return nb.indexOf(n)>=0;})?205:200;
    if(!pes||b.length<2||a.length<2) return 0;var dentro=b.every(function(w){return a.indexOf(w)>=0;})||a.every(function(w){return b.indexOf(w)>=0;});
    return !dentro?0:(na.some(function(n){return nb.indexOf(n)>=0;})?205:(b.every(function(w){return a.indexOf(w)>=0;})?150:0));}
  function auto(it,done){var el=field(it.re);if(!el){done("⚠️ "+it.lbl+": campo não achado");return;}
    var M=mapa(),lem=chaves(it).reduce(function(r,k){return r||M[k]||"";},""),i=0,L=[],nL=0;
    if(!lem&&!it.cands.length){done("⚠️ "+it.lbl+": não informado no ADALEX — escolha na lista do Sigloc (o robô aprende)");return;}
    var curto=false,tem80=false,quase=[];
    function unicos(A){var v={};return A.reduce(function(r,t){return r.concat(semAc(t),String(t||"").trim());},[]).filter(function(t){if(!t||v[t]) return false;v[t]=1;return true;});}
    /* v27.13: primeiro procura só o que o Edson escolheu antes; se não aparecer na lista, busca como sempre */
    var nome=lem||it.alvo||it.cands[0]||"";if(lem){L=unicos([limpo(lem),lem].concat(it.forte?nomeTermos(limpo(lem),true):termos(limpo(lem))));nL=L.length;}L=L.concat(unicos(it.cands));
    function clica(e){["mouseover","mousedown","mouseup","click"].forEach(function(ev){try{e.dispatchEvent(new W.MouseEvent(ev,{bubbles:true}));}catch(_){}});}
    function nota(t,term){if(lem){var nm=notaLem(t,lem,!!it.forte);if(nm||i<=nL) return nm;}
      if(it.forte) return Math.max.apply(null,it.forte.map(function(a){var n=(it.pessoa?confereM:confere)(t,a);
        /* cadastro do Sigloc com menos nomes que o do ADALEX: só vale se nenhum nome mais completo aparecer nas buscas */
        if(n===80&&!curto){tem80=true;return 0;}
        if(!n&&it.pessoa){var q=pess(t),r=pess(a);if(q[0]===r[0]&&(q[1]===r[1]||confere(t,a))&&quase.indexOf(t)<0) quase.push(t);}return it.talvez&&n<100&&!(n===90&&sig(a).length>=3)?0:n;}).concat(0));
      if(it.so){var st=sig(t),sn=sig(it.so.nome),re=st.filter(function(w){return sn.indexOf(w)<0;});if(!sn.every(function(w){return st.indexOf(w)>=0;})) return 0;return re.length===0?(/^2\.6\.1845\./.test(norm(t))?101:100):(re.indexOf(it.so.extra)>=0?110:0);}
      if(it.quer){var cs=norm(t).split(/[^0-9.]+/).map(function(c){return c.replace(/^\.+|\.+$/g,"");}).filter(function(c){return /\d\.\d/.test(c);});return (cs.length?cs.indexOf(it.cod)>=0:limpo(t)===limpo(it.quer))?200:0;}
      /* uma palavra solta não basta ("limpeza" escolhia "Casa Da Limpeza") */var n=tipoOk(t,it.alvo);return n>=50&&/^2\.6\.1845\./.test(norm(t))?n+1:n;/* no empate, a conta cadastrada pela própria igreja */}
    function falta(m){setV(el,"");done("⚠️ "+it.lbl+": "+m);}
    function prox(){if(i>=L.length&&tem80&&!curto){curto=true;i=0;}
      if(i>=L.length) return falta(quase.length?"não achei \""+nome+"\" igual no Sigloc; parecido(s): "+quase.slice(0,3).join(" · ")+" — escolha o certo (o robô aprende)":it.talvez?"não informado no ADALEX — escolha na lista do Sigloc (o robô aprende)":"não achei \""+nome+"\" na lista do Sigloc — "+(it.lbl==="Fornecedor"?"escolha à mão ou cadastre em + Fornecedor":"escolha à mão"));
      var term=L[i++],voltas=0;setV(el,"");setV(el,term);try{el.dispatchEvent(new W.KeyboardEvent("keydown",{bubbles:true,key:"a"}));el.dispatchEvent(new W.KeyboardEvent("keyup",{bubbles:true,key:"a"}));}catch(_){}
      setTimeout(function ver(){var S=sugest(el),best=null,bs=0,iguais={};
        S.forEach(function(o){var n=nota(o.t,term);if(n>bs){bs=n;best=o;iguais={};}if(n&&n===bs) iguais[norm(o.t)]=1;});
        if(best&&bs>=50){var ig=Object.keys(iguais);
          /* dois cadastros com o mesmo nome: fica o que também tem o "MEI"/"LTDA" escrito no ADALEX */
          if(it.cheio&&ig.length>1){var ex=S.filter(function(o){return iguais[norm(o.t)]&&limpo(o.t)===it.cheio;}),un={};ex.forEach(function(o){un[norm(o.t)]=1;});if(Object.keys(un).length===1){best=ex[0];ig=[1];}}
          if(ig.length>1&&(bs<200||(lem&&bs===200&&limpo(best.t)===limpo(lem)))) return falta("há mais de um parecido com \""+nome+"\" no Sigloc — escolha o certo (o robô aprende)");
          if(best.el) clica(best.el);else setV(el,best.dl);if(it.key) ESC[it.key]=best.t;done("✓ "+it.lbl+": "+best.t+(lem&&notaLem(best.t,lem,!!it.forte)?" 🧠 (sua escolha)":""),true);return;}
        if(voltas++<(S.length?1:2)) return setTimeout(ver,900);
        prox();},1100);}
    prox();}
  /* Fornecedor: campo próprio do ADALEX (x.forn); sem ele, o "(credor)" do fim, o que vem depois do " - " ("Conta de luz - Copel")
     ou a descrição inteira quando ela é o nome do favorecido. MEI, ME, LTDA e S/A não são nome. */
  function fornDe(x){var f=String(x.forn||"").trim(),ds=String(x.desc||"").trim(),A=[],talvez=false,soNome=false;
    if(f){A=[semSoc(f)];var c1=sig(f).join(" ");soNome=!!c1&&c1===sig(ds).join(" ");}
    else{var pr=ds.match(/\(([^()]+)\)\s*$/),corpo=semSoc(ds.replace(/\s*\([^()]*\)\s*$/,"")),pp=corpo.split(/\s+[-–—]\s+/);
      if(pr) A.push(semSoc(pr[1]));if(pp.length>1) A.push(semSoc(pp[pp.length-1]));
      if(!A.length&&corpo){A=[corpo];soNome=corpo!==ds;talvez=!soNome;}}
    A=A.filter(function(a){return sig(a).length;});var T=[];A.forEach(function(a){T=T.concat(nomeTermos(a));});
    return {lbl:"Fornecedor",re:/^fornecedor|empresa/,key:"f:"+norm(f||ds||x.hist),mais:[semMes(semSoc(f||ds))&&"g:"+semMes(semSoc(f||ds))],alvo:A[0]||"",forte:A,cheio:limpo(f||ds),cands:T,talvez:talvez,soNome:soNome};}
  /* a descrição é o que foi pago, não quem recebeu: "Manutenção do templo › Manutenção e limpeza" → "Manutenção e limpeza do templo" */
  function descCat(x){var p=String(x.cat||"").split(/\s*›\s*/),u=p[p.length-1]||"";return p.length>1&&/ do templo$/i.test(p[p.length-2])&&!/templo/i.test(u)?u+" do templo":u;}
  var CONTAS=[
    {re:/limpeza/,nao:/material|produto/,cod:"2.6.1845.80",nome:"Serviço De Limpeza Da Congregação",busca:["Serviço De Limpeza","limpeza"]},
    {re:/repasse.*(uniaadpar|umadpar|adkids|ebem)/,cod:"2.6.1845.170",nome:"Mensalidade"},
    {re:/seguro.*dirigente/,cod:"2.2.9",nome:"Seguros",busca:["Seguro"]},
    {re:/fundo.*convencao/,cod:"2.6.1845.107",nome:"Fundo P/ Convenção",busca:["Convenção","Fundo"]},
    {re:/repasse.*ebd/,cod:"",nome:"Ajuda De Custo",extra:"ebd"}];/* Edson não deu o código: vale o nome exato, ou com EBD */
  function tipoDe(x){var s=x.sub||x.cat||"",it={lbl:"Tipo Despesa",re:/^tipo despesa|tipo de despesa/,key:"t:"+norm(s),alvo:s,cands:termos(s).concat(termos(x.cat))};
    /* contas que o Edson informou (31/12): só vale a conta indicada; se ela não aparecer na lista, o robô pede para escolher */
    var n=norm(s);CONTAS.some(function(c){if(!c.re.test(n)||(c.nao&&c.nao.test(n))) return false;if(!c.cod){it.so=c;it.alvo=c.nome;it.cands=[c.nome,"Ajuda"];return true;}it.quer=c.nome;it.cod=c.cod;it.alvo=c.cod+" "+c.nome;it.cands=[c.nome,c.cod].concat(c.busca||[]);return true;});
    /* o que o Edson escolher vale primeiro para o mesmo fornecedor, depois para a categoria */
    var cat=it.key,qm=semMes(semSoc(x.forn||x.desc||""));it.key+="|"+norm(x.forn||x.desc||"");it.mais=[qm&&cat+"|g:"+qm,it.quer||it.so?"":cat];return it;}
  function autosDe(x){if(x.k==="out") return [fornDe(x),tipoDe(x)];
    if(x.diz) return [{lbl:"Membro",re:/^membro/,key:"m:"+norm(x.hist),mais:["p:"+pess(x.hist).join(" ")],alvo:x.hist,pessoa:true,forte:[x.hist],cands:nomeTermos(x.hist,true)}];return [];}
  /* busca: 1º "primeiro nome + primeiro sobrenome" (como está escrito, com o "da/dos"), depois o nome todo, depois o sobrenome.
     O primeiro nome sozinho nunca é buscado para membro (traz gente demais). */
  function nomeTermos(n,pessoa){var w=semAc(n).split(" ").filter(Boolean);if(pessoa) while(w.length>2&&TRAT.test(limpo(w[0]))) w.shift();
    var c=w.filter(function(z){z=limpo(z);return z.length>=2&&!PARAS.test(z)&&!SOC.test(z);}),t=[];
    if(c.length>=2) t.push(w.slice(w.indexOf(c[0]),w.indexOf(c[1],w.indexOf(c[0])+1)+1).join(" "),c[0]+" "+c[1]);
    t.push(w.join(" "));
    if(c.length>=2){if(pessoa) t.push(c[1]);else t.push(c[0]+" "+c[c.length-1],c[c.length-1],c[0]);}else if(c.length) t.push(c[0]);
    var u=[];t.forEach(function(x){if(x&&u.indexOf(x)<0) u.push(x);});return u;}
  function rodarAutos(x,log,fim){var L=autosDe(x),k=0;(function nx(){if(k>=L.length) return x.k==="out"?centro(x,log,fim):fim(log);var it=L[k++];auto(it,function(msg,ok){log.push(msg);
      if(it.talvez&&ok&&descCat(x)){setV(field(/^descricao/),descCat(x));log.forEach(function(l,n){if(/ Descrição: /.test(l)) log[n]="✓ Descrição: "+descCat(x);});}
      nx();});})();}
  /* o Sigloc pode trocar o Centro de Custo ao escolher fornecedor/tipo: confere no fim e volta para Administração */
  var ADM=["Administração","Administrativo","Administra"];
  function centro(x,log,fim){var n=0,mexeu=false;(function ver(){setTimeout(function(){var el=field(/^centro de custo/),o=el&&el.options&&el.options[el.selectedIndex];
      if(!el||el.tagName!=="SELECT") return fim(log);
      if(!/administra/.test(norm(o&&o.text))&&n++<3&&pick(el,ADM)){mexeu=true;return ver();}
      o=el.options[el.selectedIndex];var ok=/administra/.test(norm(o&&o.text));
      log.forEach(function(l,k){if(/ Centro de Custo: /.test(l)) log[k]=ok?"✓ Centro de Custo: "+o.text:"⚠️ Centro de Custo: não achei Administração na lista — escolha à mão";});
      var td=field(/^tipo despesa|tipo de despesa/);if(mexeu&&ok&&td&&!td.value&&ESC[tipoDe(x).key]) return auto(tipoDe(x),function(msg){log.forEach(function(l,k){if(/ Tipo Despesa: /.test(l)) log[k]=msg;});fim(log);});
      fim(log);},500);})();}
  /* só aprende o que o Edson escolheu ou corrigiu, não o que o próprio robô colocou.
     v27.13: aprende na hora em que ele escolhe (antes, só se o robô reconhecesse o botão Salvar) */
  function vigiar(c){c.au=autosDe(c.x).map(function(it){var el=field(it.re);return {it:it,el:el,rob:el?limpo(el.value):"",v:"",sug:""};});}
  function aprender(c,agora){if(!c||!c.au) return;c.au.forEach(function(a){var el=a.el;if(!naTela(el)) return;
      var v=limpo(el.value),txt="";if(!agora&&D.activeElement===el&&!a.sug) return;/* ainda está digitando */
      if(!String(el.value||"").trim()) return;
      if(a.sug&&(!v||sig(a.sug).some(function(w){return v.split(" ").indexOf(w)>=0;}))) txt=a.sug;else if(v&&v!==a.rob) txt=el.value;
      if(!txt||txt===a.v) return;a.v=txt;txt=String(txt).replace(/\s+/g," ").trim();
      chaves(a.it).forEach(function(k){lembrar(k,txt);});APR={at:Date.now(),t:a.it.lbl+" de \""+(a.it.lbl==="Tipo Despesa"?(c.x.sub||c.x.cat):(c.x.forn||c.x.hist))+"\" → "+txt};avisoApr();});}
  var APR=null;
  function avisoApr(){var o=P.querySelector("[data-apr]");if(o) o.remove();if(!APR||Date.now()-APR.at>180000) return;o=T.createElement("div");o.setAttribute("data-apr","1");o.style.cssText="background:#eef2ff;padding:6px;border-radius:6px;margin:6px 0;font-size:12px";
    o.innerHTML="🧠 <b>Aprendi:</b> "+esc(APR.t)+". Nos próximos lançamentos já uso esta escolha.";var h=P.querySelector(".adxH");if(h&&h.nextSibling) P.insertBefore(o,h.nextSibling);else P.appendChild(o);}
  function preencher(x){var log=[],t=tela();
    function F(lbl,re,v,isSel){var el=field(re);if(!el){log.push("⚠️ "+lbl+": campo não achado");return;}
      if(isSel||el.tagName==="SELECT"){var r=pick(el,v);log.push(r?("✓ "+lbl+": "+r):("⚠️ "+lbl+": escolha à mão ("+[].concat(v)[0]+")"));}else{setV(el,v);log.push("✓ "+lbl+": "+v);}}
    
    if(x.k==="out"){
      if(x.nf) F("Nota Fiscal / Doc",/^nota fiscal/,x.nf);
      F("Descrição",/^descricao/,(fornDe(x).soNome&&descCat(x))||x.desc||descCat(x)||"");
      F("Centro de Custo",/^centro de custo/,ADM,true);/* v24.3 Edson: despesas sempre em Administração */
      F("Data Vencimento",/^data vencimento|vencimento/,br(x.date));
      F("Valor",/^valor\s*[*:]?\s*$/,money(x.v));
      F("Forma Pgto",/^forma/,formaOpts(x.pay),true);
      var rc=field(/foi recebido/);if(rc&&rc.type==="checkbox") setV(rc,true);
    }else{
      if(x.diz){if(x.culto) F("Dia ou na liderança",/^dia ou na lideranca/,x.culto,true);F("Tipo Dízimo",/^tipo dizimo/,/dinheiro|esp/i.test(x.pay||"")?["Dízimos em espécie","Dízimos"]:(/pix|transf|dep/i.test(x.pay||"")?["Dízimos depositados em conta","Dízimos"]:["Dízimos"]),true);F("Centro de Custo",/^centro de custo/,["Lançamentos Dízimos","Dízimos"],true);}
      else{F("Tipo Oferta",/^tipo oferta/,x.tipoOferta||["Ofertas e contribuições"],true);F("Centro de Custo",/^centro de custo/,["Lançamentos Ofertas","Ofertas Regulares"],true);if(x.culto) F("Dia ou na liderança",/^dia ou na lideranca/,x.culto,true);}
      F("Obs",/^obs/,[x.hist&&!x.diz?x.hist:"",x.obs||""].filter(Boolean).join(" — "));
      F("Valor",/^valor\s*[*:]?\s*$/,money(x.v));
      F("Data Cadastro",/^data cadastro|^data/,br(x.date));
      F("Forma",/^forma/,formaOpts(x.pay),true);
      if(x.nf) F("Nota Fiscal",/^nota fiscal/,x.nf);
    }
    return {log:log,t:t};}
  var CK="adalexRoboCfg",LK="adalexRoboUltimo";
  function cfg(){try{return JSON.parse(localStorage.getItem(CK)||"null");}catch(e){return null;}}
  function call(c,fn,args){return fetch(c.u,{method:"POST",body:JSON.stringify({fn:fn,args:args}),redirect:"follow"}).then(function(r){return r.text();}).then(function(t){var j=JSON.parse(t);if(!j.ok) throw new Error(j.msg||"erro");if(j.out&&j.out.ok===false) throw new Error(j.out.msg||"erro");return j.out;});}
  function beacon(c,fn,args){var b=JSON.stringify({fn:fn,args:args});try{if(navigator.sendBeacon&&navigator.sendBeacon(c.u,new Blob([b],{type:"text/plain"}))) return;}catch(e){}try{fetch(c.u,{method:"POST",body:b,keepalive:true,mode:"no-cors"});}catch(e){}}
  /* v24.1 — Edson: "deixe ele aberto e que reconheça caso eu tenha que fazer manual e salvar e já apresente o próximo".
     O robô abre o próprio Sigloc numa moldura (iframe, mesmo site) e fica do lado de fora: quando o Sigloc salva e troca de
     página, o robô continua vivo, marca no ADALEX e preenche o próximo assim que a tela de adicionar aparecer.
     Se o Sigloc não deixar abrir na moldura, o robô fica na própria página (funciona enquanto o Sigloc não recarregar). */
  var T=document;
  var old=T.getElementById("adxRobo");if(old) old.remove();
  var P=T.createElement("div");P.id="adxRobo";
  P.style.cssText="position:fixed;left:6px;bottom:8px;z-index:2147483647;box-sizing:border-box;width:300px;max-height:80vh;overflow:auto;background:#fff;border:2px solid #15803d;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.3);font:14px/1.35 Arial,sans-serif;color:#111;padding:10px";
  T.body.appendChild(P);
  function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
  function btn(t,f,c){var b=T.createElement("button");b.type="button";b.textContent=t;b.style.cssText="margin:3px 4px 3px 0;padding:6px 9px;border-radius:8px;border:1px solid #999;cursor:pointer;font:600 13px Arial;background:"+(c||"#f3f4f6");b.onclick=f;return b;}
  var TIMER=null;
  /* v27.5 — Edson: "deixe ela flutuante para que eu possa mover". Arrasta pelo título; a posição e o minimizado ficam guardados */
  var PK="adalexRoboPos",MIN=false,ST=T.createElement("style");ST.textContent="#adxRobo.min>*:not(.adxH){display:none!important}#adxRobo.min{width:auto!important}";P.appendChild(ST);
  function lerPos(){try{return JSON.parse(localStorage.getItem(PK)||"{}")||{};}catch(e){return {};}}
  function gravaPos(o){var a=lerPos();Object.keys(o).forEach(function(k){a[k]=o[k];});try{localStorage.setItem(PK,JSON.stringify(a));}catch(e){}}
  function por(x,y){var w=window.innerWidth,h=window.innerHeight;x=Math.max(0,Math.min(x,w-Math.min(P.offsetWidth,w)));y=Math.max(0,Math.min(y,h-44));
    P.style.left=x+"px";P.style.top=y+"px";P.style.bottom="auto";P.style.right="auto";P.style.maxHeight=Math.max(120,Math.min(h*0.8,h-y-6))+"px";return {x:x,y:y};}
  function repor(){var o=lerPos();if(typeof o.x==="number") por(o.x,o.y);}
  (function(){var g=null;MIN=!!lerPos().min;P.classList.toggle("min",MIN);repor();
    P.addEventListener("pointerdown",function(e){if(!e.target.closest(".adxH")||e.target.closest("button")||e.button) return;var r=P.getBoundingClientRect();g={dx:e.clientX-r.left,dy:e.clientY-r.top};try{P.setPointerCapture(e.pointerId);}catch(_){}e.preventDefault();});
    P.addEventListener("pointermove",function(e){if(g) g.p=por(e.clientX-g.dx,e.clientY-g.dy);});
    ["pointerup","pointercancel"].forEach(function(n){P.addEventListener(n,function(){if(g&&g.p) gravaPos(g.p);g=null;});});
    window.addEventListener("resize",repor);})();
  function head(){P.innerHTML="";P.appendChild(ST);var h=T.createElement("div");h.className="adxH";h.title="Arraste para mover";h.style.cssText="display:flex;align-items:center;gap:4px;cursor:move;user-select:none;touch-action:none;position:sticky;top:-10px;background:#fff;margin:-10px -10px 0;padding:8px 10px;z-index:1";
    h.innerHTML="<b style='color:#15803d;flex:1'>✥ 🤖 Robô ADALEX → Sigloc <small style='color:#6b7280;font-weight:400'>"+esc(window.__ADXV||"")+"</small></b>";P.appendChild(h);
    var m=btn(MIN?"▢":"—",function(){MIN=!MIN;P.classList.toggle("min",MIN);m.textContent=MIN?"▢":"—";m.title=MIN?"Abrir":"Minimizar";gravaPos({min:MIN});repor();});m.title=MIN?"Abrir":"Minimizar";h.appendChild(m);
    h.appendChild(btn("✕",function(){if(TIMER) clearInterval(TIMER);P.remove();}));}
  function note(msg,bg){var m=T.createElement("pre");m.style.cssText="white-space:pre-wrap;font:12px Arial;background:"+(bg||"#f9fafb")+";padding:6px;border-radius:6px;margin:6px 0";m.textContent=msg;P.appendChild(m);return m;}
  function pedirChave(msg){head();if(msg) note(msg,"#fee2e2");var tx=T.createElement("textarea");tx.placeholder="Cole aqui a chave do robô (no ADALEX: Todos os lançamentos → 🤖 Robô do Sigloc → Copiar a chave do robô)";tx.style.cssText="width:100%;height:70px;margin:6px 0";P.appendChild(tx);
    P.appendChild(btn("Guardar a chave",function(){try{var o=JSON.parse(tx.value);if(!o||!o.u||!o.k) throw 0;localStorage.setItem(CK,JSON.stringify({u:o.u,k:o.k}));inicio();}catch(e){pedirChave("❌ Não reconheci a chave colada.");}},"#dcfce7"));}
  function nomeTipo(x){return x.k==="out"?"Saída":(x.diz?"Dízimo":"Oferta");}
  function txtDe(x){return nomeTipo(x)+" R$ "+money(x.v).replace(".",",")+" — "+(x.hist||"");}
  var C=null,ITENS=null,CUR=null,SKIP=0,BUSY=false,PRONTO=false,PAINEL="",ULTT=0,AUTOADD=false,LASTT="",FR=null;
  /* v27.3 — Edson: "o robô está mostrando duas a três vezes o mesmo lançamento". O que já foi salvo fica guardado neste navegador
     (adalexRoboFeitos: id → {at, ok}); ok = o ADALEX já registrou. Enquanto não registrar, o robô não mostra de novo e reenvia a marca. */
  var FK="adalexRoboFeitos",SEQ=0,SEQOK=0;
  function feitos(){try{return JSON.parse(localStorage.getItem(FK)||"{}")||{};}catch(e){return {};}}
  function svFeitos(F){var k=Object.keys(F);if(k.length>1500) k.sort(function(a,b){return F[a].at-F[b].at;}).slice(0,k.length-1500).forEach(function(x){delete F[x];});try{localStorage.setItem(FK,JSON.stringify(F));}catch(e){}}
  /* sem cookies: com mais de uma conta Google aberta no navegador, o envio com cookies é recusado pelo Google e a marca se perdia */
  function marcar(ids,desfazer,cb){fetch(C.u,{method:"POST",body:JSON.stringify({fn:"siglocMarcar",args:[C.k,ids].concat(desfazer?[true]:[])}),credentials:"omit",keepalive:true,redirect:"follow"}).then(function(r){return r.text();}).then(function(){if(cb) cb();}).catch(function(){beacon(C,"siglocMarcar",[C.k,ids].concat(desfazer?[true]:[]));if(cb) cb();});}
  function buscar(cb){var sq=++SEQ;call(C,"siglocPendentes",[C.k]).then(function(r){if(sq<SEQOK){if(cb) cb();return;}SEQOK=sq;
      var F=feitos(),tem={},re=[],ref={};(ITENS||[]).forEach(function(x){if(x.refaz) ref[x.id]=1;});
      ITENS=(r.itens||[]).filter(function(x){tem[x.id]=1;if(x.k==="in"&&/ofertas? especia/i.test(norm(x.cat))) return false;var f=F[x.id];if(!f) return true;
        if(!f.ok||Date.now()-f.at<600000){re.push(x.id);return false;}x.ja=f.at;if(ref[x.id]) x.refaz=1;return true;});
      Object.keys(F).forEach(function(k){if(!tem[k]&&!F[k].ok&&Date.now()-F[k].at>2000) F[k].ok=1;});svFeitos(F);
      if(re.length) marcar(re.slice(0,200));if(cb) cb();}).catch(function(e){
      if(/chave|senha|permiss/i.test(String(e&&e.message))){if(TIMER) clearInterval(TIMER);localStorage.removeItem(CK);return pedirChave("❌ A chave do robô não vale mais. Copie de novo no ADALEX.");}
      if(!ITENS){head();note("❌ Não consegui falar com o ADALEX: "+((e&&e.message)||e)+"\nConfira a internet. Se continuar, avise o Claude.","#fee2e2");}});}
  function inicio(){C=cfg();if(!C) return pedirChave();head();note("Buscando os lançamentos no ADALEX…");
    buscar(function(){moldura();if(!TIMER){TIMER=setInterval(tick,1200);setInterval(function(){if(!BUSY) buscar();},60000);}});}
  function moldura(){if(FR||W.top!==W.self){PRONTO=true;ganchos();return;}
    FR=T.createElement("iframe");FR.id="adxRoboFr";FR.src=location.href;
    FR.style.cssText="position:fixed;left:0;top:0;width:100vw;height:100vh;border:0;z-index:2147483646;background:#fff";
    T.body.appendChild(FR);try{T.documentElement.style.overflow="hidden";}catch(e){}
    var fb=setTimeout(semMoldura,15000);
    FR.addEventListener("load",function(){try{var d=FR.contentDocument;if(!d||!d.body) throw 0;clearTimeout(fb);D=d;W=FR.contentWindow;PRONTO=true;PAINEL="";ganchos();tick();}catch(e){semMoldura();}});}
  function semMoldura(){if(FR){FR.remove();FR=null;}try{T.documentElement.style.overflow="";}catch(e){}D=T;W=window;PRONTO=true;PAINEL="";ganchos();FR=false;}
  function ganchos(){if(D.__adxG) return;D.__adxG=1;
    D.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("button,input[type=submit],input[type=button],a");if(!b||b.closest("#adxRobo")) return;
      if(/^\s*(salvar|gravar|cadastrar|adicionar despesa)\s*$/i.test(b.textContent||b.value||"")) salvou();},true);
    /* escolha com o mouse na lista do Sigloc */
    D.addEventListener("mousedown",function(e){if(BUSY||!CUR||!CUR.au||!e.target.closest) return;var li=e.target.closest(SUG),a=li&&CUR.au.filter(function(z){return z.el===D.activeElement;})[0];if(a) a.sug=(li.textContent||"").trim();},true);
    D.addEventListener("input",function(e){if(BUSY||!CUR||!CUR.au||!e.isTrusted) return;CUR.au.forEach(function(z){if(z.el===e.target) z.sug="";});},true);
    D.addEventListener("submit",function(){salvou();},true);}
  function salvou(){if(!CUR||CUR.marcado) return;CUR.marcado=true;try{aprender(CUR,true);}catch(e){}registrar(CUR.x);}
  function registrar(x){var F=feitos();F[x.id]={at:Date.now()};svFeitos(F);marcar([x.id]);ITENS=(ITENS||[]).filter(function(y){return y.id!==x.id;});SKIP=0;ULTT=Date.now();AUTOADD=false;
    try{localStorage.setItem(LK,JSON.stringify({id:x.id,at:Date.now(),txt:txtDe(x)}));}catch(e){}
    PAINEL="";setTimeout(function(){PAINEL="";tick();},300);setTimeout(function(){buscar();},4000);}
  function vazio(el){return /^[0.,\s]*$/.test(el.value||"");}
  function naTela(el){return !!(el&&el.ownerDocument===D&&D.contains(el));}
  function topo(){head();avisoApr();var ult=null;try{ult=JSON.parse(localStorage.getItem(LK)||"null");}catch(e){}
    if(ult&&Date.now()-ult.at<3600000){var u=T.createElement("div");u.style.cssText="background:#ecfdf5;padding:6px;border-radius:6px;margin:6px 0";u.innerHTML="✅ Último salvo: <b>"+esc(ult.txt)+"</b>";P.appendChild(u);
      P.appendChild(btn("↩️ O Sigloc não salvou esse — desfazer",function(){var F=feitos();delete F[ult.id];svFeitos(F);localStorage.removeItem(LK);
        /* a ficha ainda está preenchida: volta a esperar o Salvar dela (antes o segundo Salvar não era reconhecido) */
        var mesma=CUR&&CUR.x.id===ult.id;if(mesma){if(naTela(CUR.el)&&!vazio(CUR.el)){CUR.marcado=false;ITENS=[CUR.x].concat(ITENS||[]);ficha(CUR.x,"Corrija o que o Sigloc pediu e clique em Salvar de novo.");}else CUR=null;}
        marcar([ult.id],true,function(){buscar(function(){if(!mesma||!CUR) PAINEL="";tick();});});}));}
    var cont={dizimo:0,oferta:0,saida:0};(ITENS||[]).forEach(function(x){cont[alvo(x)]++;});
    var resumo=T.createElement("div");resumo.style.margin="6px 0";resumo.innerHTML="Pendentes: <b>"+cont.dizimo+"</b> dízimo(s) · <b>"+cont.oferta+"</b> oferta(s) · <b>"+cont.saida+"</b> saída(s)";P.appendChild(resumo);return cont;}
  function rodape(){P.appendChild(btn("🔑 Trocar a chave",function(){localStorage.removeItem(CK);if(TIMER) clearInterval(TIMER);TIMER=null;pedirChave();}));}
  function botaoAdicionar(){var L=[].slice.call(D.querySelectorAll("button,a,input[type=button]")).filter(function(e){return vis(e)&&/^\s*(\+\s*)?(adicionar|novo|nova)( despesa| dizimo| dízimo| oferta| lançamento)?\s*$/i.test(e.textContent||e.value||"");});return L.length===1?L[0]:null;}
  function tick(){if(!PRONTO||BUSY||!ITENS) return;var t,vEl;try{if(CUR&&!CUR.marcado) aprender(CUR);}catch(e){}
    try{t=tela();vEl=t?field(/^valor\s*[*:]?\s*$/):null;}catch(e){return;}
    /* a ficha preenchida sumiu ou foi limpa sem o robô ver o Salvar: pergunta, em vez de preencher o mesmo outra vez */
    if(CUR&&!CUR.marcado){if(!ITENS.some(function(y){return y.id===CUR.x.id;})) CUR=naTela(CUR.el)?CUR:null;
      else if(!naTela(CUR.el)||(vazio(CUR.el)&&D.activeElement!==CUR.el)){if(PAINEL!=="perg"){PAINEL="perg";topo();var cx=CUR.x;note("O Sigloc salvou este lançamento?\n"+txtDe(cx)+" ("+br(cx.date)+")","#fef9c3");
        P.appendChild(btn("✅ Sim, salvou — próximo",function(){CUR=null;registrar(cx);},"#dcfce7"));P.appendChild(btn("❌ Não salvou — preencher de novo",function(){if(vEl) vEl.__adx=false;var v2=field(/^valor\s*[*:]?\s*$/);if(v2) v2.__adx=false;CUR=null;PAINEL="";tick();}));rodape();}return;}}
    if(!ITENS.length&&!(CUR&&!CUR.marcado)){if(PAINEL!=="fim"){PAINEL="fim";topo();note("🎉 Tudo o que foi lançado no ADALEX já está no Sigloc. Pode deixar o robô aberto: o que for lançado no ADALEX aparece aqui.","#ecfdf5");rodape();}return;}
    if(!t||!vEl){
      var nxt=(ITENS.filter(function(x){return alvo(x)===LASTT;})[0])||ITENS[0];
      if(nxt&&LASTT&&alvo(nxt)===LASTT&&Date.now()-ULTT<20000&&!AUTOADD){var ad=botaoAdicionar();if(ad){AUTOADD=true;try{ad.click();}catch(e){}return;}}
      if(PAINEL!=="sem"){PAINEL="sem";var cont=topo();
        note("Próximo: "+txtDe(nxt)+" ("+br(nxt.date)+")\nAbra no Sigloc "+NOME[alvo(nxt)]+" — o robô preenche sozinho.\n\nOutras telas com pendentes:\n"+["dizimo","oferta","saida"].filter(function(k){return cont[k];}).map(function(k){return "• "+NOME[k]+" ("+cont[k]+")";}).join("\n"),"#fef9c3");
        rodape();}return;}
    var fresh=!vEl.__adx||(CUR&&CUR.marcado&&vazio(vEl));
    if(!fresh){if(CUR&&CUR.marcado&&PAINEL!=="salvo"&&Date.now()-ULTT>2500){PAINEL="salvo";topo();note("Este já foi marcado como salvo. Não salve de novo.\nAbra a tela de adicionar para o próximo, ou use o botão abaixo se esta ficha já estiver livre.","#ecfdf5");
        P.appendChild(btn("➡️ Preencher o próximo nesta tela",function(){vEl.__adx=false;CUR=null;PAINEL="";tick();},"#dcfce7"));rodape();}return;}
    var meus=ITENS.filter(function(x){return alvo(x)===t;});
    if(!meus.length){if(PAINEL!=="vazio"+t){PAINEL="vazio"+t;topo();var outra=["dizimo","oferta","saida"].filter(function(k){return ITENS.some(function(x){return alvo(x)===k;});})[0];
      note("Nesta tela não há nada pendente. Abra "+NOME[outra]+" — o robô preenche sozinho.","#fef9c3");rodape();}return;}
    var x=meus[SKIP%meus.length];
    if(x.ja&&!x.refaz){if(PAINEL!=="ja"+x.id){PAINEL="ja"+x.id;topo();note("⚠️ Este robô já salvou este lançamento no Sigloc em "+new Date(x.ja).toLocaleString("pt-BR")+", mas ele está desmarcado no ADALEX:\n"+txtDe(x)+" ("+br(x.date)+")","#fef9c3");
        P.appendChild(btn("✅ Já está no Sigloc — só marcar",function(){registrar(x);},"#dcfce7"));P.appendChild(btn("Lançar de novo",function(){x.refaz=1;PAINEL="";tick();}));rodape();}return;}
    encher(x,meus,t,vEl);}
  function ficha(x,msg,meus,vEl){PAINEL="enche";topo();
    var info=T.createElement("div");info.style.margin="6px 0";info.innerHTML="Preenchido: <b>"+nomeTipo(x)+"</b>"+(x.num?" nº "+esc(x.num):"")+" de <b>R$ "+money(x.v).replace(".",",")+"</b> em "+br(x.date)+"<br>"+esc(x.hist)+(x.cat?"<br><small>"+esc(x.cat)+"</small>":"")+(meus&&meus.length>1?"<br><small>("+(SKIP%meus.length+1)+" de "+meus.length+" nesta tela)</small>":"");P.appendChild(info);
    var esp=note(msg),acoes=T.createElement("div");P.appendChild(acoes);
    acoes.appendChild(btn("✅ Já salvei este — próximo",function(){if(BUSY||!CUR||CUR.x!==x) return;var el=CUR.el;salvou();CUR=null;if(naTela(el)) el.__adx=false;},"#dcfce7"));
    if(meus&&meus.length>1) acoes.appendChild(btn("⏭️ Preencher outro desta tela",function(){if(BUSY) return;try{aprender(CUR,true);}catch(e){}SKIP++;CUR=null;vEl.__adx=false;PAINEL="";tick();}));
    rodape();if(x.k==="out"){var bt=btn("📋 Copiar a lista de tipos de despesa",function(){copiarTipos(bt);});P.appendChild(bt);}return {esp:esp,acoes:acoes};}
  /* lista completa de tipos de despesa: abre a lupa do próprio Sigloc, lê e copia (não altera nada lá) */
  function lerTipos(){var o={};function add(t){t=String(t||"").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();if(/^2(\.\d+)+\.?\s*-?\s*\S*[a-zà-ú]/i.test(t)&&t.length<160) o[t]=1;}
    try{if(W.jQuery&&W.jQuery.fn.dataTable) W.jQuery(W.jQuery.fn.dataTable.tables()).each(function(){W.jQuery(this).DataTable().rows().data().toArray().forEach(function(r){var v=Array.isArray(r)?r:Object.keys(r).map(function(k){return r[k];});v.forEach(add);add(v.join(" "));});});}catch(e){}
    [].forEach.call(D.querySelectorAll("tr,li,option,td,a"),function(e){if(!e.closest("#adxRobo")) add(e.tagName==="TR"?[].map.call(e.cells,function(c){return c.textContent;}).join(" "):e.textContent);});
    return Object.keys(o).sort(function(a,b){return a.localeCompare(b,"pt",{numeric:true});});}
  function copiarTipos(b){if(BUSY) return;var el=field(/^tipo despesa|tipo de despesa/),p=el&&el.parentElement,lupa=null;for(var k=0;k<2&&p&&!lupa;k++){lupa=[].filter.call(p.querySelectorAll("button,a,.input-group-addon,.input-group-text"),function(e){return vis(e)&&!/fornecedor|salvar|adicionar/i.test(e.textContent)&&(e.compareDocumentPosition(el)&4);}).pop();p=p.parentElement;}
    BUSY=true;b.textContent="📋 Lendo a lista…";if(lupa) lupa.click();var n=0,ant=-1;(function ver(){setTimeout(function(){var L=lerTipos();if((L.length<5||L.length!==ant)&&n++<8){ant=L.length;return ver();}
      BUSY=false;b.textContent="📋 Copiar a lista de tipos de despesa";var a=P.querySelector("[data-tipos]");if(a) a.remove();a=T.createElement("div");a.setAttribute("data-tipos","1");
      a.innerHTML=L.length?"<small>"+L.length+" tipo(s) lido(s). Clique no quadro, Ctrl+A, Ctrl+C e cole na conversa com o Claude.</small>":"<small>⚠️ Não consegui ler a lista. Abra a lupa do Tipo Despesa e tente de novo.</small>";
      if(L.length){var tx=T.createElement("textarea");tx.readOnly=true;tx.value=L.join("\n");tx.style.cssText="width:100%;height:80px";a.appendChild(tx);try{navigator.clipboard.writeText(tx.value).catch(function(){});}catch(e){}}
      P.appendChild(a);},700);})();}
  function encher(x,meus,t,vEl){BUSY=true;vEl.__adx=true;CUR={x:x,marcado:false,el:vEl};LASTT=t;
    var r=preencher(x),f=ficha(x,"🔎 Procurando na lista do Sigloc…",meus,vEl);
    rodarAutos(x,r.log,function(log){f.esp.textContent=log.join("\n");
      var m=T.createElement("pre");m.style.cssText="white-space:pre-wrap;font:12px Arial;background:#ecfdf5;padding:6px;border-radius:6px;margin:6px 0";
      m.textContent="Confira, escolha na lista o que estiver ⚠️ (ou corrija à mão) e clique em Salvar no Sigloc. O ADALEX marca sozinho e o robô já traz o próximo — não precisa clicar no robô de novo.";
      if(f.acoes.parentNode===P) P.insertBefore(m,f.acoes);if(CUR&&CUR.x===x) vigiar(CUR);BUSY=false;});}
  inicio();
})();}
