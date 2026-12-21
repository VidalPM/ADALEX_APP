/* Teste rápido (sem navegador) do peso do app e das regras de cache:
     node tests/leveza.test.js
   - o index.html não passa de um limite de tamanho (evita imagens gigantes coladas no código);
   - nenhuma imagem grande aparece repetida no código;
   - a checagem de atualização e o sw.js revalidam (no-cache) em vez de baixar o app inteiro toda vez;
   - a versão do sw.js acompanha a APP_VERSION. */
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
let fails=0;const ok=(c,m)=>{if(c) console.log('  ok  '+m);else{fails++;console.log('  FALHA  '+m);}};
const MB=1024*1024,LIMIT=5*MB;
const size=Buffer.byteLength(html);
ok(size<LIMIT,'index.html tem '+(size/MB).toFixed(2)+' MB (limite '+(LIMIT/MB)+' MB)');
const st=html.match(/\/\*__CUSTOM_STATE_START__\*\/[\s\S]*?\/\*__CUSTOM_STATE_END__\*\//);
ok(!!st,'bloco de dados embutidos (EMBEDDED_STATE) encontrado');
const code=st?html.replace(st[0],''):html;
const seen={};let dup=[];
for(const m of code.matchAll(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]{20000,}/g)){const k=m[0].slice(0,200)+m[0].length;if(seen[k]) dup.push(Math.round(m[0].length/1024)+' KB');seen[k]=1;}
ok(dup.length===0,'nenhuma imagem grande repetida no código'+(dup.length?': '+dup.join(', '):''));
const cfu=html.match(/function checkForUpdate\(force\)\{[\s\S]*?\n\}/);
ok(cfu&&/cache:"no-cache"/.test(cfu[0])&&!/no-store/.test(cfu[0]),'checagem automática de atualização revalida (no-cache) em vez de baixar tudo');
ok(/fetch\(req, \{ cache: "no-cache" \}\)/.test(sw)&&!/no-store/.test(sw),'sw.js revalida a página (no-cache)');
ok(/req\.mode === "navigate"/.test(sw)&&/cachedPage\(req\)/.test(sw),'sw.js abre o app pela cópia do aparelho e confere a versão nova em segundo plano');
ok(/media="print" onload="this\.media='all'"/.test(html),'fonte do Google carrega sem travar a abertura');
const v=(html.match(/var APP_VERSION="([^"]+)"/)||[])[1];
ok(!!v&&sw.indexOf('adalex-digital-v'+v+'"')>=0,'sw.js usa a mesma versão do app ('+v+')');
console.log(fails?('\n'+fails+' FALHA(S) em Leveza — NÃO fazer merge.'):'\nLeveza: tudo OK.');process.exit(fails?1:0);
