/**
 * ADALEX DIGITAL - Igreja Conectada — servidor do Web App (Google Apps Script).
 * Serve para qualquer app criado a partir da "Base para Apps" (quartel, igreja, órgão, seção...).
 *
 * Todos os dados ficam em UM ÚNICO arquivo JSON no Google Drive de quem publicou o app,
 * dentro da pasta PASTA_DADOS. Quem acessa pelo link nunca recebe acesso direto ao arquivo:
 * tudo passa por este script, que confere login e senha no servidor.
 *
 * >>> ANTES DE PUBLICAR, TROQUE O CÓDIGO DE RECUPERAÇÃO ABAIXO <<<
 * Ele é usado no botão "🆘 Restaurar acesso" da tela de login. Só quem tem acesso a
 * este editor do Apps Script consegue vê-lo.
 */
const CODIGO_RECUPERACAO = 'TROQUE-ESTE-CODIGO';

const PASTA_DADOS = 'ADALEX_DIGITAL_DADOS';      // troque o nome se for publicar mais de um app na mesma conta
const NOME_ARQUIVO = 'adalex_digital_banco.json';
const DIAS_BACKUP = 30;          // cópias diárias mantidas na pasta
const SESSAO_SEG = 6 * 60 * 60;  // sessão de login: 6 horas (renovada a cada uso)

/* ===================== PÁGINA ===================== */
function doGet() {
  let titulo = 'ADALEX DIGITAL - Igreja Conectada';
  try {
    const db = lerDb_();
    if (db && db.config && db.config.titulo) titulo = db.config.titulo;
  } catch (e) {}
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle(titulo)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* ===================== ARQUIVO ÚNICO NO DRIVE ===================== */
function props_() { return PropertiesService.getScriptProperties(); }

function pasta_() {
  const p = props_();
  const id = p.getProperty('PASTA_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const it = DriveApp.getFoldersByName(PASTA_DADOS);
  const f = it.hasNext() ? it.next() : DriveApp.createFolder(PASTA_DADOS);
  p.setProperty('PASTA_ID', f.getId());
  return f;
}

function arquivo_() {
  const p = props_();
  const id = p.getProperty('ARQ_ID');
  if (id) { try { const f = DriveApp.getFileById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  const it = pasta_().getFilesByName(NOME_ARQUIVO);
  if (it.hasNext()) { const f = it.next(); p.setProperty('ARQ_ID', f.getId()); return f; }
  return null;
}

function lerTxt_() {
  const f = arquivo_();
  if (!f) return null;
  const t = f.getBlob().getDataAsString('UTF-8');
  return t && t.trim() ? t : null;
}

function lerDb_() { const t = lerTxt_(); return t ? JSON.parse(t) : null; }

function versao_() { return Number(props_().getProperty('VERSAO') || 0); }

function gravarDb_(db) {
  const txt = JSON.stringify(db);
  let f = arquivo_();
  if (!f) {
    f = pasta_().createFile(NOME_ARQUIVO, txt, 'application/json');
    props_().setProperty('ARQ_ID', f.getId());
  } else {
    f.setContent(txt);
  }
  const v = versao_() + 1;
  props_().setProperty('VERSAO', String(v));
  backupDiario_(txt);
  return v;
}

/* Uma cópia por dia na mesma pasta (com senhas), apagando as mais antigas que DIAS_BACKUP. */
function backupDiario_(txt) {
  const hoje = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'America/Sao_Paulo', 'yyyy-MM-dd');
  if (props_().getProperty('ULT_BACKUP') === hoje) return;
  const pasta = pasta_();
  pasta.createFile('backup_' + hoje + '_' + NOME_ARQUIVO, txt, 'application/json');
  props_().setProperty('ULT_BACKUP', hoje);
  const limite = Date.now() - DIAS_BACKUP * 86400000;
  const it = pasta.getFiles();
  while (it.hasNext()) {
    const f = it.next();
    if (f.getName().indexOf('backup_') === 0 && f.getDateCreated().getTime() < limite) f.setTrashed(true);
  }
}

/* ===================== SEGURANÇA ===================== */
/* Mesmo critério do app: com domínio configurado, "fulano" vira "fulano@dominio"; sem domínio, vale o que foi digitado. */
function normEmail_(v, db) {
  let s = String(v || '').toLowerCase().trim().replace(/\s+/g, '');
  const dm = String((db && db.config && db.config.dominioEmail) || '').trim().toLowerCase().replace(/^@/, '');
  if (!dm) return s.replace(/^@/, '');
  const suf = '@' + dm;
  if (s.slice(-suf.length) === suf) s = s.slice(0, -suf.length);
  s = s.replace(/^@/, '');
  if (s.indexOf('@') !== -1) return s;
  return s ? s + suf : '';
}

/* As senhas nunca saem do servidor: o navegador recebe só "temSenha". */
function semSenhas_(db) {
  const c = JSON.parse(JSON.stringify(db));
  (c.usuarios || []).forEach(function (u) { u.temSenha = !!u.senha; u.senha = ''; });
  return JSON.stringify(c);
}

function criarSessao_(userId) {
  const token = Utilities.getUuid() + Utilities.getUuid().slice(0, 8);
  CacheService.getScriptCache().put('tk_' + token, userId, SESSAO_SEG);
  return token;
}

function usuarioDaSessao_(token, db) {
  if (!token) return null;
  const cache = CacheService.getScriptCache();
  const id = cache.get('tk_' + token);
  if (!id) return null;
  cache.put('tk_' + token, id, SESSAO_SEG); // renova
  const u = ((db && db.usuarios) || []).filter(function (x) { return x.id === id; })[0];
  return u && u.ativo ? u : null;
}

function dbInicial_() {
  return {
    usuarios: [{
      id: 'adm' + Date.now().toString(36), nome: 'Administrador', posto: 'Administrador',
      email: 'admin', senha: 'admin123', foto: '', nivel: 5, ativo: true,
      podeEditar: true, manual: false, botoesPermitidos: [], trocarSenha: true
    }],
    _salvoEm: Date.now()
  };
}

/* ===================== FUNÇÕES CHAMADAS PELO APP ===================== */

/* Dados mínimos para desenhar a tela de login (sem nenhum dado pessoal). */
function infoPublica() {
  const db = lerDb_();
  if (!db || !db.config) return null;
  const c = db.config, o = {};
  ['titulo', 'subtituloLogin', 'brasao', 'brasaoCache', 'brasaoCacheUrl', 'cores', 'rodape', 'colunas', 'termos', 'dominioEmail']
    .forEach(function (k) { if (c[k] !== undefined) o[k] = c[k]; });
  return o;
}

function entrar(email, senha) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    let db = lerDb_();
    if (!db) { db = dbInicial_(); gravarDb_(db); }
    const e = normEmail_(email, db);
    const u = (db.usuarios || []).filter(function (x) { return normEmail_(x.email, db) === e; })[0];
    if (!u) return { ok: false, msg: '❌ E-mail não encontrado: ' + e };
    if (!u.ativo) return { ok: false, msg: '🚫 Conta desativada.' };
    if (!u.senha || String(u.senha) !== String(senha || '').trim()) return { ok: false, msg: '❌ Senha incorreta.' };
    return { ok: true, token: criarSessao_(u.id), userId: u.id, versao: versao_(), dados: semSenhas_(db) };
  } finally { lock.releaseLock(); }
}

function retomar(token) {
  const db = lerDb_();
  const u = usuarioDaSessao_(token, db);
  if (!u) return { ok: false };
  return { ok: true, token: token, userId: u.id, versao: versao_(), dados: semSenhas_(db) };
}

function sair(token) {
  if (token) CacheService.getScriptCache().remove('tk_' + token);
  return true;
}

function versao(token) {
  const db = lerDb_();
  const u = usuarioDaSessao_(token, db);
  return { valido: !!u, versao: versao_() };
}

function carregar(token) {
  const db = lerDb_();
  const u = usuarioDaSessao_(token, db);
  if (!u) return { ok: false, expirada: true };
  return { ok: true, versao: versao_(), dados: semSenhas_(db) };
}

/**
 * Salva o banco inteiro. Se outra pessoa salvou antes (versão diferente), devolve
 * "conflito" com os dados atuais; o app mescla as alterações e tenta de novo.
 */
function salvar(token, txt, versaoBase) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const atual = lerDb_() || dbInicial_();
    const u = usuarioDaSessao_(token, atual);
    if (!u) return { ok: false, expirada: true };
    const v = versao_();
    if (Number(versaoBase) !== v) return { ok: false, conflito: true, versao: v, dados: semSenhas_(atual) };

    const novo = JSON.parse(txt);
    if (!novo || !Array.isArray(novo.usuarios)) return { ok: false, msg: 'Dados inválidos.' };
    let usuariosRestaurados = false;
    const antigos = {};
    (atual.usuarios || []).forEach(function (x) { antigos[x.id] = x; });

    if (u.nivel !== 5) {
      // só o Administrador Total altera usuários, níveis e senhas
      const a = JSON.parse(semSenhas_({ usuarios: atual.usuarios })).usuarios;
      const b = novo.usuarios.map(function (x) { const y = JSON.parse(JSON.stringify(x)); y.temSenha = !!(x.senha || x.temSenha); y.senha = ''; return y; });
      usuariosRestaurados = JSON.stringify(a) !== JSON.stringify(b);
      novo.usuarios = atual.usuarios;
    } else {
      novo.usuarios.forEach(function (x) {
        if (!x.senha) x.senha = antigos[x.id] ? antigos[x.id].senha : '';
        delete x.temSenha;
      });
      if (!novo.usuarios.some(function (x) { return x.nivel === 5 && x.ativo; })) {
        return { ok: false, msg: 'Mantenha ao menos um administrador ativo.' };
      }
    }
    const nv = gravarDb_(novo);
    // se a importação de backup trocou o id do usuário logado, mantém a sessão pelo e-mail
    const mesmo = novo.usuarios.filter(function (x) { return x.id === u.id; })[0] ||
      novo.usuarios.filter(function (x) { return normEmail_(x.email, novo) === normEmail_(u.email, atual); })[0];
    if (mesmo && mesmo.id !== u.id) CacheService.getScriptCache().put('tk_' + token, mesmo.id, SESSAO_SEG);
    return { ok: true, versao: nv, usuariosRestaurados: usuariosRestaurados };
  } finally { lock.releaseLock(); }
}

/* Troca obrigatória da senha provisória no primeiro acesso (ou após redefinição). */
function trocarSenha(token, nova) {
  nova = String(nova || '').trim();
  if (nova.length < 6) return { ok: false, msg: '⚠️ A nova senha deve ter pelo menos 6 caracteres.' };
  if (nova.toLowerCase() === 'admin123') return { ok: false, msg: '⚠️ Não use a senha padrão.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const db = lerDb_();
    const u = usuarioDaSessao_(token, db);
    if (!u) return { ok: false, msg: '⏱️ Sessão expirada. Entre novamente.' };
    if (String(u.senha) === nova) return { ok: false, msg: '⚠️ A nova senha deve ser diferente da senha provisória.' };
    u.senha = nova;
    u.trocarSenha = false;
    return { ok: true, versao: gravarDb_(db) };
  } finally { lock.releaseLock(); }
}

/* Chamado ao clicar em "Sair": grava uma cópia de segurança (no máximo uma por hora). */
function backupSaida(token) {
  const db = lerDb_();
  if (!usuarioDaSessao_(token, db)) return { ok: false };
  const txt = lerTxt_();
  if (!txt) return { ok: false };
  const quando = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'America/Sao_Paulo', "yyyy-MM-dd_HH'h'");
  const nome = 'backup_' + quando + '_saida_' + NOME_ARQUIVO;
  const pasta = pasta_();
  const it = pasta.getFilesByName(nome);
  if (it.hasNext()) it.next().setContent(txt);
  else pasta.createFile(nome, txt, 'application/json');
  return { ok: true, arquivo: nome };
}

/* Botão "🆘 Restaurar acesso": exige o CODIGO_RECUPERACAO definido no topo deste arquivo. */
function recuperar(codigo, email) {
  if (!CODIGO_RECUPERACAO || CODIGO_RECUPERACAO.indexOf('TROQUE-ESTE') === 0) {
    return { ok: false, msg: 'Defina o CODIGO_RECUPERACAO no Apps Script antes de usar esta função.' };
  }
  if (String(codigo || '').trim() !== CODIGO_RECUPERACAO) return { ok: false, msg: '❌ Código de recuperação incorreto.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const db = lerDb_() || dbInicial_();
    const e = normEmail_(email, db);
    const u = (db.usuarios || []).filter(function (x) { return normEmail_(x.email, db) === e; })[0];
    if (!u) return { ok: false, msg: '❌ E-mail não encontrado: ' + e };
    const ch = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 8; i++) s += ch.charAt(Math.floor(Math.random() * ch.length));
    u.senha = s; u.ativo = true; u.nivel = 5; u.podeEditar = true; u.trocarSenha = true;
    gravarDb_(db);
    return { ok: true, senha: s, email: u.email };
  } finally { lock.releaseLock(); }
}

/* Execute uma vez pelo editor (▶ Executar) para autorizar o acesso ao Drive e criar a pasta. */
function configurarPrimeiraVez() {
  const f = pasta_();
  Logger.log('Pasta de dados: ' + f.getName() + ' (' + f.getUrl() + ')');
  Logger.log('Arquivo de dados: ' + (arquivo_() ? arquivo_().getUrl() : 'será criado no primeiro login'));
}
