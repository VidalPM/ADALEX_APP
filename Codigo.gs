/**
 * ADALEX DIGITAL - servidor do Web App (Google Apps Script)
 * Igreja Evangelica Assembleia de Deus - Alexandra
 *
 * Como funciona
 * - Todos os dados do app ficam em UM arquivo JSON no Google Drive de quem publicou,
 *   dentro da pasta PASTA_DADOS. Quem abre o link recebe sempre a versao mais recente.
 * - "Publicar para todos" (Painel Gestor) grava nesse arquivo. O servidor confere a senha:
 *   so a senha master ou a senha pessoal de quem tem acesso ao Painel Gestor podem publicar.
 * - CPFs e senhas ficam guardados protegidos (codigo irreversivel), como no GitHub.
 * - Pedidos de oracao e decisoes enviados pelo app vao para um arquivo PRIVADO
 *   (ARQ_REGISTROS), que so o administrador carrega, com senha, na aba Registros.
 *
 * Programacao e design: Claude AI - Creditos: Cooperador Edson Vidal
 */

/* ===================== CONFIGURACOES ===================== */
const PASTA_DADOS   = 'ADALEX_DIGITAL_DADOS';   // pasta criada no seu Google Drive
const ARQ_DADOS     = 'adalex_dados.json';      // dados publicos do app (CPFs/senhas protegidos)
const ARQ_REGISTROS = 'adalex_registros.json';  // pedidos de oracao e decisoes (privado)
const ARQ_APP       = 'Index.html';
/* v10.28: o Index.html da pasta do Drive se atualiza sozinho a partir do GitHub (o mesmo que a Vercel publica).
   O arquivo anterior fica guardado como Index_anterior.html. Deixe '' para desligar. */
const URL_INDEX_GITHUB = 'https://raw.githubusercontent.com/VidalPM/ADALEX_APP/main/index.html';
/* v13.0: o Index.html vem primeiro do site da Vercel (continua funcionando com o repositorio do GitHub privado). */
const URL_INDEX_SITE = 'https://adalexapp.vercel.app/index.html';
const MIN_SYNC_INDEX   = 10;                    // minutos entre uma conferencia e outra
const ARQ_MANT      = 'adalex_mantenedores.json'; // ofertas mensais dos mantenedores do app (so o servidor le)
const ARQ_PINS      = 'adalex_senhas_pessoais.json'; // senhas pessoais de 4 digitos (so o servidor le)
const ARQ_PRIVADO   = 'adalex_privado.json';     // matriculas da EBD e rol de dizimistas (privado)             // o aplicativo, enviado para a pasta do Drive
const DIAS_BACKUP   = 30;                       // copias diarias mantidas na pasta
const MAX_REGISTROS = 3000;


/* Opcional: e-mail que recebe um aviso a cada pedido de oracao/decisao (deixe '' para nao enviar). */
const EMAIL_AVISO = '';

/* Recuperacao: se esquecer a senha master, escreva uma nova aqui, execute a funcao
   redefinirSenhaMaster() pelo editor (\u25b6 Executar) e depois apague a senha daqui. */
const NOVA_SENHA_MASTER = '';

/* Nao altere: precisa ser igual ao do aplicativo (protecao de CPFs e senhas). */
const HASH_SALT = 'adalex-ad-alexandra-v1';
const HASH_ROUNDS = 3000;

/* ===================== PAGINA ===================== */
/* O link abre uma pagina leve que busca o app e os dados pelo google.script.run
   e monta tudo no navegador. Assim o Google n\u00e3o precisa servir um HTML gigante. */
const RX_BLOCO = /\/\*__CUSTOM_STATE_START__\*\/[\s\S]*?\/\*__CUSTOM_STATE_END__\*\//;
const RX_FIM = /<!--ADALEX_FIM:(\d+)-->\s*$/;

/* Le o aplicativo: de preferencia o Index.html enviado para a pasta do Drive
   (upload n\u00e3o corta nada); se n\u00e3o houver, o arquivo Index colado no projeto. */
function lerIndex_() {
  let t = null, origem = '';
  const f = arquivo_(ARQ_APP);
  if (f) {
    if (String(f.getMimeType()).indexOf('google-apps') >= 0) {
      return { erro: 'O arquivo <b>' + ARQ_APP + '</b> da pasta ' + PASTA_DADOS + ' foi convertido para Documento Google. Apague-o e envie de novo (sem converter).' };
    }
    t = f.getBlob().getDataAsString('UTF-8'); origem = 'Drive';
  } else {
    try { t = HtmlService.createHtmlOutputFromFile('Index').getContent(); origem = 'projeto'; } catch (err) {}
  }
  if (!t) return { erro: 'Envie o arquivo <b>' + ARQ_APP + '</b> para a pasta <b>' + PASTA_DADOS + '</b> do seu Google Drive (Novo \u2192 Upload de arquivo).' };
  const m = t.match(RX_FIM);
  if (!m) return { erro: 'O arquivo <b>' + ARQ_APP + '</b> (' + origem + ', ' + t.length + ' caracteres) est\u00e1 incompleto ou \u00e9 uma vers\u00e3o antiga. ' +
    (origem === 'projeto' ? 'Em vez de colar no editor, envie o Index.html para a pasta <b>' + PASTA_DADOS + '</b> do Drive.' : 'Apague-o da pasta e envie de novo.') };
  const corpo = t.slice(0, m.index).replace(/\r\n?/g, '\n');
  const esperado = Number(m[1]);
  if (Math.abs(corpo.length - esperado) > 2) {
    return { erro: 'O arquivo <b>' + ARQ_APP + '</b> (' + origem + ') est\u00e1 com partes faltando (' + corpo.length + ' de ' + esperado + ' caracteres). Envie de novo.' };
  }
  if (!RX_BLOCO.test(corpo)) return { erro: 'O arquivo <b>' + ARQ_APP + '</b> n\u00e3o \u00e9 o do ADALEX.' };
  return { html: corpo, origem: origem };
}

/* Dados da igreja: arquivo do Drive; na primeira vez, copia os que vieram no Index. */
function lerDadosTxt_(indexHtml) {
  let txt = lerTxt_(ARQ_DADOS);
  if (txt) return txt;
  const m = (indexHtml || '').match(/\/\*__CUSTOM_STATE_START__\*\/var EMBEDDED_STATE=([\s\S]*?);\/\*__CUSTOM_STATE_END__\*\//);
  if (!m || m[1].trim() === 'null') return null;
  try {
    const o = JSON.parse(m[1]);
    if (o && o._publico) return null; /* v13.0: o Index.html publico nao traz a lista de membros */
    o.submissions = [];
    txt = JSON.stringify(o);
    gravarTxt_(ARQ_DADOS, txt);
    return txt;
  } catch (err) { return null; }
}

function paginaAviso_(titulo, linhas) {
  const h = '<!DOCTYPE html><html><head><meta charset="utf-8"></head>' +
    '<body style="font:16px/1.5 system-ui,sans-serif;background:#f3f6f8;color:#1d2b36;padding:24px">' +
    '<div style="max-width:640px;margin:auto;background:#fff;border:1px solid #d8e1e8;border-radius:14px;padding:22px">' +
    '<h2 style="margin-top:0">\u26a0\ufe0f ' + titulo + '</h2><ul>' + linhas.map(function (l) { return '<li>' + l + '</li>'; }).join('') +
    '</ul><p style="opacity:.7">Depois de corrigir, salve e atualize esta p\u00e1gina.</p></div></body></html>';
  return HtmlService.createHtmlOutput(h).setTitle('ADALEX Digital').addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doGet(e) {
  try { backupCompleto_(false); } catch (err) {}
  try { anivPush_(); } catch (err) {}
  if (e && e.parameter && e.parameter.api) return apiGet_(e.parameter.api);
  try { sincronizarIndex_(false); } catch (err) {}
  const ix = lerIndex_();
  if (ix.erro) return paginaAviso_('O aplicativo ainda n\u00e3o est\u00e1 completo no Apps Script', [ix.erro]);
  const txt = lerDadosTxt_(ix.html);
  if (!txt) return paginaAviso_('Faltam os dados da igreja', ['O Index.html colado n\u00e3o tem os dados embutidos e n\u00e3o h\u00e1 <b>' + ARQ_DADOS + '</b> na pasta <b>' + PASTA_DADOS + '</b> do Drive.']);

  let titulo = 'ADALEX Digital';
  try { const o = JSON.parse(txt); if (o && o.church && o.church.name) titulo = o.church.name; } catch (err) {
    return paginaAviso_('Arquivo de dados danificado', ['Apague o arquivo <b>' + ARQ_DADOS + '</b> da pasta ' + PASTA_DADOS + ' e abra o link de novo.']);
  }
  const cfg = {
    url: ScriptApp.getService().getUrl() || '',
    page: String((e && e.parameter && e.parameter.pagina) || '').replace(/[^\w-]/g, '')
  };
  const t = HtmlService.createTemplate(CARREGADOR_);
  t.cfg = JSON.stringify(cfg).replace(/</g, '\\u003c');
  return t.evaluate()
    .setTitle(titulo)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* Chamadas feitas pela pagina leve. */
function appCodigo() {
  const ix = lerIndex_();
  if (ix.erro) throw new Error(ix.erro.replace(/<[^>]+>/g, ''));
  return ix.html.replace(RX_BLOCO, '/*__CUSTOM_STATE_START__*/var EMBEDDED_STATE=null;/*__CUSTOM_STATE_END__*/');
}
function appDados() {
  return publicoTxt_(lerTxt_(ARQ_DADOS)) || 'null';
}

const CARREGADOR_ = '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><base target="_top">' +
  '<style>body{margin:0;background:#eef3f6;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#24323d}' +
  '#adxLoad{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;padding:24px}' +
  '#adxLoad .sp{width:42px;height:42px;border-radius:50%;border:4px solid #c9d6df;border-top-color:#4a7a96;animation:r 1s linear infinite}' +
  '@keyframes r{to{transform:rotate(360deg)}}#adxLoad button{padding:10px 18px;border-radius:10px;border:1px solid #9fb4c2;background:#fff;font-size:15px}</style></head>' +
  '<body><div id="adxLoad"><div class="sp"></div><div><b>ADALEX Digital</b><br><small>Carregando o aplicativo\u2026</small></div></div>' +
  '<script>(function(){' +
  'var CFG=<?!= cfg ?>;var codigo=null,dados=null,parou=false;' +
  'function erro(m){if(parou)return;parou=true;var d=document.getElementById("adxLoad")||document.body.appendChild(document.createElement("div"));d.id="adxLoad";' +
  'd.innerHTML="<div><b>N\\u00e3o foi poss\\u00edvel abrir o aplicativo.</b><br><small></small></div><button>Tentar de novo</button>";' +
  'd.querySelector("small").textContent=String(m&&m.message||m||"");d.querySelector("button").onclick=function(){location.reload();};}' +
  'function pronto(){if(codigo===null||dados===null||parou)return;try{montar();}catch(e){erro(e);}}' +
  'function montar(){var doc=new DOMParser().parseFromString(codigo,"text/html");' +
  'Array.prototype.forEach.call(doc.documentElement.attributes,function(a){document.documentElement.setAttribute(a.name,a.value);});' +
  'Array.prototype.forEach.call(doc.head.querySelectorAll("style,link"),function(n){document.head.appendChild(document.importNode(n,true));});' +
  'var exec=[];Array.prototype.forEach.call(doc.body.querySelectorAll("script"),function(s){var tp=(s.getAttribute("type")||"").toLowerCase();if(!tp||tp==="text/javascript"){exec.push(s.textContent);s.parentNode.removeChild(s);}});' +
  'Array.prototype.forEach.call(doc.body.attributes,function(a){document.body.setAttribute(a.name,a.value);});' +
  'window.__ADX_STATE=JSON.parse(dados);window.__ADX_CFG=CFG;document.body.innerHTML=doc.body.innerHTML;' +
  'exec.forEach(function(t){t=t.replace(/\\/\\*__CUSTOM_STATE_START__\\*\\/[\\s\\S]*?\\/\\*__CUSTOM_STATE_END__\\*\\//,"var EMBEDDED_STATE=window.__ADX_STATE;var GAS_CONFIG=window.__ADX_CFG;");' +
  'var el=document.createElement("script");el.text=t;document.body.appendChild(el);});' +
  'setTimeout(function(){if(!window.__adalexBooted)erro("O c\\u00f3digo do aplicativo n\\u00e3o iniciou. Cole o Index.html de novo.");},1500);}' +
  'google.script.run.withSuccessHandler(function(t){codigo=t;pronto();}).withFailureHandler(erro).appCodigo();' +
  'google.script.run.withSuccessHandler(function(t){dados=t;pronto();}).withFailureHandler(erro).appDados();' +
  'setTimeout(function(){if(codigo===null||dados===null)erro("O servidor demorou demais para responder. Verifique a internet e tente de novo.");},90000);' +
  '})();<\/script></body></html>';

/* ===================== ARQUIVOS NO DRIVE ===================== */
function props_() { return PropertiesService.getScriptProperties(); }

function pasta_() {
  const p = props_();
  const id = p.getProperty('PASTA_ID');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (err) {} }
  const it = DriveApp.getFoldersByName(PASTA_DADOS);
  const f = it.hasNext() ? it.next() : DriveApp.createFolder(PASTA_DADOS);
  p.setProperty('PASTA_ID', f.getId());
  return f;
}

function arquivo_(nome) {
  const p = props_(), chave = 'ARQ_' + nome;
  const id = p.getProperty(chave);
  if (id) { try { const f = DriveApp.getFileById(id); if (!f.isTrashed()) return f; } catch (err) {} }
  const it = pasta_().getFilesByName(nome);
  let melhor = null;
  while (it.hasNext()) { const f = it.next(); if (!melhor || f.getLastUpdated() > melhor.getLastUpdated()) melhor = f; }
  if (melhor) p.setProperty(chave, melhor.getId());
  return melhor;
}

/* Baixa o index.html do GitHub e, se mudou, troca o Index.html da pasta (guardando o anterior). */
function sincronizarIndex_(forcar) {
  if (!URL_INDEX_GITHUB) return 'desligado';
  const cache = CacheService.getScriptCache();
  if (!forcar && cache.get('ixSync')) return 'conferido ha pouco';
  cache.put('ixSync', '1', MIN_SYNC_INDEX * 60);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return 'ocupado';
  try {
    const p = props_(), f0 = arquivo_(ARQ_APP);
    const et = (f0 && !forcar) ? (p.getProperty('IX_ETAG') || '') : '';
    let r = null;
    [URL_INDEX_SITE, URL_INDEX_GITHUB].some(function (u) {
      if (!u) return false;
      try { r = UrlFetchApp.fetch(u, { muteHttpExceptions: true, followRedirects: true, headers: et ? { 'If-None-Match': et } : {} }); } catch (err) { r = null; return false; }
      const c = r.getResponseCode();
      return c === 200 || c === 304;
    });
    if (!r) return 'sem resposta do site nem do GitHub';
    const code = r.getResponseCode();
    if (code === 304) return 'sem mudancas';
    if (code !== 200) return 'GitHub respondeu ' + code;
    let t = r.getContentText('UTF-8').replace(/\r\n?/g, '\n');
    if (!RX_BLOCO.test(t) || !/<\/html>\s*$/i.test(t)) return 'arquivo do GitHub incompleto';
    if (t.slice(-1) !== '\n') t += '\n';
    const novo = t + '<!--ADALEX_FIM:' + t.length + '-->\n';
    const h = r.getAllHeaders(), etag = String(h.ETag || h.etag || h.Etag || '');
    if (f0) {
      const velho = f0.getBlob().getDataAsString('UTF-8');
      if (velho === novo) { if (etag) p.setProperty('IX_ETAG', etag); return 'ja estava igual'; }
      const b = arquivo_('Index_anterior.html');
      if (b) b.setContent(velho); else props_().setProperty('ARQ_Index_anterior.html', pasta_().createFile('Index_anterior.html', velho, MimeType.HTML).getId());
      f0.setContent(novo);
    } else {
      props_().setProperty('ARQ_' + ARQ_APP, pasta_().createFile(ARQ_APP, novo, MimeType.HTML).getId());
    }
    if (etag) p.setProperty('IX_ETAG', etag);
    return 'atualizado (' + t.length + ' caracteres)';
  } catch (err) {
    return 'erro: ' + (err && err.message || err);
  } finally { lock.releaseLock(); }
}

/* > Execute pelo editor para trazer agora o Index.html mais novo do GitHub. */
function atualizarIndexAgora() { Logger.log('Index.html: ' + sincronizarIndex_(true)); }

function lerTxt_(nome) {
  const f = arquivo_(nome);
  if (!f) return null;
  const t = f.getBlob().getDataAsString('UTF-8');
  return t && t.trim() ? t : null;
}

function lerJson_(nome) { const t = lerTxt_(nome); return t ? JSON.parse(t) : null; }

function gravarTxt_(nome, txt) {
  let f = arquivo_(nome);
  if (!f) {
    f = pasta_().createFile(nome, txt, 'application/json');
    props_().setProperty('ARQ_' + nome, f.getId());
  } else {
    f.setContent(txt);
  }
}

/* Uma copia por dia na mesma pasta, apagando as mais antigas que DIAS_BACKUP. */
function backupDiario_(txt) {
  const hoje = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'America/Sao_Paulo', 'yyyy-MM-dd');
  if (props_().getProperty('ULT_BACKUP') === hoje) return;
  const pasta = pasta_();
  pasta.createFile('backup_' + hoje + '_' + ARQ_DADOS, txt, 'application/json');
  props_().setProperty('ULT_BACKUP', hoje);
  const limite = Date.now() - DIAS_BACKUP * 86400000;
  const it = pasta.getFiles();
  while (it.hasNext()) {
    const f = it.next();
    if (f.getName().indexOf('backup_') === 0 && f.getDateCreated().getTime() < limite) f.setTrashed(true);
  }
}

/* ===================== PROTECAO DE SENHAS (igual ao app) ===================== */
function sha256hex_(s) {
  const b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8);
  return b.map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
}
function secretHash_(v) {
  let h = sha256hex_(HASH_SALT + '|' + v);
  for (let i = 0; i < HASH_ROUNDS; i++) h = sha256hex_(h + HASH_SALT);
  return 'h1:' + h;
}
function isHashed_(v) { return /^h1:[0-9a-f]{64}$/.test(String(v || '')); }
function normalizePass_(s) { return String(s == null ? '' : s).replace(/[\u200b\u200d\ufeff\u00a0]/g, '').trim(); }
function passHash_(p) { return secretHash_('pw:' + normalizePass_(p)); }
function cpfHash_(v) { return secretHash_('cpf:' + String(v || '').replace(/\D/g, '').replace(/^0+/, '')); }

function confere_(guardada, digitada, hashDigitada) {
  if (!guardada || !normalizePass_(digitada)) return false;
  return isHashed_(guardada) ? guardada === hashDigitada : normalizePass_(guardada) === normalizePass_(digitada);
}

/* Quem pode publicar: senha master, ou senha pessoal de quem acessa o Painel Gestor. */
function podePublicar_(st, u) {
  const r = (st.roles || []).filter(function (x) { return x.id === u.role; })[0];
  const nivel = r ? Number(r.level) || 0 : 0;
  if (u.role === 'admin_geral' || nivel >= 4) return true;
  if (u.perms && u.perms.verDiretoriaAdmin === true) return true;
  if (u.perms && u.perms.verDiretoriaAdmin === false) return false;
  const p = st.permissions && st.permissions.verDiretoriaAdmin;
  return !!(p && p[u.role]);
}
/* v23.0 (Edson): chave do aparelho (dada no login, adalex_chaves_dados.json) vale para sincronizar sem digitar senha.
   O acesso continua decidido pelo cadastro da pessoa: gestor/diretoria (podePublicar_) ou a área do cargo (areaDe_). */
function tokenUsuario_(st, senha) {
  const s = String(senha || '');
  if (!/^dt[0-9a-f]{40}$/.test(s)) return null;
  const t = tokensLer_()[s];
  if (!t || !t.uid) return null;
  return (st.users || []).filter(function (x) { return x && x.id === t.uid && x.active !== false; })[0] || null;
}
function autorizadoEm_(st, senha) {
  if (!st || !normalizePass_(senha)) return null;
  const h = passHash_(senha);
  const c = st.church || {};
  if (confere_(c.masterAdminPin, senha, h)) return { name: 'Administrador Master' };
  const us = st.users || [];
  for (let i = 0; i < us.length; i++) {
    if (us[i].accessPassword && confere_(us[i].accessPassword, senha, h) && podePublicar_(st, us[i])) return us[i];
  }
  /* senha propria de cada departamento (Secretaria, Tesouraria, EBD, Lideranca, Diretoria) */
  const dp = c.deptPins || {};
  const ks = Object.keys(dp);
  for (let j = 0; j < ks.length; j++) {
    if (dp[ks[j]] && confere_(dp[ks[j]], senha, h) && podePublicar_(st, { role: ks[j] })) return { name: 'Departamento ' + ks[j], role: ks[j] };
  }
  /* contas de acesso (uma senha por area: Secretaria, Tesouraria, EBD, departamentos...) */
  const ac = c.accounts || [];
  for (let k = 0; k < ac.length; k++) {
    const a = ac[k] || {};
    if (a.active !== false && a.pass && confere_(a.pass, senha, h) && podePublicar_(st, { role: a.role || 'membro' })) return { name: 'Conta ' + (a.name || a.id), role: a.role };
  }
  const tu = tokenUsuario_(st, senha);
  if (tu && podePublicar_(st, tu)) return tu;
  return null;
}

/* Confere a senha nos dados publicados e, se nao achar, nos dados que vieram no Index.html
   (o arquivo que s\u00f3 o dono do Drive envia). */
function autorizado_(st, senha) {
  const a = autorizadoEm_(st, senha);
  if (a) return a;
  try {
    const ix = lerIndex_();
    const m = ix.html && ix.html.match(/\/\*__CUSTOM_STATE_START__\*\/var EMBEDDED_STATE=([\s\S]*?);\/\*__CUSTOM_STATE_END__\*\//);
    if (m && m[1].trim() !== 'null') return autorizadoEm_(JSON.parse(m[1]), senha);
  } catch (err) {}
  return null;
}

/* ===================== v24.0 — ROBÔ DO SIGLOC =====================
   Edson (31/12): o que for lançado no ADALEX vai para o Sigloc. O Sigloc não tem integração; o robô é um favorito
   no navegador dele que, com o Sigloc aberto, busca aqui os lançamentos pendentes e preenche a tela.
   A chave do robô (rbt_<chave> nas propriedades) só serve para listar os pendentes e marcar o que foi salvo no Sigloc.
   Nota Fiscal/Doc só vai quando a saída tem anexo (Edson: nada de códigos genéricos do ADALEX). */
function rbQuem_(tok) {
  tok = String(tok || '');
  if (!/^rb[0-9a-f]{40}$/.test(tok)) return null;
  const v = props_().getProperty('rbt_' + tok);
  try { return v ? JSON.parse(v) : null; } catch (err) { return null; }
}
function siglocChave(senha) {
  const st = lerJson_(ARQ_DADOS) || {};
  let q = autorizado_(st, senha);
  if (!q) { const a = areaDe_(st, senha); if (a && (a.role === 'tesouraria' || (a.paginas || []).indexOf('tesouraria') >= 0)) q = { name: a.nome }; }
  if (!q) { Utilities.sleep(1200); return { ok: false, senha: true, msg: '\u274c Sem permiss\u00e3o para a tesouraria.' }; }
  const tok = 'rb' + Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
  props_().setProperty('rbt_' + tok, JSON.stringify({ quem: String(q.name || q.nome || '').slice(0, 80), at: Date.now() }));
  return { ok: true, chave: tok };
}
function sgSub_(c) { const p = String(c || '').split(/\s*\u203a\s*/); return p[p.length - 1] || ''; }
function sgTipoOferta_(t) {
  t = String(t || '').toLowerCase();
  if (/miss/.test(t)) return ['Ofertas destinadas para miss\u00f5es'];
  if (/especia|campanha/.test(t)) return ['Oferta Especial - N\u00e3o Dedut\u00edvel'];
  if (/constru/.test(t)) return ['Ofertas para constru\u00e7\u00e3o'];
  if (/cantina/.test(t)) return ['Oferta Cantina'];
  if (/social|benefic/.test(t)) return ['Ofertas destinadas para a\u00e7\u00e3o social'];
  if (/patrim/.test(t)) return ['Ofertas Patrim\u00f4nio'];
  return ['Ofertas e contribui\u00e7\u00f5es'];
}
function sgCulto_(d, diz) {
  if (diz) return ['Dizimo'];
  const p = String(d || '').split('-'), dt = new Date(+p[0], (+p[1] || 1) - 1, +p[2] || 1, 12);
  return dt.getDay() === 0 ? ['Domingo Culto Publico', 'Culto P\u00fablico'] : ['Ofertas Dos Cultos', 'Culto P\u00fablico'];
}
function siglocItens_(P) {
  const desde = String(P.sgDesde || ''), out = [];
  if (!desde) return out;
  (P.contribs || []).forEach(function (c) {
    if (!c || c.sg || String(c.date || '') < desde) return;
    const diz = /d[i\u00ed]zimo/i.test(String(c.type || ''));
    out.push({ id: 'in:' + c.id, k: 'in', diz: diz, num: c.num || '', date: c.date, v: +c.value || 0, hist: c.name || '', cat: c.type || '', pay: c.pay || '', obs: c.note || '',
      nf: (c.nota || (c.anexos && c.anexos.length)) ? String(c.doc || '') : '', tipoOferta: diz ? null : sgTipoOferta_(c.type), culto: sgCulto_(c.date, diz) });
  });
  (P.expenses || []).forEach(function (x) {
    if (!x || x.sg || String(x.date || '') < desde || (x.gcAuto && !x.gcDone)) return;
    out.push({ id: 'out:' + x.id, k: 'out', num: x.num || '', date: x.date, v: +x.value || 0, hist: x.desc || x.cat || '', desc: x.desc || '', forn: x.forn || '', cat: x.cat || '', sub: sgSub_(x.cat), pay: x.pay || '',
      nf: (x.nota || (x.anexos && x.anexos.length)) ? String(x.doc || '') : '' });
  });
  out.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
  return out;
}
function siglocPendentes(tok) {
  const q = rbQuem_(tok);
  if (!q) { Utilities.sleep(1200); return { ok: false, senha: true, msg: '\u274c Chave do rob\u00f4 inv\u00e1lida.' }; }
  let P = {}; try { P = JSON.parse(lerTxt_(ARQ_PRIVADO) || '{}') || {}; } catch (err) { P = {}; }
  return { ok: true, itens: siglocItens_(P), desde: P.sgDesde || '' };
}
function siglocMarcar(tok, ids, desfazer) {
  const q = rbQuem_(tok);
  if (!q) return { ok: false, senha: true, msg: '\u274c Chave do rob\u00f4 inv\u00e1lida.' };
  if (!Array.isArray(ids) || !ids.length) return { ok: true, n: 0 };
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    let P = {}; try { P = JSON.parse(lerTxt_(ARQ_PRIVADO) || '{}') || {}; } catch (err) { return { ok: false, msg: 'Arquivo danificado.' }; }
    let n = 0;
    ids.slice(0, 200).forEach(function (k) {
      const m = String(k).match(/^(in|out):(.+)$/); if (!m) return;
      const L = m[1] === 'in' ? (P.contribs || []) : (P.expenses || []);
      const r = L.filter(function (y) { return y && String(y.id) === m[2]; })[0]; if (!r) return;
      if (desfazer) { if (r.sg) { delete r.sg; n++; } }
      else if (!r.sg) { r.sg = { at: new Date().toISOString(), by: 'Rob\u00f4 (' + (q.quem || '') + ')', robo: true }; n++; }
    });
    if (n) { P.updatedAt = Date.now(); gravarTxt_(ARQ_PRIVADO, JSON.stringify(P)); props_().setProperty('PRIV_VER', Date.now().toString(36) + Math.random().toString(36).slice(2, 7)); }
    return { ok: true, n: n };
  } finally { lock.releaseLock(); }
}

/* ===================== FUNCOES CHAMADAS PELO APP ===================== */

/* Versao publicada (para o aviso "Nova atualizacao disponivel"). */
function getMeta() {
  const cache = CacheService.getScriptCache();
  const c = cache.get('meta');
  if (c) return JSON.parse(c);
  const st = lerJson_(ARQ_DADOS) || {};
  let av = cache.get('appv');
  if (!av) {
    const html = lerIndex_().html || '';
    av = (html.match(/var APP_VERSION="([^"]+)"/) || [])[1] || '';
    cache.put('appv', av, 600);
  }
  const meta = { publishedAt: String(st.publishedAt || ''), appVersion: av, updateInfo: st.updateInfo || null };
  cache.put('meta', JSON.stringify(meta), 300);
  return meta;
}

/* Grava os dados enviados pelo Painel Gestor ("Publicar para todos"). */
function publicar(senha, txt, publicadoBase, forcar) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const atual = lerJson_(ARQ_DADOS);
    let autor = autorizado_(atual, senha);
    /* primeira publicacao (ainda nao ha dados nem Index no Drive): vale a senha master dos dados enviados */
    if (!autor && !atual) { try { const ini = JSON.parse(txt); autor = autorizadoEm_(ini, senha); } catch (err) {} }
    if (!autor) return { ok: false, msg: '\u274c Senha incorreta ou sem permiss\u00e3o para publicar.' };
    if (!forcar && atual && String(atual.publishedAt || '') !== String(publicadoBase || '')) {
      return { ok: false, conflito: true, publishedAt: atual.publishedAt };
    }
    const novo = JSON.parse(txt);
    if (!novo || !novo.church || !Array.isArray(novo.users)) return { ok: false, msg: 'Dados inv\u00e1lidos.' };
    protegeRestritos_(novo, atual);
    // garantia extra: nada sensivel legivel no arquivo publicado
    novo.users.forEach(function (u) {
      if (u.cpf && !isHashed_(u.cpf)) u.cpf = cpfHash_(u.cpf);
      if (u.accessPassword && !isHashed_(u.accessPassword)) u.accessPassword = passHash_(u.accessPassword);
    });
    if (novo.church.masterAdminPin && !isHashed_(novo.church.masterAdminPin)) novo.church.masterAdminPin = passHash_(novo.church.masterAdminPin);
    if (!novo.church.masterAdminPin && atual && atual.church) novo.church.masterAdminPin = atual.church.masterAdminPin;
    novo.submissions = [];
    novo.publishedAt = Date.now();
    novo.lastEditAt = novo.publishedAt;
    const t = JSON.stringify(novo);
    gravarTxt_(ARQ_DADOS, t);
    backupDiario_(t);
    CacheService.getScriptCache().remove('meta');
    return { ok: true, publishedAt: novo.publishedAt, autor: autor.name || '' };
  } finally { lock.releaseLock(); }
}

/* Pedido de oracao / decisao por Cristo enviados por qualquer pessoa. */
function registrar(txt) {
  if (!txt || String(txt).length > 40000) return { ok: false };
  let o;
  try { o = JSON.parse(txt); } catch (err) { return { ok: false }; }
  const reg = {
    id: String(o.id || ('s' + Date.now())).slice(0, 40),
    type: String(o.type || 'Registro').slice(0, 60),
    name: String(o.name || '').slice(0, 120),
    message: String(o.message || '').slice(0, 4000),
    date: String(o.date || '').slice(0, 40),
    recebidoEm: new Date().toISOString()
  };
  /* dados do formulario (para gerar documentos) */
  if (o.docType) reg.docType = String(o.docType).slice(0, 120);
  if (o.data && typeof o.data === 'object') {
    reg.data = {};
    Object.keys(o.data).slice(0, 40).forEach(function (k) { reg.data[String(k).slice(0, 80)] = String(o.data[k] == null ? '' : o.data[k]).slice(0, 1000); });
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    let lista = lerJson_(ARQ_REGISTROS) || [];
    if (lista.some(function (x) { return x.id === reg.id; })) return { ok: true };
    lista.unshift(reg);
    if (lista.length > MAX_REGISTROS) lista = lista.slice(0, MAX_REGISTROS);
    gravarTxt_(ARQ_REGISTROS, JSON.stringify(lista));
  } finally { lock.releaseLock(); }
  if (EMAIL_AVISO) {
    try {
      MailApp.sendEmail(EMAIL_AVISO, 'ADALEX \u2022 ' + reg.type + (reg.name ? ' \u2014 ' + reg.name : ''),
        reg.type + '\nNome: ' + (reg.name || 'An\u00f4nimo') + '\nData: ' + reg.date + '\n\n' + reg.message);
    } catch (err) {}
  }
  return { ok: true };
}

function listarRegistros(senha) {
  const st = lerJson_(ARQ_DADOS);
  if (!autorizado_(st, senha)) return { ok: false, msg: '\u274c Senha incorreta ou sem permiss\u00e3o.' };
  return { ok: true, registros: lerJson_(ARQ_REGISTROS) || [] };
}

function limparRegistros(senha) {
  const st = lerJson_(ARQ_DADOS);
  if (!autorizado_(st, senha)) return { ok: false, msg: '\u274c Senha incorreta ou sem permiss\u00e3o.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const atual = lerTxt_(ARQ_REGISTROS);
    if (atual) pasta_().createFile('backup_registros_' + Date.now() + '.json', atual, 'application/json');
    gravarTxt_(ARQ_REGISTROS, '[]');
  } finally { lock.releaseLock(); }
  return { ok: true };
}


/* Dados privados (matriculas da EBD e rol de dizimistas): nunca vao para o link publico. */
/* v22.0: cada gravação ganha um número de versão (PRIV_VER). O app manda a versão em que se baseou; se outro aparelho
   gravou no meio, o servidor recusa (conflito) e o app junta as duas antes de mandar de novo — assim um aparelho não
   apaga os lançamentos que outro acabou de enviar. E todo registro que some numa gravação vai antes para
   adalex_privado_removidos.json (com data e quem gravou), para poder ser recuperado. */
const ARQ_PRIV_REMOVIDOS = 'adalex_privado_removidos.json';
function privVer_() { return props_().getProperty('PRIV_VER') || ''; }
function privGuardaRemovidos_(velhoTxt, novo, quem) {
  try {
    if (!velhoTxt) return 0;
    const velho = JSON.parse(velhoTxt) || {};
    const fora = [];
    Object.keys(velho).forEach(function (k) {
      const A = velho[k];
      if (!Array.isArray(A) || !A.length) return;
      const B = Array.isArray(novo[k]) ? novo[k] : [];
      const ids = {};
      B.forEach(function (x) { if (x && typeof x === 'object' && x.id != null) ids[String(x.id)] = 1; });
      const sum = A.filter(function (x) { return x && typeof x === 'object' && x.id != null && !ids[String(x.id)]; });
      if (sum.length) fora.push({ chave: k, itens: sum });
    });
    if (!fora.length) return 0;
    let L = []; try { L = JSON.parse(lerTxt_(ARQ_PRIV_REMOVIDOS) || '[]'); } catch (err) { L = []; }
    if (!Array.isArray(L)) L = [];
    L.push({ em: Date.now(), quem: String(quem || '').slice(0, 80), grupos: fora });
    let t = JSON.stringify(L);
    while (L.length > 1 && t.length > 3000000) { L.shift(); t = JSON.stringify(L); }
    gravarTxt_(ARQ_PRIV_REMOVIDOS, t);
    return fora.reduce(function (a, g) { return a + g.itens.length; }, 0);
  } catch (err) { return 0; }
}
function salvarPrivado(senha, txt, verBase) {
  const st = lerJson_(ARQ_DADOS);
  const quem = autorizado_(st, senha);
  if (!quem) return { ok: false, msg: '\u274c Senha incorreta ou sem permiss\u00e3o.' };
  if (!txt || String(txt).length > 3000000) return { ok: false, msg: 'Dados inv\u00e1lidos.' };
  let novo;
  try { novo = JSON.parse(txt); } catch (err) { return { ok: false, msg: 'Dados inv\u00e1lidos.' }; }
  if (!novo || typeof novo !== 'object' || Array.isArray(novo)) return { ok: false, msg: 'Dados inv\u00e1lidos.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const atual = privVer_();
    if (verBase != null && String(verBase) !== '' && atual && String(verBase) !== atual) return { ok: false, conflito: true, ver: atual };
    const velho = lerTxt_(ARQ_PRIVADO) || '';
    const removidos = privGuardaRemovidos_(velho, novo, quem.name || quem.nome || '');
    gravarTxt_(ARQ_PRIVADO, txt);
    lancBackup_(velho, novo, txt);
    lcApagados_(velho, novo);
    const ver = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    props_().setProperty('PRIV_VER', ver);
    return { ok: true, ver: ver, removidos: removidos };
  } finally { lock.releaseLock(); }
}
function lerPrivado(senha, verConhecida) {
  const st = lerJson_(ARQ_DADOS);
  if (!autorizado_(st, senha)) return { ok: false, msg: '\u274c Senha incorreta ou sem permiss\u00e3o.' };
  const ver = privVer_();
  /* v22.0: o app pergunta a cada poucos segundos; se nada mudou, não precisa baixar o arquivo inteiro */
  if (verConhecida && ver && String(verConhecida) === ver) return { ok: true, mesmo: true, ver: ver };
  return { ok: true, txt: privTxtBom_(), ver: ver };
}
/* ---- v26.0: um backup a cada lançamento (pasta BACKUP_LANCAMENTOS), só os 5 mais novos ----
   Só mexe nos arquivos lancamentos_*.json desta pasta; os excedentes vão para a lixeira do Drive. */
const PASTA_BKP_LANC = 'BACKUP_LANCAMENTOS';
const MAX_BKP_LANC = 5;
const RE_BKP_LANC = /^lancamentos_\d{4}-\d{2}-\d{2}_\d{6}_\d+\.json$/;
/* o que conta como lançamento; a marca do Sigloc sozinha não gasta um backup */
function lancAssina_(P) {
  return JSON.stringify(['contribs', 'expenses', 'campaigns'].map(function (k) { return (P && P[k]) || []; }),
    function (k, v) { return k === 'sg' || k === 'repOk' ? undefined : v; });
}
function lancTotal_(P) { return ['contribs', 'expenses'].reduce(function (n, k) { return n + ((P && Array.isArray(P[k])) ? P[k].length : 0); }, 0); }
function lancBackupsArq_() {
  const L = [], it = pastaUnica_(pasta_(), PASTA_BKP_LANC).getFiles();
  while (it.hasNext()) { const f = it.next(); if (!f.isTrashed() && RE_BKP_LANC.test(f.getName())) L.push(f); }
  return L.sort(function (a, b) { return a.getName() < b.getName() ? 1 : -1; }); /* mais novo primeiro */
}
function lancBackup_(velhoTxt, novo, txt) {
  try {
    let velho = {}; try { velho = JSON.parse(velhoTxt || '{}') || {}; } catch (err) { velho = {}; }
    if (lancAssina_(velho) === lancAssina_(novo)) return false;
    if (!lancTotal_(novo)) return false; /* um envio vazio nunca empurra para fora os backups bons */
    const d = new Date();
    pastaUnica_(pasta_(), PASTA_BKP_LANC).createFile('lancamentos_' + Utilities.formatDate(d, 'America/Sao_Paulo', 'yyyy-MM-dd_HHmmss') + '_' + d.getTime() + '.json', txt, 'application/json');
    lancBackupsArq_().slice(MAX_BKP_LANC).forEach(function (f) { f.setTrashed(true); });
    return true;
  } catch (err) { return false; } /* o backup nunca impede o lançamento de ser salvo */
}
/* arquivo principal; se sumiu ou está danificado, vale o backup mais novo que abrir */
function privTxtBom_() {
  const t = lerTxt_(ARQ_PRIVADO) || '';
  if (t) { try { JSON.parse(t); return t; } catch (err) {} }
  try {
    const L = lancBackupsArq_();
    for (let i = 0; i < L.length; i++) { const b = L[i].getBlob().getDataAsString('UTF-8'); try { if (JSON.parse(b)) return b; } catch (err) {} }
  } catch (err) {}
  return t;
}
function lancBackupsListar(senha) {
  if (!autorizado_(lerJson_(ARQ_DADOS), senha)) return { ok: false, senha: true, msg: '\u274c Senha incorreta ou sem permiss\u00e3o.' };
  return { ok: true, lista: lancBackupsArq_().slice(0, MAX_BKP_LANC).map(function (f) { return { id: f.getName(), em: +f.getName().split('_')[3].replace('.json', ''), tam: f.getSize() }; }) };
}
function lancBackupLer(senha, id) {
  if (!autorizado_(lerJson_(ARQ_DADOS), senha)) return { ok: false, senha: true, msg: '\u274c Senha incorreta ou sem permiss\u00e3o.' };
  const f = lancBackupsArq_().filter(function (x) { return x.getName() === String(id); })[0];
  return f ? { ok: true, txt: f.getBlob().getDataAsString('UTF-8') } : { ok: false, msg: 'Este backup j\u00e1 foi substitu\u00eddo por um mais novo.' };
}
/* v22.0: registros que saíram dos dados privados (guardados por salvarPrivado), para o gestor conferir e devolver */
function privRemovidosLer(senha) {
  const st = lerJson_(ARQ_DADOS);
  if (!autorizado_(st, senha)) return { ok: false, senha: true, msg: '\u274c Senha incorreta ou sem permiss\u00e3o.' };
  let L = []; try { L = JSON.parse(lerTxt_(ARQ_PRIV_REMOVIDOS) || '[]'); } catch (err) { L = []; }
  if (!Array.isArray(L)) L = [];
  return { ok: true, lista: L };
}


/* Membro consulta as proprias contribuicoes (dizimos e ofertas) com a senha pessoal ou o CPF.
   Devolve somente os lancamentos dele; nada mais dos dados privados sai do servidor. */
function minhasContribuicoes(userId, cred) {
  const st = lerJson_(ARQ_DADOS) || {};
  const us = st.users || [];
  const u = us.filter(function (x) { return x.id === userId; })[0];
  if (!u || !normalizePass_(cred)) return { ok: false, msg: '\u274c Dados de acesso incorretos.' };
  const h = passHash_(cred);
  const dig = String(cred).replace(/\D/g, '');
  const okPass = u.accessPassword && confere_(u.accessPassword, cred, h);
  const okCpf = dig.length >= 11 && u.cpf && (isHashed_(u.cpf) ? u.cpf === cpfHash_(dig) : String(u.cpf).replace(/\D/g, '') === dig);
  const okPin = /^\d{4}$/.test(String(cred)) && pinConfere_(u.id, String(cred));
  if (!okPass && !okPin) return { ok: false, msg: '\u274c Senha incorreta.' };
  let p = {};
  try { p = JSON.parse(lerTxt_(ARQ_PRIVADO) || '{}') || {}; } catch (err) { p = {}; }
  const tithers = (p.tithers || []).filter(function (t) { return t.userId === u.id; });
  const tids = tithers.map(function (t) { return t.id; });
  const list = (p.contribs || []).filter(function (c) { return c.userId === u.id || (c.titherId && tids.indexOf(c.titherId) >= 0); })
    .map(function (c) { return { date: c.date, value: c.value, type: c.type, pay: c.pay || '', num: c.num || '', envelope: c.envelope || '' }; });
  const t0 = tithers[0] || {};
  return { ok: true, list: list, envelope: t0.envelope || '', since: t0.since || '' };
}

/* ===================== SENHA PESSOAL DE 4 DIGITOS =====================
   Fica num arquivo separado que so o servidor le (nunca vai para os dados publicos).
   Tentativas erradas sao limitadas para impedir adivinhacao. */
function estadoAtual_() {
  let st = lerJson_(ARQ_DADOS);
  if (st) return st;
  try { const ix = lerIndex_(); const m = ix.html && ix.html.match(/\/\*__CUSTOM_STATE_START__\*\/var EMBEDDED_STATE=([\s\S]*?);\/\*__CUSTOM_STATE_END__\*\//); if (m && m[1].trim() !== 'null') return JSON.parse(m[1]); } catch (err) {}
  return {};
}
function pinsLer_() { try { return JSON.parse(lerTxt_(ARQ_PINS) || '{}') || {}; } catch (err) { return {}; } }
function pinHash_(uid, pin) { return secretHash_('pin:' + uid + ':' + String(pin || '').replace(/\D/g, '')); }
function pinValido_(pin) { return /^\d{4}$/.test(String(pin || '')); }
function pinUsuario_(uid) { return ((estadoAtual_().users) || []).filter(function (x) { return x.id === uid; })[0] || null; }
/* confere CPF ou codigo de membro da pessoa */
function pinIdent_(u, cred) {
  const dig = String(cred || '').replace(/\D/g, '');
  if (!u || !dig) return false;
  if (dig.length >= 11 && u.cpf) return isHashed_(u.cpf) ? u.cpf === cpfHash_(dig) : String(u.cpf).replace(/\D/g, '') === dig;
  const c = String(u.memberCode || '').replace(/\D/g, '');
  return !!c && parseInt(c, 10) === parseInt(dig, 10);
}
function pinTentativas_(uid) { return Number(CacheService.getScriptCache().get('pinf_' + uid) || 0); }
function pinErro_(uid) { const c = CacheService.getScriptCache(); c.put('pinf_' + uid, String(pinTentativas_(uid) + 1), 900); }
function pinConfere_(uid, pin) {
  if (!pinValido_(pin)) return false;
  if (pinTentativas_(uid) >= 5) return false;
  const p = pinsLer_()[uid];
  const ok = !!(p && p.h === pinHash_(uid, pin));
  if (ok) CacheService.getScriptCache().remove('pinf_' + uid); else pinErro_(uid);
  return ok;
}
function pinGravar_(uid, pin) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { const p = pinsLer_(); if (pin === null) delete p[uid]; else p[uid] = { h: pinHash_(uid, pin), at: Date.now() }; gravarTxt_(ARQ_PINS, JSON.stringify(p)); } finally { lock.releaseLock(); }
}
function pinStatus(uid) {
  if (!uid) return { ok: false };
  let ebd = false;
  try { const p = JSON.parse(lerTxt_(ARQ_PRIVADO) || '{}') || {}; ebd = (p.ebdEnroll || []).some(function (e) { return e.userId === uid && e.status !== 'Inativo' && e.status !== 'Transferido'; }); } catch (err) {}
  return { ok: true, has: !!pinsLer_()[uid], ebd: ebd };
}
function pinCriar(uid, cred, pin) {
  if (!pinValido_(pin)) return { ok: false, msg: 'A senha precisa ter 4 números.' };
  const u = pinUsuario_(uid);
  if (!u) return { ok: false, msg: 'Cadastro não encontrado.' };
  if (!pinIdent_(u, cred)) return { ok: false, msg: 'Confirme com o seu CPF ou código de membro.' };
  if (pinsLer_()[uid]) return { ok: false, existe: true, msg: 'Você já tem uma senha pessoal. Use “Trocar senha” ou peça à secretaria para redefinir.' };
  pinGravar_(uid, pin);
  return { ok: true };
}
function pinConferir(uid, pin) {
  if (pinTentativas_(uid) >= 5) return { ok: false, bloqueado: true, msg: 'Muitas tentativas erradas. Aguarde 15 minutos ou procure a secretaria.' };
  if (!pinsLer_()[uid]) return { ok: false, semSenha: true, msg: 'Você ainda não criou a sua senha pessoal.' };
  const ok = pinConfere_(uid, pin);
  return ok ? { ok: true } : { ok: false, msg: '❌ Senha pessoal incorreta. Restam ' + Math.max(0, 5 - pinTentativas_(uid)) + ' tentativa(s).' };
}
function pinTrocar(uid, atual, nova) {
  if (!pinValido_(nova)) return { ok: false, msg: 'A nova senha precisa ter 4 números.' };
  const r = pinConferir(uid, atual);
  if (!r.ok) return r;
  pinGravar_(uid, nova);
  return { ok: true };
}
function pinRedefinir(senha, uid) {
  if (!autorizado_(lerJson_(ARQ_DADOS), senha)) return { ok: false, msg: '❌ Sem permissão.' };
  pinGravar_(uid, null);
  CacheService.getScriptCache().remove('pinf_' + uid);
  return { ok: true };
}

/* Carteira de membro: devolve so os dados da propria pessoa necessarios para desenhar a carteira
   (modelo da carteira, ficha, nascimento, dizimista, matricula na EBD), conferindo a senha pessoal. */
function minhaCarteira(userId, cred) {
  const u = pinUsuario_(userId);
  if (!u || !normalizePass_(cred)) return { ok: false, msg: '❌ Dados de acesso incorretos.' };
  const okPass = u.accessPassword && confere_(u.accessPassword, cred, passHash_(cred));
  const okPin = pinValido_(cred) && pinConfere_(u.id, String(cred));
  if (!okPass && !okPin) return { ok: false, msg: '❌ Senha pessoal incorreta.' };
  let p = {};
  try { p = JSON.parse(lerTxt_(ARQ_PRIVADO) || '{}') || {}; } catch (err) { p = {}; }
  const ficha = (p.fichas || {})[u.id] || null;
  const enr = (p.ebdEnroll || []).filter(function (e) { return e.userId === u.id; });
  const birth = (p.memberBirth || {})[u.id] || ((enr.filter(function (e) { return e.birth; })[0] || {}).birth) || '';
  const tither = (p.tithers || []).some(function (t) { return t.userId === u.id && t.status !== 'Inativo'; });
  return { ok: true, cfg: p.memberCard || {}, ficha: ficha, birth: birth, tither: tither, ebd: enr, ebdLogo: (p.ebdCard || {}).logo || '' };
}

/* ===== v19.0 — Aniversariantes do dia (Edson) =====
   aniversariantesHoje(cred): só para quem já se identificou (mesma chave do aparelho dos dados completos).
   Devolve apenas id e nome de quem faz aniversário HOJE (horário de Brasília). Não devolve ano nem idade.
   Uma vez por dia, a partir das 8 h, o aniversariante que ativou as notificações do WhatsAdalex
   recebe no celular o aviso "Feliz aniversário" (sem texto no envio, como as mensagens do chat). */
function anivNascimentos_() {
  let p = {};
  try { p = JSON.parse(lerTxt_(ARQ_PRIVADO) || '{}') || {}; } catch (err) { p = {}; }
  const B = {}, mb = p.memberBirth || {};
  Object.keys(mb).forEach(function (k) { if (mb[k]) B[k] = String(mb[k]); });
  (p.ebdEnroll || []).forEach(function (e) { if (e && e.userId && e.birth && !B[e.userId]) B[e.userId] = String(e.birth); });
  return B;
}
/* v20.0 (Edson): na página da EBD só aparecem os aniversariantes matriculados como alunos (matrícula ativa) */
function anivAlunosEbd_() {
  let p = {};
  try { p = JSON.parse(lerTxt_(ARQ_PRIVADO) || '{}') || {}; } catch (err) { p = {}; }
  const st1 = String(((p.ebdForm || {}).statuses) || 'Ativo').split(';')[0].trim() || 'Ativo', E = {};
  (p.ebdEnroll || []).forEach(function (e) { if (e && e.userId && (!e.status || e.status === 'Ativo' || e.status === st1)) E[e.userId] = 1; });
  return E;
}
function anivHoje_(st) {
  const hoje = hojeSP_(), c = CacheService.getScriptCache(), ck = 'aniv2_' + hoje;
  try { const v = c.get(ck); if (v) return JSON.parse(v); } catch (err) {}
  const md = hoje.slice(5), ano = +hoje.slice(0, 4);
  const bis = (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
  const B = anivNascimentos_(), out = [], E = anivAlunosEbd_();
  (st.users || []).forEach(function (u) {
    if (!u || !u.id || u.active === false) return;
    const m = String(B[u.id] || '').match(/^\d{4}-(\d{2})-(\d{2})/);
    if (!m) return;
    const d = m[1] + '-' + m[2];
    if (d === md || (!bis && md === '02-28' && d === '02-29')) out.push({ id: u.id, nome: String(u.name || ''), ebd: !!E[u.id] });
  });
  out.sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
  try { c.put(ck, JSON.stringify(out), 3600); } catch (err) {}
  return out;
}
function aniversariantesHoje(cred) {
  const st = lerJson_(ARQ_DADOS) || {};
  const q = credDados_(st, cred);
  if (!q) { Utilities.sleep(800); return { ok: false, senha: true, msg: '❌ Acesso não reconhecido.' }; }
  return { ok: true, hoje: hojeSP_(), lista: anivHoje_(st) };
}
function anivPush_() {
  const hoje = hojeSP_(), p = props_();
  if (p.getProperty('ULT_ANIV_PUSH') === hoje) return 'já feito hoje';
  if (+Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'H') < 8) return 'cedo';
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(2000)) return 'ocupado';
  try {
    if (p.getProperty('ULT_ANIV_PUSH') === hoje) return 'já feito hoje';
    p.setProperty('ULT_ANIV_PUSH', hoje); /* marca antes: um aviso por dia, mesmo se der erro */
    const st = lerJson_(ARQ_DADOS) || {}, L = anivHoje_(st), P = pushLer_();
    const quer = L.filter(function (x) { return (P[x.id] || []).length; });
    if (!quer.length) return 'ninguém com notificações';
    const c = CacheService.getScriptCache(), V = vapid_(), reqs = [];
    quer.forEach(function (x) {
      let I = []; try { I = JSON.parse(c.get('psh_' + x.id) || '[]'); } catch (err) {}
      I.push({ g: '', gn: '', n: x.nome, t: '🎂', at: Date.now(), aniv: 1 }); while (I.length > 15) I.shift();
      try { c.put('psh_' + x.id, JSON.stringify(I), 21600); } catch (err) {}
      (P[x.id] || []).forEach(function (s) {
        const aud = pushOrigem_(s.e); if (!aud || !pushPermitido_(s.e)) return;
        let jwt; try { jwt = pushJwt_(aud); } catch (err) { return; }
        reqs.push({ url: s.e, method: 'post', payload: '', contentType: 'application/octet-stream', muteHttpExceptions: true,
          headers: { TTL: '43200', Urgency: 'normal', Authorization: 'vapid t=' + jwt + ', k=' + V.pub } });
      });
    });
    if (reqs.length) { try { UrlFetchApp.fetchAll(reqs); } catch (err) {} }
    return quer.length + ' aniversariante(s) avisado(s)';
  } finally { lock.releaseLock(); }
}
/* > Execute pelo editor para conferir: mostra no registro quem faz aniversário hoje. */
function testarAniversariantes() { Logger.log(JSON.stringify(anivHoje_(lerJson_(ARQ_DADOS) || {}))); }

/* Boletim da EBD do proprio aluno: so as chamadas da classe dele, com a presenca e as justificativas DELE. */
function meuBoletim(userId, cred) {
  const u = pinUsuario_(userId);
  if (!u || !normalizePass_(cred)) return { ok: false, msg: '❌ Dados de acesso incorretos.' };
  const okPass = u.accessPassword && confere_(u.accessPassword, cred, passHash_(cred));
  const okPin = pinValido_(cred) && pinConfere_(u.id, String(cred));
  if (!okPass && !okPin) return { ok: false, msg: '❌ Senha pessoal incorreta.' };
  let p = {};
  try { p = JSON.parse(lerTxt_(ARQ_PRIVADO) || '{}') || {}; } catch (err) { p = {}; }
  const enr = (p.ebdEnroll || []).filter(function (e) { return e.userId === u.id; });
  if (!enr.length) return { ok: false, semMatricula: true, msg: 'Você não está matriculado(a) na EBD.' };
  const ids = enr.map(function (e) { return e.id; });
  const cls = enr.map(function (e) { return e.classId; });
  const calls = (p.ebdCalls || []).filter(function (c) {
    if (cls.indexOf(c.classId) >= 0) return true;
    return (c.present || []).some(function (x) { return ids.indexOf(x) >= 0; }) || Object.keys(c.justif || {}).some(function (x) { return ids.indexOf(x) >= 0; });
  }).map(function (c) {
    const j = {};
    Object.keys(c.justif || {}).forEach(function (k) { if (ids.indexOf(k) >= 0) j[k] = c.justif[k]; });
    return { id: c.id, classId: c.classId, date: c.date, lesson: c.lesson || '', title: c.title || '', teacher: c.teacher || '', teacherPresent: c.teacherPresent || '', substitute: c.substitute || '',
      enrolled: c.enrolled || 0, present: (c.present || []).filter(function (x) { return ids.indexOf(x) >= 0; }), justif: j };
  });
  const classes = (p.ebdClasses || []).filter(function (c) { return cls.indexOf(c.id) >= 0 || calls.some(function (x) { return x.classId === c.id; }); })
    .map(function (c) { return { id: c.id, name: c.name, teachers: c.teachers || (c.teacher ? [c.teacher] : []), teacher: c.teacher || '' }; });
  return { ok: true, enroll: enr, calls: calls, classes: classes, form: p.ebdForm || null, justifs: p.ebdJustifs || null, card: { superintendent: ((p.ebdCard || {}).superintendent) || '' } };
}

/* ===================== REVISTAS DA EBD (PDF no Drive) =====================
   Lista os PDFs de uma pasta (padrao: REVISTAS_EBD dentro da pasta de dados) e entrega o PDF escolhido
   para o app ler o nome da revista e as licoes. So para quem tem senha de gestor/equipe. */
function revPasta_(ref) {
  ref = String(ref || '').trim();
  const m = ref.match(/folders\/([\w-]{10,})/) || ref.match(/[?&]id=([\w-]{10,})/) || (/^[\w-]{20,}$/.test(ref) ? [0, ref] : null);
  if (m) return DriveApp.getFolderById(m[1]);
  return pastaUnica_(pasta_(), 'REVISTAS_EBD');
}
function revistasListar(senha, ref) {
  const quem = ebdAut_(lerJson_(ARQ_DADOS), senha);
  if (!quem) return { ok: false, msg: '❌ Sem permissão.' };
  if (quem === 'ebd') ref = '';
  let pasta;
  try { pasta = revPasta_(ref); } catch (err) { return { ok: false, msg: 'Não consegui abrir a pasta. Confira o link e se ela está no mesmo Google Drive do app.' }; }
  const out = [];
  function varre(f, cam, nivel) {
    const fs = f.getFilesByType(MimeType.PDF);
    while (fs.hasNext()) { const a = fs.next(); if (!a.isTrashed()) out.push({ id: a.getId(), name: a.getName(), path: cam, size: a.getSize(), updated: a.getLastUpdated().toISOString() }); }
    if (nivel < 2) { const sub = f.getFolders(); while (sub.hasNext()) { const s = sub.next(); varre(s, (cam ? cam + ' / ' : '') + s.getName(), nivel + 1); } }
  }
  varre(pasta, '', 0);
  out.sort(function (a, b) { return a.updated < b.updated ? 1 : -1; });
  return { ok: true, folder: { id: pasta.getId(), name: pasta.getName(), url: pasta.getUrl() }, files: out };
}
function revistaBaixar(senha, fileId) {
  if (!ebdAut_(lerJson_(ARQ_DADOS), senha)) return { ok: false, msg: '❌ Sem permissão.' };
  let f;
  try { f = DriveApp.getFileById(fileId); } catch (err) { return { ok: false, msg: 'Arquivo não encontrado.' }; }
  if (ebdAut_(lerJson_(ARQ_DADOS), senha) === 'ebd' && !ebdNaPasta_(f)) return { ok: false, msg: '❌ Este arquivo não está nas pastas da EBD.' };
  if (f.getSize() > 30 * 1024 * 1024) return { ok: false, msg: 'PDF muito grande (mais de 30 MB). Envie pelo aparelho.' };
  return { ok: true, name: f.getName(), b64: Utilities.base64Encode(f.getBlob().getBytes()) };
}

/* ===================== PASTAS SEM DUPLICAR =====================
   Se houver mais de uma pasta com o mesmo nome no mesmo lugar, fica so a que o app usa
   (a guardada, a indicada pelo app ou a que tem mais conteudo). O conteudo das outras e
   movido para ela e as duplicadas vao para a lixeira do Drive (recuperaveis por 30 dias). */
var PU_REMOVIDAS = 0;
function pastaUnica_(pai, nome, keepId) {
  const chave = 'PU_' + pai.getId() + '_' + nome, p = props_(), L = [], it = pai.getFoldersByName(nome);
  while (it.hasNext()) { const f = it.next(); if (!f.isTrashed()) L.push(f); }
  if (!L.length) { const n = pai.createFolder(nome); p.setProperty(chave, n.getId()); return n; }
  let keep = null;
  const guard = p.getProperty(chave);
  [keepId, guard].forEach(function (id) { if (!keep && id) keep = L.filter(function (f) { return f.getId() === id; })[0] || null; });
  if (!keep) {
    let best = -1;
    L.forEach(function (f) { let n = 0; const a = f.getFiles(); while (a.hasNext() && n < 500) { a.next(); n++; } const b = f.getFolders(); while (b.hasNext() && n < 500) { b.next(); n++; } if (n > best) { best = n; keep = f; } });
  }
  L.forEach(function (f) {
    if (f.getId() === keep.getId()) return;
    try {
      const a = f.getFiles(); while (a.hasNext()) a.next().moveTo(keep);
      const b = f.getFolders(); while (b.hasNext()) b.next().moveTo(keep);
      f.setTrashed(true); PU_REMOVIDAS++;
    } catch (err) {}
  });
  if (L.length > 1) { const nomes = {}, sub = keep.getFolders(); while (sub.hasNext()) { const s = sub.next(); if (nomes[s.getName()]) pastaUnica_(keep, s.getName()); nomes[s.getName()] = 1; } }
  p.setProperty(chave, keep.getId());
  return keep;
}

/* ===================== DECLARACAO DE FE e BIBLIOTECA DIGITAL =====================
   ADALEX_DIGITAL_DADOS / DECLARACAO_DE_FE (vale o PDF mais recente)
   ADALEX_DIGITAL_DADOS / BIBLIOTECA_DIGITAL_AD_ALEXANDRA / <categoria> / *.pdf
   Os PDFs ficam com acesso "qualquer pessoa com o link pode ver" para os membros abrirem no app. */
function bibCompart_(f) { try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (err) {} }
function bibInfo_(f, cat) { return { id: f.getId(), name: f.getName().replace(/\.pdf$/i, ''), cat: cat || '', updated: f.getLastUpdated().toISOString(), size: f.getSize() }; }
function biblioteca(senha) {
  if (!autorizado_(lerJson_(ARQ_DADOS), senha)) return { ok: false, msg: 'Sem permissao.' };
  PU_REMOVIDAS = 0;
  const base = pasta_(), dp = pastaUnica_(base, 'DECLARACAO_DE_FE'), bp = pastaUnica_(base, 'BIBLIOTECA_DIGITAL_AD_ALEXANDRA');
  let decl = null; const a = dp.getFilesByType(MimeType.PDF);
  while (a.hasNext()) { const f = a.next(); if (f.isTrashed()) continue; if (!decl || f.getLastUpdated() > decl.getLastUpdated()) decl = f; }
  if (decl) bibCompart_(decl);
  const itens = [];
  function varre(f, cat) { const fs = f.getFilesByType(MimeType.PDF); while (fs.hasNext()) { const x = fs.next(); if (x.isTrashed()) continue; bibCompart_(x); itens.push(bibInfo_(x, cat)); } }
  varre(bp, 'Geral');
  const sub = bp.getFolders(); while (sub.hasNext()) { const s = sub.next(); if (!s.isTrashed()) varre(s, s.getName()); }
  itens.sort(function (x, y) { return (x.cat + x.name).localeCompare(y.cat + y.name); });
  return { ok: true, decl: decl ? bibInfo_(decl, '') : null, items: itens, folders: { decl: dp.getUrl(), lib: bp.getUrl() }, removidas: PU_REMOVIDAS };
}
function bibliotecaEnviar(senha, destino, categoria, nome, b64) {
  if (!autorizado_(lerJson_(ARQ_DADOS), senha)) return { ok: false, msg: 'Sem permissao.' };
  if (!b64) return { ok: false, msg: 'Arquivo vazio.' };
  const base = pasta_();
  let pasta = destino === 'decl' ? pastaUnica_(base, 'DECLARACAO_DE_FE') : pastaUnica_(base, 'BIBLIOTECA_DIGITAL_AD_ALEXANDRA');
  categoria = String(categoria || '').replace(/[\\\/:*?"<>|]+/g, '-').trim().slice(0, 60);
  if (destino !== 'decl' && categoria && categoria !== 'Geral') pasta = pastaUnica_(pasta, categoria);
  nome = String(nome || 'documento.pdf'); if (!/\.pdf$/i.test(nome)) nome += '.pdf';
  const f = pasta.createFile(Utilities.newBlob(Utilities.base64Decode(b64), MimeType.PDF, nome));
  bibCompart_(f);
  return { ok: true, item: bibInfo_(f, destino === 'decl' ? '' : (categoria || 'Geral')) };
}

/* ===================== EBD: pasta por classe e PDF das licoes =====================
   ADALEX_DIGITAL_DADOS / EBD / <classe> / <trimestre> / licao.pdf */
function ebdBase_(keep) { return pastaUnica_(pasta_(), 'EBD', keep); }
function ebdSub_(pai, nome, keep) { nome = String(nome || 'Sem nome').replace(/[\\\/:*?"<>|]+/g, '-').trim().slice(0, 80) || 'Sem nome'; return pastaUnica_(pai, nome, keep); }
function ebdPastas(senha, classes, baseKeep) {
  if (!ebdAut_(lerJson_(ARQ_DADOS), senha)) return { ok: false, msg: '❌ Sem permissão.' };
  PU_REMOVIDAS = 0;
  const base = ebdBase_(baseKeep), out = {};
  (classes || []).forEach(function (c) { if (!c || !c.name) return; const f = ebdSub_(base, c.name, c.folderId); out[c.id] = { id: f.getId(), url: f.getUrl() }; });
  try { pastaUnica_(pasta_(), 'REVISTAS_EBD'); } catch (err) {}
  return { ok: true, base: { id: base.getId(), url: base.getUrl() }, classes: out, removidas: PU_REMOVIDAS };
}
function ebdLicaoSalvar(senha, classe, trimestre, nome, b64) {
  if (!ebdAut_(lerJson_(ARQ_DADOS), senha)) return { ok: false, msg: '❌ Sem permissão.' };
  if (!b64) return { ok: false, msg: 'Arquivo vazio.' };
  const cf = ebdSub_(ebdBase_(), classe), tf = ebdSub_(cf, trimestre);
  nome = String(nome || 'licao.pdf'); if (!/\.pdf$/i.test(nome)) nome += '.pdf';
  const blob = Utilities.newBlob(Utilities.base64Decode(b64), MimeType.PDF, nome);
  const f = tf.createFile(blob);
  ebdRestrito_(f);
  return { ok: true, id: f.getId(), url: f.getUrl(), name: f.getName(), folder: { id: cf.getId(), url: cf.getUrl() } };
}

/* ===================== v10.0 — REVISTAS DA EBD: so com a senha da EBD ou do gestor =====================
   ADALEX_DIGITAL_DADOS / EBD / <classe> / <trimestre> / *.pdf  e  ADALEX_DIGITAL_DADOS / REVISTAS_EBD / ... / *.pdf
   Os PDFs ficam RESTRITOS (sem link publico). O app abre pelo servidor, depois de conferir a senha. */
function ebdAut_(st, senha) {
  if (autorizado_(st, senha)) return 'gestor';
  const a = areaDe_(st, senha);
  if (a && (a.role === 'ebd' || (a.paginas || []).indexOf('ebd') >= 0)) return 'ebd';
  return '';
}
function ebdRestrito_(f) { try { if (f.getSharingAccess() !== DriveApp.Access.PRIVATE) f.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE); } catch (err) {} }
function ebdNaPasta_(f) {
  const ok = {};
  try { ok[ebdBase_().getId()] = 1; } catch (err) {}
  try { ok[pastaUnica_(pasta_(), 'REVISTAS_EBD').getId()] = 1; } catch (err) {}
  let nivel = [f], n = 0;
  while (nivel.length && n < 4) {
    const prox = [];
    for (let i = 0; i < nivel.length; i++) { const ps = nivel[i].getParents(); while (ps.hasNext()) { const p = ps.next(); if (ok[p.getId()]) return true; prox.push(p); } }
    nivel = prox; n++;
  }
  return false;
}
function ebdRevistas(senha) {
  if (!ebdAut_(lerJson_(ARQ_DADOS), senha)) return { ok: false, senha: true, msg: '❌ Somente a senha da EBD ou do gestor abre as revistas.' };
  const out = [];
  function varre(f, classe, tri, nivel, origem) {
    const fs = f.getFilesByType(MimeType.PDF);
    while (fs.hasNext()) { const a = fs.next(); if (a.isTrashed()) continue; ebdRestrito_(a); out.push({ id: a.getId(), name: a.getName().replace(/\.pdf$/i, ''), classe: classe, tri: tri, origem: origem, size: a.getSize(), updated: a.getLastUpdated().toISOString() }); }
    if (nivel < 2) { const sub = f.getFolders(); while (sub.hasNext()) { const s = sub.next(); if (s.isTrashed()) continue; if (nivel === 0) varre(s, s.getName(), '', 1, origem); else varre(s, classe, s.getName(), 2, origem); } }
  }
  const base = ebdBase_(), rv = pastaUnica_(pasta_(), 'REVISTAS_EBD');
  varre(base, '', '', 0, 'EBD');
  varre(rv, '', '', 0, 'REVISTAS_EBD');
  out.sort(function (x, y) { return (y.updated || '').localeCompare(x.updated || ''); });
  return { ok: true, items: out, folders: { ebd: base.getUrl(), revistas: rv.getUrl() } };
}

/* ===================== MANTENEDORES DO APP =====================
   O membro escolhe ajudar (12x de R$ 30 ou R$ 300 unico), informa quando pagou e o administrador confirma.
   Confere a senha pessoal (4 digitos) ou a senha pessoal de acesso do membro. */
function mantLer_() { try { return JSON.parse(lerTxt_(ARQ_MANT) || '{}') || {}; } catch (err) { return {}; } }
function mantGravar_(m) { gravarTxt_(ARQ_MANT, JSON.stringify(m)); }
function mantCred_(uid, cred) {
  const u = pinUsuario_(uid); if (!u) return null;
  const okPass = u.accessPassword && normalizePass_(cred) && confere_(u.accessPassword, cred, passHash_(cred));
  const okPin = pinValido_(cred) && pinConfere_(u.id, String(cred));
  return (okPass || okPin) ? u : null;
}
function mantStatus(uid) { const s = (mantLer_().subs || {})[uid]; return { ok: true, sub: s || null }; }
function mantAssinar(uid, cred, plano, dia) {
  const u = mantCred_(uid, cred); if (!u) return { ok: false, msg: '❌ Senha pessoal incorreta.' };
  if (['12x', 'unico'].indexOf(plano) < 0) return { ok: false, msg: 'Plano inválido.' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const m = mantLer_(); m.subs = m.subs || {};
    const hoje = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    m.subs[uid] = { name: u.name, plan: plano, day: Math.max(1, Math.min(28, parseInt(dia, 10) || 10)), start: hoje.slice(0, 7), since: hoje, status: 'ativo', pays: {}, log: [{ at: hoje, ev: 'assinou ' + plano }] };
    mantGravar_(m); return { ok: true, sub: m.subs[uid] };
  } finally { lock.releaseLock(); }
}
function mantPago(uid, cred, parcela) {
  const u = mantCred_(uid, cred); if (!u) return { ok: false, msg: '❌ Senha pessoal incorreta.' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const m = mantLer_(), s = (m.subs || {})[uid]; if (!s) return { ok: false, msg: 'Contribuição não encontrada.' };
    s.pays = s.pays || {}; s.pays[parcela] = { status: 'pendente', at: new Date().toISOString() };
    (s.log = s.log || []).push({ at: new Date().toISOString(), ev: 'informou pagamento ' + parcela });
    mantGravar_(m); return { ok: true, sub: s };
  } finally { lock.releaseLock(); }
}
function mantDecidir(uid, cred, acao) {
  const u = mantCred_(uid, cred); if (!u) return { ok: false, msg: '❌ Senha pessoal incorreta.' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const m = mantLer_(), s = (m.subs || {})[uid]; if (!s) return { ok: false };
    if (acao === 'parar') s.status = 'parado';
    (s.log = s.log || []).push({ at: new Date().toISOString(), ev: acao === 'parar' ? 'decidiu parar de contribuir' : 'vai pagar depois' });
    if (acao === 'depois') Object.keys(s.pays || {}).forEach(function (k) { if (s.pays[k].status === 'recusado') s.pays[k].status = 'aberto'; });
    mantGravar_(m); return { ok: true, sub: s };
  } finally { lock.releaseLock(); }
}
function mantPendentes(senha) {
  if (!autorizado_(lerJson_(ARQ_DADOS), senha)) return { ok: false, msg: '❌ Sem permissão.' };
  const m = mantLer_(), out = [];
  Object.keys(m.subs || {}).forEach(function (uid) { const s = m.subs[uid]; Object.keys(s.pays || {}).forEach(function (k) { if (s.pays[k].status === 'pendente') out.push({ uid: uid, name: s.name, plan: s.plan, parcela: k, at: s.pays[k].at }); }); });
  return { ok: true, list: out, subs: m.subs || {} };
}
function mantConfirmar(senha, uid, parcela, ok) {
  if (!autorizado_(lerJson_(ARQ_DADOS), senha)) return { ok: false, msg: '❌ Sem permissão.' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const m = mantLer_(), s = (m.subs || {})[uid]; if (!s || !s.pays || !s.pays[parcela]) return { ok: false, msg: 'Não encontrado.' };
    s.pays[parcela].status = ok ? 'confirmado' : 'recusado'; s.pays[parcela].checked = new Date().toISOString();
    (s.log = s.log || []).push({ at: new Date().toISOString(), ev: (ok ? 'confirmado ' : 'nao confirmado ') + parcela });
    mantGravar_(m); return { ok: true };
  } finally { lock.releaseLock(); }
}

/* ===================== v8.0 — PUBLICAR UMA SECAO (editores com permissao da ferramenta) =====================
   Quem recebeu "pode editar" numa ferramenta (Calendario de cultos, Escala de obreiros, Escala da EBD, Avisos)
   publica so a parte dessa ferramenta, na hora, mesmo sem ser gestor. A permissao e conferida aqui no servidor. */
const SECOES_ = { cultcal: ['church', 'cultCal'], escala: ['church', 'escala'], ebdescala: ['church', 'ebdEscala'], avisos: ['', 'notices'] };
function normNome_(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim(); }
function mesmaPessoa_(nome, cod, u) {
  if (!u) return false;
  const uc = String(u.memberCode || '').replace(/\D/g, ''), c = String(cod || '').replace(/\D/g, '');
  if (c && uc && parseInt(c, 10) === parseInt(uc, 10)) return true;
  const a = normNome_(nome), b = normNome_(u.name);
  return !!a && a === b;
}
function grupoInclui_(st, g, u) {
  if (!g || !u) return false;
  if (g.all && u.role !== 'visitante') return true;
  if ((g.roles || []).indexOf(u.role) >= 0) return true;
  if (u.id && (g.users || []).indexOf(u.id) >= 0) return true;
  return (g.teams || []).some(function (id) {
    if (id === 'dir') return (st.directorate || []).some(function (e) { return e && mesmaPessoa_(e.name, e.memberCodeRef, u); });
    const d = (st.departments || []).filter(function (x) { return x.id === id; })[0];
    if (!d) return false;
    if (d.leader && mesmaPessoa_(d.leader, '', u)) return true;
    return (d.team || []).some(function (t) { return t && mesmaPessoa_(t.name, t.memberCodeRef, u); });
  });
}
/* cred: { senha } (senha pessoal, master, de departamento ou de conta) ou { uid, pin } (senha pessoal de 4 numeros) */
function quemEdita_(st, cred) {
  cred = cred || {};
  const us = st.users || [], c = st.church || {};
  if (cred.uid && cred.pin) {
    if (!pinConfere_(String(cred.uid), String(cred.pin))) return null;
    return us.filter(function (u) { return u.id === cred.uid; })[0] || null;
  }
  const senha = cred.senha;
  if (!normalizePass_(senha)) return null;
  const h = passHash_(senha);
  if (confere_(c.masterAdminPin, senha, h)) return { id: 'u1', role: 'admin_geral', name: 'Administrador Master', master: true };
  for (let i = 0; i < us.length; i++) if (us[i].accessPassword && confere_(us[i].accessPassword, senha, h)) return us[i];
  const dp = c.deptPins || {};
  const ks = Object.keys(dp);
  for (let j = 0; j < ks.length; j++) if (dp[ks[j]] && confere_(dp[ks[j]], senha, h)) return { role: ks[j], name: 'Departamento ' + ks[j] };
  const ac = c.accounts || [];
  for (let k = 0; k < ac.length; k++) { const a = ac[k] || {}; if (a.active !== false && a.pass && confere_(a.pass, senha, h)) return { role: a.role || 'membro', name: 'Conta ' + (a.name || a.id) }; }
  const tu = tokenUsuario_(st, senha);
  if (tu) return tu;
  return null;
}
function podeEditarSecao_(st, u, tool) {
  if (!u) return false;
  if (u.master || podePublicar_(st, u)) return true;
  const P = ((st.church || {}).toolPerms || {})[tool];
  return !!(P && grupoInclui_(st, P.edit, u));
}
function publicarSecao(cred, tool, txt, publicadoBase) {
  const sec = SECOES_[tool];
  if (!sec) return { ok: false, msg: 'Ferramenta desconhecida.' };
  if (!txt || String(txt).length > 3000000) return { ok: false, msg: 'Dados inválidos.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const atual = lerJson_(ARQ_DADOS);
    if (!atual || !atual.church) return { ok: false, msg: 'Ainda não há dados publicados. O gestor precisa publicar primeiro.' };
    const u = quemEdita_(atual, cred);
    if (!u) return { ok: false, senha: true, msg: '❌ Senha incorreta.' };
    if (!podeEditarSecao_(atual, u, tool)) return { ok: false, permissao: true, msg: '❌ Você não tem permissão para editar esta ferramenta.' };
    if (String(atual.publishedAt || '') !== String(publicadoBase || '')) return { ok: false, conflito: true, publishedAt: atual.publishedAt };
    const val = JSON.parse(txt);
    if (sec[0] === 'church') atual.church[sec[1]] = val; else atual[sec[1]] = val;
    atual.publishedAt = Date.now();
    atual.lastEditAt = atual.publishedAt;
    const t = JSON.stringify(atual);
    gravarTxt_(ARQ_DADOS, t);
    backupDiario_(t);
    CacheService.getScriptCache().remove('meta');
    return { ok: true, publishedAt: atual.publishedAt, autor: u.name || '' };
  } finally { lock.releaseLock(); }
}

/* ===================== v8.1 — SENHAS DE ACESSO DAS PAGINAS (Secretaria, Tesouraria, EBD, Departamentos...) =====================
   Quem entra com a senha de uma pagina publica na hora tudo o que essa pagina edita.
   O servidor so aceita as partes daquela pagina; o resto dos dados fica como esta.
   Senhas pessoais nao entram aqui (continuam como antes). */
const AREA_ESC_ = {
  secretaria: { pub: ['users', 'notices', 'docTemplates', 'church.cultCal', 'church.escala', 'church.library'],
                priv: ['fichas', 'fichaOpts', 'memberBirth', 'memberCard', 'letters', 'letterCfg', 'letterPhotos', 'letterSeq', 'meetings', 'siglocCodesV', 'contracts', 'contractDefaults', 'contractSeq'] },
  tesouraria: { pub: [],
                priv: ['tithers', 'contribs', 'contribSeq', 'contribTypes', 'expenses', 'expenseCats', 'finCats', 'cashOpening', 'payables', 'payablePays', 'campaigns', 'campSeq', 'receiptW', 'receiptMsg', 'gcPct',
                       /* v23.0: também sincronizam pela senha da Tesouraria (antes ficavam só no aparelho) */
                       'envDeliv', 'envTpls', 'envReserved', 'envMax', 'expenseSeq', 'reciboSeq', 'gcClosed', 'gcAutoOff', 'arqFin', 'sgDesde'] },
  ebd:        { pub: ['church.ebdEscala'],
                priv: ['ebdClasses', 'ebdEnroll', 'ebdCalls', 'ebdCard', 'ebdCert', 'ebdForm', 'ebdJustifs', 'ebdLessonPdfs', 'ebdLessonsQ', 'ebdMagCfg', 'ebdMagazines', 'ebdFolders', 'ebdFolderBase', 'ebdFolderBaseId', 'ebdCx', 'ebdRevConv', 'ebdRevPag'] },
  diretoria:  { pub: [], priv: [], lerTudo: true }
};
const AREA_LER_EXTRA_ = ['memberBirth', 'memberCard', 'fichaOpts'];
/* Descobre a pagina pela senha: senha de departamento (deptPins) ou conta de acesso (accounts). Nao aceita senha pessoal nem master. */
function areaDe_(st, senha) {
  if (!st || !normalizePass_(senha)) return null;
  /* v10.43: QR da chamada da EBD (rq:token:uid:pin) — só para quem está autorizado */
  if (String(senha).indexOf('rq:') === 0) { const e = ebdRqConfere_(st, String(senha)); return e.ok ? { nome: 'QR da EBD (' + (e.u.name || '') + ')', role: 'ebd', paginas: ['ebd'] } : null; }
  const h = passHash_(senha), c = st.church || {};
  const dp = c.deptPins || {};
  const ks = Object.keys(dp);
  for (let j = 0; j < ks.length; j++) if (dp[ks[j]] && confere_(dp[ks[j]], senha, h)) return { nome: 'Senha ' + ks[j], role: ks[j], paginas: [ks[j]] };
  const ac = c.accounts || [];
  for (let k = 0; k < ac.length; k++) {
    const a = ac[k] || {};
    if (a.active !== false && a.pass && confere_(a.pass, senha, h)) {
      const pg = (a.pages && a.pages.length) ? a.pages.slice() : [a.role || ''];
      if (pg.indexOf(a.role) < 0 && AREA_ESC_[a.role]) pg.push(a.role);
      return { nome: 'Conta ' + (a.name || a.id), role: a.role || 'membro', paginas: pg };
    }
  }
  const tu = tokenUsuario_(st, senha);
  if (tu && AREA_ESC_[tu.role]) return { nome: 'Aparelho de ' + (tu.name || tu.id), role: tu.role, paginas: [tu.role] };
  return null;
}
function escopoArea_(st, area) {
  const e = { pub: [], priv: [], depts: [], lerTudo: false };
  (area.paginas || []).forEach(function (pg) {
    pg = String(pg || '');
    if (pg.indexOf('dep:') === 0) { e.depts.push(pg.slice(4)); return; }
    const a = AREA_ESC_[pg];
    if (!a) return;
    a.pub.forEach(function (x) { if (e.pub.indexOf(x) < 0) e.pub.push(x); });
    a.priv.forEach(function (x) { if (e.priv.indexOf(x) < 0) e.priv.push(x); });
    if (a.lerTudo) e.lerTudo = true;
  });
  return e;
}
function pegaCaminho_(o, k) { if (!o) return undefined; if (k.indexOf('church.') === 0) return (o.church || {})[k.slice(7)]; return o[k]; }
function poeCaminho_(o, k, v) { if (k.indexOf('church.') === 0) { o.church = o.church || {}; if (v === undefined) delete o.church[k.slice(7)]; else o.church[k.slice(7)] = v; } else { if (v === undefined) delete o[k]; else o[k] = v; } }
/* membros alterados pela secretaria: cargo de acesso, senha e permissoes continuam os do servidor */
function usuariosSeguros_(atual, novo) {
  const velhos = {};
  (atual || []).forEach(function (u) { if (u && u.id) velhos[u.id] = u; });
  return (novo || []).filter(function (u) { return u && typeof u === 'object'; }).map(function (u) {
    const v = velhos[u.id];
    if (u.cpf && !isHashed_(u.cpf)) u.cpf = cpfHash_(u.cpf);
    if (v) { u.role = v.role; u.accessPassword = v.accessPassword || ''; if (v.perms) u.perms = v.perms; else delete u.perms; }
    else { u.accessPassword = ''; delete u.perms; if (u.role !== 'membro' && u.role !== 'visitante') u.role = 'membro'; }
    return u;
  });
}
function lerArea(senha) {
  const st = lerJson_(ARQ_DADOS);
  const area = areaDe_(st, senha);
  if (!area) return { ok: false, senha: true, msg: '❌ Senha de acesso não reconhecida.' };
  const esc = escopoArea_(st, area);
  let p = {};
  try { p = JSON.parse(lerTxt_(ARQ_PRIVADO) || '{}') || {}; } catch (err) { p = {}; }
  let out = {};
  if (esc.lerTudo) out = p;
  else esc.priv.concat(AREA_LER_EXTRA_).forEach(function (k) { if (p[k] !== undefined) out[k] = p[k]; });
  return { ok: true, priv: out, escrita: esc.priv, pub: esc.pub, depts: esc.depts, area: area.nome };
}
function publicarArea(senha, pubTxt, privTxt, publicadoBase) {
  if ((pubTxt && String(pubTxt).length > 4000000) || (privTxt && String(privTxt).length > 4000000)) return { ok: false, msg: 'Dados grandes demais.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const atual = lerJson_(ARQ_DADOS);
    if (!atual || !atual.church) return { ok: false, msg: 'Ainda não há dados publicados. O gestor precisa publicar primeiro.' };
    const area = areaDe_(atual, senha);
    if (!area) return { ok: false, senha: true, msg: '❌ Senha de acesso não reconhecida.' };
    const esc = escopoArea_(atual, area);
    let mudouPub = false, publishedAt = atual.publishedAt;
    if (pubTxt && (esc.pub.length || esc.depts.length)) {
      const novo = JSON.parse(pubTxt);
      if (String(atual.publishedAt || '') !== String(publicadoBase || '')) return { ok: false, conflito: true, publishedAt: atual.publishedAt };
      esc.pub.forEach(function (k) {
        let v = pegaCaminho_(novo, k);
        if (k === 'users') { if (!Array.isArray(v) || novo._publico || (!v.length && (atual.users || []).length)) return; v = usuariosSeguros_(atual.users, v); }
        if (JSON.stringify(v) !== JSON.stringify(pegaCaminho_(atual, k))) { poeCaminho_(atual, k, v); mudouPub = true; }
      });
      if (esc.depts.length && Array.isArray(novo.departments)) {
        atual.departments = (atual.departments || []).map(function (d) {
          if (!d || esc.depts.indexOf(d.id) < 0) return d;
          const n = novo.departments.filter(function (x) { return x && x.id === d.id; })[0];
          if (n && JSON.stringify(n) !== JSON.stringify(d)) { mudouPub = true; return n; }
          return d;
        });
      }
      if (mudouPub) {
        atual.publishedAt = Date.now();
        atual.lastEditAt = atual.publishedAt;
        const t = JSON.stringify(atual);
        gravarTxt_(ARQ_DADOS, t);
        backupDiario_(t);
        CacheService.getScriptCache().remove('meta');
        publishedAt = atual.publishedAt;
      }
    }
    let mudouPriv = false;
    if (privTxt && esc.priv.length) {
      const np = JSON.parse(privTxt) || {};
      let p = {}, pVelho = '';
      try { pVelho = privTxtBom_(); p = JSON.parse(pVelho || '{}') || {}; } catch (err) { p = {}; }
      esc.priv.forEach(function (k) {
        if (!(k in np)) return;
        if (JSON.stringify(np[k]) !== JSON.stringify(p[k])) { p[k] = np[k]; mudouPriv = true; }
      });
      if (mudouPriv) { p.updatedAt = Date.now(); privGuardaRemovidos_(pVelho, p, area.nome); const pTxt = JSON.stringify(p); gravarTxt_(ARQ_PRIVADO, pTxt); lancBackup_(pVelho, p, pTxt); lcApagados_(pVelho, p); props_().setProperty('PRIV_VER', Date.now().toString(36) + Math.random().toString(36).slice(2, 7)); }
    }
    return { ok: true, publishedAt: publishedAt, mudouPub: mudouPub, mudouPriv: mudouPriv, area: area.nome };
  } finally { lock.releaseLock(); }
}

/* ===================== API (app hospedado fora do Google: GitHub / Vercel) =====================
   GET  ?api=meta   -> { publishedAt, appVersion }
   GET  ?api=dados  -> dados publicos do app (JSON)
   POST {fn, args}  -> publicar, registrar, listarRegistros, limparRegistros, salvarPrivado, lerPrivado, minhasContribuicoes
   As funcoes que alteram dados continuam exigindo a senha master ou de gestor. */
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function apiGet_(op) {
  try {
    if (op === 'versao') return json_({ ok: true, out: { codigo: CODIGO_VERSAO, visitantes: true, chat: true, dadosProtegidos: true } });
    if (op === 'meta') { try { sincronizarIndex_(false); } catch (err) {} const m = getMeta(); return json_({ ok: true, out: { publishedAt: m.publishedAt, appVersion: m.appVersion } }); }
    if (op === 'dados') {
      let txt = lerTxt_(ARQ_DADOS);
      if (!txt) { const ix = lerIndex_(); if (ix.html) txt = lerDadosTxt_(ix.html); }
      return ContentService.createTextOutput(publicoTxt_(txt) || 'null').setMimeType(ContentService.MimeType.JSON);
    }
    return json_({ ok: false, msg: 'Opera\u00e7\u00e3o desconhecida.' });
  } catch (err) { return json_({ ok: false, msg: String(err && err.message || err) }); }
}
/* ===================== v10.25 — RECEPÇÃO E APRESENTAÇÃO DE VISITANTES =====================
   A recepção cadastra; quem apresenta no culto só vê a lista. Arquivo próprio: adalex_visitantes.json */
const ARQ_VISITANTES = 'adalex_visitantes.json';
const CODIGO_VERSAO = '27.0';
/* v10.62: grupos com acesso às páginas Recepção / Avisos e Visitantes (church.pageGroups) e pessoas desativadas (church.pageMembersOff) */
function pgGrupoTem_(st, pg, u) {
  const c = (st && st.church) || {}, G = ((c.pageGroups || {})[pg]) || [], off = ((c.pageMembersOff || {})[pg]) || [];
  if (!G.length || !u || off.indexOf(u.id) >= 0) return false;
  return G.some(function (g) { return vpGrupo_(st, String(g || ''), u); });
}
function vpDeps_(st) { return (st.departments || []).filter(function (d) { return d && d.active !== false && !/d[ií]zimo|ofert|parcela|campanha|\bpix\b/i.test(String(d.name || '')); }); }
function vpEquipe_(d, u) { if (!d) return false; if (d.leader && mesmaPessoa_(d.leader, '', u)) return true; return (d.team || []).some(function (t) { return t && mesmaPessoa_(t.name, t.memberCodeRef, u); }); }
function vpDir_(st, re, ids, u) { return (st.directorate || []).some(function (e) { return e && e.name && ((ids && ids.indexOf(e.id) >= 0) || (re && re.test(String(e.role || '')))) && mesmaPessoa_(e.name, e.memberCodeRef, u); }); }
function vpGrupo_(st, g, u) {
  const c = st.church || {}, man = ((c.vpMembers || {})[g]) || [];
  if (u.id && man.indexOf(u.id) >= 0) return true;
  if (g === 'dir') return vpDir_(st, null, null, u) || (st.directorate || []).some(function (e) { return e && e.name && mesmaPessoa_(e.name, e.memberCodeRef, u); });
  if (g === 'vp_dirigente') return vpDir_(st, /dirigente/i, ['dirigente', 'vice_dirigente'], u) || (((c.pageMembers || {}).dirigente) || []).indexOf(u.id) >= 0;
  if (g === 'vp_lider_dep') return vpDeps_(st).some(function (d) { return (d.leader && mesmaPessoa_(d.leader, '', u)) || (d.team || []).some(function (t) { return t && t.role && /l[ií]der|president|dirigente|coordenador|superintendente|regente|diretor/i.test(t.role) && mesmaPessoa_(t.name, t.memberCodeRef, u); }); });
  if (g === 'vp_dir_dep') return vpDeps_(st).some(function (d) { return vpEquipe_(d, u); });
  if (g === 'vp_patrimonio') return vpDir_(st, /patrim/i, ['patrimonio'], u) || vpDeps_(st).some(function (d) { return /patrim/i.test(d.name || '') && vpEquipe_(d, u); });
  if (g === 'vp_conselho_fiscal') return vpDir_(st, /fiscal/i, null, u) || vpDeps_(st).some(function (d) { return /fiscal/i.test(d.name || '') && vpEquipe_(d, u); });
  if (g === 'vp_assist_social') return vpDeps_(st).some(function (d) { return /assist[eê]ncia\s+social/i.test(d.name || '') && vpEquipe_(d, u); });
  const d = (st.departments || []).filter(function (x) { return x && x.id === g; })[0];
  return vpEquipe_(d, u);
}
function visAcesso_(st, senha) {
  /* v10.34: quem o gestor colocou na lista da página entra com a senha pessoal de 4 dígitos */
  /* v10.38: QR da Recepção (gerado pelo gestor, líderes ou quem ele liberou) dá acesso à Recepção enquanto vale */
  if (senha && typeof senha === 'object' && senha.rq) {
    if (!rqValido_(String(senha.rq))) return null;
    const uq = (st && st.users || []).filter(function (x) { return x.id === String(senha.uid || ''); })[0];
    return { add: true, ver: true, nome: (uq && uq.name) || '' };
  }
  if (senha && typeof senha === 'object') {
    if (!senha.uid || !senha.pin || !pinConfere_(String(senha.uid), String(senha.pin))) return null;
    const pm = ((st && st.church) || {}).pageMembers || {}, id = String(senha.uid);
    const addP = (pm.recepcao || []).indexOf(id) >= 0, verP = addP || (pm.apresentacao || []).indexOf(id) >= 0;
    if (verP) return { add: addP, ver: true, nome: '' };
    /* v10.62: grupos liberados na página (Diretoria, equipes de departamento, perfis por função), menos quem o gestor desativou */
    const uG = (st && st.users || []).filter(function (x) { return x && x.id === id; })[0];
    if (uG) {
      const addG = pgGrupoTem_(st, 'recepcao', uG), verG = addG || pgGrupoTem_(st, 'apresentacao', uG);
      if (verG) return { add: addG, ver: true, nome: uG.name || '' };
    }
    const u = quemEdita_(st || {}, senha);
    return (u && st && podePublicar_(st, u)) ? { add: true, ver: true, nome: u.name || '' } : null;
  }
  if (!normalizePass_(senha)) return null;
  if (autorizado_(st, senha)) return { add: true, ver: true, nome: 'Gestor' };
  let a = areaDe_(st, senha);
  if (!a) {
    /* v10.27: senha pessoal de quem e da secretaria/diretoria (ou tem a pagina liberada no cadastro) */
    const u = quemEdita_(st || {}, { senha: senha });
    if (u) {
      const ok = ['secretaria', 'diretoria', 'admin_geral'].indexOf(u.role) >= 0 || (st && podePublicar_(st, u));
      const pgU = (u.pages || (u.perms && u.perms.pages) || []).slice();
      if (ok) pgU.push('recepcao');
      a = { nome: u.name || 'Usu\u00e1rio', paginas: pgU };
    }
  }
  if (!a) return null;
  const pg = a.paginas || [];
  const add = pg.indexOf('recepcao') >= 0 || pg.indexOf('secretaria') >= 0 || pg.indexOf('diretoria') >= 0;
  const ver = add || pg.indexOf('apresentacao') >= 0;
  return ver ? { add: add, ver: ver, nome: a.nome } : null;
}
function visLer_() { try { const L = JSON.parse(lerTxt_(ARQ_VISITANTES) || '[]'); return Array.isArray(L) ? L : []; } catch (err) { return []; } }
function visitanteSalvar(senha, objTxt) {
  const st = lerJson_(ARQ_DADOS);
  const ac = visAcesso_(st, senha);
  if (!ac || !ac.add) return { ok: false, senha: true, msg: '❌ Senha sem acesso à Recepção.' };
  let o;
  try { o = JSON.parse(objTxt); } catch (err) { return { ok: false, msg: 'Dados inválidos.' }; }
  if (!o || !String(o.nome || '').trim()) return { ok: false, msg: 'Informe o nome do visitante.' };
  if (String(objTxt).length > 20000) return { ok: false, msg: 'Dados grandes demais.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const L = visLer_();
    o.id = String(o.id || ('vi' + Date.now() + Math.floor(Math.random() * 1000)));
    o.savedAt = Date.now();
    const i = L.findIndex(function (x) { return x && x.id === o.id; });
    if (i >= 0) { o.createdAt = L[i].createdAt || o.savedAt; L[i] = o; } else { o.createdAt = o.savedAt; L.push(o); }
    while (L.length > 3000) L.shift();
    gravarTxt_(ARQ_VISITANTES, JSON.stringify(L));
    return { ok: true, item: o };
  } finally { lock.releaseLock(); }
}
function visitantesListar(senha, desde) {
  const st = lerJson_(ARQ_DADOS);
  const ac = visAcesso_(st, senha);
  if (!ac) return { ok: false, senha: true, msg: '❌ Senha sem acesso à lista de visitantes.' };
  const d = String(desde || '');
  return { ok: true, podeAdd: ac.add, items: visLer_().filter(function (x) { return x && (!d || String(x.data || '') >= d); }) };
}
/* ===================== v10.38 — QR DA RECEPÇÃO =====================
   Quem pode gerar: gestor, quem está na lista da Recepção, quem o gestor liberou (church.recQrGen)
   e os líderes de departamento (church.recQrLeaders, ligado por padrão). Vários usam o mesmo QR ao mesmo tempo. */
const ARQ_RQ_HIST = 'adalex_qr_recepcao.json';
/* v10.43: cada QR fica numa propriedade própria (rqt_<token>), para caber muitos QR de classes; 'rq_tokens' antigo ainda é lido */
function rqLer_() {
  let T = {};
  try { const P = PropertiesService.getScriptProperties().getProperties();
    try { T = JSON.parse(P.rq_tokens || '{}') || {}; } catch (e1) { T = {}; }
    Object.keys(P).forEach(function (k) { if (k.indexOf('rqt_') === 0) { try { T[k.slice(4)] = JSON.parse(P[k]); } catch (e2) {} } });
  } catch (err) {}
  return T;
}
function rqGravar_(T) {
  const sp = PropertiesService.getScriptProperties(), P = sp.getProperties(), novo = {};
  Object.keys(T).forEach(function (k) { const v = JSON.stringify(T[k]); if (P['rqt_' + k] !== v) novo['rqt_' + k] = v; });
  if (Object.keys(novo).length) sp.setProperties(novo, false);
  Object.keys(P).forEach(function (k) { if (k.indexOf('rqt_') === 0 && !T[k.slice(4)]) sp.deleteProperty(k); });
  if (P.rq_tokens !== undefined) sp.deleteProperty('rq_tokens');
}
/* v10.92: o QR geral (permanente) sozinho não dá acesso: quem escaneia abre um culto e recebe o QR daquele culto */
function rqValido_(tok, pg) { const t = rqLer_()[tok]; return !!(t && !t.geral && Number(t.exp) > Date.now() && (t.pg || 'recepcao') === (pg || 'recepcao')); }
function rqNome_(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
function rqPodeGerar_(st, cred) {
  const c = (st && st.church) || {};
  if (cred && typeof cred === 'object' && cred.uid) {
    const u = quemEdita_(st || {}, cred);
    if (!u) return null;
    if (u.master || podePublicar_(st, u)) return u;
    if ((((c.pageMembers || {}).recepcao) || []).indexOf(u.id) >= 0) return u;
    if (pgGrupoTem_(st, 'recepcao', u)) return u;
    if ((c.recQrGen || []).indexOf(u.id) >= 0) return u;
    if (c.recQrLeaders !== false && (st.departments || []).some(function (d) { return d && d.active !== false && d.leader && rqNome_(d.leader) === rqNome_(u.name); })) return u;
    return null;
  }
  const senha = (cred && typeof cred === 'object') ? cred.senha : cred;
  const a = autorizado_(st, senha);
  if (a) return a;
  const v = visAcesso_(st, senha);
  return (v && v.add) ? { name: v.nome || '' } : null;
}
function recQrCriar(senha, horas, pagina, classes) {
  const st = lerJson_(ARQ_DADOS);
  if (pagina === 'ebd') return ebdRqCriar_(st, senha, horas, classes);
  const u = rqPodeGerar_(st, senha);
  if (!u) return { ok: false, senha: true, msg: '\u274c Sem permiss\u00e3o para gerar o QR da Recep\u00e7\u00e3o.' };
  let h = Number(horas) || 0;
  let exp;
  if (h > 0) exp = Date.now() + Math.min(h, 72) * 3600000;
  else { const d = new Date(Utilities.formatDate(new Date(), 'America/Sao_Paulo', "yyyy-MM-dd'T'23:59:59") + '-03:00'); exp = d.getTime(); }
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const T = rqLer_(), agora = Date.now();
    Object.keys(T).forEach(function (k) { if (!(Number(T[k].exp) > agora)) delete T[k]; });
    const tok = Utilities.getUuid().replace(/-/g, '').slice(0, 20);
    T[tok] = { exp: exp, by: String(u.name || '').slice(0, 80), at: Date.now() };
    const ks = Object.keys(T);
    if (ks.length > 300) ks.sort(function (a, b) { return T[a].exp - T[b].exp; }).slice(0, ks.length - 300).forEach(function (k) { delete T[k]; });
    rqGravar_(T);
    /* v10.41: histórico de todos os QR gerados (fica mesmo depois de vencer) */
    try { let H = lerJson_(ARQ_RQ_HIST) || []; if (!Array.isArray(H)) H = []; H.unshift({ token: tok, exp: exp, by: T[tok].by, at: T[tok].at }); if (H.length > 500) H = H.slice(0, 500); gravarTxt_(ARQ_RQ_HIST, JSON.stringify(H)); } catch (err) {}
    return { ok: true, token: tok, exp: exp, by: T[tok].by };
  } finally { lock.releaseLock(); }
}
/* v10.41: lista os QR da Recepção ainda válidos (para reutilizar), com quem gerou e quando */
function recQrListar(senha, pagina) {
  const st = lerJson_(ARQ_DADOS);
  const pg = pagina === 'ebd' ? 'ebd' : 'recepcao';
  if (!(pg === 'ebd' ? ebdRqPodeGerar_(st, senha) : rqPodeGerar_(st, senha))) return { ok: false, senha: true, msg: '\u274c Sem permiss\u00e3o para ver os QR gerados.' };
  const T = rqLer_(), agora = Date.now(), vistos = {};
  let H = []; try { H = lerJson_(ARQ_RQ_HIST) || []; if (!Array.isArray(H)) H = []; } catch (err) { H = []; }
  const L = [];
  H.forEach(function (x) { if (x && x.token && !vistos[x.token] && (x.pg || 'recepcao') === pg) { vistos[x.token] = 1; L.push({ token: x.token, exp: x.exp, by: x.by || '', at: x.at || 0, cls: x.cls || '', cn: x.cn || '', valido: !!(T[x.token] && Number(T[x.token].exp) > agora) }); } });
  Object.keys(T).forEach(function (k) { if (!vistos[k] && (T[k].pg || 'recepcao') === pg) L.push({ token: k, exp: T[k].exp, by: T[k].by || '', at: T[k].at || 0, cls: T[k].cls || '', cn: T[k].cn || '', valido: Number(T[k].exp) > agora }); });
  /* v10.92: QR geral e dados do culto */
  L.forEach(function (it) { const t = T[it.token] || {}, h = H.filter(function (x) { return x && x.token === it.token; })[0] || {}; it.geral = !!(t.geral || h.geral); const cu = t.culto || h.culto; if (cu) it.culto = cu; });
  L.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
  return { ok: true, items: L };
}
/* ===================== v10.92 — QR GERAL DA RECEPÇÃO E CULTOS =====================
   Um QR permanente (impresso na recepção). Quem escaneia e pode gerar o QR da Recepção (mesmos níveis de acesso)
   abre um culto digitando data, horário e local. Não existe dois cultos com a mesma data, horário e local:
   se já foi aberto, a pessoa entra no mesmo culto e recebe o mesmo QR. Quem não pode gerar recebe aviso. */
function rqHist_() { let H = []; try { H = lerJson_(ARQ_RQ_HIST) || []; if (!Array.isArray(H)) H = []; } catch (err) { H = []; } return H; }
function rqHistAdd_(o) { try { let H = rqHist_(); H.unshift(o); if (H.length > 500) H = H.slice(0, 500); gravarTxt_(ARQ_RQ_HIST, JSON.stringify(H)); } catch (err) {} }
function recQrGeral(senha, novo) {
  const st = lerJson_(ARQ_DADOS);
  const u = rqPodeGerar_(st, senha);
  if (!u) return { ok: false, senha: true, msg: '\u274c Sem permiss\u00e3o para o QR geral da Recep\u00e7\u00e3o.' };
  const gestor = (senha && typeof senha === 'object') ? !!(u.master || (u.id && podePublicar_(st, u))) : !!autorizado_(st, senha);
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const T = rqLer_();
    let tok = Object.keys(T).filter(function (k) { return T[k] && T[k].geral; }).sort(function (a, b) { return (T[b].at || 0) - (T[a].at || 0); })[0];
    if (tok && novo) {
      if (!gestor) return { ok: false, msg: 'S\u00f3 o gestor pode trocar o QR geral.' };
      Object.keys(T).forEach(function (k) { if (T[k] && T[k].geral) delete T[k]; });
      tok = '';
    }
    if (tok) return { ok: true, token: tok, by: T[tok].by || '', at: T[tok].at || 0, gestor: gestor };
    tok = 'g' + Utilities.getUuid().replace(/-/g, '').slice(0, 19);
    T[tok] = { exp: new Date('2099-12-31T23:59:59-03:00').getTime(), by: String(u.name || '').slice(0, 80), at: Date.now(), geral: true };
    rqGravar_(T);
    rqHistAdd_({ token: tok, exp: T[tok].exp, by: T[tok].by, at: T[tok].at, geral: true });
    return { ok: true, token: tok, by: T[tok].by, at: T[tok].at, gestor: gestor, novo: true };
  } finally { lock.releaseLock(); }
}
function cultoAbrir(senha, geralTok, data, hora, local) {
  const st = lerJson_(ARQ_DADOS);
  const T0 = rqLer_();
  if (geralTok && !(T0[geralTok] && T0[geralTok].geral)) return { ok: false, venceu: true, msg: 'Este QR geral foi trocado pelo gestor. Use o QR geral novo da recep\u00e7\u00e3o.' };
  if (senha && typeof senha === 'object' && senha.uid && !pinConfere_(String(senha.uid), String(senha.pin || ''))) return { ok: false, senha: true, pin: true, msg: 'Senha de 4 n\u00fameros incorreta.' };
  const u = rqPodeGerar_(st, senha);
  if (!u) return { ok: false, semPermissao: true, msg: 'Voc\u00ea n\u00e3o tem permiss\u00e3o para abrir culto na Recep\u00e7\u00e3o.' };
  const d = String(data || '').trim(), h = String(hora || '').trim(), l = String(local || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return { ok: false, msg: 'Informe a data do culto.' };
  if (!/^\d{2}:\d{2}$/.test(h)) return { ok: false, msg: 'Informe o hor\u00e1rio do culto.' };
  if (!l) return { ok: false, msg: 'Informe o local do culto.' };
  const hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
  if (d < hoje) return { ok: false, msg: 'Essa data j\u00e1 passou. Escolha hoje ou uma data futura.' };
  const exp = new Date(d + 'T23:59:59-03:00').getTime();
  if (!(exp > 0) || exp - Date.now() > 120 * 86400000) return { ok: false, msg: 'Data inv\u00e1lida.' };
  const ck = d + '|' + h + '|' + rqNome_(l);
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const T = rqLer_(), agora = Date.now();
    Object.keys(T).forEach(function (k) { if (!(Number(T[k].exp) > agora)) delete T[k]; });
    let tok = Object.keys(T).filter(function (k) { return T[k] && T[k].ck === ck; })[0];
    if (tok) return { ok: true, existia: true, token: tok, exp: T[tok].exp, by: T[tok].by || '', at: T[tok].at || 0, culto: T[tok].culto };
    const H = rqHist_(), velho = H.filter(function (x) { return x && x.ck === ck && x.token; })[0];
    const culto = { d: d, h: h, l: l };
    if (velho) {
      T[velho.token] = { exp: exp, by: velho.by || '', at: velho.at || agora, ck: ck, culto: velho.culto || culto };
      rqGravar_(T);
      return { ok: true, existia: true, token: velho.token, exp: exp, by: velho.by || '', at: velho.at || 0, culto: T[velho.token].culto };
    }
    tok = Utilities.getUuid().replace(/-/g, '').slice(0, 20);
    T[tok] = { exp: exp, by: String(u.name || '').slice(0, 80), at: agora, ck: ck, culto: culto };
    const ks = Object.keys(T);
    if (ks.length > 300) ks.filter(function (k) { return !T[k].geral; }).sort(function (a, b) { return T[a].exp - T[b].exp; }).slice(0, ks.length - 300).forEach(function (k) { delete T[k]; });
    rqGravar_(T);
    rqHistAdd_({ token: tok, exp: exp, by: T[tok].by, at: agora, ck: ck, culto: culto });
    return { ok: true, token: tok, exp: exp, by: T[tok].by, at: agora, culto: culto };
  } finally { lock.releaseLock(); }
}
/* ===================== v10.43 — HISTÓRICO DE AVISOS LIDOS, PEDIDOS DE ORAÇÃO LIDOS E VISITANTES APRESENTADOS =====================
   Quem lê/apresenta na página "Avisos e Visitantes" marca o item: ele sai da lista de todos e fica no histórico, com data e culto. */
const ARQ_APRES = 'adalex_apresentados.json';
function apresentadoMarcar(senha, item, desfazer) {
  const st = lerJson_(ARQ_DADOS);
  const ac = visAcesso_(st, senha);
  if (!ac) return { ok: false, senha: true, msg: '❌ Sem acesso a esta página.' };
  if (!item || !item.k) return { ok: false, msg: 'Item inválido.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    let L = lerJson_(ARQ_APRES) || []; if (!Array.isArray(L)) L = [];
    const k = String(item.k).slice(0, 80);
    L = L.filter(function (x) { return x && x.k !== k; });
    if (!desfazer) {
      L.unshift({ k: k, tipo: String(item.tipo || '').slice(0, 20), id: String(item.id || '').slice(0, 60), titulo: String(item.titulo || '').slice(0, 200), texto: String(item.texto || '').slice(0, 1500),
        at: Number(item.at) || Date.now(), data: String(item.data || '').slice(0, 10), culto: String(item.culto || '').slice(0, 60), by: String(item.by || ac.nome || '').slice(0, 80) });
      if (L.length > 4000) L = L.slice(0, 4000);
    }
    gravarTxt_(ARQ_APRES, JSON.stringify(L));
    return { ok: true };
  } finally { lock.releaseLock(); }
}
function apresentadosListar(senha, desde) {
  const st = lerJson_(ARQ_DADOS);
  if (!visAcesso_(st, senha)) return { ok: false, senha: true, msg: '❌ Sem acesso a esta página.' };
  let L = lerJson_(ARQ_APRES) || []; if (!Array.isArray(L)) L = [];
  const d = Number(desde) || 0;
  return { ok: true, items: d ? L.filter(function (x) { return x && Number(x.at) >= d; }) : L.slice(0, 1500) };
}
/* ===================== v10.43 — QR DA CHAMADA DA EBD (um por classe, impresso em A4) =====================
   Quem escaneia entra no app (QR da carteira ou CPF e senha), confirma a senha de 4 números e cai na chamada da classe.
   Só entra quem está autorizado: gestor, perfil EBD/diretoria, equipe do departamento da EBD, professores da classe
   e as pessoas que o gestor marcou (church.ebdRqUsers). Os demais recebem um aviso. */
function ebdPriv_() { try { return JSON.parse(lerTxt_(ARQ_PRIVADO) || '{}') || {}; } catch (err) { return {}; } }
function ebdRqAutorizado_(st, u, cls, p) {
  if (!u) return false;
  const c = (st && st.church) || {};
  if (u.master || podePublicar_(st, u)) return true;
  if (['ebd', 'diretoria', 'admin_geral'].indexOf(u.role) >= 0) return true;
  if ((c.ebdRqUsers || []).indexOf(u.id) >= 0) return true;
  const dep = (st.departments || []).filter(function (d) { return d && /escola\s+b[ií]blica|\bebd\b/i.test(String(d.name || '')); });
  for (let i = 0; i < dep.length; i++) {
    if (dep[i].leader && mesmaPessoa_(dep[i].leader, '', u)) return true;
    if ((dep[i].team || []).some(function (m) { return m && m.name && mesmaPessoa_(m.name, m.memberCodeRef || '', u); })) return true;
  }
  p = p || ebdPriv_();
  const k = (p.ebdClasses || []).filter(function (x) { return x && (!cls || x.id === cls); });
  for (let j = 0; j < k.length; j++) {
    const ts = (k[j].teachers || []).concat(k[j].teacher ? [k[j].teacher] : []);
    if (ts.some(function (t) { return t && mesmaPessoa_(t, '', u); })) return true;
  }
  const card = p.ebdCard || {};
  if ((card.superintendent && mesmaPessoa_(card.superintendent, '', u)) || (card.secretary && mesmaPessoa_(card.secretary, '', u))) return true;
  return false;
}
function ebdRqConfere_(st, cred) {
  const pt = String(cred || '').split(':');
  const tok = pt[1] || '', uid = pt[2] || '', pin = pt[3] || '';
  const t = rqLer_()[tok];
  if (!t || t.pg !== 'ebd') return { ok: false, venceu: true, msg: 'Este QR da chamada não vale mais. Peça um novo à EBD.' };
  if (!(Number(t.exp) > Date.now())) return { ok: false, venceu: true, msg: 'Este QR da chamada venceu. Peça um novo à EBD.' };
  if (!uid || !pinConfere_(uid, pin)) return { ok: false, pin: true, msg: '❌ Senha pessoal de 4 números incorreta.' };
  const u = ((st && st.users) || []).filter(function (x) { return x.id === uid; })[0];
  if (!u || !ebdRqAutorizado_(st, u, t.cls)) return { ok: false, semPermissao: true, msg: 'Você não tem permissão para acessar esta ferramenta.' };
  return { ok: true, u: u, t: t };
}
/* chamado pelo app logo depois do login de quem escaneou */
function ebdRqEntrar(tok, uid, pin) {
  const st = lerJson_(ARQ_DADOS);
  const e = ebdRqConfere_(st, 'rq:' + tok + ':' + uid + ':' + pin);
  if (!e.ok) return e;
  return { ok: true, cls: e.t.cls || '', cn: e.t.cn || '', exp: e.t.exp, nome: e.u.name || '' };
}
function ebdRqPodeGerar_(st, cred) {
  if (cred && typeof cred === 'object' && cred.uid) {
    const u = quemEdita_(st || {}, cred);
    if (!u) return null;
    if (u.master || podePublicar_(st, u) || ['ebd', 'diretoria', 'admin_geral'].indexOf(u.role) >= 0) return u;
    const dep = (st.departments || []).filter(function (d) { return d && /escola\s+b[ií]blica|\bebd\b/i.test(String(d.name || '')); });
    if (dep.some(function (d) { return (d.leader && mesmaPessoa_(d.leader, '', u)) || (d.team || []).some(function (m) { return m && m.name && mesmaPessoa_(m.name, m.memberCodeRef || '', u); }); })) return u;
    return null;
  }
  const senha = (cred && typeof cred === 'object') ? cred.senha : cred;
  if (String(senha || '').indexOf('rq:') === 0) return null;
  const a = autorizado_(st, senha);
  if (a) return a;
  const area = areaDe_(st, senha);
  if (area && (area.role === 'ebd' || (area.paginas || []).indexOf('ebd') >= 0)) return { name: area.nome };
  const u = quemEdita_(st || {}, { senha: senha });
  if (u && (u.master || podePublicar_(st, u) || ['ebd', 'diretoria', 'admin_geral'].indexOf(u.role) >= 0)) return u;
  return null;
}
function ebdRqCriar_(st, senha, horas, classes) {
  const u = ebdRqPodeGerar_(st, senha);
  if (!u) return { ok: false, senha: true, msg: '❌ Sem permissão para gerar o QR da chamada da EBD.' };
  const h = Math.max(1, Math.min(Number(horas) || 24, 24 * 400));
  const exp = Date.now() + h * 3600000;
  const L = (Array.isArray(classes) ? classes : []).filter(function (c) { return c && c.id; }).slice(0, 40);
  if (!L.length) return { ok: false, msg: 'Escolha pelo menos uma classe.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const T = rqLer_(), agora = Date.now(), out = [];
    Object.keys(T).forEach(function (k) { if (!(Number(T[k].exp) > agora)) delete T[k]; });
    let H = []; try { H = lerJson_(ARQ_RQ_HIST) || []; if (!Array.isArray(H)) H = []; } catch (err) { H = []; }
    L.forEach(function (c) {
      const tok = Utilities.getUuid().replace(/-/g, '').slice(0, 20);
      T[tok] = { exp: exp, by: String(u.name || '').slice(0, 60), at: agora, pg: 'ebd', cls: String(c.id).slice(0, 40), cn: String(c.name || '').slice(0, 50) };
      H.unshift({ token: tok, exp: exp, by: T[tok].by, at: agora, pg: 'ebd', cls: T[tok].cls, cn: T[tok].cn });
      out.push({ token: tok, exp: exp, cls: T[tok].cls, cn: T[tok].cn, by: T[tok].by });
    });
    /* limite do ScriptProperties: tira primeiro os que vencem antes */
    const ks = Object.keys(T);
    if (ks.length > 300) ks.sort(function (a, b) { return T[a].exp - T[b].exp; }).slice(0, ks.length - 300).forEach(function (k) { delete T[k]; });
    rqGravar_(T);
    if (H.length > 500) H = H.slice(0, 500);
    try { gravarTxt_(ARQ_RQ_HIST, JSON.stringify(H)); } catch (err) {}
    return { ok: true, items: out };
  } finally { lock.releaseLock(); }
}
/* ===================== v10.74 — PERGUNTAS DO PROFESSOR ESCALADO NA EBD =====================
   O professor escalado (church.ebdEscala) entra com o link individual, confirma a senha de 4 números
   e envia as perguntas só da classe e do dia em que foi escalado. A liberação sai sozinha da escala publicada.
   Arquivo próprio: adalex_ebd_perguntas.json  { "AAAA-MM-DD|idClasse": { q, by, uid, at } } */
const ARQ_EBD_PERG = 'adalex_ebd_perguntas.json';
function ebdPergHoje_() { return Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd'); }
function ebdPergGestor_(st, u) { return !!(u && (u.master || podePublicar_(st, u) || ['ebd', 'diretoria', 'admin_geral'].indexOf(u.role) >= 0)); }
function ebdPergLer_() { try { const o = lerJson_(ARQ_EBD_PERG); return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {}; } catch (err) { return {}; } }
function ebdPergEscalas_(st, u) {
  const E = (((st && st.church) || {}).ebdEscala || {}).days || {}, hoje = ebdPergHoje_(), todos = ebdPergGestor_(st, u), out = [];
  Object.keys(E).filter(function (iso) { return /^\d{4}-\d{2}-\d{2}$/.test(iso) && iso >= hoje; }).sort().forEach(function (iso) {
    (E[iso] || []).forEach(function (x) {
      if (!x || !x.classId || !x.teacher) return;
      if (!todos && !mesmaPessoa_(x.teacher, '', u)) return;
      out.push({ iso: iso, cls: String(x.classId), cn: String(x.className || ''), aula: String(x.aula || ''), tema: String(x.theme || ''), prof: String(x.teacher || ''), meu: mesmaPessoa_(x.teacher, '', u) });
    });
  });
  return out;
}
/* lista as classes liberadas para quem entrou (professor: só as dele; gestor/EBD: todas) com as perguntas já enviadas */
function ebdPergMinhas(cred) {
  const st = lerJson_(ARQ_DADOS) || {};
  const u = quemEdita_(st, cred || {});
  if (!u) return { ok: false, senha: true, msg: '❌ Senha pessoal de 4 números incorreta.' };
  const P = ebdPergLer_();
  const items = ebdPergEscalas_(st, u).map(function (x) { const s = P[x.iso + '|' + x.cls]; if (s) { x.q = s.q || ''; x.at = s.at || 0; x.by = s.by || ''; } return x; });
  return { ok: true, nome: u.name || '', gestor: ebdPergGestor_(st, u), hoje: ebdPergHoje_(), items: items };
}
function ebdPergSalvar(cred, iso, cls, texto) {
  const st = lerJson_(ARQ_DADOS) || {};
  const u = quemEdita_(st, cred || {});
  if (!u) return { ok: false, senha: true, msg: '❌ Senha pessoal de 4 números incorreta.' };
  iso = String(iso || ''); cls = String(cls || '');
  const ok = ebdPergEscalas_(st, u).some(function (x) { return x.iso === iso && x.cls === cls; });
  if (!ok) return { ok: false, semPermissao: true, msg: 'Esta classe não está liberada para você nesta data. Só o professor escalado envia as perguntas, até o dia da aula.' };
  const q = String(texto || '').replace(/\r/g, '').trim().slice(0, 1500);
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const P = ebdPergLer_(), k = iso + '|' + cls;
    if (q) P[k] = { q: q, by: String(u.name || '').slice(0, 80), uid: String(u.id || ''), at: Date.now() };
    else delete P[k];
    /* guarda só os últimos 400 dias */
    const lim = Utilities.formatDate(new Date(Date.now() - 400 * 864e5), 'America/Sao_Paulo', 'yyyy-MM-dd');
    Object.keys(P).forEach(function (kk) { if (kk.slice(0, 10) < lim) delete P[kk]; });
    gravarTxt_(ARQ_EBD_PERG, JSON.stringify(P));
    return { ok: true, at: q ? P[k].at : 0 };
  } finally { lock.releaseLock(); }
}
/* o app da EBD (chamada e relatórios) busca as perguntas a partir de uma data */
function ebdPergListar(desde) {
  const P = ebdPergLer_(), d = String(desde || ''), out = {};
  Object.keys(P).forEach(function (k) { if (!d || k.slice(0, 10) >= d) out[k] = { q: P[k].q || '', by: P[k].by || '', at: P[k].at || 0 }; });
  return { ok: true, items: out };
}
/* v10.36 — PEDIDOS DE ORAÇÃO para leitura no culto (página Avisos e Visitantes): quem vê a lista de visitantes também lê os pedidos */
function oracaoListar(senha, desde) {
  const st = lerJson_(ARQ_DADOS);
  const ac = visAcesso_(st, senha);
  if (!ac) return { ok: false, senha: true, msg: '\u274c Senha sem acesso aos pedidos de ora\u00e7\u00e3o.' };
  const d = String(desde || '');
  const L = (lerJson_(ARQ_REGISTROS) || []).filter(function (x) {
    return x && /ora[c\u00e7][a\u00e3]o/i.test(String(x.type || '')) && (!d || String(x.recebidoEm || '').slice(0, 10) >= d);
  }).map(function (x) { return { id: x.id, type: x.type, name: x.name, message: x.message, date: x.date, recebidoEm: x.recebidoEm, pagina: (x.data && x.data.pagina) || '' }; });
  return { ok: true, items: L };
}
function visitanteExcluir(senha, id) {
  const st = lerJson_(ARQ_DADOS);
  const ac = visAcesso_(st, senha);
  if (!ac || !ac.add) return { ok: false, senha: true, msg: '❌ Senha sem acesso à Recepção.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const L = visLer_().filter(function (x) { return x && x.id !== id; });
    gravarTxt_(ARQ_VISITANTES, JSON.stringify(L));
    return { ok: true };
  } finally { lock.releaseLock(); }
}
/* ===================== v10.32 — AVISOS POR PÁGINA =====================
   Cada página (Secretaria, Tesouraria, EBD, Diretoria, departamentos) publica os seus próprios avisos.
   Só mexe no aviso enviado; o resto dos dados fica como está. */
const AVISO_CATS_ = { secretaria: /secret/i, tesouraria: /tesour|cont[aá]b|financ/i, ebd: /ensino|superint|ebd/i, diretoria: /./ };
function avisoPode_(st, cred, cat) {
  cred = (typeof cred === 'string') ? { senha: cred } : (cred || {});
  cat = String(cat || '');
  if (cred.senha && autorizado_(st, cred.senha)) return { nome: 'Gestor' };
  if (cat === 'igreja' || !cat) return null;
  const a = cred.senha ? areaDe_(st, cred.senha) : null;
  if (a && (a.paginas || []).indexOf(cat) >= 0) return { nome: a.nome };
  const u = quemEdita_(st, cred);
  if (!u) return null;
  if (u.master || podePublicar_(st, u)) return { nome: u.name || '' };
  if (u.role === cat) return { nome: u.name || '' };
  const dir = st.directorate || [];
  if (AVISO_CATS_[cat] && dir.some(function (e) { return e && e.name && (AVISO_CATS_[cat].test(e.role || '') || e.id === 'dirigente' || e.id === 'vice_dirigente') && mesmaPessoa_(e.name, e.memberCodeRef, u); })) return { nome: u.name || '' };
  if (cat.indexOf('dep:') === 0) {
    const d = (st.departments || []).filter(function (x) { return x && x.id === cat.slice(4); })[0];
    if (d && ((d.leader && mesmaPessoa_(d.leader, '', u)) || (d.team || []).some(function (t) { return t && mesmaPessoa_(t.name, t.memberCodeRef, u); }))) return { nome: u.name || '' };
  }
  return null;
}
function avisoGravar_(cred, fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const atual = lerJson_(ARQ_DADOS);
    if (!atual || !atual.church) return { ok: false, msg: 'Ainda não há dados publicados. O gestor precisa publicar primeiro.' };
    if (!Array.isArray(atual.notices)) atual.notices = [];
    const r = fn(atual);
    if (!r.ok) return r;
    atual.publishedAt = Date.now();
    atual.lastEditAt = atual.publishedAt;
    const t = JSON.stringify(atual);
    gravarTxt_(ARQ_DADOS, t);
    backupDiario_(t);
    CacheService.getScriptCache().remove('meta');
    r.publishedAt = atual.publishedAt;
    return r;
  } finally { lock.releaseLock(); }
}
function avisoSalvar(cred, txt) {
  let n;
  try { n = JSON.parse(txt); } catch (err) { return { ok: false, msg: 'Aviso inválido.' }; }
  if (!n || !n.id || !String(n.title || '').trim() || String(txt).length > 200000) return { ok: false, msg: 'Aviso inválido.' };
  return avisoGravar_(cred, function (st) {
    const i = st.notices.findIndex(function (x) { return x && x.id === n.id; });
    const quem = avisoPode_(st, cred, n.cat);
    if (!quem) return { ok: false, permissao: true, msg: '❌ Sem permissão para publicar avisos desta página.' };
    if (i >= 0 && !avisoPode_(st, cred, st.notices[i].cat || 'igreja')) return { ok: false, permissao: true, msg: '❌ Este aviso é de outra página.' };
    n.by = n.by || quem.nome; n.at = Date.now();
    if (i >= 0) st.notices[i] = n; else st.notices.push(n);
    return { ok: true, item: n };
  });
}
function avisoExcluir(cred, id) {
  return avisoGravar_(cred, function (st) {
    const i = st.notices.findIndex(function (x) { return x && x.id === id; });
    if (i < 0) return { ok: true };
    if (!avisoPode_(st, cred, st.notices[i].cat || 'igreja')) return { ok: false, permissao: true, msg: '❌ Sem permissão para excluir este aviso.' };
    st.notices.splice(i, 1);
    return { ok: true };
  });
}
/* ===================== v10.76 — DOSSIÊ DO MEMBRO NO DRIVE =====================
   ADALEX_DIGITAL_DADOS / DOSSIES_MEMBROS / <Nome do membro - código> /
       Foto do membro.jpg   (alta qualidade — o app busca daqui para cartas, documentos e carteiras)
       Cartas / Documentos / Carteiras / Fichas / Fotos anteriores
   Nada é apagado: foto trocada vai para "Fotos anteriores". Índice: adalex_dossies.json (só o servidor lê).
   Os arquivos ficam PRIVADOS no Drive; o app lê pelo servidor com a senha de quem emite. */
const ARQ_DOSSIES = 'adalex_dossies.json';
const DZ_SUBS_ = { Cartas: 1, Documentos: 1, Carteiras: 1, Fichas: 1, 'Fotos anteriores': 1, Outros: 1 };
function dzQuem_(st, cred) {
  const obj = (cred && typeof cred === 'object') ? cred : { senha: cred };
  const senha = obj.senha;
  let u = null;
  try { u = quemEdita_(st, obj); } catch (err) {}
  if (u && (u.master || podePublicar_(st, u) || ['secretaria', 'diretoria', 'admin_geral'].indexOf(u.role) >= 0 || podeEditarSecao_(st, u, 'secretaria'))) return u;
  if (senha && String(senha).indexOf('rq:') !== 0) {
    try { const a = areaDe_(st, senha); if (a && ((a.paginas || []).indexOf('secretaria') >= 0 || a.role === 'secretaria' || a.role === 'diretoria')) return { name: a.nome, role: a.role }; } catch (err) {}
    try { const m = autorizado_(st, senha); if (m) return m; } catch (err) {}
  }
  return null;
}
function dzLer_() { try { const o = lerJson_(ARQ_DOSSIES); return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {}; } catch (err) { return {}; } }
function dzGravar_(o) { gravarTxt_(ARQ_DOSSIES, JSON.stringify(o)); }
function dzRaiz_() { return pastaUnica_(pasta_(), 'DOSSIES_MEMBROS'); }
function dzLimpa_(s) { return String(s || '').replace(/[\\\/:*?"<>|#%]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 90); }
function dzNomePasta_(st, uid, m) {
  const u = ((st.users) || []).filter(function (x) { return x && x.id === uid; })[0] || {};
  const nome = dzLimpa_(u.name || (m && m.nome) || 'Membro'), cod = dzLimpa_(u.memberCode || (m && m.cod) || '');
  return nome + ' - ' + (cod ? 'cód. ' + cod : uid);
}
function dzPasta_(st, idx, uid, m) {
  uid = String(uid || '').replace(/[^\w-]/g, '').slice(0, 40);
  if (!uid) throw new Error('Membro inválido.');
  const e = idx[uid] = idx[uid] || {};
  const nome = dzNomePasta_(st, uid, m);
  let f = null;
  if (e.pasta) { try { f = DriveApp.getFolderById(e.pasta); if (f.isTrashed()) f = null; } catch (err) { f = null; } }
  if (!f) { f = dzRaiz_().createFolder(nome); e.pasta = f.getId(); }
  else if (f.getName() !== nome) { try { f.setName(nome); } catch (err) {} }
  e.nome = nome;
  return f;
}
function dzSub_(pai, nome) {
  nome = DZ_SUBS_[nome] ? nome : 'Outros';
  const it = pai.getFoldersByName(nome);
  while (it.hasNext()) { const s = it.next(); if (!s.isTrashed()) return s; }
  return pai.createFolder(nome);
}
function dzAgora_() { return Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd HH.mm'); }
function dzMime_(b64) { return /^\/9j\//.test(b64) ? 'image/jpeg' : (/^iVBOR/.test(b64) ? 'image/png' : 'image/jpeg'); }
function dzBase64_(b64) { b64 = String(b64 || ''); const i = b64.indexOf('base64,'); return i >= 0 ? b64.slice(i + 7) : b64; }

/* foto em alta qualidade: a anterior vai para "Fotos anteriores" (nunca é apagada) */
function dossieFotoSalvar(cred, uid, b64, fp, m, hd) {
  const st = estadoAtual_();
  if (!dzQuem_(st, cred)) return { ok: false, msg: 'Sem permissão para salvar no dossiê do membro (use a senha da Secretaria ou a senha master).' };
  b64 = dzBase64_(b64);
  if (!b64 || b64.length > 14000000) return { ok: false, msg: 'Foto inválida ou grande demais.' };
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const idx = dzLer_(), f = dzPasta_(st, uid, m), e = idx[String(uid)];
    const mime = dzMime_(b64), ext = mime === 'image/png' ? '.png' : '.jpg';
    if (e.foto) {
      try {
        const old = DriveApp.getFileById(e.foto);
        if (!old.isTrashed()) { old.setName('Foto até ' + dzAgora_() + ext); old.moveTo(dzSub_(f, 'Fotos anteriores')); }
      } catch (err) {}
    }
    const nf = f.createFile(Utilities.newBlob(Utilities.base64Decode(b64), mime, 'Foto do membro' + ext));
    e.foto = nf.getId(); e.fp = String(fp || ''); e.hd = hd !== false; e.fotoAt = new Date().toISOString();
    dzGravar_(idx);
    return { ok: true, id: nf.getId(), pasta: e.pasta };
  } finally { lock.releaseLock(); }
}
/* fotos para o app montar cartas/documentos/carteiras (lote pequeno por chamada) */
function dossieFotos(cred, uids) {
  const st = estadoAtual_();
  if (!dzQuem_(st, cred)) return { ok: false, msg: 'Sem permissão.' };
  const idx = dzLer_(), out = {};
  let total = 0;
  (uids || []).slice(0, 12).forEach(function (uid) {
    const e = idx[String(uid)];
    if (!e || !e.foto) { out[uid] = null; return; }
    if (total > 20000000) return;
    try {
      const f = DriveApp.getFileById(e.foto);
      if (f.isTrashed()) { out[uid] = null; return; }
      const b = f.getBlob(), s = Utilities.base64Encode(b.getBytes());
      total += s.length;
      out[uid] = { b64: s, mime: b.getContentType() || 'image/jpeg', fp: e.fp || '', hd: e.hd !== false, at: e.fotoAt || '' };
    } catch (err) { out[uid] = null; }
  });
  return { ok: true, fotos: out };
}
/* guarda um documento emitido (PDF) — ou uma ficha em HTML, convertida para PDF */
function dossieDocSalvar(cred, uid, pasta, nome, b64, m, html) {
  const st = estadoAtual_();
  if (!dzQuem_(st, cred)) return { ok: false, msg: 'Sem permissão para salvar no dossiê do membro.' };
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  let f, idx;
  try { idx = dzLer_(); f = dzPasta_(st, uid, m); dzGravar_(idx); } finally { lock.releaseLock(); }
  nome = dzLimpa_(String(nome || 'Documento').replace(/\.pdf$/i, '')) || 'Documento';
  nome = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd') + ' - ' + nome + '.pdf';
  let blob;
  if (html) blob = Utilities.newBlob(String(html), 'text/html', 'f.html').getAs('application/pdf').setName(nome);
  else {
    b64 = dzBase64_(b64);
    if (!b64 || b64.length > 30000000) return { ok: false, msg: 'Arquivo inválido ou grande demais.' };
    blob = Utilities.newBlob(Utilities.base64Decode(b64), 'application/pdf', nome);
  }
  const nf = dzSub_(f, pasta).createFile(blob);
  return { ok: true, id: nf.getId(), name: nome };
}
function dzItem_(x, sub) { return { id: x.getId(), name: x.getName(), pasta: sub || '', data: x.getDateCreated().toISOString(), size: x.getSize(), mime: x.getMimeType() }; }
function dossieListar(cred, uid, m) {
  const st = estadoAtual_();
  if (!dzQuem_(st, cred)) return { ok: false, msg: 'Sem permissão.' };
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  let f, idx;
  try { idx = dzLer_(); f = dzPasta_(st, uid, m); dzGravar_(idx); } finally { lock.releaseLock(); }
  const e = idx[String(uid)] || {}, itens = [];
  const a = f.getFiles(); while (a.hasNext()) { const x = a.next(); if (!x.isTrashed()) itens.push(dzItem_(x, '')); }
  const s = f.getFolders(); while (s.hasNext()) { const p = s.next(); if (p.isTrashed()) continue; const b = p.getFiles(); while (b.hasNext()) { const x = b.next(); if (!x.isTrashed()) itens.push(dzItem_(x, p.getName())); } }
  itens.sort(function (x, y) { return x.data < y.data ? 1 : -1; });
  return { ok: true, nome: e.nome || f.getName(), url: f.getUrl(), foto: !!e.foto, hd: e.hd !== false, fotoAt: e.fotoAt || '', itens: itens };
}
function dzDentro_(file) {
  const raiz = dzRaiz_().getId();
  let ps = file.getParents(), n = 0;
  while (ps.hasNext() && n < 6) { const p = ps.next(); if (p.getId() === raiz) return true; ps = p.getParents(); n++; }
  return false;
}
function dossieBaixar(cred, fileId) {
  const st = estadoAtual_();
  if (!dzQuem_(st, cred)) return { ok: false, msg: 'Sem permissão.' };
  const f = DriveApp.getFileById(String(fileId || ''));
  if (f.isTrashed() || !dzDentro_(f)) return { ok: false, msg: 'Arquivo fora dos dossiês.' };
  const b = f.getBlob();
  return { ok: true, name: f.getName(), mime: b.getContentType(), b64: Utilities.base64Encode(b.getBytes()) };
}
/* resumo: quem já tem pasta e foto (para a ferramenta da Secretaria) */
function dossieResumo(cred) {
  const st = estadoAtual_();
  if (!dzQuem_(st, cred)) return { ok: false, msg: 'Sem permissão.' };
  const idx = dzLer_(), out = {};
  Object.keys(idx).forEach(function (k) { const e = idx[k] || {}; out[k] = { pasta: !!e.pasta, foto: !!e.foto, hd: e.hd !== false, fp: e.fp || '' }; });
  return { ok: true, dz: out };
}

/* ===================== v10.78 — LIVRO CAIXA NO DRIVE =====================
   ADALEX_DIGITAL_DADOS / LIVRO_CAIXA / <AAAA> / <AAAA-MM - Mês> /
       Livro Caixa - <Mês de AAAA>.pdf   (todas as entradas e saídas do mês, com saldo e links)
       Entradas (créditos) / Saídas (débitos) / Recibos / Notas fiscais / Substituídos / Cancelados
   Cada lançamento gera o seu comprovante em PDF. Nada é apagado: um comprovante refeito
   (lançamento editado) vai para "Substituídos"; lançamento excluído no app: comprovante e recibo vão para a
   lixeira do Drive (v27.0, lcApagados_) e a nota fiscal para "Cancelados".
   Índice: adalex_livro_caixa.json (só o servidor lê). Mesma senha que salva os dados da tesouraria. */
const ARQ_LIVRO_CAIXA = 'adalex_livro_caixa.json';
const LC_SUBS_ = { 'Entradas (créditos)': 1, 'Saídas (débitos)': 1, 'Recibos': 1, 'Notas fiscais': 1 };
const LC_MESES_ = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
function lcLer_() { try { const o = lerJson_(ARQ_LIVRO_CAIXA); return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {}; } catch (err) { return {}; } }
function lcGravar_(o) { gravarTxt_(ARQ_LIVRO_CAIXA, JSON.stringify(o)); }
function lcYm_(ym) { ym = String(ym || ''); if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) throw new Error('Mês inválido.'); return ym; }
function lcMesNome_(ym) { return LC_MESES_[Number(ym.slice(5, 7)) - 1] + ' de ' + ym.slice(0, 4); }
function lcMesPasta_(ym) {
  const raiz = pastaUnica_(pasta_(), 'LIVRO_CAIXA');
  const ano = pastaUnica_(raiz, ym.slice(0, 4));
  return pastaUnica_(ano, ym + ' - ' + LC_MESES_[Number(ym.slice(5, 7)) - 1]);
}
function lcArq_(id) { if (!id) return null; try { const f = DriveApp.getFileById(id); return f.isTrashed() ? null : f; } catch (err) { return null; } }
function lcAuth_(cred) { const st = lerJson_(ARQ_DADOS); return autorizado_(st, cred); }

/* ---- v27.0: apagou o lançamento, o comprovante e o recibo dele também saem ----
   Vão para a LIXEIRA do Drive (30 dias para recuperar). A nota fiscal do fornecedor não é gerada pelo app e não dá
   para refazer: vai para "Cancelados". Se o lançamento voltar (recuperado), os arquivos voltam da lixeira.
   Chamada ao salvar, já dentro da trava. Só age em quem saiu de fato da lista; um envio com a lista ausente ou mais de
   LC_MAX_APAGA lançamentos de uma vez (importação desfeita, aparelho com defeito) não apaga nada. Nunca impede o salvamento. */
const LC_MAX_APAGA = 30;
function lcIds_(p) {
  const o = {};
  ['contribs', 'expenses'].forEach(function (k) { (Array.isArray(p[k]) ? p[k] : []).forEach(function (r) { if (r && r.id != null) o[String(r.id)] = 1; }); });
  return o;
}
function lcApagados_(velhoTxt, novo) {
  try {
    if (!velhoTxt || !novo) return 0;
    const velho = JSON.parse(velhoTxt) || {};
    if (['contribs', 'expenses'].some(function (k) { return Array.isArray(velho[k]) && velho[k].length && !Array.isArray(novo[k]); })) return 0;
    const A = lcIds_(velho), B = lcIds_(novo);
    const fora = Object.keys(A).filter(function (i) { return !B[i]; }), volta = Object.keys(B).filter(function (i) { return !A[i]; });
    if (!fora.length && !volta.length) return 0;
    const idx = lcLer_(), del = idx._apagados || {};
    const voltou = volta.filter(function (i) { return del[i]; });
    if (fora.length > LC_MAX_APAGA) fora.length = 0;
    if (!fora.length && !voltou.length) return 0;
    let n = 0;
    voltou.forEach(function (i) {
      delete del[i];
      ['in:', 'out:', 'rec:'].forEach(function (t) {
        const e = idx[t + i]; if (!e || !e.lixo) return;
        try {
          const f = DriveApp.getFileById(e.f); f.setTrashed(false); delete e.lixo;
          if (e.cancel) { f.moveTo(pastaUnica_(lcMesPasta_(e.ym), e.p || 'Entradas (créditos)')); delete e.cancel; }
        } catch (err) { delete idx[t + i]; }
      });
    });
    fora.forEach(function (i) {
      del[i] = Date.now();
      ['in:', 'out:', 'rec:'].forEach(function (t) {
        const e = idx[t + i]; if (!e) return;
        (e.ant || []).concat([e.f]).forEach(function (id) { const f = lcArq_(id); if (f) { try { f.setTrashed(true); n++; } catch (err) {} } });
        e.lixo = true;
      });
      const nt = idx['nota:' + i], fn = nt && !nt.cancel ? lcArq_(nt.f) : null;
      if (fn) { try { fn.moveTo(pastaUnica_(lcMesPasta_(nt.ym), 'Cancelados')); nt.cancel = true; } catch (err) {} }
    });
    const lim = Date.now() - 90 * 864e5;
    Object.keys(del).forEach(function (i) { if (del[i] < lim) delete del[i]; });
    idx._apagados = del;
    lcGravar_(idx);
    return n;
  } catch (err) { return 0; }
}

/* guarda o comprovante (PDF/imagem) de um lançamento; chave = "in:<id>", "out:<id>", "rec:<id>" ou "nota:<id>" */
function livroCaixaArquivar(cred, o) {
  if (!lcAuth_(cred)) return { ok: false, msg: '❌ Senha incorreta ou sem permissão para o livro caixa.' };
  o = o || {};
  const ym = lcYm_(o.ym), sub = LC_SUBS_[o.pasta] ? o.pasta : 'Entradas (créditos)';
  const chave = String(o.chave || '').replace(/[^\w:.-]/g, '').slice(0, 80);
  if (!/^(in|out|rec|nota):/.test(chave)) return { ok: false, msg: 'Lançamento inválido.' };
  const b64 = dzBase64_(o.b64);
  if (!b64 || b64.length > 14000000) return { ok: false, msg: 'Arquivo inválido ou grande demais.' };
  const mime = /^(application\/pdf|image\/(jpeg|png|webp))$/.test(String(o.mime || '')) ? o.mime : 'application/pdf';
  const ext = { 'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }[mime];
  let nome = dzLimpa_(String(o.nome || 'Comprovante').replace(/\.(pdf|jpe?g|png|webp)$/i, '')) || 'Comprovante';
  nome += ext;
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const idx = lcLer_(), e = idx[chave], h = String(o.h || '');
    /* v27.0: o lançamento foi apagado enquanto o arquivo ainda estava na fila de algum aparelho */
    if (!/^nota:/.test(chave) && (idx._apagados || {})[chave.slice(chave.indexOf(':') + 1)]) return { ok: true, apagado: true };
    const velho = e ? lcArq_(e.f) : null;
    if (velho && e.h === h && e.ym === ym) return { ok: true, id: e.f, mesmo: true };
    const mes = lcMesPasta_(ym);
    const nf = pastaUnica_(mes, sub).createFile(Utilities.newBlob(Utilities.base64Decode(b64), mime, nome));
    if (velho) {
      try { velho.setName('Substituído em ' + dzAgora_() + ' - ' + velho.getName()); velho.moveTo(pastaUnica_(lcMesPasta_(e.ym || ym), 'Substituídos')); } catch (err) {}
    }
    idx[chave] = { f: nf.getId(), h: h, ym: ym, p: sub, at: new Date().toISOString() };
    if (velho) idx[chave].ant = (e.ant || []).concat([e.f]).slice(-20);
    lcGravar_(idx);
    return { ok: true, id: nf.getId(), url: nf.getUrl() };
  } finally { lock.releaseLock(); }
}

/* monta (ou refaz) o PDF do livro caixa do mês. O app manda o HTML; {{LINK:chave}} vira o link do comprovante.
   ids = todos os lançamentos do mês que existem no app: comprovantes de lançamentos excluídos vão para "Cancelados".
   v21.2: se o app manda o mês SEM nenhum lançamento e o Drive tem comprovantes do mês, não faz nada (evita PDF vazio
   e comprovantes indo para "Cancelados" por um aparelho sem os dados). forcar = a pessoa confirmou no app. */
function livroCaixaMes(cred, ym, html, ids, forcar) {
  if (!lcAuth_(cred)) return { ok: false, msg: '❌ Senha incorreta ou sem permissão para o livro caixa.' };
  ym = lcYm_(ym);
  html = String(html || '');
  if (!html || html.length > 4000000) return { ok: false, msg: 'Livro caixa inválido.' };
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const idx = lcLer_(), vivos = {};
    (ids || []).forEach(function (k) { vivos[String(k)] = 1; });
    if (!forcar && !Object.keys(vivos).length) {
      const n = Object.keys(idx).filter(function (k) { const e = idx[k]; return e && e.ym === ym && !e.cancel && !e.lixo && /^(in|out):/.test(k); }).length;
      if (n) return { ok: false, vazio: true, msg: 'Livro caixa de ' + lcMesNome_(ym) + ' não refeito: o aparelho mandou o mês sem lançamentos e o Drive tem ' + n + ' comprovante(s) dele. Nada foi movido.' };
    }
    const mes = lcMesPasta_(ym);
    Object.keys(idx).forEach(function (k) {
      const e = idx[k];
      if (!e || e.ym !== ym || !/^(in|out|rec|nota):/.test(k)) return;
      const id = k.slice(k.indexOf(':') + 1), f = lcArq_(e.f);
      if (!vivos[id] && f && !e.cancel) { try { f.moveTo(pastaUnica_(mes, 'Cancelados')); e.cancel = true; } catch (err) {} }
      else if (vivos[id] && f && e.cancel) { try { f.moveTo(pastaUnica_(mes, e.p || 'Entradas (créditos)')); delete e.cancel; } catch (err) {} }
    });
    html = html.replace(/\{\{LINK:([\w:.-]+)\}\}/g, function (m, k) { const e = idx[k], f = e && !e.cancel ? lcArq_(e.f) : null; return f ? f.getUrl() : '#'; });
    const nome = 'Livro Caixa - ' + lcMesNome_(ym) + '.pdf';
    const blob = Utilities.newBlob(html, 'text/html', 'livro.html').getAs('application/pdf').setName(nome);
    const nf = mes.createFile(blob);
    const ant = lcArq_((idx['livro:' + ym] || {}).f);
    if (ant && ant.getId() !== nf.getId()) { try { ant.setTrashed(true); } catch (err) {} }
    idx['livro:' + ym] = { f: nf.getId(), ym: ym, at: new Date().toISOString() };
    lcGravar_(idx);
    return { ok: true, id: nf.getId(), url: nf.getUrl(), pasta: mes.getUrl() };
  } finally { lock.releaseLock(); }
}

/* o que já está no Drive (para o app não reenviar) + link da pasta do mês */
function livroCaixaStatus(cred, ym) {
  if (!lcAuth_(cred)) return { ok: false, msg: '❌ Senha incorreta ou sem permissão para o livro caixa.' };
  ym = lcYm_(ym);
  const idx = lcLer_(), out = {};
  Object.keys(idx).forEach(function (k) { const e = idx[k]; if (e && e.ym === ym && !e.cancel && !e.lixo && /^(in|out|rec|nota):/.test(k)) out[k] = e.h || ''; });
  const lv = lcArq_((idx['livro:' + ym] || {}).f);
  let pasta = '';
  try { pasta = lcMesPasta_(ym).getUrl(); } catch (err) {}
  return { ok: true, itens: out, livro: lv ? lv.getUrl() : '', pasta: pasta };
}

/* ===================== v21.0: LER A PLANILHA ANTIGA DA TESOURARIA PELO LINK =====================
   O app manda o link da planilha do Google; o servidor (que roda com a conta do Edson) baixa a aba
   BANCO DE DADOS e o saldo do CONTROLE GERAL e devolve só os dados. A coluna SENHA DE ACESSO NUNCA sai daqui.
   Usa o acesso ao Drive que o script já tem (sem pedir permissão nova). */
function paNorm_(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim(); }
function paNum_(s) { let t = String(s == null ? '' : s).replace(/R\$|\s/gi, ''); if (!t) return null; if (/,/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); const n = parseFloat(t); return isFinite(n) && /^-?[\d.]+$/.test(t) ? n : null; }
function paCsv_(id, q) {
  const r = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + id + q, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true, followRedirects: true });
  const c = r.getResponseCode(), t = r.getContentText('UTF-8');
  if (c !== 200 || /^\s*<(!doctype|html)/i.test(t)) throw new Error('Não consegui ler a planilha (código ' + c + '). Confira se o link está certo e se a planilha é da mesma conta do Google do app.');
  return Utilities.parseCsv(t);
}
function planilhaAntigaLer(cred, url) {
  if (!lcAuth_(cred)) return { ok: false, msg: '❌ Senha incorreta ou sem permissão da tesouraria.' };
  const m = String(url || '').match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/) || String(url || '').match(/^([a-zA-Z0-9_-]{30,})$/);
  if (!m) return { ok: false, msg: 'Link inválido. Cole o endereço da planilha (docs.google.com/spreadsheets/d/...).' };
  const id = m[1], gm = String(url).match(/[#&?]gid=(\d+)/);
  let nome = '';
  try { nome = DriveApp.getFileById(id).getName(); } catch (err) { return { ok: false, msg: 'A conta do Google do app não tem acesso a esta planilha. Compartilhe-a com essa conta ou use o arquivo .xlsx.' }; }
  try {
    /* aba BANCO DE DADOS: pelo gid do link (mais fiel) ou pelo nome da aba */
    let rows = gm ? paCsv_(id, '/export?format=csv&gid=' + gm[1]) : [];
    const temCab = function (R) { for (let i = 0; i < Math.min(R.length, 15); i++) { const H = R[i].map(paNorm_); if (H.indexOf('TIPO') >= 0 && H.indexOf('VALOR TOTAL') >= 0) return i; } return -1; };
    let hi = temCab(rows);
    if (hi < 0) { rows = paCsv_(id, '/gviz/tq?tqx=out:csv&headers=1&sheet=' + encodeURIComponent('BANCO DE DADOS')); hi = temCab(rows); }
    if (hi < 0) return { ok: false, msg: 'Não encontrei a aba BANCO DE DADOS (colunas TIPO e VALOR TOTAL) nesta planilha.' };
    const H = rows[hi].map(paNorm_), tira = [];
    H.forEach(function (h, i) { if (/SENHA/.test(h)) tira.push(i); });
    const banco = rows.slice(hi).map(function (r) { return r.filter(function (_, i) { return tira.indexOf(i) < 0; }); })
      .filter(function (r, i) { return i === 0 || r.some(function (x) { return String(x).trim() !== ''; }); });
    /* CONTROLE GERAL: saldo anterior (janeiro), saldo líquido e as categorias que o relatório somava */
    let ctl = null;
    try {
      const C = paCsv_(id, '/gviz/tq?tqx=out:csv&headers=0&sheet=' + encodeURIComponent('CONTROLE GERAL'));
      const lab = {}; let open = null, closing = null, year = paNum_((C[0] || [])[0]);
      C.forEach(function (r) {
        r.forEach(function (x, j) {
          const k = paNorm_(x); if (!k) return; if (j <= 2) lab[k] = 1;
          const nx = function () { for (let q = j + 1; q < r.length; q++) { const v = paNum_(r[q]); if (v != null) return v; } return null; };
          if (k === 'SALDO ANTERIOR' && open == null) open = nx();
          if (/^SALDO LIQUIDO EM CAIXA/.test(k) && closing == null) closing = nx();
        });
      });
      if (open != null) ctl = { year: year && year > 2000 && year < 2100 ? year : null, open: open, closing: closing, labels: Object.keys(lab) };
    } catch (err) {}
    return { ok: true, nome: nome, banco: banco, ctl: ctl, linhas: banco.length - 1 };
  } catch (err) { return { ok: false, msg: String(err && err.message || err) }; }
}

function apiFns_() { return { planilhaAntigaLer: planilhaAntigaLer, aniversariantesHoje: aniversariantesHoje, dadosCompletos: dadosCompletos, dadosToken: dadosToken, privCopiaAparelho: privCopiaAparelho, privCopiasListar: privCopiasListar, privCopiaLer: privCopiaLer, privRemovidosLer: privRemovidosLer, lancBackupsListar: lancBackupsListar, lancBackupLer: lancBackupLer, siglocChave: siglocChave, siglocPendentes: siglocPendentes, siglocMarcar: siglocMarcar, backupStatus: backupStatus, chatIaStatus: chatIaStatus, chatIaConfigurar: chatIaConfigurar, chatIaRemover: chatIaRemover, chatResumir: chatResumir, chatPushChave: chatPushChave, chatPushInscrever: chatPushInscrever, chatPushRemover: chatPushRemover, chatPushInfo: chatPushInfo, chatDireta: chatDireta, chatGrupoExcluir: chatGrupoExcluir, chatIaStatus: chatIaStatus, chatIaConfigurar: chatIaConfigurar, chatIaRemover: chatIaRemover, chatResumir: chatResumir, chatPushChave: chatPushChave, chatPushInscrever: chatPushInscrever, chatPushRemover: chatPushRemover, chatPushInfo: chatPushInfo, chatDireta: chatDireta, chatEntrar: chatEntrar, chatSair: chatSair, chatGrupos: chatGrupos, chatResumo: chatResumo, chatNovas: chatNovas, chatAntigas: chatAntigas, chatEnviar: chatEnviar, chatAnexoEnviar: chatAnexoEnviar, chamadaIniciar: chamadaIniciar, chamadaRecebida: chamadaRecebida, chamadaEstado: chamadaEstado, chamadaAtender: chamadaAtender, chamadaEncerrar: chamadaEncerrar, chatAnexoBaixar: chatAnexoBaixar, chatApagar: chatApagar, chatGrupoSalvar: chatGrupoSalvar, chatGrupoArquivar: chatGrupoArquivar, legislacaoListar: legislacaoListar, legislacaoSalvar: legislacaoSalvar, legislacaoBaixar: legislacaoBaixar, legislacaoRevogar: legislacaoRevogar, livroCaixaArquivar: livroCaixaArquivar, livroCaixaMes: livroCaixaMes, livroCaixaStatus: livroCaixaStatus, dossieFotoSalvar: dossieFotoSalvar, dossieFotos: dossieFotos, dossieDocSalvar: dossieDocSalvar, dossieListar: dossieListar, dossieBaixar: dossieBaixar, dossieResumo: dossieResumo, avisoSalvar: avisoSalvar, avisoExcluir: avisoExcluir, visitanteSalvar: visitanteSalvar, visitantesListar: visitantesListar, visitanteExcluir: visitanteExcluir, oracaoListar: oracaoListar, recQrCriar: recQrCriar, recQrListar: recQrListar, recQrGeral: recQrGeral, cultoAbrir: cultoAbrir, ebdRqEntrar: ebdRqEntrar, ebdPergMinhas: ebdPergMinhas, ebdPergSalvar: ebdPergSalvar, ebdPergListar: ebdPergListar, apresentadoMarcar: apresentadoMarcar, apresentadosListar: apresentadosListar, ebdRevistas: ebdRevistas, lerArea: lerArea, publicarArea: publicarArea, publicarSecao: publicarSecao, biblioteca: biblioteca, bibliotecaEnviar: bibliotecaEnviar, ebdPastas: ebdPastas, ebdLicaoSalvar: ebdLicaoSalvar, mantStatus: mantStatus, mantAssinar: mantAssinar, mantPago: mantPago, mantDecidir: mantDecidir, mantPendentes: mantPendentes, mantConfirmar: mantConfirmar, revistasListar: revistasListar, revistaBaixar: revistaBaixar, meuBoletim: meuBoletim, minhaCarteira: minhaCarteira, pinStatus: pinStatus, pinCriar: pinCriar, pinConferir: pinConferir, pinTrocar: pinTrocar, pinRedefinir: pinRedefinir, publicar: publicar, registrar: registrar, listarRegistros: listarRegistros, limparRegistros: limparRegistros, salvarPrivado: salvarPrivado, lerPrivado: lerPrivado, getMeta: getMeta, minhasContribuicoes: minhasContribuicoes }; }
function doPost(e) {
  try { backupCompleto_(false); } catch (err) {}
  try { anivPush_(); } catch (err) {}
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fns = apiFns_();
    if (!fns[body.fn]) return json_({ ok: false, msg: 'Fun\u00e7\u00e3o n\u00e3o permitida.' });
    const out = fns[body.fn].apply(null, body.args || []);
    return json_({ ok: true, out: out });
  } catch (err) { return json_({ ok: false, msg: String(err && err.message || err) }); }
}

/* ===================== EXECUTAR PELO EDITOR ===================== */

/* > Execute uma vez para autorizar o acesso ao Drive e conferir se esta tudo certo. */
function configurarPrimeiraVez() {
  const f = pasta_();
  Logger.log('Pasta de dados: ' + f.getName() + ' \u2192 ' + f.getUrl());
  Logger.log('Index.html do GitHub: ' + sincronizarIndex_(true));
  const ix = lerIndex_();
  if (ix.erro) { Logger.log('\u26a0\ufe0f ' + ix.erro.replace(/<[^>]+>/g, '')); return; }
  Logger.log('\u2705 Aplicativo completo (' + ix.origem + ', ' + ix.html.length + ' caracteres).');
  const txt = lerDadosTxt_(ix.html);
  const a = arquivo_(ARQ_DADOS);
  Logger.log(txt && a ? '\u2705 Dados da igreja prontos: ' + a.getUrl() : '\u26a0\ufe0f Dados da igreja n\u00e3o encontrados.');
  if (txt) { try { const o = JSON.parse(txt); Logger.log('   ' + (o.users || []).length + ' cadastros \u2022 ' + Math.round(txt.length / 1024) + ' KB \u2022 publicado em ' + new Date(Number(o.publishedAt) || 0).toLocaleString('pt-BR')); } catch (err) {} }
}

/* > Volta os dados do Drive para os que vieram dentro do Index.html (guarda uma copia dos atuais antes). */
function restaurarDadosDoIndex() {
  const ix = lerIndex_();
  if (ix.erro) throw new Error(ix.erro.replace(/<[^>]+>/g, ''));
  const m = ix.html.match(/\/\*__CUSTOM_STATE_START__\*\/var EMBEDDED_STATE=([\s\S]*?);\/\*__CUSTOM_STATE_END__\*\//);
  if (!m || m[1].trim() === 'null') throw new Error('Este Index.html n\u00e3o tem dados embutidos.');
  const o = JSON.parse(m[1]);
  if (o && o._publico) throw new Error('Este Index.html (vers\u00e3o 13 ou mais nova) n\u00e3o traz a lista de membros. Para voltar dados, use uma c\u00f3pia da pasta ' + PASTA_BACKUP + '.');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const atual = lerTxt_(ARQ_DADOS);
    if (atual) pasta_().createFile('backup_antes_de_restaurar_' + Date.now() + '.json', atual, 'application/json');
    o.submissions = [];
    o.publishedAt = Date.now();
    gravarTxt_(ARQ_DADOS, JSON.stringify(o));
    CacheService.getScriptCache().remove('meta');
  } finally { lock.releaseLock(); }
  Logger.log('\u2705 Dados restaurados do Index.html: ' + (o.users || []).length + ' cadastros. Abra o app de novo.');
}

/* > Recuperacao da senha master (veja NOVA_SENHA_MASTER no topo). */
function redefinirSenhaMaster() {
  if (!normalizePass_(NOVA_SENHA_MASTER)) throw new Error('Escreva a nova senha em NOVA_SENHA_MASTER (no topo) antes de executar.');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const st = lerJson_(ARQ_DADOS);
    if (!st) throw new Error('Arquivo de dados n\u00e3o encontrado. Execute configurarPrimeiraVez().');
    st.church = st.church || {};
    st.church.masterAdminPin = passHash_(NOVA_SENHA_MASTER);
    st.publishedAt = Date.now();
    gravarTxt_(ARQ_DADOS, JSON.stringify(st));
    CacheService.getScriptCache().remove('meta');
  } finally { lock.releaseLock(); }
  Logger.log('Senha master redefinida. Agora apague a senha de NOVA_SENHA_MASTER e salve o projeto.');
}

/* ===================== v10.103 — LEGISLAÇÕES ECLESIÁSTICAS VIGENTES (Secretaria) =====================
   ADALEX_DIGITAL_DADOS / LEGISLACAO_ECLESIASTICA / <tipo> / AAAA-MM-DD - <nome>
   Revogadas vão para LEGISLACAO_ECLESIASTICA / Revogadas (nada é apagado).
   Arquivos colocados direto na pasta pelo Drive também aparecem na lista. Mesma permissão do dossiê (secretaria/gestor). */
function legRaiz_() { return pastaUnica_(pasta_(), 'LEGISLACAO_ECLESIASTICA'); }
function legNome_(s) { return String(s || '').replace(/[\\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120); }
function legItem_(x, tipo, revog) { return { id: x.getId(), name: x.getName(), tipo: tipo || '', revogada: !!revog, data: x.getDateCreated().toISOString(), size: x.getSize(), mime: x.getMimeType(), desc: x.getDescription() || '' }; }
function legDentro_(file) {
  const raiz = legRaiz_().getId();
  let ps = file.getParents(), n = 0;
  while (ps.hasNext() && n < 4) { const p = ps.next(); if (p.getId() === raiz) return true; ps = p.getParents(); n++; }
  return false;
}
function legislacaoListar(cred) {
  const st = estadoAtual_();
  if (!dzQuem_(st, cred)) return { ok: false, msg: 'Sem permissão.' };
  const raiz = legRaiz_(), itens = [];
  const a = raiz.getFiles(); while (a.hasNext()) { const x = a.next(); if (!x.isTrashed()) itens.push(legItem_(x, '', false)); }
  const s = raiz.getFolders();
  while (s.hasNext()) {
    const p = s.next(); if (p.isTrashed()) continue;
    const rv = p.getName() === 'Revogadas', b = p.getFiles();
    while (b.hasNext()) { const x = b.next(); if (!x.isTrashed()) itens.push(legItem_(x, rv ? '' : p.getName(), rv)); }
  }
  itens.sort(function (x, y) { return x.data < y.data ? 1 : -1; });
  return { ok: true, url: raiz.getUrl(), itens: itens };
}
function legislacaoSalvar(cred, tipo, nome, mime, b64, desc) {
  const st = estadoAtual_();
  const u = dzQuem_(st, cred);
  if (!u) return { ok: false, msg: 'Sem permissão para salvar legislação.' };
  b64 = String(b64 || '').replace(/^data:[^,]*,/, '');
  if (!b64 || b64.length > 34000000) return { ok: false, msg: 'Arquivo vazio ou grande demais (máximo 25 MB). Coloque arquivos maiores direto na pasta do Drive.' };
  const pt = pastaUnica_(legRaiz_(), legNome_(tipo) || 'Outros');
  nome = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd') + ' - ' + (legNome_(nome) || 'Documento');
  const f = pt.createFile(Utilities.newBlob(Utilities.base64Decode(b64), String(mime || 'application/octet-stream'), nome));
  try { f.setDescription(String(desc || '').slice(0, 900) + (u.name ? ' — enviado por ' + u.name : '')); } catch (err) {}
  ebdRestrito_(f);
  return { ok: true, item: legItem_(f, legNome_(tipo) || 'Outros', false) };
}
function legislacaoBaixar(cred, id) {
  const st = estadoAtual_();
  if (!dzQuem_(st, cred)) return { ok: false, msg: 'Sem permissão.' };
  const f = DriveApp.getFileById(String(id || ''));
  if (f.isTrashed() || !legDentro_(f)) return { ok: false, msg: 'Arquivo fora da pasta de legislação.' };
  const b = f.getBlob();
  return { ok: true, name: f.getName(), mime: b.getContentType(), b64: Utilities.base64Encode(b.getBytes()) };
}
function legislacaoRevogar(cred, id) {
  const st = estadoAtual_();
  if (!dzQuem_(st, cred)) return { ok: false, msg: 'Sem permissão.' };
  const f = DriveApp.getFileById(String(id || ''));
  if (f.isTrashed() || !legDentro_(f)) return { ok: false, msg: 'Arquivo fora da pasta de legislação.' };
  f.moveTo(pastaUnica_(legRaiz_(), 'Revogadas'));
  return { ok: true };
}

/* ===================== v10.108 — WHATSADALEX: CHAT INTERNO COM GRUPOS E REUNIÃO POR VÍDEO =====================
   Grupos: adalex_chat.json (nunca apagados: "Excluir" só arquiva).
   Mensagens: um arquivo por grupo, adalex_chat_<id>.json (últimas CHAT_MAX_ARQ). As mais recentes ficam também no cache
   para o app buscar a cada poucos segundos sem ler o Drive.
   Quem entra: membro com CPF + senha de 4 dígitos, senha pessoal ou senha master. O servidor devolve um "passe" (token)
   guardado no aparelho, para não pedir a senha de novo.
   Quem participa de um grupo: "Igreja toda", ou vínculo com Diretoria / equipe de um departamento, ou escolhido pelo nome.
   Gestor cria, edita e arquiva grupos; administradores do grupo escolhem os participantes.
   Vídeo: cada grupo tem uma sala própria no Jitsi Meet (gratuito), aberta pelo app. */
const ARQ_CHAT = 'adalex_chat.json';
const CHAT_MAX_ARQ = 1500, CHAT_TOK_DIAS = 120;
function chatArq_(gid) { return 'adalex_chat_' + String(gid || '').replace(/[^\w-]/g, '') + '.json'; }
function chatRand_(n) { const a = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < n; i++) s += a.charAt(Math.floor(Math.random() * a.length)); return s; }
function chatGruposLer_() {
  const c = CacheService.getScriptCache(), v = c.get('chat_grupos');
  if (v) { try { return JSON.parse(v); } catch (err) {} }
  let o = null; try { o = lerJson_(ARQ_CHAT); } catch (err) {}
  if (!o || typeof o !== 'object') o = { grupos: [] };
  if (!Array.isArray(o.grupos)) o.grupos = [];
  try { c.put('chat_grupos', JSON.stringify(o), 21600); } catch (err) {}
  return o;
}
function chatGruposGravar_(o) {
  gravarTxt_(ARQ_CHAT, JSON.stringify(o));
  const c = CacheService.getScriptCache();
  try { c.put('chat_grupos', JSON.stringify(o), 21600); } catch (err) { c.remove('chat_grupos'); }
  c.put('chat_gv', String(Date.now()), 21600);
}
/* quem é a pessoa (precisa ser um cadastro de membro) */
function chatQuem_(st, cred) {
  cred = (cred && typeof cred === 'object') ? cred : { senha: cred };
  const u = quemEdita_(st, cred);
  if (!u) return { erro: '❌ Senha incorreta.' };
  const us = st.users || [];
  let p = null;
  if (u.master) { p = us.filter(function (x) { return x && x.id === String(cred.uid || 'u1'); })[0] || us.filter(function (x) { return x && x.id === 'u1'; })[0] || { id: 'u1', name: 'Administrador' }; }
  else if (u.id) p = u;
  else if (cred.uid && podePublicar_(st, u)) p = us.filter(function (x) { return x && x.id === String(cred.uid); })[0] || null;
  if (!p || !p.id) return { erro: 'Entre no app com o seu CPF (conta pessoal) para usar o WhatsAdalex.' };
  const gestor = !!(u.master || podePublicar_(st, u) || p.role === 'admin_geral' || podePublicar_(st, p));
  return { uid: p.id, nome: p.name || 'Membro', gestor: gestor };
}
function chatTokLer_(tok) {
  tok = String(tok || '');
  if (!/^[\w]{20,40}$/.test(tok)) return null;
  const c = CacheService.getScriptCache(), k = 'cht_' + tok;
  let v = c.get(k);
  if (!v) { v = props_().getProperty(k); if (v) try { c.put(k, v, 21600); } catch (err) {} }
  if (!v) return null;
  try { const o = JSON.parse(v); if (!o || o.exp < Date.now()) return null; return o; } catch (err) { return null; }
}
function chatTokLimpar_() {
  try {
    const p = props_(), all = p.getProperties(), agora = Date.now();
    Object.keys(all).forEach(function (k) { if (k.indexOf('cht_') === 0) { try { if (JSON.parse(all[k]).exp < agora) p.deleteProperty(k); } catch (err) { p.deleteProperty(k); } } });
  } catch (err) {}
}
function chatMembro_(st, g, u) {
  if (!g || !u) return false;
  if ((g.membros || []).indexOf(u.id) >= 0 || (g.admins || []).indexOf(u.id) >= 0) return true;
  if ((g.fora || []).indexOf(u.id) >= 0) return false;
  return (g.vinculos || []).some(function (v) {
    if (v === 'todos') return true;
    try { return vpGrupo_(st, String(v), u); } catch (err) { return false; }
  });
}
/* lista de grupos da pessoa (guardada 10 min no cache para a busca rápida de mensagens) */
function chatMeus_(tk, st) {
  const c = CacheService.getScriptCache(), k = 'chg_' + tk.uid, gv = c.get('chat_gv') || '0';
  if (!st) { const v = c.get(k); if (v) { try { const o = JSON.parse(v); if (o.gv === gv) return o.ids; } catch (err) {} } }
  st = st || lerJson_(ARQ_DADOS) || {};
  const u = (st.users || []).filter(function (x) { return x && x.id === tk.uid; })[0] || { id: tk.uid, name: tk.nome };
  const ids = chatGruposLer_().grupos.filter(function (g) { return g && !g.arquivado && (g.dm ? (g.membros || []).indexOf(tk.uid) >= 0 : (tk.gestor || chatMembro_(st, g, u))); }).map(function (g) { return g.id; });
  try { c.put(k, JSON.stringify({ gv: gv, ids: ids }), 600); } catch (err) {}
  return ids;
}
function chatMsgsLer_(gid) {
  const c = CacheService.getScriptCache(), v = c.get('chm_' + gid);
  if (v) { try { return JSON.parse(v); } catch (err) {} }
  let L = []; try { L = JSON.parse(lerTxt_(chatArq_(gid)) || '[]'); } catch (err) { L = []; }
  if (!Array.isArray(L)) L = [];
  chatCachePor_(gid, L);
  return chatCorte_(L);
}
function chatCorte_(L) {
  let out = L.slice(-200), t = JSON.stringify(out);
  while (out.length > 20 && t.length > 90000) { out = out.slice(Math.ceil(out.length / 4)); t = JSON.stringify(out); }
  return out;
}
function chatCachePor_(gid, L) {
  const c = CacheService.getScriptCache(), cut = chatCorte_(L);
  try { c.put('chm_' + gid, JSON.stringify(cut), 21600); } catch (err) { c.remove('chm_' + gid); }
  const u = L[L.length - 1];
  try { c.put('chl_' + gid, JSON.stringify(u ? { id: u.id, at: u.at, nome: u.nome, uid: u.uid, txt: u.apagada ? '' : String(u.txt || '').slice(0, 80), tipo: u.tipo || '' } : {}), 21600); } catch (err) {}
}
function chatUltima_(gid) {
  const v = CacheService.getScriptCache().get('chl_' + gid);
  if (v) { try { return JSON.parse(v); } catch (err) {} }
  const L = chatMsgsLer_(gid), u = L[L.length - 1];
  return u ? { id: u.id, at: u.at, nome: u.nome, uid: u.uid, txt: u.apagada ? '' : String(u.txt || '').slice(0, 80), tipo: u.tipo || '' } : {};
}
function chatSessao_(tok) {
  const tk = chatTokLer_(tok);
  if (!tk) return { erro: { ok: false, token: true, msg: 'Entre de novo no WhatsAdalex.' } };
  return { tk: tk };
}
function chatPodeGerir_(tk, g) { if (g && g.dm) return false; return !!(tk.gestor || (g && (g.admins || []).indexOf(tk.uid) >= 0)); }

/* ---- funções chamadas pelo app ---- */
function chatEntrar(cred) {
  const st = lerJson_(ARQ_DADOS);
  if (!st) return { ok: false, msg: 'Ainda não há dados publicados.' };
  const q = chatQuem_(st, cred);
  if (q.erro) return { ok: false, senha: true, msg: q.erro };
  if (Math.random() < 0.05) chatTokLimpar_();
  const tok = chatRand_(32), o = { uid: q.uid, nome: q.nome, gestor: q.gestor, exp: Date.now() + CHAT_TOK_DIAS * 86400000 };
  props_().setProperty('cht_' + tok, JSON.stringify(o));
  return { ok: true, token: tok, uid: q.uid, nome: q.nome, gestor: q.gestor, push: true };
}
function chatSair(tok) { try { props_().deleteProperty('cht_' + String(tok || '')); CacheService.getScriptCache().remove('cht_' + String(tok || '')); } catch (err) {} return { ok: true }; }
function chatGrupos(tok) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  const st = lerJson_(ARQ_DADOS) || {};
  /* o gestor e a função podem mudar: confere de novo */
  const u = (st.users || []).filter(function (x) { return x && x.id === s.tk.uid; })[0];
  if (u) { s.tk.nome = u.name || s.tk.nome; }
  const ids = chatMeus_(s.tk, st), G = chatGruposLer_().grupos;
  const nomeDe = function (id) { const x = (st.users || []).filter(function (y) { return y && y.id === id; })[0]; return x ? x.name : 'Membro'; };
  const out = G.filter(function (g) { return g && (ids.indexOf(g.id) >= 0 || (s.tk.gestor && g.arquivado && !g.dm)); }).map(function (g) {
    if (g.dm) { const o2 = (g.membros || []).filter(function (x) { return x !== s.tk.uid; })[0] || ''; return { id: g.id, dm: true, outro: o2, nome: nomeDe(o2), icone: '👤', sala: g.sala, criadoEm: g.criadoEm || 0, pode: false, ultima: chatUltima_(g.id) }; }
    return { id: g.id, nome: g.nome, icone: g.icone || '', cor: g.cor || '', desc: g.desc || '', vinculos: g.vinculos || [], membros: g.membros || [], admins: g.admins || [], fora: g.fora || [],
      arquivado: !!g.arquivado, sala: g.sala, criadoEm: g.criadoEm || 0, pode: chatPodeGerir_(s.tk, g), soAdmins: !!g.soAdmins, ultima: chatUltima_(g.id) };
  });
  return { ok: true, uid: s.tk.uid, nome: s.tk.nome, gestor: s.tk.gestor, grupos: out };
}
/* resumo leve (só última mensagem de cada grupo) para o aviso de mensagens novas */
function chatResumo(tok) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  const ids = chatMeus_(s.tk, null), out = {};
  ids.forEach(function (id) { out[id] = chatUltima_(id); try { if (out[id] && out[id].at) chatRecMarcar_(id, s.tk.uid, out[id].at, 0); } catch (err) {} });
  return { ok: true, ultimas: out, gv: CacheService.getScriptCache().get('chat_gv') || '0' };
}
function chatNovas(tok, gid, desdeAt, lido, rv) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  gid = String(gid || '');
  if (chatMeus_(s.tk, null).indexOf(gid) < 0) return { ok: false, fora: true, msg: 'Você não participa deste grupo.' };
  const d = Number(desdeAt) || 0, L = chatMsgsLer_(gid);
  const out = { ok: true, itens: d ? L.filter(function (m) { return (m.at || 0) > d || (m.ed || 0) > d; }) : L };
  try {
    const u = L[L.length - 1];
    if (u) chatRecMarcar_(gid, s.tk.uid, u.at, (lido === 0 || lido === false || lido === '0') ? 0 : u.at);
    const r = chatRecDe_(gid);
    if (r.rv !== String(rv || '')) { out.rec = r.rec; }
    out.rv = r.rv;
  } catch (err) {}
  return out;
}
function chatAntigas(tok, gid, antesAt) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  gid = String(gid || '');
  if (chatMeus_(s.tk, null).indexOf(gid) < 0) return { ok: false, fora: true, msg: 'Você não participa deste grupo.' };
  let L = []; try { L = JSON.parse(lerTxt_(chatArq_(gid)) || '[]'); } catch (err) {}
  const a = Number(antesAt) || Date.now();
  L = (L || []).filter(function (m) { return (m.at || 0) < a; });
  return { ok: true, itens: L.slice(-150), mais: L.length > 150 };
}
function chatEnviar(tok, gid, txt, cid, tipo) { return chatPor_(tok, gid, txt, cid, tipo === 'arquivo' ? '' : tipo, null); }
function chatPor_(tok, gid, txt, cid, tipo, arq) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  gid = String(gid || '');
  txt = String(txt || '').replace(/\r\n?/g, '\n').trim();
  if (!txt) return { ok: false, msg: 'Mensagem vazia.' };
  const maxT = tipo === 'resumo' ? 12000 : 4000;
  if (txt.length > maxT) txt = txt.slice(0, maxT);
  if (chatMeus_(s.tk, null).indexOf(gid) < 0) return { ok: false, fora: true, msg: 'Você não participa deste grupo.' };
  const g = chatGruposLer_().grupos.filter(function (x) { return x && x.id === gid; })[0];
  if (!g || g.arquivado) return { ok: false, msg: 'Grupo arquivado.' };
  if (g.soAdmins && !chatPodeGerir_(s.tk, g)) return { ok: false, msg: 'Neste grupo só os administradores enviam mensagens.' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    let L = []; try { L = JSON.parse(lerTxt_(chatArq_(gid)) || '[]'); } catch (err) { L = []; }
    if (!Array.isArray(L)) L = [];
    cid = String(cid || '').slice(0, 40);
    const ja = cid ? L.filter(function (m) { return m && m.cid === cid; })[0] : null;
    if (ja) return { ok: true, item: ja };
    const last = L[L.length - 1];
    let at = Date.now(); if (last && last.at >= at) at = last.at + 1;
    const m = { id: 'm' + at.toString(36) + chatRand_(4), cid: cid, uid: s.tk.uid, nome: s.tk.nome, txt: txt, at: at };
    if (tipo === 'video' || tipo === 'resumo') m.tipo = tipo;
    if (arq && tipo === 'arquivo') { m.tipo = 'arquivo'; m.arq = arq; }
    if (tipo === 'chamada' && arq && arq.cha) { m.tipo = 'chamada'; m.cha = arq.cha; }
    L.push(m);
    while (L.length > CHAT_MAX_ARQ) L.shift();
    gravarTxt_(chatArq_(gid), JSON.stringify(L));
    chatCachePor_(gid, L);
    lock.releaseLock();
    try { chatRecMarcar_(gid, s.tk.uid, at, at); } catch (err) {}
    try { chatPushEnviar_(g, m); } catch (err) {}
    return { ok: true, item: m };
  } finally { lock.releaseLock(); }
}
function chatApagar(tok, gid, mid) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  gid = String(gid || '');
  const g = chatGruposLer_().grupos.filter(function (x) { return x && x.id === gid; })[0];
  if (!g) return { ok: false, msg: 'Grupo não encontrado.' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    let L = []; try { L = JSON.parse(lerTxt_(chatArq_(gid)) || '[]'); } catch (err) { L = []; }
    const m = L.filter(function (x) { return x && x.id === mid; })[0];
    if (!m) return { ok: true };
    if (m.uid !== s.tk.uid && !chatPodeGerir_(s.tk, g)) return { ok: false, msg: 'Só quem enviou (ou o administrador do grupo) pode apagar.' };
    /* a mensagem não some do arquivo: fica marcada como apagada (o texto vai para "orig", só no Drive) */
    m.orig = m.orig || m.txt; m.txt = ''; m.apagada = true; m.apagadaPor = s.tk.nome; m.ed = Date.now();
    gravarTxt_(chatArq_(gid), JSON.stringify(L));
    chatCachePor_(gid, L);
    const cp = {}; Object.keys(m).forEach(function (k) { if (k !== 'orig') cp[k] = m[k]; });
    return { ok: true, item: cp };
  } finally { lock.releaseLock(); }
}
function chatGrupoSalvar(tok, txt) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  let n; try { n = JSON.parse(txt); } catch (err) { return { ok: false, msg: 'Dados inválidos.' }; }
  if (!n || !String(n.nome || '').trim() || String(txt).length > 60000) return { ok: false, msg: 'Informe o nome do grupo.' };
  const lim = function (a) { return (Array.isArray(a) ? a : []).map(String).filter(function (x, i, A) { return x && A.indexOf(x) === i; }).slice(0, 2000); };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    CacheService.getScriptCache().remove('chat_grupos');
    const o = chatGruposLer_();
    const i = n.id ? o.grupos.findIndex(function (g) { return g && g.id === n.id; }) : -1;
    if (i < 0) {
      if (!s.tk.gestor) return { ok: false, permissao: true, msg: 'Só o gestor cria grupos.' };
      /* v12.0: não cria dois grupos com o mesmo nome (o "Criar grupos sugeridos" tocado duas vezes duplicava) */
      const nk = function (x) { return String(x || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' '); };
      const ja = o.grupos.filter(function (x) { return x && !x.dm && nk(x.nome) === nk(n.nome); })[0];
      if (ja) return { ok: false, duplicado: true, item: ja, msg: 'Já existe um grupo chamado “' + ja.nome + '”' + (ja.arquivado ? ' (arquivado — reative em Grupos arquivados).' : '.') };
      const g = { id: 'g' + Date.now().toString(36) + chatRand_(3), nome: String(n.nome).trim().slice(0, 60), icone: String(n.icone || '💬').slice(0, 8), cor: String(n.cor || '').slice(0, 20), desc: String(n.desc || '').slice(0, 300),
        vinculos: lim(n.vinculos), membros: lim(n.membros), admins: lim(n.admins), fora: lim(n.fora), soAdmins: !!n.soAdmins,
        sala: 'AdalexDigital-' + chatRand_(18), criadoPor: s.tk.nome, criadoEm: Date.now() };
      o.grupos.push(g);
      chatGruposGravar_(o);
      return { ok: true, item: g };
    }
    const g = o.grupos[i];
    if (!chatPodeGerir_(s.tk, g)) return { ok: false, permissao: true, msg: 'Só o gestor ou o administrador do grupo pode alterar.' };
    g.membros = lim(n.membros); g.fora = lim(n.fora);
    if (s.tk.gestor) {
      g.nome = String(n.nome).trim().slice(0, 60); g.icone = String(n.icone || g.icone || '💬').slice(0, 8); g.cor = String(n.cor || '').slice(0, 20); g.desc = String(n.desc || '').slice(0, 300);
      g.vinculos = lim(n.vinculos); g.admins = lim(n.admins); g.soAdmins = !!n.soAdmins;
      if (n.arquivado === false) g.arquivado = false;
      if (n.novaSala) g.sala = 'AdalexDigital-' + chatRand_(18);
    }
    g.editadoPor = s.tk.nome; g.editadoEm = Date.now();
    chatGruposGravar_(o);
    return { ok: true, item: g };
  } finally { lock.releaseLock(); }
}
/* "Excluir" só arquiva: o grupo e as mensagens continuam guardados no Drive e o gestor pode reativar */
function chatGrupoArquivar(tok, gid) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  if (!s.tk.gestor) return { ok: false, permissao: true, msg: 'Só o gestor arquiva grupos.' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    CacheService.getScriptCache().remove('chat_grupos');
    const o = chatGruposLer_(), g = o.grupos.filter(function (x) { return x && x.id === gid; })[0];
    if (!g || g.dm) return { ok: false, msg: 'Grupo não encontrado.' };
    g.arquivado = true; g.arquivadoPor = s.tk.nome; g.arquivadoEm = Date.now();
    chatGruposGravar_(o);
    return { ok: true };
  } finally { lock.releaseLock(); }
}

/* ===================== v11.0 — WHATSADALEX: NOTIFICAÇÕES NO CELULAR (Web Push) E CONVERSAS DIRETAS =====================
   Sem conta externa: o próprio servidor cria a chave das notificações (VAPID, curva P-256) na primeira vez e guarda
   nas Propriedades do script. Cada mensagem enviada avisa o celular de quem está no grupo (ou na conversa direta),
   mesmo com o app fechado. O aviso vai sem texto; o celular busca o resumo aqui (chatPushInfo) e mostra a notificação.
   Inscrições: adalex_push.json { uid: [ { e: endpoint, at } ] } — endereços que o serviço de push recusa (404/410) saem. */
const ARQ_PUSH = 'adalex_push.json';
const EC_ = (function () {
  const B = function (h) { return BigInt('0x' + h); };
  return { p: B('ffffffff00000001000000000000000000000000ffffffffffffffffffffffff'), n: B('ffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'),
    gx: B('6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), gy: B('4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5') };
})();
function ecMod_(a, m) { const r = a % m; return r < BigInt(0) ? r + m : r; }
function ecInv_(a, m) { let lm = BigInt(1), hm = BigInt(0), low = ecMod_(a, m), high = m; while (low > BigInt(1)) { const r = high / low; const nm = hm - lm * r, nw = high - low * r; hm = lm; lm = nm; high = low; low = nw; } return ecMod_(lm, m); }
/* pontos em coordenadas jacobianas [X, Y, Z] */
function ecDbl_(P) {
  const p = EC_.p, Z0 = BigInt(0); if (P[1] === Z0 || P[2] === Z0) return [Z0, BigInt(1), Z0];
  const X = P[0], Y = P[1], Z = P[2], YY = Y * Y % p, S = BigInt(4) * X * YY % p, ZZ = Z * Z % p;
  const M = ecMod_(BigInt(3) * (X - ZZ) * (X + ZZ), p);
  const X3 = ecMod_(M * M - BigInt(2) * S, p), Y3 = ecMod_(M * (S - X3) - BigInt(8) * YY * YY, p), Z3 = BigInt(2) * Y * Z % p;
  return [X3, Y3, Z3];
}
function ecAdd_(P, Q) {
  const p = EC_.p, Z0 = BigInt(0);
  if (P[2] === Z0) return Q; if (Q[2] === Z0) return P;
  const Z1Z1 = P[2] * P[2] % p, Z2Z2 = Q[2] * Q[2] % p;
  const U1 = P[0] * Z2Z2 % p, U2 = Q[0] * Z1Z1 % p, S1 = P[1] * Q[2] % p * Z2Z2 % p, S2 = Q[1] * P[2] % p * Z1Z1 % p;
  if (U1 === U2) return S1 === S2 ? ecDbl_(P) : [Z0, BigInt(1), Z0];
  const H = ecMod_(U2 - U1, p), R = ecMod_(S2 - S1, p), HH = H * H % p, HHH = H * HH % p, V = U1 * HH % p;
  const X3 = ecMod_(R * R - HHH - BigInt(2) * V, p), Y3 = ecMod_(R * (V - X3) - S1 * HHH, p), Z3 = P[2] * Q[2] % p * H % p;
  return [X3, Y3, Z3];
}
function ecMul_(k) {
  let R = [BigInt(0), BigInt(1), BigInt(0)], Q = [EC_.gx, EC_.gy, BigInt(1)];
  while (k > BigInt(0)) { if (k & BigInt(1)) R = ecAdd_(R, Q); Q = ecDbl_(Q); k = k >> BigInt(1); }
  const zi = ecInv_(R[2], EC_.p), zi2 = zi * zi % EC_.p;
  return [R[0] * zi2 % EC_.p, R[1] * zi2 % EC_.p * zi % EC_.p];
}
function ecBytes_(x) { let h = x.toString(16); while (h.length < 64) h = '0' + h; const o = []; for (let i = 0; i < 64; i += 2) o.push(parseInt(h.substr(i, 2), 16)); return o; }
function ecHex_(bytes) { return bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }
function ecSigned_(arr) { return arr.map(function (b) { b = b & 255; return b > 127 ? b - 256 : b; }); }
function b64u_(bytes) { return Utilities.base64EncodeWebSafe(ecSigned_(bytes)).replace(/=+$/, ''); }
function ecSha_(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8).map(function (b) { return b & 255; }); }
function ecRand_() { const n1 = EC_.n - BigInt(1); return ecMod_(BigInt('0x' + ecHex_(ecSha_(Utilities.getUuid() + Utilities.getUuid() + Date.now() + Math.random()))), n1) + BigInt(1); }
function vapid_() {
  const p = props_();
  let d = p.getProperty('VAPID_D'), pub = p.getProperty('VAPID_PUB');
  if (!d || !pub) {
    const k = ecRand_(), Q = ecMul_(k);
    d = k.toString(16); pub = b64u_([4].concat(ecBytes_(Q[0]), ecBytes_(Q[1])));
    p.setProperty('VAPID_D', d); p.setProperty('VAPID_PUB', pub);
  }
  return { d: BigInt('0x' + d), pub: pub };
}
function ecAssinar_(txt, d) {
  const e = BigInt('0x' + ecHex_(ecSha_(txt))), n = EC_.n;
  for (let t = 0; t < 20; t++) {
    const k = ecRand_(), R = ecMul_(k), r = ecMod_(R[0], n);
    if (r === BigInt(0)) continue;
    const s = ecMod_(ecInv_(k, n) * (e + r * d), n);
    if (s === BigInt(0)) continue;
    return b64u_(ecBytes_(r).concat(ecBytes_(s)));
  }
  throw new Error('assinatura falhou');
}
function pushJwt_(aud) {
  const c = CacheService.getScriptCache(), k = 'pjwt_' + ecHex_(ecSha_(aud)).slice(0, 20), v = c.get(k);
  if (v) return v;
  const V = vapid_();
  let sub = ''; try { sub = ScriptApp.getService().getUrl() || ''; } catch (err) {}
  if (!/^https:/.test(sub)) sub = 'https://github.com/VidalPM/ADALEX_APP';
  const enc = function (o) { return Utilities.base64EncodeWebSafe(JSON.stringify(o), Utilities.Charset.UTF_8).replace(/=+$/, ''); };
  const body = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud: aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: sub });
  const jwt = body + '.' + ecAssinar_(body, V.d);
  c.put(k, jwt, 6 * 3600);
  return jwt;
}
function pushLer_() { try { const o = lerJson_(ARQ_PUSH); return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {}; } catch (err) { return {}; } }
function pushOrigem_(url) { const m = String(url || '').match(/^(https:\/\/[^\/]+)/); return m ? m[1] : ''; }
function pushPermitido_(url) { return /^https:\/\/([\w-]+\.)*(googleapis\.com|push\.apple\.com|mozilla\.com|mozaws\.net|notify\.windows\.com)\//.test(String(url || '')); }

function chatPushChave(tok) { const s = chatSessao_(tok); if (s.erro) return s.erro; return { ok: true, chave: vapid_().pub }; }
function chatPushInscrever(tok, subTxt) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  let sub; try { sub = JSON.parse(subTxt); } catch (err) { return { ok: false, msg: 'Inscrição inválida.' }; }
  const e = String((sub && sub.endpoint) || '');
  if (!pushPermitido_(e) || e.length > 1200) return { ok: false, msg: 'Endereço de notificação não reconhecido.' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const P = pushLer_();
    Object.keys(P).forEach(function (u) { if (u !== s.tk.uid) { P[u] = (P[u] || []).filter(function (x) { return x.e !== e; }); if (!P[u].length) delete P[u]; } });
    const L = (P[s.tk.uid] || []).filter(function (x) { return x.e !== e; });
    L.push({ e: e, at: Date.now(), ua: String((sub && sub.ua) || '').slice(0, 60) });
    while (L.length > 6) L.shift();
    P[s.tk.uid] = L;
    gravarTxt_(ARQ_PUSH, JSON.stringify(P));
    return { ok: true, aparelhos: L.length };
  } finally { lock.releaseLock(); }
}
function chatPushRemover(tok, endpoint) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const P = pushLer_(); P[s.tk.uid] = (P[s.tk.uid] || []).filter(function (x) { return x.e !== String(endpoint || ''); });
    if (!P[s.tk.uid].length) delete P[s.tk.uid];
    gravarTxt_(ARQ_PUSH, JSON.stringify(P));
    return { ok: true };
  } finally { lock.releaseLock(); }
}
/* o celular pergunta o que chegou (últimas 15 mensagens avisadas, guardadas 6 h) */
function chatPushInfo(tok, desde) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  let L = []; try { L = JSON.parse(CacheService.getScriptCache().get('psh_' + s.tk.uid) || '[]'); } catch (err) {}
  const d = Number(desde) || 0, novos = L.filter(function (x) { return x.at > d; });
  try { const mx = {}; novos.forEach(function (x) { if (x.g && x.at > (mx[x.g] || 0)) mx[x.g] = x.at; }); Object.keys(mx).forEach(function (g) { chatRecMarcar_(g, s.tk.uid, mx[g], 0); }); } catch (err) {}
  return { ok: true, itens: novos, ultimo: L[L.length - 1] || null };
}
function chatPushEnviar_(g, m) {
  if (m.tipo === 'chamada' && !m.toque && !(m.cha && m.cha.st === 'perdida')) return;
  const P = pushLer_(), uids = Object.keys(P).filter(function (u) { return u !== m.uid && (!m.para || u === m.para) && (P[u] || []).length; });
  if (!uids.length) return;
  let st = null;
  const quer = uids.filter(function (uid) {
    if (g.dm) return (g.membros || []).indexOf(uid) >= 0;
    if ((g.membros || []).indexOf(uid) >= 0 || (g.admins || []).indexOf(uid) >= 0) return true;
    if (!st) st = lerJson_(ARQ_DADOS) || {};
    const u = (st.users || []).filter(function (x) { return x && x.id === uid; })[0];
    return !!(u && chatMembro_(st, g, u));
  });
  if (!quer.length) return;
  const c = CacheService.getScriptCache(), V = vapid_(), reqs = [], alvo = [];
  const item = { g: g.id, gn: g.dm ? '' : g.nome, gi: g.icone || '', n: m.nome, t: m.tipo === 'video' ? '📹 ' + m.txt : String(m.txt || '').slice(0, 140), at: m.at, dm: !!g.dm };
  if (m.toque) { item.c = m.toque; item.t = '📞'; } else if (m.tipo === 'chamada') item.t = '📞 perdida';
  quer.forEach(function (uid) {
    let L = []; try { L = JSON.parse(c.get('psh_' + uid) || '[]'); } catch (err) {}
    L.push(item); while (L.length > 15) L.shift();
    try { c.put('psh_' + uid, JSON.stringify(L), 21600); } catch (err) {}
    /* no máximo um aviso a cada 8 s por pessoa e conversa: o celular junta as mensagens */
    const kk = 'pshg_' + uid + '_' + g.id;
    if (!m.toque) { if (c.get(kk)) return; c.put(kk, '1', 8); }
    (P[uid] || []).forEach(function (x) {
      const aud = pushOrigem_(x.e); if (!aud || !pushPermitido_(x.e)) return;
      let jwt; try { jwt = pushJwt_(aud); } catch (err) { return; }
      reqs.push({ url: x.e, method: 'post', payload: '', contentType: 'application/octet-stream', muteHttpExceptions: true,
        headers: { TTL: m.toque ? '60' : '86400', Urgency: 'high', Authorization: 'vapid t=' + jwt + ', k=' + V.pub } });
      alvo.push([uid, x.e]);
    });
  });
  if (!reqs.length) return;
  let R = []; try { R = UrlFetchApp.fetchAll(reqs); } catch (err) { return; }
  const mortos = [];
  R.forEach(function (r, i) { const code = r.getResponseCode(); if (code === 404 || code === 410) mortos.push(alvo[i]); });
  if (mortos.length) {
    const P2 = pushLer_();
    mortos.forEach(function (a) { P2[a[0]] = (P2[a[0]] || []).filter(function (x) { return x.e !== a[1]; }); if (!P2[a[0]].length) delete P2[a[0]]; });
    gravarTxt_(ARQ_PUSH, JSON.stringify(P2));
  }
}
/* conversa direta entre duas pessoas: um "grupo" fechado com as duas (o gestor não vê) */
function chatDireta(tok, outro) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  outro = String(outro || '');
  if (!outro || outro === s.tk.uid) return { ok: false, msg: 'Escolha outra pessoa.' };
  const st = lerJson_(ARQ_DADOS) || {};
  const u2 = (st.users || []).filter(function (x) { return x && x.id === outro; })[0];
  if (!u2) return { ok: false, msg: 'Pessoa não encontrada.' };
  const par = [s.tk.uid, outro].sort(), id = 'gd_' + ecHex_(ecSha_(par.join('|'))).slice(0, 20);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    CacheService.getScriptCache().remove('chat_grupos');
    const o = chatGruposLer_();
    let g = o.grupos.filter(function (x) { return x && x.id === id; })[0];
    if (!g) {
      g = { id: id, dm: true, nome: '', icone: '👤', vinculos: [], membros: par, admins: [], fora: [], sala: 'AdalexDigital-' + chatRand_(18), criadoPor: s.tk.nome, criadoEm: Date.now() };
      o.grupos.push(g); chatGruposGravar_(o);
    }
    return { ok: true, item: g };
  } finally { lock.releaseLock(); }
}

/* ===================== v11.0 — WHATSADALEX: RESUMO DE REUNIÃO COM IA (Gemini) =====================
   O gestor cadastra a conta Google e a chave gratuita do Google AI Studio (aistudio.google.com/apikey).
   A chave fica só aqui, nas Propriedades do script (IA_KEY); o app nunca recebe a chave.
   A gravação da reunião (áudio) é enviada pelo app; o Gemini devolve o resumo, que vai para o grupo
   e para o Drive: ADALEX_DIGITAL_DADOS / RESUMOS_REUNIOES / <grupo> / AAAA-MM-DD HHmm - Resumo.txt
   O modelo é escolhido sozinho (o "flash" estável mais novo da lista do Google), porque os nomes mudam com o tempo. */
const IA_API = 'https://generativelanguage.googleapis.com';
function iaModelos_(key) {
  const r = UrlFetchApp.fetch(IA_API + '/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) { let m = ''; try { m = JSON.parse(r.getContentText()).error.message; } catch (err) {} return { erro: 'Chave recusada pelo Google (' + r.getResponseCode() + ') ' + m }; }
  const L = (JSON.parse(r.getContentText()).models || []).filter(function (m) { return (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0; }).map(function (m) { return String(m.name || '').replace(/^models\//, ''); });
  const ver = function (n) { const x = n.match(/gemini-(\d+(?:\.\d+)?)/); return x ? parseFloat(x[1]) : 0; };
  const estavel = L.filter(function (n) { return /^gemini-[\d.]+-flash$/.test(n); }).sort(function (a, b) { return ver(b) - ver(a); });
  const outros = L.filter(function (n) { return /^gemini-.*flash/.test(n) && !/lite|tts|image|live|audio|exp|preview|thinking/i.test(n) && estavel.indexOf(n) < 0; }).sort(function (a, b) { return ver(b) - ver(a); });
  const prev = L.filter(function (n) { return /^gemini-.*flash/.test(n) && !/lite|tts|image|live/i.test(n) && estavel.indexOf(n) < 0 && outros.indexOf(n) < 0; }).sort(function (a, b) { return ver(b) - ver(a); });
  return { lista: estavel.concat(outros, prev) };
}
function iaCfg_() { const p = props_(); return { key: p.getProperty('IA_KEY') || '', email: p.getProperty('IA_EMAIL') || '', modelo: p.getProperty('IA_MODELO') || '', em: Number(p.getProperty('IA_EM') || 0), por: p.getProperty('IA_POR') || '' }; }
function chatIaStatus(tok) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  const c = iaCfg_();
  return { ok: true, configurada: !!c.key, email: s.tk.gestor ? c.email : '', modelo: c.modelo, em: c.em, por: s.tk.gestor ? c.por : '', gestor: s.tk.gestor };
}
function chatIaConfigurar(tok, email, chave) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  if (!s.tk.gestor) return { ok: false, permissao: true, msg: 'Só o gestor configura a IA.' };
  email = String(email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, msg: 'Informe o e-mail da conta Google.' };
  const p = props_();
  chave = String(chave || '').replace(/\s+/g, '').replace(/^["'“”]+|["'“”]+$/g, '');
  if (!chave) { if (!p.getProperty('IA_KEY')) return { ok: false, msg: 'Cole a chave da API do Google AI Studio.' }; chave = p.getProperty('IA_KEY'); }
  if (!/^[\w.\-]{20,200}$/.test(chave)) return { ok: false, msg: 'Chave em formato inválido. Copie a chave inteira no Google AI Studio.' };
  const m = iaModelos_(chave);
  if (m.erro) return { ok: false, msg: m.erro };
  if (!m.lista.length) return { ok: false, msg: 'A chave funciona, mas nenhum modelo Gemini Flash está disponível para ela.' };
  p.setProperties({ IA_KEY: chave, IA_EMAIL: email, IA_MODELO: m.lista[0], IA_EM: String(Date.now()), IA_POR: s.tk.nome });
  return { ok: true, email: email, modelo: m.lista[0] };
}
function chatIaRemover(tok) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  if (!s.tk.gestor) return { ok: false, permissao: true, msg: 'Só o gestor configura a IA.' };
  ['IA_KEY', 'IA_MODELO', 'IA_EM', 'IA_POR'].forEach(function (k) { props_().deleteProperty(k); });
  return { ok: true };
}
/* arquivos grandes vão pelo "Files API" do Gemini (guardados lá por 48 h e apagados pelo Google) */
function iaUpload_(key, bytes, mime, nome) {
  const st = UrlFetchApp.fetch(IA_API + '/upload/v1beta/files', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-goog-api-key': key, 'X-Goog-Upload-Protocol': 'resumable', 'X-Goog-Upload-Command': 'start', 'X-Goog-Upload-Header-Content-Length': String(bytes.length), 'X-Goog-Upload-Header-Content-Type': mime },
    payload: JSON.stringify({ file: { display_name: nome } }) });
  const h = st.getAllHeaders(), url = h['x-goog-upload-url'] || h['X-Goog-Upload-URL'] || h['X-Goog-Upload-Url'];
  if (!url) throw new Error('Envio ao Gemini recusado (' + st.getResponseCode() + ').');
  const up = UrlFetchApp.fetch(url, { method: 'post', contentType: mime, payload: bytes, muteHttpExceptions: true,
    headers: { 'X-Goog-Upload-Command': 'upload, finalize', 'X-Goog-Upload-Offset': '0' } });
  let f = JSON.parse(up.getContentText()).file;
  if (!f || !f.uri) throw new Error('Envio ao Gemini falhou (' + up.getResponseCode() + ').');
  for (let i = 0; i < 40 && f.state === 'PROCESSING'; i++) {
    Utilities.sleep(3000);
    f = JSON.parse(UrlFetchApp.fetch(IA_API + '/v1beta/' + f.name, { headers: { 'x-goog-api-key': key }, muteHttpExceptions: true }).getContentText());
  }
  if (f.state && f.state !== 'ACTIVE') throw new Error('O Gemini não conseguiu ler a gravação (' + f.state + ').');
  return { file_data: { mime_type: mime, file_uri: f.uri } };
}
function iaGerar_(key, partes) {
  const c = iaCfg_(), tentados = {};
  let lista = c.modelo ? [c.modelo] : [];
  let ultimo = '';
  for (let volta = 0; volta < 2; volta++) {
    for (let i = 0; i < lista.length; i++) {
      const mdl = lista[i]; if (tentados[mdl]) continue; tentados[mdl] = 1;
      const r = UrlFetchApp.fetch(IA_API + '/v1beta/models/' + mdl + ':generateContent', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { 'x-goog-api-key': key }, payload: JSON.stringify({ contents: [{ role: 'user', parts: partes }], generationConfig: { temperature: 0.3 } }) });
      const code = r.getResponseCode();
      let j = {}; try { j = JSON.parse(r.getContentText()); } catch (err) {}
      if (code === 200) {
        if (mdl !== c.modelo) props_().setProperty('IA_MODELO', mdl);
        const t = (((j.candidates || [])[0] || {}).content || {}).parts || [];
        const txt = t.map(function (x) { return x.text || ''; }).join('').trim();
        if (txt) return { txt: txt, modelo: mdl };
        ultimo = 'O Gemini não devolveu texto (' + ((((j.candidates || [])[0]) || {}).finishReason || 'sem motivo') + ').';
        continue;
      }
      ultimo = (j.error && j.error.message) || ('erro ' + code);
      if (code === 429) return { erro: 'O limite gratuito do Gemini acabou por hoje (ou por agora). Tente mais tarde. ' + ultimo };
      if (code === 400 && !/not found|not supported/i.test(ultimo)) return { erro: 'O Gemini recusou: ' + ultimo };
    }
    if (volta === 0) { const m = iaModelos_(key); if (m.erro) return { erro: m.erro }; lista = m.lista; }
  }
  return { erro: 'Não foi possível gerar o resumo: ' + ultimo };
}
const IA_PROMPT_ = 'Você é o secretário de uma igreja evangélica (Assembleia de Deus). A gravação anexada é de uma reunião do grupo "{G}"{T}. ' +
  'Escreva em português do Brasil, em linguagem formal e respeitosa, um RESUMO DA REUNIÃO com estas partes:\n' +
  '1. Assuntos tratados (tópicos curtos).\n2. Decisões tomadas.\n3. Tarefas combinadas (quem fará o quê e até quando, se foi dito).\n' +
  '4. Datas e próximos encontros mencionados.\n5. Pedidos de oração citados (se houver).\n' +
  'Use os nomes das pessoas só quando forem ditos na gravação; não invente nomes, valores ou decisões. ' +
  'Se uma parte da gravação estiver inaudível, diga isso. Se a gravação não tiver fala, responda apenas: "Não foi possível ouvir a reunião nesta gravação." ' +
  'Não use tabelas; use títulos curtos e marcadores com "•".';
function chatResumir(tok, gid, mime, b64, titulo) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  gid = String(gid || '');
  if (chatMeus_(s.tk, null).indexOf(gid) < 0) return { ok: false, fora: true, msg: 'Você não participa deste grupo.' };
  const g = chatGruposLer_().grupos.filter(function (x) { return x && x.id === gid; })[0];
  if (!g) return { ok: false, msg: 'Grupo não encontrado.' };
  const c = iaCfg_();
  if (!c.key) return { ok: false, semIa: true, msg: 'A IA ainda não foi configurada. O gestor precisa cadastrar a conta Google e a chave do Gemini no WhatsAdalex (botão 🤖 IA).' };
  mime = String(mime || 'audio/webm').split(';')[0];
  if (!/^(audio|video)\//.test(mime)) return { ok: false, msg: 'Envie um arquivo de áudio ou vídeo.' };
  b64 = String(b64 || '').replace(/^data:[^,]*,/, '');
  if (!b64 || b64.length > 36000000) return { ok: false, msg: 'Gravação vazia ou grande demais (máximo 25 MB).' };
  const bytes = Utilities.base64Decode(b64);
  const nomeG = g.dm ? 'conversa direta' : g.nome;
  const prompt = IA_PROMPT_.replace('{G}', nomeG).replace('{T}', titulo ? ' (' + String(titulo).slice(0, 120) + ')' : '');
  let midia;
  try { midia = bytes.length > 14 * 1024 * 1024 ? iaUpload_(c.key, bytes, mime, 'reuniao-' + gid) : { inline_data: { mime_type: mime, data: b64 } }; }
  catch (err) { return { ok: false, msg: String(err && err.message || err) }; }
  const r = iaGerar_(c.key, [midia, { text: prompt }]);
  if (r.erro) return { ok: false, msg: r.erro };
  const quando = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  const texto = '🤖 Resumo da reunião (' + quando + ')' + (titulo ? ' — ' + String(titulo).slice(0, 120) : '') + '\n\n' + r.txt + '\n\n— Gerado pela IA (Gemini) a pedido de ' + s.tk.nome + '. Confira antes de usar como ata.';
  let url = '';
  try {
    const pt = pastaUnica_(pastaUnica_(pasta_(), 'RESUMOS_REUNIOES'), (g.dm ? 'Conversas diretas' : String(g.nome || 'Grupo').replace(/[\\\/:*?"<>|]+/g, '-').slice(0, 80)));
    const f = pt.createFile(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd HHmm') + ' - Resumo.txt', texto, MimeType.PLAIN_TEXT);
    try { f.setDescription('Pedido por ' + s.tk.nome + ' • modelo ' + r.modelo); } catch (err) {}
    url = f.getUrl();
  } catch (err) {}
  const env = chatEnviar(tok, gid, texto.slice(0, 12000), 'ia' + Date.now(), 'resumo');
  return { ok: true, texto: texto, url: url, item: env && env.item, modelo: r.modelo };
}

/* ===================== v12.0 — WHATSADALEX: EXCLUIR GRUPO =====================
   Só o gestor. O grupo some da lista de todos e não pode ser reativado pelo app, mas nada se perde:
   as mensagens vão para ADALEX_DIGITAL_DADOS / CHAT_GRUPOS_EXCLUIDOS / "<nome> - excluído em AAAA-MM-DD HHmm.json"
   e o cadastro do grupo fica em adalex_chat_excluidos.json (quem excluiu e quando). */
const ARQ_CHAT_EXCL = 'adalex_chat_excluidos.json';
function chatGrupoExcluir(tok, gid) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  if (!s.tk.gestor) return { ok: false, permissao: true, msg: 'Só o gestor exclui grupos.' };
  gid = String(gid || '');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    CacheService.getScriptCache().remove('chat_grupos');
    const o = chatGruposLer_(), i = o.grupos.findIndex(function (x) { return x && x.id === gid; });
    if (i < 0) return { ok: true };
    const g = o.grupos[i];
    if (g.dm) return { ok: false, msg: 'Conversas diretas não são excluídas pelo gestor.' };
    const quando = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd HHmm');
    let url = '';
    const nomeArq = chatArq_(gid), f = arquivo_(nomeArq);
    const pt = pastaUnica_(pasta_(), 'CHAT_GRUPOS_EXCLUIDOS');
    const copia = JSON.stringify({ grupo: g, excluidoPor: s.tk.nome, excluidoEm: Date.now(), mensagens: (function () { try { return JSON.parse((f && f.getBlob().getDataAsString('UTF-8')) || '[]'); } catch (err) { return []; } })() });
    const nomeCopia = String(g.nome || 'Grupo').replace(/[\\\/:*?"<>|]+/g, '-').slice(0, 80) + ' - excluído em ' + quando + '.json';
    const bk = pt.createFile(nomeCopia, copia, 'application/json');
    url = bk.getUrl();
    if (f) { try { f.moveTo(pt); f.setName('mensagens-originais - ' + nomeCopia); } catch (err) {} }
    props_().deleteProperty('ARQ_' + nomeArq);
    let L = []; try { L = JSON.parse(lerTxt_(ARQ_CHAT_EXCL) || '[]'); } catch (err) { L = []; }
    if (!Array.isArray(L)) L = [];
    L.push({ grupo: g, excluidoPor: s.tk.nome, excluidoEm: Date.now(), copia: bk.getId() });
    gravarTxt_(ARQ_CHAT_EXCL, JSON.stringify(L));
    o.grupos.splice(i, 1);
    chatGruposGravar_(o);
    const c = CacheService.getScriptCache(); c.remove('chm_' + gid); c.remove('chl_' + gid);
    return { ok: true, copia: url };
  } finally { lock.releaseLock(); }
}
/* ===================== v13.0 — DADOS DOS MEMBROS PROTEGIDOS + BACKUP DIARIO COMPLETO =====================
   1) O link publico (?api=dados e a pagina do Apps Script) entrega so os dados da igreja
      (avisos, cultos, departamentos, diretoria...). A lista de membros (nomes, fotos, codigos,
      CPFs protegidos) e os codigos das senhas so saem para quem entra com CPF, senha ou PIN.
      O aparelho recebe uma chave (token) e, nas proximas vezes, usa a chave.
   2) Cada aparelho envia uma COPIA dos seus lancamentos (dados privados) para a pasta
      COPIAS_DOS_APARELHOS. Essas copias nunca substituem nada: o gestor confere e junta
      ao principal so o que estiver faltando.
   3) Uma vez por dia, todos os arquivos adalex_*.json vao para BACKUP_DIARIO/AAAA-MM-DD
      (guardados por DIAS_BACKUP_COMPLETO dias). */
const ARQ_TOKENS = 'adalex_chaves_dados.json';
const MAX_TOKENS = 3000;
const PASTA_BACKUP = 'BACKUP_DIARIO';
const DIAS_BACKUP_COMPLETO = 60;
const PASTA_COPIAS = 'COPIAS_DOS_APARELHOS';
const SEGREDOS_IGREJA_ = ['masterAdminPin', 'secretariaPin', 'tesourariaPin', 'ebdPin'];

/* Versao publica dos dados: sem membros e sem os codigos das senhas. */
function publicoDe_(o) {
  if (!o || typeof o !== 'object') return o;
  const p = {};
  Object.keys(o).forEach(function (k) { p[k] = o[k]; });
  p.users = [];
  p.submissions = [];
  const c = {}, oc = o.church || {};
  Object.keys(oc).forEach(function (k) { c[k] = oc[k]; });
  SEGREDOS_IGREJA_.forEach(function (k) { if (k in c) c[k] = ''; });
  if (c.deptPins && typeof c.deptPins === 'object') { const d = {}; Object.keys(c.deptPins).forEach(function (k) { d[k] = ''; }); c.deptPins = d; }
  if (Array.isArray(c.accounts)) c.accounts = c.accounts.map(function (a) { const b = {}; Object.keys(a || {}).forEach(function (k) { if (k !== 'pass') b[k] = a[k]; }); return b; });
  p.church = c;
  p._publico = true;
  return p;
}
function publicoTxt_(txt) {
  if (!txt) return txt;
  try { return JSON.stringify(publicoDe_(JSON.parse(txt))); } catch (err) { return null; }
}
/* Quem publica a partir de um aparelho que so tinha os dados publicos nao apaga membros nem senhas. */
function protegeRestritos_(novo, atual) {
  if (!novo) return;
  const pub = !!novo._publico;
  delete novo._publico;
  if (!atual) return;
  if ((pub || !(novo.users || []).length) && (atual.users || []).length) novo.users = atual.users;
  if (!pub) return;
  const nc = novo.church = novo.church || {}, ac = atual.church || {};
  SEGREDOS_IGREJA_.forEach(function (k) { if (!nc[k] && ac[k]) nc[k] = ac[k]; });
  if (ac.deptPins) { nc.deptPins = nc.deptPins || {}; Object.keys(ac.deptPins).forEach(function (k) { if (!nc.deptPins[k] && ac.deptPins[k]) nc.deptPins[k] = ac.deptPins[k]; }); }
  if (Array.isArray(ac.accounts) && Array.isArray(nc.accounts)) {
    const m = {};
    ac.accounts.forEach(function (a) { if (a && a.id) m[a.id] = a; });
    nc.accounts.forEach(function (a) { const o = a && m[a.id]; if (o && !a.pass && o.pass) a.pass = o.pass; });
  }
}

/* ---- chaves (tokens) dos aparelhos ---- */
function tokensLer_() { try { const o = lerJson_(ARQ_TOKENS); return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {}; } catch (err) { return {}; } }
function tokenNovo_(q) {
  const tok = 'dt' + Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const T = tokensLer_();
    T[tok] = { quem: String(q.name || q.nome || '').slice(0, 80), uid: String(q.id || ''), at: Date.now(), last: Date.now() };
    let ks = Object.keys(T);
    if (ks.length > MAX_TOKENS) {
      ks.sort(function (a, b) { return (T[a].last || 0) - (T[b].last || 0); });
      ks.slice(0, ks.length - MAX_TOKENS).forEach(function (k) { delete T[k]; });
    }
    gravarTxt_(ARQ_TOKENS, JSON.stringify(T));
  } finally { lock.releaseLock(); }
  return tok;
}
/* cred: { tok } | { cpfh } (CPF protegido) | { cod, pin } | { uid, pin } | { senha } */
function credDados_(st, cred) {
  cred = cred || {};
  const us = st.users || [];
  if (cred.tok) {
    const t = tokensLer_()[String(cred.tok)];
    return t ? { name: t.quem, id: t.uid, tok: true } : null;
  }
  if (cred.cpfh) {
    if (!isHashed_(cred.cpfh)) return null;
    return us.filter(function (u) { return u && u.cpf === cred.cpfh && u.active !== false; })[0] || null;
  }
  if (cred.cod && cred.pin) {
    const c = String(cred.cod).replace(/\D/g, '');
    const u = c ? us.filter(function (x) { const m = String(x.memberCode || '').replace(/\D/g, ''); return m && parseInt(m, 10) === parseInt(c, 10); })[0] : null;
    return (u && pinConfere_(u.id, String(cred.pin))) ? u : null;
  }
  try { return quemEdita_(st, cred); } catch (err) { return null; }
}
/* Dados completos (com a lista de membros) para quem se identificou. */
function dadosCompletos(cred) {
  const txt = lerTxt_(ARQ_DADOS);
  if (!txt) return { ok: false, msg: 'Ainda não há dados publicados.' };
  const st = JSON.parse(txt);
  const q = credDados_(st, cred);
  if (!q) { Utilities.sleep(1500); return { ok: false, senha: true, msg: '❌ Acesso não reconhecido.' }; }
  const tok = q.tok ? String(cred.tok) : tokenNovo_(q);
  st.submissions = [];
  return { ok: true, txt: JSON.stringify(st), tok: tok };
}
/* So a chave, sem os dados (o aparelho ja tem a lista e so precisa da chave para as proximas vezes). */
function dadosToken(cred) {
  if (cred && cred.tok) return { ok: false, msg: 'Já tem chave.' };
  const st = lerJson_(ARQ_DADOS) || {};
  const q = credDados_(st, cred);
  if (!q) { Utilities.sleep(1500); return { ok: false, senha: true, msg: '❌ Acesso não reconhecido.' }; }
  return { ok: true, tok: tokenNovo_(q) };
}
/* > Execute pelo editor se um celular com o app for perdido: todos os aparelhos terao de entrar de novo com CPF ou senha. */
function revogarChavesDosAparelhos() {
  const n = Object.keys(tokensLer_()).length;
  gravarTxt_(ARQ_TOKENS, '{}');
  Logger.log(n + ' chave(s) apagada(s). Cada aparelho vai pedir CPF ou senha no próximo acesso.');
}

/* ---- copia dos lancamentos de cada aparelho (nunca substitui o principal) ---- */
function pastaCopias_() { return pastaUnica_(pasta_(), PASTA_COPIAS); }
function nomeCopia_(ap) { return 'aparelho_' + String(ap || '').replace(/[^\w-]/g, '').slice(0, 40) + '.json'; }
function privCopiaAparelho(cred, aparelho, txt) {
  const ap = String(aparelho || '').replace(/[^\w-]/g, '').slice(0, 40);
  if (!ap || !txt || String(txt).length > 4500000) return { ok: false, msg: 'Dados inválidos.' };
  const st = lerJson_(ARQ_DADOS) || {};
  const q = credDados_(st, cred);
  if (!q) { Utilities.sleep(800); return { ok: false, senha: true, msg: '❌ Acesso não reconhecido.' }; }
  let o;
  try { o = JSON.parse(txt); } catch (err) { return { ok: false, msg: 'Dados inválidos.' }; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { ok: false, msg: 'Dados inválidos.' };
  const em = Date.now();
  const conteudo = JSON.stringify({ aparelho: ap, quem: String(q.name || q.nome || '').slice(0, 80), uid: String(q.id || ''), em: em, priv: o });
  const pasta = pastaCopias_(), nome = nomeCopia_(ap), it = pasta.getFilesByName(nome);
  if (it.hasNext()) it.next().setContent(conteudo); else pasta.createFile(nome, conteudo, 'application/json');
  return { ok: true, em: em };
}
function privCopiasListar(senha) {
  const st = lerJson_(ARQ_DADOS);
  if (!autorizado_(st, senha)) return { ok: false, senha: true, msg: '❌ Senha incorreta ou sem permissão.' };
  const L = [], it = pastaCopias_().getFiles();
  while (it.hasNext()) {
    const f = it.next();
    const m = f.getName().match(/^aparelho_([\w-]+)\.json$/);
    if (!m) continue;
    let quem = '', em = f.getLastUpdated().getTime();
    try { const o = JSON.parse(f.getBlob().getDataAsString('UTF-8')); quem = o.quem || ''; em = Number(o.em) || em; } catch (err) {}
    L.push({ aparelho: m[1], quem: quem, em: em, tam: f.getSize() });
  }
  L.sort(function (a, b) { return b.em - a.em; });
  return { ok: true, copias: L };
}
function privCopiaLer(senha, aparelho) {
  const st = lerJson_(ARQ_DADOS);
  if (!autorizado_(st, senha)) return { ok: false, senha: true, msg: '❌ Senha incorreta ou sem permissão.' };
  const it = pastaCopias_().getFilesByName(nomeCopia_(aparelho));
  if (!it.hasNext()) return { ok: false, msg: 'Cópia não encontrada.' };
  return { ok: true, txt: it.next().getBlob().getDataAsString('UTF-8') };
}

/* ---- backup diario de todos os arquivos de dados ---- */
function hojeSP_() { return Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd'); }
function backupCompleto_(forcar) {
  const hoje = hojeSP_(), p = props_();
  if (!forcar && p.getProperty('ULT_BACKUP_COMPLETO') === hoje) return 'já feito hoje';
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) return 'ocupado';
  try {
    if (!forcar && p.getProperty('ULT_BACKUP_COMPLETO') === hoje) return 'já feito hoje';
    p.setProperty('ULT_BACKUP_COMPLETO', hoje); /* marca antes: se der erro, nao tenta em toda chamada */
    const base = pasta_(), raiz = pastaUnica_(base, PASTA_BACKUP);
    const fi = raiz.getFoldersByName(hoje);
    const dia = fi.hasNext() ? fi.next() : raiz.createFolder(hoje);
    let n = 0, kb = 0;
    const it = base.getFiles();
    while (it.hasNext()) {
      const f = it.next();
      const nm = f.getName();
      if (!/^adalex_.+\.json$/i.test(nm) || f.isTrashed()) continue;
      const old = dia.getFilesByName(nm);
      while (old.hasNext()) old.next().setTrashed(true);
      f.makeCopy(nm, dia);
      n++; kb += Math.round(f.getSize() / 1024);
    }
    const limite = Date.now() - DIAS_BACKUP_COMPLETO * 86400000, fs = raiz.getFolders();
    while (fs.hasNext()) {
      const d = fs.next();
      if (/^\d{4}-\d{2}-\d{2}$/.test(d.getName()) && d.getDateCreated().getTime() < limite) d.setTrashed(true);
    }
    const r = { dia: hoje, arquivos: n, kb: kb, em: Date.now() };
    p.setProperty('ULT_BACKUP_INFO', JSON.stringify(r));
    return 'cópia de ' + hoje + ': ' + n + ' arquivo(s), ' + kb + ' KB';
  } finally { lock.releaseLock(); }
}
function backupStatus(senha) {
  const st = lerJson_(ARQ_DADOS);
  if (!autorizado_(st, senha)) return { ok: false, senha: true, msg: '❌ Senha incorreta ou sem permissão.' };
  let info = null;
  try { info = JSON.parse(props_().getProperty('ULT_BACKUP_INFO') || 'null'); } catch (err) {}
  let url = '';
  try { url = pastaUnica_(pasta_(), PASTA_BACKUP).getUrl(); } catch (err) {}
  return { ok: true, info: info, url: url, dias: DIAS_BACKUP_COMPLETO };
}
/* > Execute pelo editor para fazer a copia de hoje agora (normalmente ela e feita sozinha no primeiro uso do dia). */
function backupAgora() { Logger.log(backupCompleto_(true)); }

/* ===================== v15.0 — WhatsAdalex: confirmação de entrega e leitura (tiques) =====================
   Para cada conversa guarda, por pessoa, até que hora as mensagens já CHEGARAM ao aparelho (e) e até que hora foram LIDAS (l).
   ✓ cinza = no servidor; ✓✓ verde = chegou ao aparelho de todos; ✓✓ azul = todos leram.
   Fica no cache (rápido) e é copiado para adalex_chat_recibos.json no Drive a cada 5 minutos. */
const ARQ_CHAT_REC = 'adalex_chat_recibos.json';
function chatRecArq_() { try { const o = JSON.parse(lerTxt_(ARQ_CHAT_REC) || '{}'); return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {}; } catch (err) { return {}; } }
function chatRecLer_(gid) {
  const c = CacheService.getScriptCache(), v = c.get('rcb_' + gid);
  if (v) { try { return JSON.parse(v); } catch (err) {} }
  const o = chatRecArq_()[gid] || {};
  try { c.put('rcb_' + gid, JSON.stringify(o), 21600); } catch (err) {}
  return o;
}
function chatRecMarcar_(gid, uid, e, l) {
  gid = String(gid || ''); uid = String(uid || ''); e = Number(e) || 0; l = Number(l) || 0;
  if (!gid || !uid || !e) return;
  const c = CacheService.getScriptCache(), rec = chatRecLer_(gid), cur = rec[uid] || [0, 0];
  if (e <= cur[0] && l <= cur[1]) return;
  const lock = LockService.getScriptLock(); if (!lock.tryLock(1500)) return;
  try {
    const r2 = chatRecLer_(gid), c2 = r2[uid] || [0, 0];
    r2[uid] = [Math.max(c2[0], e, l), Math.max(c2[1], l)];
    try { c.put('rcb_' + gid, JSON.stringify(r2), 21600); } catch (err) {}
    let dirty = []; try { dirty = JSON.parse(c.get('rcb_dirty') || '[]'); } catch (err) {}
    if (dirty.indexOf(gid) < 0) { dirty.push(gid); c.put('rcb_dirty', JSON.stringify(dirty), 21600); }
    if (!c.get('rcb_svt')) {
      c.put('rcb_svt', '1', 300);
      const arq = chatRecArq_();
      dirty.forEach(function (g) {
        let m = {}; try { m = JSON.parse(c.get('rcb_' + g) || '{}'); } catch (err) {}
        const a = arq[g] || (arq[g] = {});
        Object.keys(m).forEach(function (u) { const x = a[u] || [0, 0], y = m[u] || [0, 0]; a[u] = [Math.max(x[0], y[0]), Math.max(x[1], y[1])]; });
      });
      gravarTxt_(ARQ_CHAT_REC, JSON.stringify(arq));
      c.remove('rcb_dirty');
    }
  } finally { lock.releaseLock(); }
}
/* quem participa da conversa (10 min no cache) */
function chatMembrosUids_(gid) {
  const c = CacheService.getScriptCache(), gv = c.get('chat_gv') || '0', k = 'chmb_' + gid;
  const v = c.get(k); if (v) { try { const o = JSON.parse(v); if (o.gv === gv) return o.ids; } catch (err) {} }
  const g = chatGruposLer_().grupos.filter(function (x) { return x && x.id === gid; })[0];
  let ids = [];
  if (g && g.dm) ids = (g.membros || []).slice();
  else if (g) { const st = lerJson_(ARQ_DADOS) || {}; ids = (st.users || []).filter(function (u) { return u && u.id && u.active !== false && chatMembro_(st, g, u); }).map(function (u) { return u.id; }); }
  try { c.put(k, JSON.stringify({ gv: gv, ids: ids }), 600); } catch (err) {}
  return ids;
}
function chatRecDe_(gid) {
  const rec = chatRecLer_(gid), out = {};
  chatMembrosUids_(gid).forEach(function (u) { out[u] = rec[u] || [0, 0]; });
  const txt = JSON.stringify(out);
  const rv = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, txt)).slice(0, 12);
  return { rec: out, rv: rv };
}

/* > Execute pelo editor para autorizar o acesso a internet (Gemini, Index.html). O registro deve mostrar 200. */
function testarInternet() { Logger.log(UrlFetchApp.fetch('https://www.google.com').getResponseCode()); }

/* ===================== v16.0 — WHATSADALEX: ARQUIVOS ANEXOS =====================
   Edson: enviar arquivos no chat. Cada arquivo vai para ADALEX_DIGITAL_DADOS / CHAT_ANEXOS / <id do grupo>
   (descrição "adalex-chat:<gid>|<quem enviou>") e a mensagem guarda só {id, nome, mime, tam, th (miniatura pequena)}.
   Só quem participa do grupo baixa o arquivo. Nada é apagado do Drive. */
const CHAT_ANEXO_MAX = 20 * 1024 * 1024;
function chatAnexoPasta_(gid) { return pastaUnica_(pastaUnica_(pasta_(), 'CHAT_ANEXOS'), String(gid).replace(/[^\w-]/g, '')); }
function chatAnexoEnviar(tok, gid, nome, mime, b64, cid, legenda, th) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  gid = String(gid || '');
  if (chatMeus_(s.tk, null).indexOf(gid) < 0) return { ok: false, fora: true, msg: 'Você não participa deste grupo.' };
  const g = chatGruposLer_().grupos.filter(function (x) { return x && x.id === gid; })[0];
  if (!g || g.arquivado) return { ok: false, msg: 'Grupo arquivado.' };
  if (g.soAdmins && !chatPodeGerir_(s.tk, g)) return { ok: false, msg: 'Neste grupo só os administradores enviam mensagens.' };
  cid = String(cid || '').slice(0, 40);
  if (cid) { const ja = chatMsgsLer_(gid).filter(function (m) { return m && m.cid === cid; })[0]; if (ja) return { ok: true, item: ja }; }
  nome = String(nome || 'arquivo').replace(/[\\\/:*?"<>|\r\n]+/g, '-').trim().slice(0, 120) || 'arquivo';
  mime = String(mime || 'application/octet-stream').split(';')[0].slice(0, 100);
  b64 = String(b64 || '').replace(/^data:[^,]*,/, '');
  if (!b64) return { ok: false, msg: 'Arquivo vazio.' };
  if (b64.length > Math.ceil(CHAT_ANEXO_MAX * 4 / 3) + 8) return { ok: false, msg: 'Arquivo grande demais (máximo 20 MB).' };
  const bytes = Utilities.base64Decode(b64);
  const quando = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd HHmmss');
  const f = chatAnexoPasta_(gid).createFile(Utilities.newBlob(bytes, mime, quando + ' - ' + nome));
  try { f.setDescription('adalex-chat:' + gid + '|' + s.tk.nome); } catch (err) {}
  th = String(th || '');
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(th) || th.length > 4200) th = '';
  const arq = { id: f.getId(), nome: nome, mime: mime, tam: bytes.length };
  if (th) arq.th = th;
  legenda = String(legenda || '').replace(/\r\n?/g, '\n').trim().slice(0, 2000);
  return chatPor_(tok, gid, legenda || ('📎 ' + nome), cid, 'arquivo', arq);
}
function chatAnexoBaixar(tok, gid, fid) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  gid = String(gid || '');
  if (chatMeus_(s.tk, null).indexOf(gid) < 0) return { ok: false, fora: true, msg: 'Você não participa deste grupo.' };
  let f;
  try { f = DriveApp.getFileById(String(fid || '')); } catch (err) { return { ok: false, msg: 'Arquivo não encontrado.' }; }
  if (String(f.getDescription() || '').indexOf('adalex-chat:' + gid + '|') !== 0) return { ok: false, msg: 'Este arquivo não é deste grupo.' };
  const b = f.getBlob();
  return { ok: true, nome: String(f.getName() || '').replace(/^\d{4}-\d\d-\d\d \d{6} - /, ''), mime: b.getContentType() || 'application/octet-stream', b64: Utilities.base64Encode(b.getBytes()) };
}

/* ===================== v17.0 — WHATSADALEX: CHAMADA DE VOZ (conversas diretas) =====================
   O áudio vai direto de um celular ao outro (WebRTC). O servidor só faz a "campainha": guarda por poucos
   minutos (CacheService) a oferta/resposta da conexão, avisa o outro por notificação e, no fim, registra na
   conversa "📞 Chamada de voz — 3 min 12 s" / "Chamada não atendida". Nada de áudio passa pelo servidor. */
const CH_TTL = 900;
function chamadaLer_(id) { try { return JSON.parse(CacheService.getScriptCache().get('chc_' + String(id || '').replace(/[^\w]/g, '')) || 'null'); } catch (err) { return null; } }
function chamadaGravar_(o) { CacheService.getScriptCache().put('chc_' + o.id, JSON.stringify(o), CH_TTL); }
function chamadaDe_(s, id) {
  const o = chamadaLer_(id);
  if (!o) return { erro: { ok: false, fim: true, msg: 'A chamada terminou.' } };
  if (o.de !== s.tk.uid && o.para !== s.tk.uid) return { erro: { ok: false, msg: 'Chamada de outra pessoa.' } };
  return { o: o };
}
function chamadaIniciar(tok, gid, oferta) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  gid = String(gid || '');
  const g = chatGruposLer_().grupos.filter(function (x) { return x && x.id === gid; })[0];
  if (!g || !g.dm || (g.membros || []).indexOf(s.tk.uid) < 0) return { ok: false, msg: 'A chamada de voz é feita nas conversas diretas.' };
  const para = (g.membros || []).filter(function (x) { return x !== s.tk.uid; })[0];
  if (!para) return { ok: false, msg: 'Conversa sem a outra pessoa.' };
  oferta = String(oferta || '');
  if (!/^v=0/.test(oferta) || oferta.length > 60000) return { ok: false, msg: 'Não foi possível preparar o áudio.' };
  const c = CacheService.getScriptCache(), agora = Date.now();
  const ja = chamadaLer_(c.get('chp_' + para));
  if (ja && ja.estado !== 'fim' && agora - ja.at < 3 * 3600000 && (ja.estado === 'atendida' || agora - ja.at < 50000)) return { ok: false, ocupado: true, msg: 'A pessoa está em outra chamada.' };
  const id = chatRand_(18);
  const o = { id: id, gid: gid, de: s.tk.uid, deNome: s.tk.nome, para: para, oferta: oferta, estado: 'chamando', at: agora };
  chamadaGravar_(o);
  c.put('chp_' + para, id, CH_TTL); c.put('chp_' + s.tk.uid, id, CH_TTL);
  try { chatPushEnviar_(g, { uid: s.tk.uid, nome: s.tk.nome, tipo: 'chamada', toque: id, para: para, txt: '', at: agora }); } catch (err) {}
  return { ok: true, id: id };
}
function chamadaRecebida(tok) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  const o = chamadaLer_(CacheService.getScriptCache().get('chp_' + s.tk.uid));
  if (!o || o.para !== s.tk.uid || o.estado !== 'chamando' || Date.now() - o.at > 50000) return { ok: true, chamada: null };
  return { ok: true, chamada: { id: o.id, gid: o.gid, de: o.de, deNome: o.deNome, at: o.at } };
}
function chamadaEstado(tok, id) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  const q = chamadaDe_(s, id); if (q.erro) return q.erro;
  const o = q.o, eu = o.de === s.tk.uid ? 'de' : 'para';
  const r = { ok: true, estado: o.estado, motivo: o.motivo || '', fimPor: o.fimPor || '', at: o.at, atendidaEm: o.atendidaEm || 0 };
  if (eu === 'de' && o.resposta) r.resposta = o.resposta;
  if (eu === 'para') { r.oferta = o.oferta; r.deNome = o.deNome; r.gid = o.gid; r.de = o.de; }
  return r;
}
function chamadaAtender(tok, id, resposta) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  resposta = String(resposta || '');
  if (!/^v=0/.test(resposta) || resposta.length > 60000) return { ok: false, msg: 'Não foi possível preparar o áudio.' };
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const q = chamadaDe_(s, id); if (q.erro) return q.erro;
    const o = q.o;
    if (o.para !== s.tk.uid) return { ok: false, msg: 'Só quem recebe atende.' };
    if (o.estado !== 'chamando') return { ok: false, fim: o.estado === 'fim', msg: o.estado === 'fim' ? 'A chamada terminou.' : 'Chamada já atendida.' };
    o.resposta = resposta; o.estado = 'atendida'; o.atendidaEm = Date.now();
    chamadaGravar_(o);
    return { ok: true };
  } finally { lock.releaseLock(); }
}
function chamadaEncerrar(tok, id, motivo) {
  const s = chatSessao_(tok); if (s.erro) return s.erro;
  let o, txt = '', cha = null;
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const q = chamadaDe_(s, id); if (q.erro) return { ok: true };
    o = q.o;
    if (o.estado === 'fim') return { ok: true };
    motivo = String(motivo || 'fim');
    const agora = Date.now();
    if (o.estado === 'atendida') {
      const seg = Math.max(1, Math.round((agora - o.atendidaEm) / 1000)), mi = Math.floor(seg / 60), se = seg % 60;
      txt = '📞 Chamada de voz — ' + (mi ? mi + ' min ' : '') + se + ' s'; cha = { st: 'ok', seg: seg };
    } else if (motivo === 'recusada' || motivo === 'ocupado') { txt = '📞 Chamada recusada'; cha = { st: 'recusada' }; }
    else { txt = '📞 Chamada de voz não atendida'; cha = { st: 'perdida' }; }
    o.estado = 'fim'; o.motivo = motivo; o.fimPor = s.tk.nome; o.fimEm = agora;
    chamadaGravar_(o);
    const c = CacheService.getScriptCache();
    [o.de, o.para].forEach(function (u) { if (c.get('chp_' + u) === o.id) c.remove('chp_' + u); });
  } finally { lock.releaseLock(); }
  /* registro na conversa, sempre em nome de quem ligou */
  try { const tk = { uid: o.de, nome: o.deNome }; chamadaRegistro_(tk, o.gid, txt, 'call' + o.id, cha); } catch (err) {}
  /* v18.0 — "Ligo depois": quem recebeu recusa e manda uma mensagem automática */
  if (motivo === 'ocupado' && o.para === s.tk.uid) { try { chatPor_(tok, o.gid, 'No momento não posso atender. Ligo depois! 🙏', 'busy' + o.id, '', null); } catch (err) {} }
  return { ok: true };
}
function chamadaRegistro_(tk, gid, txt, cid, cha) {
  const tmp = 'cht_' + chatRand_(24);
  const c = CacheService.getScriptCache();
  c.put(tmp, JSON.stringify({ uid: tk.uid, nome: tk.nome, gestor: false, exp: Date.now() + 60000 }), 60);
  try { chatPor_(tmp.slice(4), gid, txt, cid, 'chamada', { cha: cha }); } finally { c.remove(tmp); }
}
