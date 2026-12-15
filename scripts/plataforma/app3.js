/* ===================== ROTEAMENTO ===================== */
async function route() {
  let h = (location.hash || "#inicio").slice(1);
  if (!S.admin && ["prompts", "quesitos", "admin"].includes(h)) { location.hash = "#inicio"; return; }
  $$(".nav a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + h || (h.startsWith("caso-") && a.dataset.nav === "inicio")));
  if (h.startsWith("caso-")) {
    const ok = await openCase(h.slice(5));
    if (!ok) { location.hash = "#inicio"; return; }
  }
  render();
}
function render() {
  const h = (location.hash || "#inicio").slice(1), m = $("#main");
  const sy = window.scrollY;
  if (h.startsWith("caso-") && S.cur) m.innerHTML = renderCase();
  else if (h === "perfil") m.innerHTML = renderPerfil();
  else if (h === "quesitos") m.innerHTML = renderQuesitosPage();
  else if (h === "prompts") m.innerHTML = renderPrompts();
  else if (h === "ajuda") m.innerHTML = renderAjuda();
  else if (h === "admin") m.innerHTML = renderAdminHome();
  else if (h === "tokens" && S.admin) m.innerHTML = renderTokens();
  else if (h === "modulos") m.innerHTML = renderModulos();
  else m.innerHTML = renderHome();
  $$("textarea[data-bind], textarea.transcript").forEach(autoGrow);
  DICT.refreshButtons(); loadThumbs(); initSigPad();
  if ($("#confbox") && S.cur) conferirIdent().then(r => { const b = $("#confbox"); if (b) b.innerHTML = confHTML(r); });
  window.scrollTo(0, sy);
}
function rerenderTab() {
  if (!S.cur || !location.hash.startsWith("#caso-")) return;
  const a = document.activeElement;
  if (a && $("#main").contains(a) && a.matches("input:not([type=file]),textarea,select,[contenteditable]")) { S.dirtyRender = true; return; }
  render();
}
document.addEventListener("focusout", () => setTimeout(() => { if (S.dirtyRender && !document.activeElement?.matches?.("input,textarea,select,[contenteditable]")) { S.dirtyRender = false; rerenderTab(); } }, 150));
function autoGrow(t) { t.style.height = "auto"; t.style.height = Math.min(Math.max(t.scrollHeight + 2, 46), 520) + "px"; }

/* ===================== EVENTOS ===================== */
document.addEventListener("input", e => {
  const t = e.target;
  if (t.dataset.bind && S.cur) {
    setPath(S.cur, t.dataset.bind, t.value); S.aiFilled.delete(t.dataset.bind); t.closest(".f")?.classList.remove("ai");
    if (t.tagName === "TEXTAREA") autoGrow(t);
    if (t.dataset.bind.startsWith("testes.")) refreshTestes();
    if (t.dataset.bind.startsWith("avaliacao.")) { const p = $("#avpend"); if (p) p.outerHTML = avalPendHTML(); }
    if (t.dataset.bind === "processo.numero" || t.dataset.bind === "periciando.nome") refreshConf();
    if (t.dataset.bind === "periciando.nasc" || t.dataset.bind === "processo.data") { S.cur.periciando.idade = idadeEm(S.cur.periciando.nasc, S.cur.processo.data); const i = $('[data-bind="periciando.idade"]'); if (i) i.value = S.cur.periciando.idade; }
    saveCase();
  } else if (t.dataset.ibind && S.cur) {
    const [id, k] = t.dataset.ibind.split("."); const iv = S.cur.entrevistas.find(x => x.id === id); if (iv) { iv[k] = t.value; saveCase(); }
    if (t.tagName === "TEXTAREA") autoGrow(t);
  } else if (t.dataset.pbind) { S.profile[t.dataset.pbind] = t.value; saveProfileD(); const pv = $(".paper.mini"); if (pv) { pv.querySelector(".ph").outerHTML = headerHTML(); pv.querySelector(".pf").outerHTML = footerHTML(); } }
  else if (t.dataset.usopreco) { S.usoPreco = S.usoPreco || {}; S.usoPreco[t.dataset.usopreco] = t.value.replace(",", "."); clearTimeout(S.usoT); S.usoT = setTimeout(salvarUso, 800); render(); }
  else if (t.dataset.usomes != null) { S.usoMes = t.value; render(); }
  else if (t.dataset.padrao) { S.padrao[t.dataset.padrao] = t.value; savePadraoD(); const pv = $(".paper.mini .ph"); if (pv) pv.outerHTML = headerHTML(); }
  else if (t.dataset.imgdesc) { const d = S.cur.docs.find(x => x.id === t.dataset.imgdesc); if (d) { d.imgDesc = t.value; saveCase(); } }
  else if (t.id === "cidq") cidSearch(t.value);
  else if (t.dataset.pr) { S.prompts[t.dataset.pr] = t.value; savePromptsD(); }
  else if (t.dataset.pmod) { S.prompts.modelos[t.dataset.pmod] = t.value; savePromptsD(); }
  else if (t.dataset.tpad) { S.prompts.tipoPadrao = S.prompts.tipoPadrao || {}; S.prompts.tipoPadrao[t.dataset.tpad] = t.value; savePromptsD(); }
  else if (t.dataset.aux) { S.prompts.aux[t.dataset.aux] = t.value; savePromptsD(); }
  else if (t.dataset.sbind) { const [i, k] = t.dataset.sbind.split("."); let v = t.value; if (k === "ordemLaudo") v = +v || 0; if (k === "ativo") v = v === "1"; S.prompts.steps[+i][k] = v; savePromptsD(); }
  else if (t.dataset.qtbind) { const [i, k] = t.dataset.qtbind.split("."); S.qt[+i][k] = t.value; saveQtD(); }
  else if (t.id === "paper") { autoUnmark(t); S.html = t.innerHTML; syncSlot(); saveHtml(); marcarEditado(); }
  else if (t.dataset.modbind) { const [i, k] = t.dataset.modbind.split("."); S.modulos[+i][k] = t.value; saveModulosD(); }
  else if (t.dataset.homeq !== undefined) { S.homeQ = t.value; const pos = t.selectionStart; render(); const n = $("[data-homeq]"); n.focus(); n.setSelectionRange(pos, pos); }
});
const savePadraoD = debounce(() => savePadrao(), 800);
const saveModulosD = debounce(() => saveModulos(), 800);
const saveProfileD = debounce(saveProfile, 800), savePromptsD = debounce(savePrompts, 800), saveQtD = debounce(saveQt, 800);

document.addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.upload) { handleFiles(t.files, t.dataset.upload); t.value = ""; }
  else if (t.dataset.doccat) { const d = S.cur.docs.find(x => x.id === t.dataset.doccat); if (d) { const wasImg = d.categoria === "imagens"; d.categoria = t.value; const isPic = ["jpg", "jpeg", "png", "webp"].includes(d.tipo);
      if (t.value === "imagens" && !d.analisado) { d.status = "imagem"; makeThumb(d); }
      else if (wasImg && d.status === "imagem") d.status = isPic ? "ocr" : (d.chars ? "pronto" : "erro");
      saveCase(); render(); } }
  else if (t.dataset.pagsel) { const d = S.cur.docs.find(x => x.id === t.dataset.pagsel); if (d) { d.pagSel = t.value.trim(); if (d.fichOk) { d.fichOk = false; toast("Seleção de páginas alterada: o documento será fichado de novo.", ""); } getText(d).then(tx => { d.charsIA = prepDocText(tx, d.pagSel).length; saveCase(); rerenderTab(); }); } }
  else if (t.dataset.stepon) { (S.cur.stepsOn ||= {})[t.dataset.stepon] = t.checked; saveCase(); render(); }
  else if (t.dataset.smod) { const st = S.prompts.steps[+t.dataset.smod], m = new Set(st.modalidades || []); t.checked ? m.add(t.value) : m.delete(t.value); st.modalidades = [...m]; savePrompts(); }
  else if (t.dataset.imgtipo) { const d = S.cur.docs.find(x => x.id === t.dataset.imgtipo); if (d) { d.imgTipo = t.value; saveCase(); } }
  else if (t.dataset.qtpl) { const q = S.cur.quesitos; q.templates = t.checked ? [...new Set([...q.templates, t.dataset.qtpl])] : q.templates.filter(x => x !== t.dataset.qtpl); saveCase(); render(); }
  else if (t.dataset.qttag) { const i = +t.dataset.qttag, tg = new Set(S.qt[i].tags || []); t.checked ? tg.add(t.value) : tg.delete(t.value); S.qt[i].tags = [...tg]; saveQt(); }
  else if (t.dataset.logo !== undefined && t.files[0]) setLogo(t.files[0]);
  else if (t.dataset.sigimg !== undefined && t.files[0]) { const f = t.files[0]; t.value = ""; sigFromImage(f); }
  else if (t.dataset.wordfix !== undefined && t.files[0]) { const f = t.files[0]; t.value = ""; wordCorrigido(f); }
  else if (t.dataset.sbind || (t.dataset.bind === "processo.beneficio")) render();
});

document.addEventListener("click", e => {
  const mic = e.target.closest("[data-mic]"); if (mic) { e.preventDefault(); DICT.toggle({ kind: "field", path: mic.dataset.mic, label: mic.dataset.miclabel }); return; }
  const rec = e.target.closest("[data-rec]"); if (rec) { DICT.toggle({ kind: "intv", id: rec.dataset.rec, label: "Entrevista" }); return; }
  const seg = e.target.closest("[data-seg] button"); if (seg) { const p = seg.parentElement.dataset.seg, cur = getPath(S.cur, p); setPath(S.cur, p, cur === seg.dataset.val ? "" : seg.dataset.val); saveCase(); $$("button", seg.parentElement).forEach(b => b.classList.toggle("on", getPath(S.cur, p) === b.dataset.val)); return; }
  const tr = e.target.closest("[data-tres]"); if (tr) { const r = S.cur.testes.res[tr.dataset.tres] ||= {}; r.r = r.r === tr.dataset.val ? "" : tr.dataset.val; saveCase(); render(); return; }
  const ts = e.target.closest("[data-tseg]"); if (ts) { const t = S.cur.testes; const k = ts.dataset.tseg; t.segs = t.segs.includes(k) ? t.segs.filter(x => x !== k) : [...t.segs, k]; saveCase(); render(); return; }
  const td = e.target.closest("[data-tdor]"); if (td) { S.cur.testes.dor.escala = td.dataset.tdor; saveCase(); render(); return; }
  const cm = e.target.closest("[data-cidmode]"); if (cm) { S.cidMode = cm.dataset.cidmode; render(); $("#cidq")?.focus(); return; }
  const ca = e.target.closest("[data-cidadd]"); if (ca) { cidAdd(ca.dataset.cidadd); return; }
  const ac = e.target.closest("[data-aceitar]"); if (ac) { aceitarSug(ac.dataset.aceitar); return; }
  const dm = e.target.closest("[data-docmode]"); if (dm) { setDoc(dm.dataset.docmode); return; }
  const cd = e.target.closest("[data-compdec]"); if (cd) {
    const k = S.cur.complementar = S.cur.complementar || {}; k.decisao = cd.dataset.compdec; saveCase(); rerenderTab();
    if (!k.at && !S.running && compPronto()) compGerar();   // 1ª vez: escolher a opção já gera o laudo complementar
    else if (!k.at && !S.running) toast("Opção marcada. Envie os autos/impugnação e clique em “Gerar laudo complementar”.", "");
    return;
  }
  const ind = e.target.closest("[data-indireta]"); if (ind) { S.cur.indireta = { ...(S.cur.indireta || {}), sim: !!ind.dataset.indireta }; saveCase(); rerenderTab(); return; }
  const tl = e.target.closest("[data-tipolaudo]"); if (tl) { S.cur.tipoLaudo = tl.dataset.tipolaudo; saveCase(); rerenderTab(); return; }
  const ms = e.target.closest("[data-modsel]"); if (ms) { const sel = new Set(modulosDaPericia()); sel.has(ms.dataset.modsel) ? sel.delete(ms.dataset.modsel) : sel.add(ms.dataset.modsel); S.cur.modulos = [...sel]; saveCase(); render(); return; }
  const mk = e.target.closest("#paper span.red, #paper span.excesso, #paper span.investigar, #paper span.sugestao"); if (mk) { showRevPop(mk); } else if (!e.target.closest("#revpop")) hideRevPop();
  const rp = e.target.closest("[data-rev]"); if (rp) { revAction(rp.dataset.rev); return; }
  const vb = e.target.closest("[data-vel]"); if (vb) { S.vel = vb.dataset.vel; KV.set("prefs", { vel: S.vel }); render(); return; }
  const lv = e.target.closest("[data-lview]"); if (lv) { S.laudoView = lv.dataset.lview; render(); return; }
  const un = e.target.closest("[data-usenum]"); if (un) { S.cur.processo.numero = un.dataset.usenum; saveCase(); render(); toast("Nº do processo atualizado.", "ok"); return; }
  const unm = e.target.closest("[data-usenome]"); if (unm) { S.cur.periciando.nome = unm.dataset.usenome; saveCase(); render(); toast("Nome do periciando atualizado.", "ok"); return; }
  const tab = e.target.closest("[data-tab]"); if (tab) { S.tab = tab.dataset.tab; render(); window.scrollTo({ top: 0 }); return; }
  const a = e.target.closest("[data-act]"); if (!a) return;
  const act = a.dataset.act, id = a.dataset.id;
  const A = {
    newcase: async () => { const c = newCase(); c.processo.local = S.profile.cidade || ""; S.cur = c; S.out = { outputs: {} }; S.html = null; S.htmlP = null; S.htmlC = null; S.doc = "principal"; S.corrMsg = ""; S.texts = {}; S.fich = {}; S.files = {}; S.thumbs = {}; S.aiFilled = new Set(); S.tab = "documentos"; S.autoRun = null; await saveCaseNow(); location.hash = "#caso-" + c.id; },
    usocsv: () => baixarUsoCsv(),
    usolimpar: async () => { if (await confirmar("Zerar contador", "Apaga todo o histórico de tokens registrado. Baixe a planilha antes, se quiser guardar.", "Zerar", "danger")) { S.uso = []; salvarUso(); render(); toast("Contador zerado.", "ok"); } },
    delcase: async () => { if (await confirmar("Excluir perícia", "Isso apaga a perícia, os documentos e o laudo. Não é possível desfazer.", "Excluir", "danger")) { await deleteCase(S.cur.id); location.hash = "#inicio"; toast("Perícia excluída."); } },
    deldoc: async () => { const d = S.cur.docs.find(x => x.id === id); if (d && await confirmar("Remover documento", `Remover “${d.nome}” desta perícia?`, "Remover", "danger")) { for (let n = 0; n < (d.parts || 0); n++) KV.del(`txt_${d.id}_${n}`); KV.del("fich_" + d.id); KV.del("img_" + d.id); S.cur.docs = S.cur.docs.filter(x => x.id !== id); saveCase(); render(); } },
    vertexto: async () => { const d = S.cur.docs.find(x => x.id === id); const t = await getText(d); modal({ title: d.nome, wide: true, body: `<pre class="pre">${esc(t.slice(0, 200000))}${t.length > 200000 ? "\n\n[… texto exibido parcialmente …]" : ""}</pre>` }); },
    verfich: async () => { const d = S.cur.docs.find(x => x.id === id); const t = await getFich(d); modal({ title: "Ficha — " + d.nome, wide: true, body: `<div class="md">${md(t)}</div>` }); },
    fichar1: () => ficharDocs([S.cur.docs.find(x => x.id === id)]),
    ficharTodos: () => ficharDocs(S.cur.docs.filter(d => d.chars && !d.fichOk && d.categoria !== "imagens")),
    ocr: () => ocrDoc(S.cur.docs.find(x => x.id === id)),
    analisar: () => analyzeImage(S.cur.docs.find(x => x.id === id)),
    cid11ia: () => cid11IA(+a.dataset.i),
    ciddel: () => { const x = S.cur.cids[+a.dataset.i]; S.cur.cids.splice(+a.dataset.i, 1); const ln = cidLine(x); S.cur.anamnese.cid = (S.cur.anamnese.cid || "").split("\n").filter(l => l.trim() !== ln).join("\n"); saveCase(); render(); },
    dorclear: () => { S.cur.testes.dor.valor = ""; saveCase(); render(); },
    aidados: () => aiDados(),
    completar: () => aiCompletar(),
    tudo: () => aiTudo(),
    cidsdocs: () => buscarCidsDocs(false),
    modauto: () => { S.cur.modulos = null; saveCase(); render(); },
    modadd: () => { const m = { id: "m" + uid(), nome: "Novo módulo", texto: "Anamnese: \nExame: " }; S.modulos.push(m); S.openMod = m.id; saveModulos(); render(); },
    moddel: async () => { const i = +a.dataset.i; if (await confirmar("Excluir módulo", `Excluir o módulo “${S.modulos[i].nome}”?`, "Excluir", "danger")) { S.modulos.splice(i, 1); saveModulos(); render(); } },
    modreset: async () => { if (await confirmar("Restaurar módulos", "Os módulos originais voltam ao texto inicial. Os módulos que você criou são mantidos.", "Restaurar")) { const extra = S.modulos.filter(m => !DEFAULT_MODULOS.some(d => d.id === m.id)); S.modulos = [...clone(DEFAULT_MODULOS), ...extra]; saveModulos(); render(); } },
    proxmarca: () => proxMarca(),
    aplicarcorr: () => aplicarCorrecoes(),
    avalsug: () => aiAvaliacao(),
    aiquesitos: () => aiQuesitos(),
    organizar: () => organizar(id),
    addintv: () => { S.cur.entrevistas.push({ id: uid(), titulo: "Entrevista " + (S.cur.entrevistas.length + 1), participante: "", data: today(), texto: "" }); saveCase(); render(); },
    delintv: async () => { if (await confirmar("Excluir entrevista", "Apagar esta entrevista e sua transcrição?", "Excluir", "danger")) { S.cur.entrevistas = S.cur.entrevistas.filter(x => x.id !== id); saveCase(); render(); } },
    addex: () => { S.cur.complementares.push({ tipo: "", data: "", resultado: "" }); saveCase(); render(); },
    delex: () => { S.cur.complementares.splice(+a.dataset.i, 1); saveCase(); render(); },
    verqt: () => { const t = S.qt.find(x => x.id === id); modal({ title: t.nome, wide: true, body: `<pre class="pre">${esc(t.texto)}</pre>` }); },
    runall: () => runPipeline(),
    runstep: () => runPipeline(id),
    stop: () => S.running?.ctl?.abort(),
    verout: () => { const s = S.prompts.steps.find(x => x.id === id); modal({ title: s.nome, wide: true, body: `<div class="md">${md(S.out.outputs[id].text)}</div>` }); },
    montar: async () => { if (S.html && !(await confirmar("Remontar o laudo?", S.cur.laudoEditado ? "Você já corrigiu a minuta nesta folha. Remontar APAGA as suas correções e volta ao texto gerado pela IA. Deseja mesmo remontar?" : "Remontar substitui a folha atual pelo resultado atual dos prompts. Continuar?", "Remontar", S.cur.laudoEditado ? "danger" : undefined))) return; montarLaudo(); },
    copiar: () => copiarLaudo(),
    compgerar: () => compGerar(),
    newcomp: async () => { const c = newCase(); c.processo.data = ""; c.processo.local = ""; c.complementar = { so: true }; /* data e local da perícia original vêm do laudo anterior */ S.cur = c; S.out = { outputs: {} }; S.html = null; S.htmlP = null; S.htmlC = null; S.doc = "comp"; S.texts = {}; S.fich = {}; S.files = {}; S.thumbs = {}; S.aiFilled = new Set(); S.tab = "laudo"; S.autoRun = null; await saveCaseNow(); location.hash = "#caso-" + c.id; },
    docx: () => exportDocx(),
    pdf: async () => { if (!S.html) { toast("Monte o laudo primeiro.", "err"); return; } const er = validarLaudo(S.html); if (er.length) { bloquearPdf(er); return; } if (await confOkParaExportar()) savePdf(buildFinal(S.html)); },
    pdfconf: () => { if (!S.html) { toast("Monte o laudo primeiro.", "err"); return; } savePdf(buildFinal(S.html, { final: false }), " - CONFERENCIA"); },
    sigclear: () => sigClear(),
    sigsave: () => sigSave(),
    sigdel: async () => { if (await confirmar("Remover assinatura", "Remover a assinatura salva? Os próximos laudos sairão só com a linha para assinar.", "Remover", "danger")) { S.assinatura = null; KV.del("assinatura"); render(); } },
    logoreset: () => { S.profile.logo = null; saveProfile(); render(); },
    qtadd: () => { const t = { id: "q" + uid(), nome: "Novo modelo de quesitos", tags: [], texto: "1. " }; S.qt.push(t); S.openQt = t.id; saveQt(); render(); },
    qtdel: async () => { const i = +a.dataset.i; if (await confirmar("Excluir modelo", `Excluir “${S.qt[i].nome}”?`, "Excluir", "danger")) { S.qt.splice(i, 1); saveQt(); render(); } },
    qtreset: async () => { if (await confirmar("Restaurar modelos", "Os modelos originais voltam ao estado inicial. Modelos novos que você criou são mantidos.", "Restaurar")) { const extra = S.qt.filter(t => !DEFAULT_QTEMPLATES.some(d => d.id === t.id)); S.qt = [...clone(DEFAULT_QTEMPLATES), ...extra]; saveQt(); render(); } },
    stepadd: () => { const s = { id: "e" + uid(), nome: "Nova etapa", escopo: "caso", tier: "default", ordemLaudo: 55, ativo: true, prompt: "TAREFA: \n\nLAUDO ATÉ AGORA:\n{{LAUDO_ATE_AGORA}}" }; S.prompts.steps.push(s); S.openStep = s.id; savePrompts(); render(); },
    stepdel: async () => { const i = +a.dataset.i; if (await confirmar("Excluir etapa", `Excluir “${S.prompts.steps[i].nome}”?`, "Excluir", "danger")) { S.prompts.steps.splice(i, 1); savePrompts(); render(); } },
    stepup: () => { e.preventDefault(); const i = +a.dataset.i; if (i > 0) { const s = S.prompts.steps; [s[i - 1], s[i]] = [s[i], s[i - 1]]; S.openStep = null; savePrompts(); render(); } },
    stepdown: () => { e.preventDefault(); const i = +a.dataset.i, s = S.prompts.steps; if (i < s.length - 1) { [s[i + 1], s[i]] = [s[i], s[i + 1]]; S.openStep = null; savePrompts(); render(); } },
    promptsreset: async () => { if (await confirmar("Restaurar prompts", "Volta as diretrizes, o formato, as etapas e os prompts auxiliares ao padrão. Suas edições serão perdidas.", "Restaurar", "danger")) { S.prompts = { rules: DEFAULT_RULES, format: DEFAULT_FORMAT, steps: clone(DEFAULT_STEPS), aux: clone(DEFAULT_AUX), modelos: { completo: MODELO_ANAMNESE_1_4, simplificado: MODELO_ANAMNESE_SIMPLES }, tipoPadrao: clone(TIPO_PADRAO), v: 15 }; savePrompts(); render(); } },
    dictstop: () => DICT.stop(),
    delall: async () => {
      const n = S.index.cases.length; if (!n) return;
      const box = document.createElement("div");
      box.innerHTML = `<p>Isso apaga <b>${n} perícia(s)</b>, com documentos, fichas, entrevistas e laudos. <b>Não é possível desfazer.</b></p><p class="note">Seu perfil, os prompts e os modelos de quesitos não são apagados.</p><label class="f"><span class="lbl">Para confirmar, digite EXCLUIR</span><input id="delall-c" autocomplete="off"></label>`;
      setTimeout(() => box.querySelector("input")?.focus(), 50);
      const ok = await modal({ title: "Excluir todas as perícias", body: box, actions: [{ label: "Cancelar", cls: "", value: false }, { label: "Excluir tudo", cls: "danger", value: true }] });
      if (!ok) return;
      if (box.querySelector("input").value.trim().toUpperCase() !== "EXCLUIR") { toast("Nada foi apagado: a confirmação não foi digitada.", "err"); return; }
      const ids = S.index.cases.map(c => c.id); let k = 0;
      toast(`Apagando ${ids.length} perícia(s)…`);
      for (const id of ids) { try { await deleteCase(id); k++; } catch (e) { console.error(e); } }
      S.index.cases = []; await KV.set("index", S.index); S.cur = null; render();
      toast(`${k} perícia(s) apagada(s).`, "ok");
    }
  };
  A[act]?.();
});

/* arrastar arquivos */
document.addEventListener("dragover", e => { const z = e.target.closest("[data-drop]"); if (z) { e.preventDefault(); z.classList.add("over"); } });
document.addEventListener("dragleave", e => { const z = e.target.closest("[data-drop]"); if (z) z.classList.remove("over"); });
document.addEventListener("drop", e => { const z = e.target.closest("[data-drop]"); if (z) { e.preventDefault(); z.classList.remove("over"); handleFiles(e.dataTransfer.files, z.dataset.drop); } });

function setLogo(file) {
  const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => {
    let max = 360, q = 0.9, out = "";
    do {   // JPEG comprimido até ficar abaixo de ~110 KB
      const sc = Math.min(1, max / Math.max(img.width, img.height)), cv = document.createElement("canvas");
      cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
      const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height);
      out = cv.toDataURL("image/jpeg", q); q -= 0.1; if (q < 0.5) { q = 0.85; max = Math.round(max * 0.8); }
    } while (out.length > 110000 && max > 80);
    S.profile.logo = out; URL.revokeObjectURL(url); saveProfile(); render(); toast("Logotipo atualizado.", "ok");
  };
  img.onerror = () => { URL.revokeObjectURL(url); toast("Não foi possível ler esta imagem.", "err"); };
  img.src = url;
}
async function logoPng(dataUrl) {   // o modelo Word espera PNG
  const img = await new Promise(r => { const im = new Image(); im.onload = () => r(im); im.src = dataUrl; });
  const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height; cv.getContext("2d").drawImage(img, 0, 0);
  return { b64: cv.toDataURL("image/png").split(",")[1], img };
}

/* ===================== DOCUMENTOS: extração de texto ===================== */
if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
async function handleFiles(files, cat) {
  if (!S.cur) return;
  const arr = Array.from(files || []); if (!arr.length) return;
  const docs = arr.map(f => ({ id: uid(), nome: f.name, categoria: cat, tipo: (f.name.split(".").pop() || "").toLowerCase(), tamanho: f.size, status: "extraindo", at: Date.now() }));
  docs.forEach((d, i) => { S.cur.docs.push(d); S.files[d.id] = arr[i]; });
  render();
  for (const [i, d] of docs.entries()) {
    try {
      if (cat === "imagens") {
        d.imgTipo = guessImgTipo(d.nome);
        if (d.tipo === "pdf") await extract(d, arr[i]); else if (!["jpg", "jpeg", "png", "webp"].includes(d.tipo)) throw new Error("tipo");
        d.status = "imagem"; await makeThumb(d);
      } else await extract(d, arr[i]);
    }
    catch (err) { console.error(err); d.status = "erro"; d.erro = "não foi possível ler o arquivo"; }
    if (d.tipo === "pdf" && cat !== "imagens" && !(d.semTexto || []).length) delete S.files[d.id];   // PDF com texto: o arquivo não fica na memória
    if (d.chars && S.texts[d.id] != null) d.charsIA = prepDocText(S.texts[d.id], d.pagSel).length;
    saveCase(); rerenderTab();
  }
}
async function extract(d, f) {
  const t = d.tipo;
  if (t === "pdf") {
    if (!window.pdfjsLib) throw new Error("pdf.js indisponível");
    const pdf = await pdfjsLib.getDocument({ data: await f.arrayBuffer(), isEvalSupported: false }).promise;
    d.paginas = pdf.numPages; d.semTexto = [];
    let out = "";
    for (let n = 1; n <= pdf.numPages; n++) {
      const pg = await pdf.getPage(n), tc = await pg.getTextContent({ disableCombineTextItems: false });
      // junta os pedaços pela posição na página: só põe espaço quando há distância real entre eles (o pdf.js corta palavras em vários pedaços)
      let s = "", lx = null, ly = null;
      for (const it of tc.items) {
        const tr = it.transform || [1, 0, 0, 1, 0, 0], x = tr[4], y = tr[5], h = Math.abs(tr[3]) || it.height || 10;
        if (it.str) {
          if (lx != null && s && !s.endsWith("\n")) { if (Math.abs(y - ly) > h * 0.6) s += "\n"; else if ((x - lx > h * 0.12 || x < lx - h * 0.5) && !s.endsWith(" ") && !it.str.startsWith(" ")) s += " "; }   // distância real ou pedaço fora de ordem
          s += it.str; lx = x + (it.width || 0); ly = y;
        }
        if (it.hasEOL) { s += "\n"; lx = null; }
      }
      pg.cleanup();                                   // só o texto: nenhuma imagem é renderizada nem guardada
      for (const k of idsRodape(s)) { d.idPag = d.idPag || {}; const r = d.idPag[k]; d.idPag[k] = r ? [r[0], n] : [n, n]; }   // Id do PJe de cada página (o carimbo sai na limpeza)
      s = s.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
      if (s.replace(/\s/g, "").length < 25) { d.semTexto.push(n); s = `[página ${n} sem texto — aguardando leitura por IA]`; }
      out += `\n--- página ${n} ---\n${s}\n`;
      if (n % 20 === 0) { const el = document.querySelector(`[data-prog="${d.id}"]`); if (el) el.textContent = ` — página ${n} de ${pdf.numPages}`; await new Promise(r => setTimeout(r)); }
    }
    await pdf.destroy();
    d.charsBruto = out.length;
    await putText(d, compactarTexto(out));          // texto limpo, guardado uma única vez: é só isso que vai para a IA
    d.status = d.semTexto.length ? "ocr" : "pronto";
  } else if (t === "docx") {
    const r = await mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() });
    await putText(d, r.value.trim()); d.status = "pronto";
  } else if (t === "odt") {
    const zip = await JSZip.loadAsync(await f.arrayBuffer());
    const xml = await zip.file("content.xml").async("string");
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    const lines = []; const walk = n => { for (const c of n.childNodes) { if (c.nodeType === 1 && /^(text:p|text:h)$/.test(c.nodeName)) lines.push(c.textContent); else if (c.nodeType === 1) walk(c); } };
    walk(doc.documentElement); await putText(d, lines.join("\n").replace(/\n{3,}/g, "\n\n").trim()); d.status = "pronto";
  } else if (t === "txt" || t === "md") {
    await putText(d, (await f.text()).trim()); d.status = "pronto";
  } else if (["jpg", "jpeg", "png", "webp"].includes(t)) {
    d.status = "ocr"; d.paginas = 1;
  } else { d.status = "erro"; d.erro = "formato não suportado (use PDF, DOCX, ODT, TXT ou imagem)"; }
}

/* ===================== IA: chamada base ===================== */
function fullPrompt(task) { return `${S.prompts.rules}\n\n${S.prompts.format}\n\n${task}`; }
async function ask(prompt, { op = "outra", tier = "default", json = false, images, onText, signal } = {}) {
  const opts = { modelTier: tier, cache: false };
  if (images) opts.images = images; if (onText) opts.onText = onText; if (signal) opts.signal = signal;
  const t0 = Date.now(); let saida = "", ok = false, modelo = "";
  const tentar = async fn => {   // limite de uso momentâneo do Claude: espera e tenta de novo (até 3 vezes) em vez de abortar
    for (let i = 0; ; i++) {
      try { return await fn(); }
      catch (e) { if (e?.code !== "rate_limited" || i >= 3 || signal?.aborted) throw e; const w = [8, 20, 45][i]; streamSet(`Claude ocupado — tentando de novo em ${w} s`, ""); await new Promise(r => setTimeout(r, w * 1000)); }
    }
  };
  try {
    if (json) { const v = await tentar(() => CAP.sample.json(prompt, opts)); saida = JSON.stringify(v ?? ""); ok = true; return v; }
    const r = await tentar(() => CAP.sample(prompt, opts)); saida = r.text || ""; ok = true; modelo = r.modelApplied || "";
    return r.text + (r.truncated ? "\n\n<red>[Resposta interrompida por limite de tamanho — execute esta etapa novamente ou reduza o conteúdo.]</red>" : "");
  } catch (e) { saida = e?.text || ""; throw e; }
  finally { registrarUso(op, tier, prompt, saida, images?.length || 0, ok, Date.now() - t0, modelo); }
}

/* ---------- contador de tokens (estimativa; só para o administrador) ---------- */
const TOK_POR_CHAR = 1 / 3.6, TOK_IMAGEM = 1600;   // ~3,6 caracteres por token em português; ~1.600 tokens por página-imagem
const estTok = t => Math.ceil(String(t || "").length * TOK_POR_CHAR);
const OP_NOMES = { fichamento: "Fichamento de documento", dados: "Preencher dados com IA", quesitos: "Buscar quesitos", organizar: "Organizar entrevista", imagem: "Análise de imagem de exame", completar: "Preencher tudo com IA", avaliacao: "Sugestão da avaliação do perito", complementar: "Laudo de impugnação (complementar)", correcoes: "Correções ditadas", ocr: "Leitura por IA (página escaneada)", cid11: "Conversão para CID-11", outra: "Outra" };
const opNome = op => OP_NOMES[op] || (op.startsWith("etapa:") ? "Etapa do laudo: " + ((S.prompts.steps || []).find(x => x.id === op.slice(6))?.nome || op.slice(6)) : op);
function registrarUso(op, tier, prompt, saida, imgs, ok, ms, modelo) {
  if (!S.admin) return;
  S.uso = S.uso || [];
  const caso = S.cur ? (S.cur.processo?.numero || S.cur.periciando?.nome || "sem nº") : "—";
  S.uso.push([Date.now(), op, String(caso).slice(0, 40), tier, estTok(prompt) + imgs * TOK_IMAGEM, estTok(saida), imgs, ok ? 1 : 0, ms, modelo]);
  if (S.uso.length > 2000) S.uso.splice(0, S.uso.length - 2000);
  clearTimeout(S.usoT); S.usoT = setTimeout(salvarUso, 1500);
  if (location.hash === "#tokens") render();
}

/* ---------- leitura por IA (OCR) ---------- */
async function ocrDoc(d) {
  if (!needAI()) return;
  const f = S.files[d.id];
  if (!f) { toast("Envie o arquivo novamente para a leitura por IA (o original não fica guardado após recarregar a página).", "err"); return; }
  const lim = CAP.limits?.images;
  if (!lim) { toast("A leitura de imagens não está disponível nesta visualização.", "err"); return; }
  const per = Math.max(1, Math.min(lim.maxCount || 1, 6));
  d.status = "extraindo"; rerenderTab();
  try {
    if (d.tipo === "pdf") {
      const pdf = await pdfjsLib.getDocument({ data: await f.arrayBuffer(), isEvalSupported: false }).promise;
      let text = await getText(d);
      const pages = [...d.semTexto];
      for (let k = 0; k < pages.length; k += per) {
        const batch = pages.slice(k, k + per), blobs = [];
        for (const n of batch) blobs.push(await renderPage(pdf, n));
        toast(`Lendo páginas ${batch.join(", ")} de ${d.nome}…`);
        const out = await ask(S.prompts.aux.ocr + `\n\nAs imagens são, em ordem, as páginas ${batch.join(", ")}.`, { op: "ocr", images: blobs, tier: "default" });
        const parts = out.split(/^\s*-{3}\s*página\s*-{3}\s*$/im).map(x => x.trim()).filter(Boolean);
        batch.forEach((n, j) => {
          const rep = parts.length === batch.length ? parts[j] : (j === 0 ? out : "(ver página anterior)");
          text = text.replace(`[página ${n} sem texto — aguardando leitura por IA]`, "[texto lido por IA]\n" + rep);
        });
        d.semTexto = d.semTexto.filter(n => !batch.includes(n));
        await putText(d, text); saveCase();
      }
    } else {
      const out = await ask(S.prompts.aux.ocr, { op: "ocr", images: [f], tier: "default" });
      await putText(d, "[texto lido por IA]\n" + out);
    }
    d.status = "pronto"; toast("Leitura concluída: " + d.nome, "ok");
  } catch (e) { d.status = "ocr"; toast(aiMsg(e), "err"); }
  saveCase(); rerenderTab();
}
async function renderPage(pdf, n) {
  const pg = await pdf.getPage(n), v0 = pg.getViewport({ scale: 1 }), sc = Math.min(2.2, 1600 / v0.width), vp = pg.getViewport({ scale: sc });
  const cv = document.createElement("canvas"); cv.width = vp.width; cv.height = vp.height;
  const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height);
  await pg.render({ canvasContext: g, viewport: vp }).promise;
  return new Promise(r => cv.toBlob(r, "image/jpeg", 0.85));
}

/* ---------- fichamento ---------- */
async function ficharDocs(docs, signal) {
  if (!needAI()) return false;
  const step = S.prompts.steps.find(s => s.id === "fichamento") || S.prompts.steps.find(s => s.escopo === "documento");
  if (!step) { toast("Nenhuma etapa de fichamento configurada em Prompts.", "err"); return false; }
  let ok = true; const info = new Map(), jobs = [];
  for (const d of docs.filter(x => x && x.chars)) {       // o texto foi extraído uma única vez, no envio, e está guardado
    const text = prepDocText(await getText(d), d.pagSel), n = Math.max(1, Math.ceil(text.length / 90000));
    info.set(d.id, { outs: Array(n), left: n, n }); d.fichando = true; d.fichProg = n > 1 ? `0/${n}` : "";
    for (let k = 0; k < n; k++) jobs.push({ d, k, n, text });
  }
  rerenderTab();
  await pool(jobs, 4, async j => {                           // partes e documentos em paralelo (4 por vez)
    if (!ok) return;
    const { d, k, n, text } = j, CH = 90000, inf = info.get(d.id);
    const vars = { DOC_NOME: d.nome, DOC_CATEGORIA: catLabel(d.categoria), DOCUMENTO: text.slice(k * CH, (k + 1) * CH), PARTE: `${k + 1} de ${n}` };
    const label = `Fichamento — ${d.nome}${n > 1 ? ` (parte ${k + 1}/${n})` : ""}`; streamSet(label, "");
    try {
      const out = await ask(fullPrompt(await fillVars(step.prompt, vars)), { op: "fichamento", tier: tierFor("fichamento", step.tier, VEL()), signal, onText: ({ text }) => streamSet(label, text) });
      inf.outs[k] = n > 1 ? `#### Parte ${k + 1} de ${n}\n${out}` : out; inf.left--;
      if (n > 1) d.fichProg = `${n - inf.left}/${n}`;
      if (!inf.left) { putFich(d, inf.outs.join("\n\n")); d.fichando = false; d.fichProg = ""; saveCase(); }
      rerenderTab();
    } catch (e) { if (ok && e?.code !== "cancelled") toast(aiMsg(e) + " (" + d.nome + ")", "err"); ok = false; }
  });
  for (const d of docs) if (d?.fichando) { d.fichando = false; d.fichProg = ""; }
  saveCase(); rerenderTab();
  return ok;
}
async function pool(items, n, fn) { let i = 0; await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) await fn(items[i++]); })); }

/* ---------- variáveis dos prompts ---------- */
const nConc = () => tipoLaudo() === "simplificado" ? 5 : 9;   // nº da seção de conclusão: 9 no modelo completo (anamnese ocupacional, seções 1 a 8), 5 no simplificado
const lines = (group, defs) => defs.filter(d => d[0] !== "#" || group === "anamnese" || group === "exame").map(([k, l]) => { if (k === "#") return `### ${l}`; let v = getPath(S.cur, group + "." + k); if (k === "beneficio") v = benefLabel(v); return `- ${l}: ${String(v ?? "").trim() || "[não preenchido]"}`; }).join("\n");
async function fichamentos() {
  const out = [], semFicha = [];
  for (const d of S.cur.docs.filter(x => x.categoria !== "poslaudo" && x.categoria !== "imagens")) { const f = await getFich(d); if (f) out.push(`### DOCUMENTO: ${d.nome} (${catLabel(d.categoria)}${d.paginas ? ", " + d.paginas + " pág." : ""})\n${f}`); else if (d.chars) semFicha.push(d); }
  // documentos ainda não fichados entram pelo texto direto (trechos mais úteis), sem esperar o fichamento
  const cota = semFicha.length ? Math.floor(ORCAMENTO_DIRETO / semFicha.length) : 0;
  for (const d of semFicha) out.push(`### DOCUMENTO: ${d.nome} (${catLabel(d.categoria)}${d.paginas ? ", " + d.paginas + " pág." : ""}) — TEXTO DIRETO, ainda não fichado\n${trechoDireto(prepDocText(await getText(d), d.pagSel), cota)}`);
  return out.join("\n\n") || "[Nenhum documento fichado]";
}
function quesitosJuizo() {
  const q = S.cur.quesitos, parts = q.templates.map(id => S.qt.find(t => t.id === id)).filter(Boolean).map(t => `### ${t.nome}\n${t.texto}`);
  if (q.juizoExtra.trim()) parts.push(`### Quesitos adicionais do Juízo\n${q.juizoExtra}`);
  return parts.join("\n\n") || "[Nenhum quesito do Juízo informado]";
}
function quesitosPartes() {
  const q = S.cur.quesitos;
  return QUESITO_GRUPOS.filter(g => g[0] !== "juizoExtra" && (q[g[0]] || "").trim()).map(g => `### ${g[1]}\n${q[g[0]]}`).join("\n\n") || "[Nenhum quesito das partes informado]";
}
function laudoAteAgora(exceptId) {
  return activeSteps().filter(s => s.ordemLaudo > 0 && s.id !== exceptId && S.out.outputs[s.id]).sort((a, b) => a.ordemLaudo - b.ordemLaudo).map(s => S.out.outputs[s.id].text).join("\n\n") || "[ainda vazio]";
}
async function fillVars(tpl, extra = {}, exceptId) {
  const c = S.cur, p = S.profile;
  const need = k => tpl.includes("{{" + k + "}}");
  const V = {
    PERITO: `${p.nome} — ${p.crm}${p.especialidade ? " — " + p.especialidade : ""}`,
    PROCESSO: lines("processo", F_PROCESSO) + "\n- Conferência automática com documento oficial anexado: " + confTexto(c.conf), BENEFICIO: benefLabel(c.processo.beneficio) + (c.processo.natureza ? " — " + c.processo.natureza : ""),
    PERICIANDO: lines("periciando", F_PERICIANDO) + indiretaTexto(c), CIDS: cidsTexto(),
    MODULOS_ANAMNESE: S.modulos.filter(m => modulosDaPericia().includes(m.id)).map(m => `### ${m.nome}\n${m.texto}`).join("\n\n") || "[nenhum módulo selecionado: siga o modelo padrão]",
    ANAMNESE: lines("anamnese", F_ANAMNESE) + "\n- Diagnósticos codificados pelo perito (usar no item \"Diagnóstico(s) alegado(s) / CID\" e nas tabelas DOENÇA / DATA / CID dos quesitos): " + cidsTexto(),
    EXAME: lines("exame", F_EXAME) + (testesCount() ? "\n- Testes especiais, goniometria, medidas e dor registrados pelo perito (incluir fielmente nos itens \"Amplitude de movimento\" e \"Testes especiais (nome e resultado)\" do exame físico):\n" + testesTexto().all : ""),
    EXAMES_COMPLEMENTARES: (c.complementares.map((x, i) => `- Exame ${i + 1}: ${x.tipo || "[tipo não informado]"} — ${fmtDate(x.data) || "[sem data]"} — ${x.resultado || "[sem resultado]"}`).join("\n") || "[nenhum registrado pelo perito]") + (c.outrosDocs ? `\n- Outros documentos: ${c.outrosDocs}` : ""),
    ENTREVISTAS: c.entrevistas.filter(e => (e.texto || "").trim()).map(e => `### ${e.titulo} (${e.participante || "—"}, ${fmtDate(e.data)})\n${e.texto}`).join("\n\n") || "[sem transcrição]",
    QUESITOS_JUIZO: quesitosJuizo(), QUESITOS_PARTES: quesitosPartes(),
    LISTA_ARQUIVOS: c.docs.map(d => `- ${d.nome} — ${catLabel(d.categoria)}${d.paginas ? " — " + d.paginas + " pág." : ""}`).join("\n") || "[nenhum arquivo]",
    LAUDO_ATE_AGORA: need("LAUDO_ATE_AGORA") ? laudoAteAgora(exceptId) : "",
    MODELO_ANAMNESE_1_4: tipoLaudo() === "simplificado" ? (S.prompts.modelos?.simplificado || MODELO_ANAMNESE_SIMPLES) : (S.prompts.modelos?.completo || MODELO_ANAMNESE_1_4), MODELO_ANAMNESE_5: MODELO_ANAMNESE_5.replace(/^5\./gm, nConc() + "."), N_CONC: String(nConc()),
    AVALIACAO_PERITO: avaliacaoTexto(c),
    FICHAMENTOS_NOVOS: need("FICHAMENTOS_NOVOS") ? await fichamentosNovos() : "",
    IMPUGNACAO: ((c.complementar?.texto || "").trim() || "[não colado — ver os documentos juntados após o laudo]") + ((c.complementar?.admitidos || "").trim() ? `\n\nQUESITOS ADMITIDOS PELO JUÍZO (informados pelo perito — responda só estes; os demais: "retirado pelo Juízo"):\n${c.complementar.admitidos.trim()}` : ""),
    DECISAO: DECISAO_COMP(c),
    LAUDO_ORIGINAL: need("LAUDO_ORIGINAL") ? (temLaudoPlataforma() ? laudoOriginalTexto() : (S.locAutos?.laudo || "[LAUDO NÃO LOCALIZADO NOS AUTOS]")) : "",
    ORIGEM_LAUDO: temLaudoPlataforma() ? "PLATAFORMA" : (S.locAutos?.conclusao ? "AUTOS" : "AUTOS — CONCLUSÃO NÃO LOCALIZADA AUTOMATICAMENTE: transcreva-a do laudo anterior (regra do fechamento)"),
    AUTOS_APOS_LAUDO: temLaudoPlataforma() ? "[não aplicável: laudo feito na plataforma]" : (S.locAutos?.depois || "[nenhum texto após o laudo]"),
    TIPO_LAUDO: tipoLaudo() === "simplificado" ? "SIMPLIFICADO (perícia simples: objetivo, só os itens do modelo)" : "COMPLETO",
    FICHAMENTOS: need("FICHAMENTOS") ? await fichamentos() : "",
    ...extra
  };
  let s = tpl.replace(/\{\{SECAO:([\w-]+)\}\}/g, (_, id) => S.out.outputs[id]?.text || "[etapa ainda não executada]");
  s = s.replace(/\{\{([A-Z_0-9]+)\}\}/g, (m, k) => (k in V ? V[k] : m));
  // limite de tamanho: corta os fichamentos se necessário
  const LIM = 230000, base = bytes(fullPrompt(s));
  if (base > LIM && V.FICHAMENTOS) {
    const fb = bytes(V.FICHAMENTOS), keep = Math.max(2000, Math.floor(V.FICHAMENTOS.length * (1 - (base - LIM) / fb)) - 2000);
    s = s.replace(V.FICHAMENTOS, () => V.FICHAMENTOS.slice(0, keep) + "\n\n[FICHAMENTOS CORTADOS POR LIMITE DE TAMANHO — sinalize em <red> que parte dos documentos não pôde ser considerada nesta etapa]");
  }
  const base2 = bytes(fullPrompt(s)), ap = V.AUTOS_APOS_LAUDO || "";
  if (base2 > LIM && ap.length > 60000 && s.includes(ap)) {   // impugnação: encolhe o trecho dos autos após o laudo, mantendo começo, fim e despachos
    const alvo = Math.max(50000, ap.length - Math.ceil((base2 - LIM) / 1.05) - 2000);
    s = s.replace(ap, () => trechoDireto(ap, alvo, 0.2, 0.35));
  }
  return s;
}

/* ---------- preencher dados / quesitos / organizar entrevista ---------- */
function flat(o, pre = "", out = {}) { for (const [k, v] of Object.entries(o || {})) { if (v && typeof v === "object" && !Array.isArray(v)) flat(v, pre + k + ".", out); else out[pre + k] = Array.isArray(v) ? v.join("; ") : v; } return out; }
function applyJSON(obj, allowed, mode) {
  let n = 0;
  for (const [k, v] of Object.entries(flat(obj))) {
    if (!allowed.includes(k) || v == null) continue;
    const val = String(v).trim(); if (!val) continue;
    const cur = String(getPath(S.cur, k) ?? "").trim();
    if (!cur) { setPath(S.cur, k, val); S.aiFilled.add(k); n++; }
    else if (mode === "append" && !cur.includes(val)) { setPath(S.cur, k, cur + "\n" + val); S.aiFilled.add(k); n++; }
  }
  return n;
}
async function withBusy(btn, label, fn) {
  const old = btn?.innerHTML; if (btn) { btn.disabled = true; btn.innerHTML = SPIN + " " + label; }
  try { return await fn(); } finally { if (btn && document.body.contains(btn)) { btn.disabled = false; btn.innerHTML = old; } }
}
async function aiDados() {
  if (!needAI()) return;
  if (!S.cur.docs.some(d => d.fichOk || (d.chars && d.categoria !== "imagens"))) { toast("Envie os documentos primeiro (aba Documentos).", "err"); return; }
  const defs = [...F_PROCESSO.filter(d => d[2] !== "yn").map(d => ["processo." + d[0], d[1]]), ...F_PERICIANDO.filter(d => d[0] !== "idade").map(d => ["periciando." + d[0], d[1]])];
  const campos = defs.map(([k, l]) => `${k}: ${l}${k === "processo.beneficio" ? " (use um destes códigos: " + BENEFICIOS.map(b => b[0]).join(", ") + ")" : ""}`).join("\n");
  await withBusy($('[data-act="aidados"]'), "Lendo documentos…", async () => {
    try {
      const obj = await ask(fullPrompt(await fillVars(S.prompts.aux.dados, { CAMPOS: campos })), { json: true, op: "dados", tier: tierFor("dados", "default", VEL()) });
      const n = applyJSON(obj, defs.map(d => d[0]));
      S.cur.periciando.idade = idadeEm(S.cur.periciando.nasc, S.cur.processo.data);
      saveCase(); render(); toast(n ? `${n} campo(s) preenchido(s) — confira os destacados em dourado.` : "Nenhum dado novo encontrado nos documentos.", "ok");
    } catch (e) { toast(aiMsg(e), "err"); }
  });
}
async function aiQuesitos(quiet) {
  if (!needAI()) return;
  if (!S.cur.docs.some(d => d.fichOk || (d.chars && d.categoria !== "imagens"))) { toast("Envie os documentos primeiro (aba Documentos).", "err"); return; }
  await withBusy($('[data-act="aiquesitos"]'), "Procurando quesitos…", async () => {
    try {
      const o = await ask(fullPrompt(await fillVars(S.prompts.aux.quesitos)), { json: true, op: "quesitos", tier: tierFor("quesitos", "default", VEL()) });
      const map = { juizo: "juizoExtra", mp: "mp", autor: "autor", reu: "reu", assistente: "assistente", outros: "outros" };
      let n = 0; for (const [k, f] of Object.entries(map)) if (o?.[k] && String(o[k]).trim() && !S.cur.quesitos[f].trim()) { S.cur.quesitos[f] = String(o[k]).trim(); S.aiFilled.add("quesitos." + f); n++; }
      saveCase(); render(); if (!quiet) toast(n ? `Quesitos encontrados em ${n} grupo(s). Confira o texto.` : "Nenhum quesito novo encontrado (campos já preenchidos são mantidos).", "ok");
    } catch (e) { toast(aiMsg(e), "err"); }
  });
}
async function organizar(id) {
  if (!needAI()) return;
  const iv = S.cur.entrevistas.find(x => x.id === id);
  if (!iv?.texto?.trim()) { toast("A transcrição está vazia.", "err"); return; }
  const defs = [...F_ANAMNESE.filter(d => d[0] !== "#").map(d => ["anamnese." + d[0], d[1]]), ...F_EXAME.filter(d => d[0] !== "#").map(d => ["exame." + d[0], "Exame — " + d[1] + (d[2] === "func" ? " (" + FUNC_OPTS.join(" / ") + ", com observação)" : "")]),
    ...["ocupacao", "atividadesAnteriores", "escolaridade", "estadoCivil", "afastamentos", "reabilitacao", "presentes"].map(k => { const d = F_PERICIANDO.find(x => x[0] === k) || F_PROCESSO.find(x => x[0] === k); return [(k === "presentes" ? "processo." : "periciando.") + k, d[1]]; })];
  const campos = defs.map(([k, l]) => `${k}: ${l}`).join("\n");
  await withBusy($(`[data-act="organizar"][data-id="${id}"]`), "Organizando…", async () => {
    try {
      const tpl = S.prompts.aux.organizar.replace("{{TRANSCRICAO}}", () => `(${iv.titulo} — ${iv.participante || ""})\n${iv.texto}`);
      const obj = await ask(fullPrompt(await fillVars(tpl, { CAMPOS: campos })), { json: true, op: "organizar", tier: tierFor("organizar", "default", VEL()) });
      const n = applyJSON(obj, defs.map(d => d[0]), "append");
      saveCase(); render(); toast(n ? `${n} campo(s) atualizados nas abas Anamnese e Exame físico — destacados em dourado.` : "Nada novo para distribuir.", "ok");
    } catch (e) { toast(aiMsg(e), "err"); }
  });
}

/* ===================== EXECUÇÃO DOS PROMPTS EM ORDEM ===================== */
/* ---------- cronômetro da geração: corre no painel enquanto a IA trabalha e guarda o tempo total na perícia ---------- */
const fmtDur = ms => { const t = Math.max(0, Math.round(ms / 1000)), m = Math.floor(t / 60); return m ? `${m} min ${String(t % 60).padStart(2, "0")} s` : `${t} s`; };
setInterval(() => {
  if (S.running) {
    if (!S.running.t0) S.running.t0 = Date.now();
    if (!S._cron) S._cron = { t0: S.running.t0, caso: S.cur?.id, nome: S.running.label || "" };
    if (S.running.label && !/ocupado/.test(S.running.label)) S._cron.nome = S.running.label;
    const el = $("#stream-t"); if (el) el.textContent = "⏱ " + fmtDur(Date.now() - S.running.t0);
  } else if (S._cron) {
    const c = S._cron; S._cron = null; const ms = Date.now() - c.t0;
    if (S.cur && S.cur.id === c.caso && ms > 3000) { S.cur.ultimoTempo = { ms, at: Date.now(), o: /complementar|impugna/i.test(c.nome) ? "Laudo complementar" : /Etapa|Fichamento|Laudo/i.test(c.nome) ? "Laudo" : "Preenchimento com IA" }; saveCase(); rerenderTab(); }
  }
}, 1000);
function streamSet(label, text) {
  if (S.running) { if (label != null) S.running.label = label; if (text != null) S.running.text = text; }
  const h = $("#stream-h"), b = $("#stream-b");
  if (h && label != null) h.textContent = label;
  if (b && text != null) { b.textContent = text || "Pensando…"; b.scrollTop = b.scrollHeight; }
}
/* dependências de uma etapa: as seções que ela cita ({{SECAO:x}}) e, se usa {{LAUDO_ATE_AGORA}}, todas as outras */
function stepDeps(s, runSet, all) {
  const usaLaudo = x => x.prompt ? x.prompt.includes("{{LAUDO_ATE_AGORA}}") : !!x.usaLaudo;
  const refs = s.prompt ? [...s.prompt.matchAll(/\{\{SECAO:([\w-]+)\}\}/g)].map(m => m[1]) : (s.deps || []);
  const viaLaudo = usaLaudo(s) ? all.filter(o => o.id !== s.id && !usaLaudo(o)).map(o => o.id) : [];
  return [...new Set([...refs, ...viaLaudo])].filter(id => id !== s.id && runSet.has(id));
}
async function runOneStep(s, ctl, onText) {
  const text = await ask(fullPrompt(await fillVars(s.prompt, {}, s.id)), { op: "etapa:" + s.id, tier: tierFor(s.id, s.tier, VEL()), signal: ctl.signal, onText });
  S.out.outputs[s.id] = { text, at: Date.now() }; saveOut();
}
async function runPipeline(onlyId) {
  if (!needAI() || S.running) return;
  const steps = activeSteps().filter(s => !onlyId || s.id === onlyId);
  if (!onlyId) { await buscarCidsDocs(true); if (!(await confirmarPendenciasExame())) return; if (!temQuesitosJuizo(S.cur)) toast("Falta marcar os quesitos do Juízo (aba Quesitos). Sem marcação, a seção de quesitos do Juízo não entra no laudo.", ""); }
  const ctl = new AbortController(); S.running = { ctl, steps: new Set(), label: "", text: "" };
  const caseId = S.cur.id, t0 = Date.now();
  try {
    const docStep = steps.find(s => s.escopo === "documento");
    if (docStep) {
      S.running.steps.add(docStep.id); rerenderTab();
      const pend = S.cur.docs.filter(d => d.chars && d.categoria !== "imagens" && d.categoria !== "poslaudo" && (onlyId ? true : !d.fichOk));
      if (S.cur.docs.some(d => d.status === "imagem")) toast("Há imagens ainda não analisadas pela IA — elas ficarão de fora.", "err");
      if (S.cur.docs.some(d => d.status === "ocr")) toast("Há documentos digitalizados ainda não lidos pela IA — eles ficarão de fora.", "err");
      if (pend.length && !(await ficharDocs(pend, ctl.signal))) throw { code: "stopped" };
      S.running.steps.delete(docStep.id);
    }
    const caseSteps = steps.filter(s => s.escopo !== "documento"), runSet = new Set(caseSteps.map(s => s.id));
    const deps = Object.fromEntries(caseSteps.map(s => [s.id, stepDeps(s, runSet, caseSteps)]));
    const done = new Set(), pending = [...caseSteps], LIMIT = 3;
    await new Promise((resolve, reject) => {
      let failed = false;
      const pump = () => {
        if (failed || S.cur?.id !== caseId) return failed ? null : resolve();
        if (!pending.length && !S.running.steps.size) return resolve();
        for (const s of [...pending]) {
          if (S.running.steps.size >= LIMIT) break;
          if (!deps[s.id].every(d => done.has(d))) continue;
          pending.splice(pending.indexOf(s), 1); S.running.steps.add(s.id);
          const lbl = () => `Etapa: ${s.nome}${S.running?.steps.size > 1 ? ` (+${S.running.steps.size - 1} em paralelo)` : ""}`;
          streamSet(lbl(), "");
          runOneStep(s, ctl, ({ text }) => streamSet(lbl(), text))
            .then(() => { S.running.steps.delete(s.id); done.add(s.id); rerenderTab(); pump(); }, e => { failed = true; reject(e); });
        }
        if (!S.running.steps.size && pending.length) { const s = pending[0]; deps[s.id] = []; pump(); return; }   // segurança contra dependência circular
        rerenderTab();
      };
      pump();
    });
    const min = Math.max(1, Math.round((Date.now() - t0) / 60000));
    if (!onlyId) {
      if (S.html && S.cur.laudoEditado && !(await confirmar("Remontar o laudo?", "Os prompts foram executados. Você já corrigiu a minuta nesta folha: remontar APAGA as suas correções. Remontar agora?", "Remontar", "danger"))) toast("Prompts executados. A folha corrigida foi mantida.", "ok");
      else { montarLaudo(); toast(`Laudo montado em ${fmtDur(Date.now() - t0)}. Revise os pontos marcados.`, "ok"); }
    }
    else toast("Etapa concluída.", "ok");
  } catch (e) {
    ctl.abort();
    if (e?.code === "cancelled" || e?.code === "stopped") toast("Execução interrompida.");
    else toast(aiMsg(e), "err");
  } finally { S.running = null; rerenderTab(); }
}

/* ===================== MONTAGEM DO LAUDO ===================== */
function md(s) {
  s = String(s || "").replace(/<red>/gi, '<span class="red">').replace(/<\/red>/gi, "</span>")
    .replace(/<sugerir([^>]*)>/gi, (_, a) => { const at = k => (new RegExp(k + '\\s*=\\s*"([^"]*)"', "i").exec(a) || [])[1] || ""; return `<span class="sugestao" data-campo="${esc(at("campo"))}" data-valor="${esc(at("valor"))}">`; }).replace(/<\/sugerir>/gi, "</span>")
    .replace(/<conferir>/gi, '<span class="excesso ref">').replace(/<\/conferir>/gi, "</span>")
    .replace(/<excesso>/gi, '<span class="excesso">').replace(/<\/excesso>/gi, "</span>").replace(/<investigar>/gi, '<span class="investigar">').replace(/<\/investigar>/gi, "</span>");
  const html = window.marked ? marked.parse(s, { mangle: false, headerIds: false, breaks: true }).replace(/<br>\s+/g, "<br>") : `<p>${esc(s).replace(/\n/g, "<br>")}</p>`;
  return window.DOMPurify ? DOMPurify.sanitize(html, { ALLOWED_ATTR: ["class", "colspan", "rowspan", "src", "alt", "data-sig", "data-campo", "data-valor"] }) : html;
}
function assinaturaMd(data) {
  const c = S.cur, p = S.profile, loc = p.cidade || c.processo.local || "";
  const sigImg = S.assinatura ? `<p class="sig sigimgp"><img class="sigimg" data-sig="1" src="${S.assinatura}" alt="Assinatura do perito"></p>` : "";
  return `\n\n${loc ? loc + ", " : ""}${dataExtenso(data)}.\n\n${sigImg}\n\n<p class="sig${S.assinatura ? " nomt" : ""}">______________________________________<br><b>${esc(p.nome)}</b><br>Médico Perito — ${esc(fmtCRM(p.crm))}${p.especialidade ? "<br>" + esc(p.especialidade) : ""}</p>`;
}
function montarLaudo() {
  if (S.doc === "comp") setDoc("principal", true);
  const c = S.cur, p = S.profile;
  const parts = activeSteps().filter(s => s.ordemLaudo > 0 && S.out.outputs[s.id]).sort((a, b) => a.ordemLaudo - b.ordemLaudo).map(s => S.out.outputs[s.id].text);
  if (!parts.length) { toast("Execute os prompts antes de montar o laudo.", "err"); return; }
  const loc = p.cidade || c.processo.local || "";
  const sigImg = S.assinatura ? `<p class="sig sigimgp"><img class="sigimg" data-sig="1" src="${S.assinatura}" alt="Assinatura do perito"></p>` : "";
  const sign = assinaturaMd(c.processo.data || today());
  S.html = semSecoesRepetidas(tirarTituloDuplicado(marcarOrigem(marcarProbabilisticos(posicionarSecoes(`<h1>LAUDO MÉDICO PERICIAL</h1>` + dadosPericiaHTML() + md(parts.join("\n\n") + sign)))))); S.htmlP = S.html;
  S.cur.status = "gerado"; S.cur.laudoEditado = false; saveCase();
  KV.set("html_" + c.id, { html: S.html }); rerenderTab();
}
async function copiarLaudo() {
  if (!S.html) { toast("Monte o laudo primeiro.", "err"); return; }
  const el = buildFinal(S.html);
  const html = `<div style="font-family:Arial;font-size:12pt">${el.innerHTML.replace(/class="red"/g, 'style="color:#C00000"')}</div>`;
  try { await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([el.innerText], { type: "text/plain" }) })]); toast("Laudo copiado com formatação.", "ok"); }
  catch { try { await navigator.clipboard.writeText(el.innerText); toast("Laudo copiado (texto simples).", "ok"); } catch { toast("Não foi possível copiar nesta visualização.", "err"); } }
}

/* ===================== EXPORTAÇÃO WORD (modelo de cabeçalho/rodapé do perito) ===================== */
const xesc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
/* Word de revisão: cada marcação vira um estilo de caractere do Word, que volta como marcação quando o Word corrigido é enviado */
const ESTILOS_REV = { red: ["Inconsistencia", "C00000", null], sugestao: ["SugestaoIA", "B3261E", "yellow"], excesso: ["Revisar", "9A5B00", "lightGray"], investigar: ["Investigar", "1F5FA8", "cyan"] };
const estilosRevXml = () => Object.values(ESTILOS_REV).map(([id, cor, hl]) => `<w:style w:type="character" w:customStyle="1" w:styleId="${id}"><w:name w:val="${id}"/><w:rPr><w:color w:val="${cor}"/>${hl ? `<w:highlight w:val="${hl}"/>` : ""}</w:rPr></w:style>`).join("") + `<w:style w:type="paragraph" w:customStyle="1" w:styleId="AvisoRevisao"><w:name w:val="AvisoRevisao"/><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="FFF4CC"/></w:pPr><w:rPr><w:i/><w:color w:val="7A5A00"/><w:sz w:val="20"/></w:rPr></w:style>`;
function rPr(f, sz = 24) {   // ordem exigida pelo Word: rStyle, rFonts, b, i, color, sz, highlight, u
  const e = f.est ? Object.values(ESTILOS_REV).find(x => x[0] === f.est) : null, cor = e ? e[1] : f.red ? "C00000" : "";
  return `<w:rPr>${e ? `<w:rStyle w:val="${e[0]}"/>` : ""}<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>${f.b ? "<w:b/><w:bCs/>" : ""}${f.i ? "<w:i/><w:iCs/>" : ""}${cor ? `<w:color w:val="${cor}"/>` : ""}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>${e?.[2] ? `<w:highlight w:val="${e[2]}"/>` : ""}${f.u ? '<w:u w:val="single"/>' : ""}</w:rPr>`;
}
function inlineRuns(node, f, sz) {
  let out = "";
  for (const n of node.childNodes) {
    if (n.nodeType === 3) { const t = n.nodeValue.replace(/\s+/g, " "); if (t) out += `<w:r>${rPr(f, sz)}<w:t xml:space="preserve">${xesc(t)}</w:t></w:r>`; continue; }
    if (n.nodeType !== 1) continue;
    const tg = n.tagName.toLowerCase();
    if (tg === "br") { out += "<w:r><w:br/></w:r>"; continue; }
    if (/^(ul|ol|table|p|div|h\d|blockquote)$/.test(tg)) continue;
    const g = { ...f };
    if (tg === "strong" || tg === "b") g.b = true;
    if (tg === "em" || tg === "i") g.i = true;
    if (tg === "u") g.u = true;
    if (n.classList?.contains("red") || /color:\s*(red|#c00000|rgb\(19\d)/i.test(n.getAttribute("style") || "")) g.red = true;
    if (f.revisao !== false) for (const k of ["sugestao", "investigar", "excesso", "red"]) if (n.classList?.contains(k)) { g.est = ESTILOS_REV[k][0]; break; }
    if (n.classList?.contains("investigar")) out += `<w:r>${rPr(g, sz)}<w:t xml:space="preserve"> [Investigar: </w:t></w:r>` + inlineRuns(n, g, sz) + `<w:r>${rPr(g, sz)}<w:t xml:space="preserve">]</w:t></w:r>`;
    else out += inlineRuns(n, g, sz);
  }
  return out;
}
function para(runs, o = {}) {
  const sp = `<w:spacing w:before="${o.before ?? 0}" w:after="${o.after ?? 120}" w:line="${o.line ?? 360}" w:lineRule="auto"/>`;
  return `<w:p><w:pPr>${o.keep ? "<w:keepNext/>" : ""}${sp}${o.ind ? `<w:ind w:left="${o.ind}" w:hanging="${o.hang || 0}"/>` : ""}<w:jc w:val="${o.jc || "both"}"/></w:pPr>${runs || ""}</w:p>`;
}
function blocks(el, depth = 0) {
  let out = "";
  for (const n of el.childNodes) {
    if (n.nodeType === 3) { if (n.nodeValue.trim()) out += para(`<w:r>${rPr({})}<w:t xml:space="preserve">${xesc(n.nodeValue.trim())}</w:t></w:r>`); continue; }
    if (n.nodeType !== 1) continue;
    const tg = n.tagName.toLowerCase();
    if (tg === "h1") out += para(inlineRuns(n, { b: true }, 28), { jc: "center", before: 120, after: 240, keep: true });
    else if (tg === "h2") out += para(inlineRuns(n, { b: true }, 24), { jc: "left", before: 280, after: 120, keep: true });
    else if (/^h[3-6]$/.test(tg)) out += para(inlineRuns(n, { b: true }, 24), { jc: "left", before: 200, after: 100, keep: true });
    else if (tg === "p" && n.classList.contains("sigc")) out += para(inlineRuns(n, {}, 24), { jc: "center", after: 0 });
    else if (tg === "p" && n.classList.contains("sigimgp")) { if (S.assinatura) out += sigDrawing(); }
    else if (tg === "p") {
      const sig = n.classList.contains("sig"), nomt = n.classList.contains("nomt"), segs = inlineRuns(n, {}, 24).split("<w:r><w:br/></w:r>");
      segs.forEach((r, k) => { out += para(r, sig ? { jc: "center", before: k || nomt ? 0 : 480, after: k < segs.length - 1 ? 0 : 120 } : { after: k < segs.length - 1 ? 40 : 120 }); });
    }
    else if (tg === "ul" || tg === "ol") {
      let k = 0;
      for (const li of n.children) {
        if (li.tagName.toLowerCase() !== "li") continue; k++;
        const pre = tg === "ol" ? `${k}. ` : "• ", ind = 360 * (depth + 1) + 360;
        const inner = li.querySelector(":scope > p") ? Array.from(li.querySelectorAll(":scope > p")).map(p => inlineRuns(p, {}, 24)).join("<w:r><w:br/></w:r>") : inlineRuns(li, {}, 24);
        out += para(`<w:r>${rPr({})}<w:t xml:space="preserve">${pre}</w:t></w:r>` + inner, { ind, hang: 360, after: 60 });
        for (const sub of li.querySelectorAll(":scope > ul, :scope > ol")) out += blocks({ childNodes: [sub] }, depth + 1);
      }
    }
    else if (tg === "table") out += table(n);
    else if (tg === "blockquote") out += blocks(n, depth + 1).replace(/<w:jc w:val="both"\/>/g, '<w:ind w:left="720"/><w:jc w:val="both"/>');
    else if (tg === "hr") out += `<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="B67B13"/></w:pBdr></w:pPr></w:p>`;
    else if (tg === "pre") out += para(`<w:r>${rPr({})}<w:t xml:space="preserve">${xesc(n.textContent)}</w:t></w:r>`);
    else out += blocks(n, depth);
  }
  return out;
}
function table(t) {
  const rows = Array.from(t.querySelectorAll("tr")); if (!rows.length) return "";
  const cols = Math.max(...rows.map(r => r.children.length)), W = 9792, cw = Math.floor(W / cols);
  const b = s => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="8C8C8C"/>`;
  let x = `<w:tbl><w:tblPr><w:tblW w:w="${W}" w:type="dxa"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(b).join("")}</w:tblBorders><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${("<w:gridCol w:w=\"" + cw + "\"/>").repeat(cols)}</w:tblGrid>`;
  for (const r of rows) {
    x += "<w:tr>";
    const cells = Array.from(r.children);
    for (let i = 0; i < cols; i++) {
      const c = cells[i], th = c && c.tagName.toLowerCase() === "th";
      x += `<w:tc><w:tcPr><w:tcW w:w="${cw}" w:type="dxa"/>${th ? '<w:shd w:val="clear" w:color="auto" w:fill="F3EDE2"/>' : ""}</w:tcPr>${para(c ? inlineRuns(c, { b: th }, 20) : "", { jc: "left", after: 40, line: 276 })}</w:tc>`;
    }
    x += "</w:tr>";
  }
  return x + "</w:tbl>" + para("", { after: 0 });
}
async function exportDocx() {
  if (!S.html) { toast("Monte o laudo primeiro.", "err"); return; }
  if (!(await confOkParaExportar())) return;
  const el = buildFinal(S.html, { final: false }); DOCX_SIG = false;   // Word = versão de revisão: mantém inconsistências, sugestões e pontos a conferir
  const temMarcas = !!el.querySelector("span.red, span.sugestao, span.excesso, span.investigar");
  try {
    const zip = await JSZip.loadAsync(TEMPLATE_DOCX, { base64: true });
    const p = S.profile, D = DEFAULT_PROFILE;
    let doc = await zip.file("word/document.xml").async("string");
    const i0 = doc.indexOf("<w:body>") + 8, i1 = doc.indexOf("<w:sectPr");
    const aviso = temMarcas ? `<w:p><w:pPr><w:pStyle w:val="AvisoRevisao"/><w:spacing w:after="200"/></w:pPr><w:r><w:t xml:space="preserve">VERSÃO DE REVISÃO (este aviso e as marcações saem do PDF final). Vermelho = inconsistência/dado a completar; vermelho com fundo amarelo = sugestão da IA (para manter, selecione o trecho e limpe a formatação: Ctrl+Espaço); marrom com fundo cinza = trecho a conferir ou excluir; azul = ponto a investigar. Corrija aqui e envie este Word em “Enviar Word corrigido”: o PDF final sai limpo para o PJe.</w:t></w:r></w:p>` : "";
    doc = doc.slice(0, i0) + aviso + blocks(el) + para("", { after: 0 }) + doc.slice(i1);
    zip.file("word/document.xml", doc);
    let sty = await zip.file("word/styles.xml").async("string");
    if (!sty.includes('w:styleId="SugestaoIA"')) { sty = sty.replace("</w:styles>", estilosRevXml() + "</w:styles>"); zip.file("word/styles.xml", sty); }
    if (DOCX_SIG && S.assinatura) {
      zip.file("word/media/assinatura.png", S.assinatura.split(",")[1], { base64: true });
      let rels = await zip.file("word/_rels/document.xml.rels").async("string");
      if (!rels.includes('Id="rIdAssin"')) rels = rels.replace("</Relationships>", '<Relationship Id="rIdAssin" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/assinatura.png"/></Relationships>');
      zip.file("word/_rels/document.xml.rels", rels);
    }
    let hd = await zip.file("word/header1.xml").async("string"), ft = await zip.file("word/footer1.xml").async("string");
    const rep = (s, a, b) => (a === b ? s : s.split(">" + xesc(a) + "<").join(">" + xesc(b) + "<"));
    hd = rep(rep(rep(hd, D.titulo, S.padrao.titulo), D.nome, p.nome), D.linha2, p.linha2);
    ft = rep(ft, D.qualificacoes, p.qualificacoes);
    if (p.contato !== D.contato) { ft = ft.split(">(65) <").join("><"); ft = rep(ft, "99266-4423  |  hugosouzapericias@gmail.com", p.contato); }
    if (p.logo) {
      const { b64, img } = await logoPng(p.logo); zip.file("word/media/image1.png", b64, { base64: true });
      const m = /<wp:extent cx="(\d+)" cy="(\d+)"\/>/.exec(hd);
      if (m) { const ncx = Math.round(+m[2] * img.width / img.height); hd = hd.split(`cx="${m[1]}" cy="${m[2]}"`).join(`cx="${ncx}" cy="${m[2]}"`); }
    }
    zip.file("word/header1.xml", hd); zip.file("word/footer1.xml", ft);
    const blob = await zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
    const nome = laudoNome("docx");
    if (!CAP.downloads) { toast("Download indisponível nesta visualização. Abra a página no claude.ai ou use “Copiar”.", "err"); return; }
    await CAP.downloads.save({ filename: nome, data: blob });
    toast(temMarcas ? "Word de revisão baixado, com inconsistências e sugestões marcadas. O laudo limpo para o PJe sai no PDF final." : "Laudo em Word enviado para download.", "ok");
  } catch (e) { console.error(e); if (e?.code !== "declined") toast(e?.code ? "Download não concluído." : "Falha ao gerar o arquivo Word.", "err"); }
}

/* ===================== DITADO (transcrição por voz) ===================== */
const DICT = {
  state: "idle", target: null,
  toggle(target) {
    if (!CAP.dict) { toast("O ditado funciona no Chrome ou no app do Claude para computador. Você pode digitar normalmente.", "err"); return; }
    const same = this.target && JSON.stringify(this.target) === JSON.stringify(target);
    if (this.state === "listening") { if (same) { this.stop(); return; } this.target = target; this.bar(); this.refreshButtons(); return; }
    this.target = target;
    CAP.dict.start().catch(e => { this.target = null; this.refreshButtons(); if (e?.code === "not_granted") toast("Permissão de microfone negada para o ditado.", "err"); else if (e?.code !== "dismissed") toast("Não foi possível iniciar o ditado.", "err"); });
    this.state = "starting"; this.bar(); this.refreshButtons();
  },
  stop() { CAP.dict?.stop().catch(() => {}); },
  partial(t) { const p = $("#dict-p"); if (p) p.textContent = t; },
  final(t) {
    t = (t || "").trim(); if (!t || !this.target || !S.cur) return;
    const tg = this.target;
    if (tg.kind === "intv") {
      const iv = S.cur.entrevistas.find(x => x.id === tg.id); if (!iv) return;
      iv.texto = (iv.texto ? iv.texto.replace(/\s+$/, "") + " " : "") + t; saveCase();
      const ta = $(`[data-ibind="${tg.id}.texto"]`); if (ta) { ta.value = iv.texto; autoGrow(ta); ta.scrollTop = ta.scrollHeight; }
    } else {
      const cur = String(getPath(S.cur, tg.path) ?? ""); const v = (cur ? cur.replace(/\s+$/, "") + " " : "") + t;
      setPath(S.cur, tg.path, v); saveCase();
      const el = $(`[data-bind="${tg.path}"]`); if (el) { el.value = v; if (el.tagName === "TEXTAREA") autoGrow(el); }
    }
    const p = $("#dict-p"); if (p) p.textContent = "";
  },
  stateChange(st) { this.state = st === "listening" ? "listening" : st === "idle" ? "idle" : st; if (this.state === "idle") this.target = null; this.bar(); this.refreshButtons(); },
  bar() {
    const b = $("#dictbar");
    if (this.state === "idle" || !this.target) { b.classList.add("hidden"); return; }
    b.classList.remove("hidden");
    $("#dict-l").textContent = (this.state === "listening" ? "Ouvindo — " : "Iniciando… ") + (this.target.label || "");
  },
  refreshButtons() {
    const on = this.state !== "idle" && this.target;
    $$("[data-mic]").forEach(b => b.classList.toggle("live", !!on && this.target.kind === "field" && this.target.path === b.dataset.mic));
    $$("[data-rec]").forEach(b => { const live = !!on && this.target.kind === "intv" && this.target.id === b.dataset.rec; b.classList.toggle("live", live); const s = b.querySelector("span"); if (s) s.textContent = live ? "Parar gravação" : "Gravar e transcrever"; });
  }
};

/* ===================== INÍCIO ===================== */
window.addEventListener("hashchange", route);
(async function boot() {
  $("#main").innerHTML = `<div class="empty big">${SPIN} Carregando…</div>`;
  await KV.init();
  await Promise.all([initCaps(), loadAll().catch(e => console.error(e))]);
  setSaved(); renderNav();
  if (KV.mode !== "nuvem") $("#storenote").innerHTML = KV.mode === "local" ? "Dados salvos só neste navegador. Abra no Claude para salvar na sua conta." : "Sem armazenamento disponível: os dados se perdem ao fechar.";
  route();
})();

/* ===================== IMAGENS CLÍNICAS E EXAMES DE IMAGEM ===================== */
function guessImgTipo(n) {
  n = n.toLowerCase();
  if (/rx|raio|radiogra/.test(n)) return "Radiografia";
  if (/rm|resson|mri/.test(n)) return "Ressonância magnética";
  if (/us|usg|ultra/.test(n)) return "Ultrassonografia";
  if (/tc|tomo/.test(n)) return "Tomografia";
  return "Foto clínica";
}
async function makeThumb(d) {
  const f = S.files[d.id]; if (!f) return;
  try {
    let src;
    if (d.tipo === "pdf") { const pdf = await pdfjsLib.getDocument({ data: await f.arrayBuffer(), isEvalSupported: false }).promise; src = await renderPage(pdf, 1); }
    else src = f;
    const url = URL.createObjectURL(src), img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
    const sc = Math.min(1, 280 / Math.max(img.width, img.height)), cv = document.createElement("canvas");
    cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
    cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
    S.thumbs[d.id] = cv.toDataURL("image/jpeg", 0.72); KV.set("img_" + d.id, { d: S.thumbs[d.id] });
  } catch (e) { console.warn("miniatura", e); }
}
async function loadThumbs() {
  for (const el of $$("[data-thumb]")) {
    const id = el.dataset.thumb;
    if (S.thumbs[id] === undefined) { S.thumbs[id] = null; const r = await KV.get("img_" + id).catch(() => null); S.thumbs[id] = r?.d || null; }
    if (S.thumbs[id]) el.src = S.thumbs[id]; else el.classList.add("noimg");
  }
}
async function analyzeImage(d) {
  if (!d || !needAI()) return;
  const f = S.files[d.id];
  if (!f) { toast("Envie a imagem novamente para analisar (o arquivo original não fica guardado após recarregar a página).", "err"); return; }
  const lim = CAP.limits?.images;
  if (!lim) { toast("A análise de imagens não está disponível nesta visualização.", "err"); return; }
  d.analisando = true; rerenderTab();
  try {
    let images = [f];
    if (d.tipo === "pdf") { const pdf = await pdfjsLib.getDocument({ data: await f.arrayBuffer(), isEvalSupported: false }).promise; images = []; for (let n = 1; n <= Math.min(pdf.numPages, lim.maxCount || 1, 4); n++) images.push(await renderPage(pdf, n)); }
    const tpl = S.prompts.aux.imagem.replace("{{TIPO}}", () => d.imgTipo || "não informado").replace("{{DESCRICAO}}", () => d.imgDesc || "não informada");
    const out = await ask(fullPrompt(tpl), { images, op: "imagem", tier: tierFor("imagem", "complex", VEL()) });
    const prev = d.tipo === "pdf" && d.chars && !d.analisado ? await getText(d) : "";
    await putText(d, (prev ? prev + "\n\n" : "") + "[Análise de imagem por IA — auxiliar, confirmar]\n" + out);
    putFich(d, `**Imagem:** ${d.imgTipo || ""}${d.imgDesc ? " — " + d.imgDesc : ""}\n\n${out}`);
    d.analisado = true; d.status = "pronto"; toast("Imagem analisada: " + d.nome, "ok");
  } catch (e) { toast(aiMsg(e), "err"); }
  d.analisando = false; saveCase(); rerenderTab();
}

/* ===================== TESTES: atualização ao digitar ===================== */
function refreshTestes() {
  const pv = $("#testes-prev"); if (pv) pv.textContent = testesTexto().all || "Nenhum teste registrado ainda.";
  $$("[data-pct]").forEach(td => { const v = getPath(S.cur.testes.gonio, td.dataset.pct), r = restr(+td.dataset.ref, v); td.textContent = r === "" ? "—" : r + "%"; td.className = "pct " + (r >= 50 ? "hi" : r > 0 ? "mid" : ""); });
  const dn = $("#dorn"), dv = S.cur.testes.dor.valor;
  if (dn && dv !== "") { dn.innerHTML = `${dv}<small>/10</small>`; dn.style.setProperty("--h", 120 - dv * 12); $('[data-bind="testes.dor.valor"]')?.classList.remove("unset"); }
}

/* ===================== CID-10 / CID-11 ===================== */
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
async function loadCid(v) {
  const k = "cid" + v; if (S[k]) return S[k];
  try { const r = await fetch(`cid${v}.json`); if (!r.ok) throw 0; S[k] = (await r.json()).map(([c, d]) => [c, d, norm(c.replace(".", "")) + " " + norm(c) + " " + norm(d)]); }
  catch { S[k] = null; toast("Não foi possível carregar a tabela CID.", "err"); }
  return S[k];
}
const cidSearch = debounce(async q => {
  const box = $("#cidres"); if (!box) return;
  q = norm(q).trim(); if (q.length < 2) { box.innerHTML = ""; return; }
  box.innerHTML = `<div class="cid-load">${SPIN} carregando tabela…</div>`;
  const list = await loadCid(S.cidMode); if (!list || !$("#cidres")) return;
  const SYN = { lombalgia: "dor lombar", lombociatalgia: "lumbago ciatica", ciatalgia: "ciatica", cervicalgia: "cervicalgia", avc: "acidente vascular", cancer: "neoplasia maligna", tumor: "neoplasia", has: "hipertensao", hipertensao: "hipertensao", dm: "diabetes", "hernia de disco": "disco", tendinite: "tendinite", bursite: "bursite", depressao: "depressivo", ansiedade: "ansiosa", tept: "estresse pos-traumatico", "tunel do carpo": "tunel do carpo", ler: "sinovite tenossinovite", dort: "sinovite tenossinovite", artrose: "artrose", fibromialgia: "fibromialgia" };
  const qq = SYN[q] || q, words = qq.split(/\s+/).filter(Boolean), roots = words.map(w => w.length > 5 ? w.slice(0, 5) : w), code = q.replace(".", "").toUpperCase();
  const hits = [];
  for (const it of list) {
    const c = it[0].replace(".", "").toUpperCase();
    if (c.startsWith(code)) hits.push([0, it]);
    else if (words.every(w => it[2].includes(w))) hits.push([1, it]);
    else if (roots.every(w => it[2].includes(w))) hits.push([2, it]);
    if (hits.length > 600) break;
  }
  hits.sort((a, b) => a[0] - b[0] || a[1][0].length - b[1][0].length);
  $("#cidres").innerHTML = hits.slice(0, 40).map(([, [c, d]]) => `<button type="button" class="cidopt" data-cidadd="${esc(c)}"><b class="code ${S.cidMode === "11" ? "c11c" : ""}">${esc(c)}</b><span>${esc(d)}</span></button>`).join("") || '<div class="cid-load">Nenhum resultado.</div>';
}, 160);
async function cidAdd(code) {
  const list = await loadCid(S.cidMode), it = list?.find(x => x[0] === code); if (!it) return;
  const x = S.cidMode === "10" ? { c10: it[0], d10: it[1] } : { c11: it[0], d11: it[1] };
  S.cur.cids ||= [];
  if (S.cur.cids.some(y => (x.c10 && y.c10 === x.c10) || (x.c11 && !x.c10 && y.c11 === x.c11))) { toast("Este CID já foi adicionado."); return; }
  S.cur.cids.push(x);
  const a = S.cur.anamnese.cid || ""; if (!a.includes(code)) S.cur.anamnese.cid = (a ? a.replace(/\s+$/, "") + "\n" : "") + cidLine(x);
  const t = S.cur.testes; if (t.segs) t.segs = [...new Set([...t.segs, ...suggestSegs()])];
  saveCase(); render(); toast("CID adicionado ao diagnóstico da anamnese.", "ok");
}
async function cid11IA(i) {
  if (!needAI()) return;
  const x = S.cur.cids[i]; if (!x) return;
  await withBusy($(`[data-act="cid11ia"][data-i="${i}"]`), "Consultando…", async () => {
    try {
      const [o, l11] = await Promise.all([ask(S.prompts.aux.cid11.replace("{{C10}}", () => x.c10).replace("{{D10}}", () => x.d10), { op: "cid11", json: true, tier: "default" }), loadCid("11")]);
      const cod = String(o?.codigo || "").trim().toUpperCase(), it = l11?.find(y => y[0].toUpperCase() === cod);
      if (!it) { toast(`A IA sugeriu “${cod || "?"}”, que não está na lista oficial da CID-11. Escolha manualmente no modo CID-11.`, "err"); return; }
      const old = cidLine(x); x.c11 = it[0]; x.d11 = it[1]; x.ia11 = true; x.obs11 = o.observacao || "";
      const a = S.cur.anamnese.cid || ""; S.cur.anamnese.cid = a.includes(old) ? a.replace(old, cidLine(x)) : a;
      saveCase(); render(); toast("CID-11 sugerido: " + it[0] + (x.obs11 ? " — " + x.obs11 : ""), "ok");
    } catch (e) { toast(aiMsg(e), "err"); }
  });
}
function cidsTexto() {
  const l = (S.cur.cids || []).map(x => (x.c10 ? `${x.d10} — CID-10 ${x.c10}` : "") + (x.c11 ? `${x.c10 ? "; " : ""}CID-11 ${x.c11} (${x.d11})${x.ia11 ? " [correspondência sugerida por IA, a confirmar]" : ""}` : ""));
  return l.length ? l.join("; ") : "[nenhum CID codificado pelo perito]";
}

/* ===================== PDF (folha ou Word corrigido) ===================== */
const PDF_FONTS = { "LiberationSans-Regular.ttf": 0, "LiberationSans-Bold.ttf": 0, "LiberationSans-Italic.ttf": 0, "LiberationSans-BoldItalic.ttf": 0, "LiberationSerif-Regular.ttf": 0, "LiberationSerif-Bold.ttf": 0 };
async function loadPdfLib() {
  if (!window.pdfMake) await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/pdfmake@0.2.10/build/pdfmake.min.js"; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  if (!pdfMake.vfs || !pdfMake.vfs["LiberationSans-Regular.ttf"]) {
    const vfs = {};
    await Promise.all(Object.keys(PDF_FONTS).map(async n => {
      const r = await fetch("fonts/" + n); if (!r.ok) throw new Error("fonte");
      const b = new Uint8Array(await r.arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); vfs[n] = btoa(s);
    }));
    pdfMake.vfs = vfs;
    pdfMake.fonts = {
      Arial: { normal: "LiberationSans-Regular.ttf", bold: "LiberationSans-Bold.ttf", italics: "LiberationSans-Italic.ttf", bolditalics: "LiberationSans-BoldItalic.ttf" },
      Serif: { normal: "LiberationSerif-Regular.ttf", bold: "LiberationSerif-Bold.ttf", italics: "LiberationSerif-Regular.ttf", bolditalics: "LiberationSerif-Bold.ttf" }
    };
  }
}
function pdfRuns(node, f = {}) {
  const out = [];
  for (const n of node.childNodes) {
    if (n.nodeType === 3) { const t = n.nodeValue.replace(/\s+/g, " "); if (t) out.push({ text: t, bold: !!f.b, italics: !!(f.i || f.inv), decoration: f.u ? "underline" : f.exc ? "lineThrough" : undefined, color: f.red || f.sug ? "#C00000" : f.exc ? "#9A5B00" : f.inv ? "#1F5FA8" : undefined, background: f.sug ? "#FDECEC" : f.inv ? "#E8F0FB" : f.exc ? "#FFF1D6" : f.cor ? "#E6F4EA" : undefined }); continue; }
    if (n.nodeType !== 1) continue;
    const tg = n.tagName.toLowerCase();
    if (tg === "br") { out.push({ text: "\n" }); continue; }
    if (/^(ul|ol|table|p|div|h\d|blockquote|img)$/.test(tg)) continue;
    const g = { ...f };
    if (tg === "strong" || tg === "b") g.b = true;
    if (tg === "em" || tg === "i") g.i = true;
    if (tg === "u") g.u = true;
    if (n.classList?.contains("red") || /color:\s*(red|#c00000|rgb\(19\d)/i.test(n.getAttribute("style") || "")) g.red = true;
    if (n.classList?.contains("excesso")) g.exc = true;
    if (n.classList?.contains("investigar")) g.inv = true;
    if (n.classList?.contains("sugestao")) g.sug = true;
    if (n.classList?.contains("corrigido")) g.cor = true;
    out.push(...pdfRuns(n, g));
  }
  if (out[0] && out[0].text) out[0].text = out[0].text.replace(/^\s+/, "");
  return out;
}
function pdfParas(runs, base) {      // quebra de linha = novo parágrafo (evita esticar a linha justificada)
  const segs = [[]]; runs.forEach(r => { if (r.text === "\n") segs.push([]); else segs[segs.length - 1].push(r); });
  return segs.filter(s => s.length).map((s, k, a) => ({ text: s, ...base, margin: [0, base.margin?.[1] ?? 0, 0, k < a.length - 1 ? 2 : (base.margin?.[3] ?? 6)] }));
}
function pdfBlocks(el) {
  const out = [];
  for (const n of el.childNodes) {
    if (n.nodeType === 3) { if (n.nodeValue.trim()) out.push({ text: n.nodeValue.trim(), alignment: "justify" }); continue; }
    if (n.nodeType !== 1) continue;
    const tg = n.tagName.toLowerCase();
    if (tg === "h1") out.push({ text: pdfRuns(n, { b: true }), fontSize: 14, alignment: "center", margin: [0, 4, 0, 12] });
    else if (tg === "h2") out.push({ text: pdfRuns(n, { b: true }), fontSize: 12, margin: [0, 12, 0, 6], headlineLevel: 1 });
    else if (/^h[3-6]$/.test(tg)) out.push({ text: pdfRuns(n, { b: true }), fontSize: 12, margin: [0, 9, 0, 4], headlineLevel: 1 });
    else if (tg === "p" && n.classList.contains("sigimgp")) { if (S.assinatura) out.push({ image: S.assinatura, width: Math.min(170, 170), alignment: "center", margin: [0, 18, 0, 0] }); }
    else if (tg === "p") out.push(...pdfParas(pdfRuns(n), n.classList.contains("sig") ? { alignment: "center", margin: [0, n.classList.contains("nomt") ? 0 : 26, 0, 2] } : n.classList.contains("sigc") ? { alignment: "center", margin: [0, 0, 0, 2] } : { alignment: "justify" }));
    else if (tg === "ul" || tg === "ol") {
      const items = Array.from(n.children).filter(li => li.tagName.toLowerCase() === "li").map(li => {
        const sub = Array.from(li.querySelectorAll(":scope > ul, :scope > ol"));
        const ps = li.querySelector(":scope > p") ? Array.from(li.querySelectorAll(":scope > p")).map(p => ({ text: pdfRuns(p), alignment: "justify" })) : [{ text: pdfRuns(li), alignment: "justify" }];
        return sub.length ? { stack: [...ps, ...sub.flatMap(s => pdfBlocks({ childNodes: [s] }))] } : ps[0];
      });
      out.push({ [tg]: items, margin: [12, 0, 0, 6] });
    }
    else if (tg === "table") {
      const rows = Array.from(n.querySelectorAll("tr")); if (!rows.length) continue;
      const cols = Math.max(...rows.map(r => r.children.length));
      const body = rows.map(r => { const cs = Array.from(r.children); return Array.from({ length: cols }, (_, i) => { const c = cs[i]; const th = c && c.tagName.toLowerCase() === "th"; return c ? { text: pdfRuns(c, { b: th }), fontSize: 10, fillColor: th ? "#F3EDE2" : undefined } : ""; }); });
      out.push({ table: { widths: Array(cols).fill("*"), body, headerRows: rows[0].querySelector("th") ? 1 : 0 }, layout: { hLineColor: () => "#8C8C8C", vLineColor: () => "#8C8C8C", hLineWidth: () => 0.5, vLineWidth: () => 0.5 }, margin: [0, 4, 0, 8] });
    }
    else if (tg === "img") { const src = n.getAttribute("src") || ""; if (/^data:image\/(png|jpe?g)/.test(src)) out.push({ image: src, fit: [470, 380], alignment: "center", margin: [0, 6, 0, 6] }); }
    else if (tg === "blockquote") out.push({ stack: pdfBlocks(n), margin: [28, 0, 0, 6] });
    else if (tg === "hr") out.push({ canvas: [{ type: "line", x1: 0, y1: 0, x2: 490, y2: 0, lineWidth: 1, lineColor: "#B67B13" }], margin: [0, 6, 0, 8] });
    else if (tg === "pre") out.push({ text: n.textContent, fontSize: 10 });
    else { const img = tg !== "div" && tg !== "section" ? null : null; out.push(...pdfBlocks(n)); }
  }
  return out;
}
async function buildPdf(el) {
  await loadPdfLib();
  const p = S.profile, W = 612, M = 61;
  const dd = {
    pageSize: "LETTER", pageMargins: [M, 96, M, 70],
    defaultStyle: { font: "Arial", fontSize: 12, lineHeight: 1.3 },
    header: () => ({ margin: [M, 22, M, 0], stack: [
      { columns: [{ image: p.logo || LOGO, fit: [48, 52], width: 60 },
        { width: "*", alignment: "right", stack: [
          { text: S.padrao.titulo, font: "Serif", bold: true, fontSize: 17, lineHeight: 1 },
          { text: p.nome || "", font: "Serif", fontSize: 9.5, margin: [0, 3, 0, 0], lineHeight: 1 },
          { text: p.linha2 || "", bold: true, fontSize: 7, color: "#B67B13", margin: [0, 3, 0, 0], lineHeight: 1 }] }] },
      { canvas: [{ type: "line", x1: 0, y1: 6, x2: W - 2 * M, y2: 6, lineWidth: 1.6, lineColor: "#B67B13" }] }] }),
    footer: (cur, total) => ({ margin: [M, 8, M, 0], stack: [
      { canvas: [{ type: "line", x1: 0, y1: 0, x2: W - 2 * M, y2: 0, lineWidth: 1, lineColor: "#B67B13" }] },
      { columns: [{ width: "*", stack: [{ text: p.qualificacoes || "", fontSize: 7, color: "#595959", lineHeight: 1 }, { text: p.contato || "", fontSize: 7, color: "#595959", lineHeight: 1, margin: [0, 2, 0, 0] }] },
        { width: "auto", text: `Página ${cur} de ${total}`, fontSize: 7.5, color: "#595959", lineHeight: 1 }], margin: [0, 5, 0, 0] }] }),
    content: pdfBlocks(el),
    pageBreakBefore: (cur, following) => cur.headlineLevel === 1 && following.length === 0,
    info: { title: "Laudo médico pericial", author: p.nome || "" }
  };
  return new Promise((res, rej) => { try { pdfMake.createPdf(dd).getBlob(res); } catch (e) { rej(e); } });
}
const laudoNome = ext => `${S.doc === "comp" || (S.cur.complementar?.so && !S.htmlP) ? "Laudo complementar" : "Laudo pericial"} - ${(S.cur.periciando.nome || "periciando").replace(/[\\/:*?"<>|]/g, "")}${S.cur.processo.numero ? " - " + S.cur.processo.numero.replace(/[\\/:*?"<>|]/g, "") : ""}.${ext}`;
async function savePdf(el, sufixo = "") {
  if (!CAP.downloads) { toast("Download indisponível nesta visualização. Abra a página no claude.ai.", "err"); return; }
  const btn = $('[data-act="pdf"]'); const old = btn?.innerHTML; if (btn) { btn.disabled = true; btn.innerHTML = SPIN + " Gerando PDF…"; }
  try { const blob = await buildPdf(el); await CAP.downloads.save({ filename: laudoNome("pdf").replace(/\.pdf$/, sufixo + ".pdf"), data: blob }); toast("PDF enviado para download.", "ok"); }
  catch (e) { console.error(e); if (e?.code !== "declined") toast(e?.code ? "Download não concluído." : "Falha ao gerar o PDF.", "err"); }
  finally { if (btn && document.body.contains(btn)) { btn.disabled = false; btn.innerHTML = old; } }
}
async function wordCorrigido(file) {
  try {
    const r = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() }, { styleMap: ["r[style-name='Inconsistencia'] => span.red:fresh", "r[style-name='SugestaoIA'] => span.sugestao:fresh", "r[style-name='Revisar'] => span.excesso:fresh", "r[style-name='Investigar'] => span.investigar:fresh", "p[style-name='AvisoRevisao'] => p.avisorev:fresh"] });
    const html = DOMPurify.sanitize(r.value, { ALLOWED_ATTR: ["class", "colspan", "rowspan", "src", "alt"] });
    const tmp = document.createElement("div"); tmp.innerHTML = html;
    tmp.querySelectorAll("p.avisorev").forEach(x => x.remove());
    tmp.querySelectorAll("span.investigar").forEach(x => { x.textContent = x.textContent.replace(/^\s*\[Investigar:\s*/, "").replace(/\]\s*$/, ""); });
    let first = true;   // recupera títulos e assinatura (o Word não guarda como estilo)
    for (const pEl of Array.from(tmp.querySelectorAll(":scope > p"))) {
      const t = pEl.textContent.trim(); if (!t) continue;
      const strongs = Array.from(pEl.querySelectorAll("strong")).map(x => x.textContent).join("").trim();
      if (t.length < 130 && strongs === t && t === t.toUpperCase() && /[A-ZÀ-Ú]/.test(t)) { const h = document.createElement(first ? "h1" : "h2"); h.innerHTML = pEl.innerHTML; pEl.replaceWith(h); }
      else if (/^_{6,}/.test(t)) { pEl.classList.add("sig"); let n = pEl.nextElementSibling, k = 0; while (n && n.tagName === "P" && k < 4 && n.textContent.trim() && n.textContent.trim().length < 90) { n.classList.add("sigc"); n = n.nextElementSibling; k++; } }
      first = false;
    }
    if (!tmp.textContent.trim()) { toast("O arquivo Word parece vazio.", "err"); return; }
    const ch = await modal({ title: "Word corrigido recebido", body: `<p>Li <b>${esc(file.name)}</b>. O PDF final sai com o seu cabeçalho, rodapé e numeração “Página X de Y”.</p><p class="note">Cores do Word (como o vermelho) não são mantidas no PDF. Imagens coladas no Word são mantidas.</p>`,
      actions: [{ label: "Cancelar", value: 0, cls: "" }, { label: "Só gerar o PDF", value: 1, cls: "" }, { label: "Gerar PDF e atualizar a folha", value: 2, cls: "primary" }] });
    if (!ch) return;
    if (ch === 2) { S.html = tmp.innerHTML; if (S.doc === "comp") S.htmlC = S.html; else S.htmlP = S.html; KV.set(htmlKey(), { html: S.html }); render(); }
    { const er = validarLaudo(tmp.innerHTML); if (er.length) { bloquearPdf(er); return; } }
    await savePdf(buildFinal(tmp.innerHTML), " - final");   // PDF para o PJe: sem inconsistências marcadas, sugestões, trechos a conferir ou comentários da IA
  } catch (e) { console.error(e); toast("Não foi possível ler este arquivo Word (.docx).", "err"); }
}


/* ===================== PREENCHER TUDO COM IA (entrevista + documentos) ===================== */
function hasSources() { const c = S.cur; return c.entrevistas.some(e => (e.texto || "").trim()) || c.docs.some(d => d.fichOk || (d.chars && d.categoria !== "imagens")); }
async function aiCompletar(quiet) {
  if (!needAI() || S.running) return;
  const c = S.cur;
  if (!hasSources()) { toast("Faça a entrevista ou envie documentos primeiro.", "err"); return; }
  const btns = $$('[data-act="completar"]'); const olds = btns.map(b => b.innerHTML);
  btns.forEach(b => { b.disabled = true; b.innerHTML = SPIN + " Preenchendo…"; });
  try {
    // leitura direta: documentos ainda não fichados entram pelo texto (sem esperar o fichamento)
    const defs = [
      ...F_PROCESSO.map(d => ["processo." + d[0], d[1] + (d[2] === "yn" ? " (Sim/Não)" : "") + (d[2] === "date" ? " (AAAA-MM-DD)" : "")]),
      ...F_PERICIANDO.filter(d => d[0] !== "idade").map(d => ["periciando." + d[0], d[1] + (d[2] === "date" ? " (AAAA-MM-DD)" : "")]),
      ...F_ANAMNESE.filter(d => d[0] !== "#").map(d => ["anamnese." + d[0], d[1]]),
      ...F_EXAME.filter(d => d[0] !== "#").map(d => ["exame." + d[0], "Exame — " + d[1] + (d[2] === "func" ? " (" + FUNC_OPTS.join(" / ") + ", com observação)" : "")]),
      ["outrosDocs", "4. Outros documentos médicos apresentados"]
    ];
    const tpl = S.prompts.aux.completar || DEFAULT_AUX.completar;
    const o = await ask(fullPrompt(await fillVars(tpl, { CAMPOS: defs.map(([k, l]) => `${k}: ${l}`).join("\n"), BENEFICIOS: BENEFICIOS.map(b => b[0]).join(", ") })), { json: true, op: "completar", tier: tierFor("completar", "complex", VEL()) });
    let n = 0;
    // CIDs validados na tabela oficial
    const codes = Array.isArray(o?.cid10) ? o.cid10 : [];
    if (codes.length) {
      const l10 = await loadCid("10");
      for (const raw of codes) {
        const cod = String(raw).trim().toUpperCase(), it = l10?.find(x => x[0].toUpperCase() === cod) || l10?.find(x => x[0].replace(".", "") === cod.replace(".", ""));
        if (!it || (c.cids || []).some(y => y.c10 === it[0])) continue;
        const x = { c10: it[0], d10: it[1] }; (c.cids ||= []).push(x);
        const a = c.anamnese.cid || ""; if (!a.includes(it[0])) c.anamnese.cid = (a ? a.replace(/\s+$/, "") + "\n" : "") + cidLine(x);
        S.aiFilled.add("anamnese.cid"); n++;
      }
    }
    // campos: só os vazios (o que o perito escreveu nunca é sobrescrito)
    const campos = flat(o?.campos || {});
    for (const [k, v] of Object.entries(campos)) {
      const def = [...F_PROCESSO.map(d => ["processo." + d[0], d[2]]), ...F_PERICIANDO.map(d => ["periciando." + d[0], d[2]])].find(d => d[0] === k);
      if (def?.[1] === "yn" && !["Sim", "Não"].includes(String(v).trim())) delete campos[k];
      if (def?.[1] === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(String(v).trim())) delete campos[k];
      if (k === "processo.beneficio" && !BENEFICIOS.some(b => b[0] === v)) delete campos[k];
    }
    n += applyJSON(campos, defs.map(d => d[0]));
    // exames complementares
    const exs = Array.isArray(o?.exames_complementares) ? o.exames_complementares : [];
    for (const e of exs) {
      if (!e?.tipo) continue;
      const data = /^\d{4}-\d{2}-\d{2}$/.test(e.data || "") ? e.data : "";
      if (c.complementares.some(x => norm(x.tipo) === norm(e.tipo) && (x.data || "") === data)) continue;
      c.complementares.push({ tipo: String(e.tipo), data, resultado: String(e.resultado || ""), ia: true }); n++;
    }
    c.complementares.sort((a, b) => (a.data || "9999").localeCompare(b.data || "9999"));
    c.periciando.idade = idadeEm(c.periciando.nasc, c.processo.data);
    c.autoAt = Date.now(); saveCase(); render();
    if (!quiet) toast(n ? `${n} item(ns) preenchido(s) — os campos dourados vieram da IA: revise e complemente.` : "Nada novo encontrado: os itens já preenchidos foram mantidos.", "ok");
  } catch (e) { toast(aiMsg(e), "err"); }
  finally { $$('[data-act="completar"]').forEach(b => { b.disabled = false; b.innerHTML = I.spark + " Preencher tudo com IA"; }); }
}


/* ===================== LAUDO FINAL × LAUDO DE CONFERÊNCIA ===================== */
const FINAL_DROP = /^(#+\s*)?(\d+\.\s*)?(RESUMO DE INCONSIST|PONTOS QUE O PERITO PODE MELHORAR|PONTOS DE ATEN[ÇC][ÃA]O|PONTOS A CONFERIR|LIMITES DA PER[ÍI]CIA|PONTOS QUE DEPENDEM DE VALORA|TESTES ESPECIAIS SUGERIDOS|ALERTA DE PROMPT OCULTO)/i;   // só para o perito: não vão para o laudo do Juízo
const FINAL_DROP_PRINCIPAL = /^(#+\s*)?(\d+\.\s*)?(CONCLUS[ÃA]O SIMPLIFICADA|CONSIDERA[ÇC][ÕO]ES FINAIS|S[ÍI]NTESE PARA O JU[ÍI]ZO)/i;   // no laudo principal a síntese fica na tabela da conclusão   // só para o perito: não vão para o laudo do Juízo
const VAZIO = /^\(?\s*(n[aã]o\s+(informad|registrad|avaliad|documentad|realizad|preenchid)[oa]s?(\s+(nos|nas|no|na|pelo|pela|em)\s+[a-zà-ú ]{2,30})?|\[n[aã]o preenchido\]|—|–|-)\s*\)?\.?$/i;
const txtOf = h => { const d = document.createElement("div"); d.innerHTML = h; return d.textContent; };
function pruneEmpty(el) {
  const blocks = el.matches("p,li") ? [el] : Array.from(el.querySelectorAll("p,li"));
  for (const b of blocks) {
    if (!b.isConnected && b !== el) continue;
    const segs = b.innerHTML.split(/<br\s*\/?>/i);
    const keep = segs.filter(s => { const t = txtOf(s).trim(); const m = /^(.{1,160}?[:?])\s*(.+)$/.exec(t); return !(m && VAZIO.test(m[2].trim())); });
    if (keep.length !== segs.length) { if (!keep.some(s => txtOf(s).trim())) b.remove(); else b.innerHTML = keep.join("<br>"); }
  }
  if (el.matches("ul,ol") && !el.querySelector("li")) el.remove();
}
/* ===================== LAUDO LIMPO: redação final, opções, itens vazios, ordem e numeração ===================== */
const FRASES_PROIBIDAS = /(esta anota[çc][ãa]o consta do material|sem confirma[çc][ãa]o no campo do exame|nos dados recebidos|depende de defini[çc][ãa]o do perito|a conclus[ãa]o depende d|resposta amb[íi]gua|n[ãa]o avali[áa]vel|ano incerto|sem fundamento cl[íi]nico|n[ãa]o registrad[oa]s? no exame|n[ãa]o registrad[oa]s? pelo perito)/i;
const TROCAS_PROIBIDAS = [
  [/,?\s*(conforme|segundo)\s+(a\s+)?(decis[ãa]o|avalia[çc][ãa]o|defini[çc][ãa]o)\s+d[oa]\s+perit[oa]\b/gi, ""],
  [/\s*\(\s*registrad[oa]s?\s*\)/gi, ""], [/,?\s*conforme registrad[oa]s?\b/gi, ""], [/,?\s*registrad[oa]s?\s+pel[oa]\s+perit[oa]\b/gi, ""],
  [/\bSugest[ãa]o\s*:\s*/gi, ""]
];
function limparPontuacao(t) {
  return t.replace(/\(\s*\)/g, "").replace(/\s*[—–-]\s*([.;,])/g, "$1").replace(/,\s*([.;])/g, "$1").replace(/([.;:,])(\s*[.;,])+(?!\.)/g, (m, a) => (a === ":" ? ":" : a === "," ? "," : a)).replace(/:\s*\./g, ":").replace(/,\s*\./g, ".").replace(/\s+([.,;:])(?=\s|$)/g, "$1").replace(/(\S)\.{2}(?!\.)/g, "$1.").replace(/ {2,}/g, " ");
}
function limparRedacao(root) {
  root.querySelectorAll("p, li").forEach(p => {
    if (/^\s*Sugest[ãa]o\s*:/i.test(p.textContent)) { p.remove(); return; }
    if (!/Sugest[ãa]o\s*:/i.test(p.textContent)) return;
    const segs = p.innerHTML.split(/<br\s*\/?>/i), keep = segs.filter(sg => !/^\s*Sugest[ãa]o\s*:/i.test(txtOf(sg)));
    if (keep.length !== segs.length) p.innerHTML = keep.join("<br>");
  });
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [];
  while (w.nextNode()) if (!w.currentNode.parentElement.closest(".sig")) nodes.push(w.currentNode);
  for (const n of nodes) {
    let v = n.nodeValue;
    for (const [re, b] of TROCAS_PROIBIDAS) v = v.replace(re, b);
    if (FRASES_PROIBIDAS.test(v)) v = (v.match(/[^.;!?]+[.;!?]*\s*|[.;!?]+\s*/g) || [v]).filter(f => !FRASES_PROIBIDAS.test(f)).join("");
    v = limparPontuacao(v);
    if (v !== n.nodeValue) n.nodeValue = v;
  }
}
/* "( ) Sim (X) Não" → "Não."; nos quesitos, resposta de Sim/Não sai como "Resposta: Sim." */
function normalizarOpcoes(root) {
  const OP = /\(\s*([xX✓✔]?)\s*\)\s*([^()\n]*?)(?=\s*\(\s*[xX✓✔]?\s*\)|\s*[—–]\s|\s*[;:]|\s*$)/g;
  root.querySelectorAll("p, li, td").forEach(b => {
    const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const n = w.currentNode, v = n.nodeValue; if (!/\(\s*[xX✓✔]?\s*\)/.test(v)) continue;
      const ms = [...v.matchAll(OP)]; if (ms.length < 2) continue;
      const escolhidas = ms.filter(m => m[1]).map(m => m[2].trim().replace(/[.,;]$/, ""));
      if (!escolhidas.length) continue;                                  // nada marcado: a validação aponta para o perito
      const a = ms[0].index, z = ms[ms.length - 1].index + ms[ms.length - 1][0].length;
      n.nodeValue = v.slice(0, a) + escolhidas.join(" e ") + "." + v.slice(z).replace(/^\s*\.?/, " ");
    }
  });
  let inQ = false;
  for (const el of Array.from(root.children)) {
    if (/^H[12]$/.test(el.tagName)) { inQ = /QUESITO/i.test(el.textContent); continue; }
    if (!inQ) continue;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), alvo = [];
    while (w.nextNode()) {
      const n = w.currentNode, ant = n.previousSibling;
      if (n.parentElement.closest("strong, b, th")) continue;
      const inicio = !ant ? n.parentElement.firstChild === n : ant.nodeName === "BR" || /^(STRONG|B)$/.test(ant.nodeName);
      if (inicio && /^\s*(?:\(\s*[xX]\s*\)\s*)?(Sim|Não)\b/.test(n.nodeValue) && !/^\s*Resposta:/i.test(n.nodeValue)) alvo.push(n);
    }
    for (const n of alvo) { const m = /^\s*(?:\(\s*[xX]\s*\)\s*)?(Sim|Não)\b[\s.,;:—–-]*/.exec(n.nodeValue); const resto = n.nodeValue.slice(m[0].length); n.nodeValue = (n.previousSibling && n.previousSibling.nodeName !== "BR" ? " " : "") + `Resposta: ${m[1]}.` + (resto ? " " + resto : ""); }
  }
}
const VAZIO_FINAL = /^\(?\s*(n[aã]o\s+(informad|registrad|avaliad|documentad|realizad|preenchid|se aplica|consta)[oa]s?(\s+(nos|nas|no|na|pelo|pela|em|ao|à)\s+[a-zà-ú ]{2,40})?|prejudicad[oa]|\[n[aã]o preenchido\]|sem (informa[çc][ãa]o|dados?)|—|–|-|\.|)\s*\)?\.?$/i;
function removerItensVazios(root) {
  let inQ = false;
  for (const el of Array.from(root.children)) {
    if (/^H[12]$/.test(el.tagName)) { inQ = /QUESITO/i.test(el.textContent); continue; }
    if (el.classList?.contains("sig") || el.classList?.contains("sigimgp")) continue;
    const blocos = el.matches("p,li") ? [el] : Array.from(el.querySelectorAll("p,li"));
    for (const b of blocos) {
      if (!root.contains(b)) continue;   // a raiz é um rascunho fora da página: isConnected não serve
      const segs = b.innerHTML.split(/<br\s*\/?>/i);
      const keep = segs.filter(sg => {
        const t = txtOf(sg).trim(); if (!t) return false;
        if (!inQ && /^n[ãa]o realizad[oa]s?\.?$/i.test(t)) return false;
        const m = /^(.{1,160}?[:?])\s*(.*)$/.exec(t);
        if (m && !inQ && /^([a-z]\)\s*[^:]{1,40}:\s*)+$/i.test(m[2].trim())) return false;   // "Filiação: a) Mãe: b) Pai:" sem nada
        return !(m && !inQ && VAZIO_FINAL.test(m[2].trim()));
      });
      // subtítulo numerado ("3.1. Exame físico geral") que ficou sem nenhum item embaixo
      const sub = x => /^\d+(\.\d+)+\.?\s+[^:?]{2,80}$/.test(txtOf(x).trim());
      for (let k = keep.length - 1; k >= 0; k--) if (!inQ && sub(keep[k]) && (k === keep.length - 1 || sub(keep[k + 1]))) keep.splice(k, 1);
      if (keep.length !== segs.length) { if (!keep.some(sg => txtOf(sg).trim())) b.remove(); else b.innerHTML = keep.join("<br>"); }
    }
    el.querySelectorAll?.("tr").forEach(tr => { const tds = Array.from(tr.children); if (tds.length >= 2 && !tr.closest("thead") && tds.slice(1).every(td => VAZIO_FINAL.test(td.textContent.trim()))) tr.remove(); });
    if (el.matches?.("ul,ol") && !el.querySelector("li")) el.remove();
  }
  root.querySelectorAll("p, li").forEach(p => { if (!p.textContent.trim() && !p.querySelector("img")) p.remove(); });
}
function removerSecoesVazias(root) {
  const kids = Array.from(root.children);
  kids.forEach((h, i) => {
    if (!/^H[23]$/.test(h.tagName)) return;
    let n = h.nextElementSibling, tem = false;
    while (n && !(/^H[1-3]$/.test(n.tagName) && (h.tagName === "H3" || n.tagName !== "H3"))) { if (n.textContent.trim() || n.querySelector?.("img")) { tem = true; break; } n = n.nextElementSibling; }
    if (!tem && !/DADOS DA PER/i.test(h.textContent)) h.remove();
  });
}
const ehFimDoc = e => e.matches?.(".sig, .sigimgp") || !!e.querySelector?.("img[data-sig]") || (e.tagName === "P" && /^[^,]{2,60},\s*\d{1,2}º?\s+de\s+\S+\s+de\s+\d{4}\.?$/.test(e.textContent.trim()));
/* a conclusão é o último item técnico; depois dela só referências, local/data e assinatura */
function ordenarSecoes(root) {
  const blocos = [], resto = [], fim = [];
  let atual = null;
  for (const el of Array.from(root.children)) {
    if (ehFimDoc(el)) { fim.push(el); atual = null; continue; }
    if (el.tagName === "H1") { if (!blocos.length) { resto.push(el); continue; } }
    if (el.tagName === "H2" || el.tagName === "H1") { atual = { h: el, els: [el] }; blocos.push(atual); continue; }
    if (atual) atual.els.push(el); else resto.push(el);
  }
  const ehConc = b => /CONCLUS[ÃA]O M[ÉE]DICO|^\s*\d+\.\s*CONCLUS[ÃA]O\b/i.test(b.h.textContent);
  const ehRef = b => /REFER[ÊE]NCIAS/i.test(b.h.textContent);
  const conc = blocos.filter(ehConc); if (!conc.length) return;
  const outros = blocos.filter(b => !ehConc(b) && !ehRef(b)), refs = blocos.filter(ehRef);
  const ordem = [...resto, ...outros.flatMap(b => b.els), ...conc.flatMap(b => b.els), ...refs.flatMap(b => b.els), ...fim];
  for (const e of ordem) root.appendChild(e);
}
/* numeração sequencial das seções numeradas (1, 2, 3… sem saltos), com os itens internos acompanhando */
function renumerarSecoes(root) {
  let n = 0, de = null, para = null;
  for (const el of Array.from(root.children)) {
    if (el.tagName === "H2") {
      const m = /^(\s*)(\d+)\.(\s+)/.exec(el.textContent);
      if (m) { n++; de = m[2]; para = String(n); const f = el.firstChild; if (f?.nodeType === 3) f.nodeValue = f.nodeValue.replace(/^(\s*)\d+\./, `$1${para}.`); else el.innerHTML = el.innerHTML.replace(/^(\s*)\d+\./, `$1${para}.`); }
      else { de = para = null; }
      continue;
    }
    if (!de || de === para) continue;
    const re = new RegExp("^(\\s*)" + de + "\\.(\\d)");
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const t = w.currentNode; if (re.test(t.nodeValue) && !t.previousSibling) t.nodeValue = t.nodeValue.replace(re, `$1${para}.$2`); }
  }
}

/* ===================== VALIDAÇÃO ANTES DO PDF (painel do perito) ===================== */
const prazoMeses = t => { const m = /(\d+(?:[.,]\d+)?)\s*(dia|semana|m[eê]s|meses|ano)/i.exec(String(t || "")); if (!m) return null; const v = parseFloat(m[1].replace(",", ".")); return /dia/i.test(m[2]) ? v / 30 : /semana/i.test(m[2]) ? v / 4.3 : /ano/i.test(m[2]) ? v * 12 : v; };
const normData = t => { const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})|(\d{1,2})\/(\d{4})/.exec(String(t || "")); return !m ? "" : m[3] ? `${m[1].padStart(2, "0")}/${m[2].padStart(2, "0")}/${m[3]}` : `${m[4].padStart(2, "0")}/${m[5]}`; };
function secoesDe(root) {
  const out = []; let cur = null;
  for (const el of Array.from(root.children)) { if (/^H[12]$/.test(el.tagName)) { cur = { t: el.textContent.trim(), els: [] }; out.push(cur); } else if (cur) cur.els.push(el); }
  return out;
}
function validarLaudo(html, { comp = S.doc === "comp" } = {}) {
  const erros = [], c = S.cur || {}, a = c.avaliacao || {}, add = (m, x) => { if (erros.length < 40 && !erros.includes(m + (x ? ": " + x : ""))) erros.push(m + (x ? ": " + x : "")); };
  const curto = t => { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > 110 ? t.slice(0, 107) + "…" : t; };
  const draft = document.createElement("div"); draft.innerHTML = html;
  for (const sec of secoesDe(draft)) {
    const qj = /QUESITOS? DO JU[ÍI]ZO/i.test(sec.t), conc = /CONCLUS[ÃA]O/i.test(sec.t) && !/SIMPLIFICADA|RATIFICADA/i.test(sec.t);
    if (!qj && !conc) continue;
    const onde = qj ? "Quesito do Juízo pendente" : "Conclusão com pendência";
    for (const el of sec.els) {
      el.querySelectorAll?.("span.red, span.investigar").forEach(s => add(onde, curto(s.textContent)));
      el.querySelectorAll?.("span.sugestao").forEach(s => add(qj ? "Quesito do Juízo com sugestão da IA não decidida (Concordo / Altero)" : "Conclusão com sugestão da IA não decidida (Concordo / Altero)", curto(s.textContent)));
      if (qj && /^\s*Prejudicad[oa]\.?\s*$/i.test(el.textContent)) add("Quesito do Juízo respondido só com \"Prejudicado\"");
      if (conc) for (const m of el.textContent.matchAll(/[^.“"]*\b(prov[áa]ve(?:l|is)|provavelmente|a definir|hip[óo]teses?)\b[^.”"]*/gi)) add("Termo de dúvida na conclusão", curto(m[0]));
    }
    if (qj) {   // pergunta em negrito seguida de outra pergunta, sem resposta
      const els = sec.els.filter(e => e.textContent.trim());
      els.forEach((e, i) => { const q = e.querySelector?.("strong")?.textContent.trim() === e.textContent.trim() && /\?\s*$|^\s*\d+[.)]/.test(e.textContent); const prox = els[i + 1]; if (q && (!prox || prox.querySelector?.("strong")?.textContent.trim() === prox.textContent.trim() || /^H/.test(prox.tagName))) add("Quesito do Juízo sem resposta", curto(e.textContent)); });
    }
  }
  draft.querySelectorAll("p, li, td").forEach(b => {
    const c2 = b.cloneNode(true); c2.querySelectorAll("span.red, span.investigar, span.excesso").forEach(x => x.remove());
    const t = c2.textContent, vazias = (t.match(/\(\s*\)/g) || []).length, marcadas = (t.match(/\(\s*[xX✓✔]\s*\)/g) || []).length;
    if (vazias >= 2 && !marcadas) add("Opção não marcada", curto(t.slice(Math.max(0, t.search(/\(\s*\)/) - 60), t.search(/\(\s*\)/) + 60)));
  });
  const fin = buildFinal(html), txt = fin.textContent;
  for (const m of txt.matchAll(/[^.\n]*(conforme (a )?(decis[ãa]o|avalia[çc][ãa]o) do perito|segundo decis[ãa]o do perito|depende de defini[çc][ãa]o do perito|a conclus[ãa]o depende d|nos dados recebidos)[^.\n]*/gi)) add("Termo proibido", curto(m[0]));
  if (!comp) {
    const sim = v => String(v || "").trim();
    if (sim(a.incap) === "Sim" && !sim(a.dii)) add("Incapacidade presente sem DII (aba Avaliação do perito)");
    if (sim(a.tipo) === "Total" && sim(a.percentual) && parseFloat(String(a.percentual).replace(",", ".")) !== 100) add(`Incapacidade total com percentual de ${sim(a.percentual)}% — incapacidade total corresponde a 100%`);
    if (sim(a.duracao) === "Temporária" && !sim(a.prazo)) add("Incapacidade temporária sem prazo estimado de recuperação (aba Avaliação do perito)");
    if (/loas/i.test(c.processo?.beneficio || "")) {
      if (!sim(a.impedimentoLP)) add("Benefício assistencial: defina se há impedimento de longo prazo (art. 20, § 10, Lei 8.742/1993)");
      const pm = prazoMeses(a.prazo);
      if (sim(a.impedimentoLP) === "Sim" && sim(a.duracao) === "Temporária" && pm != null && pm < 24) add(`Contradição: impedimento de longo prazo com prazo de recuperação de ${sim(a.prazo)} (menos de 2 anos)`);
      if (sim(a.impedimentoLP) === "Não" && sim(a.duracao) === "Permanente") add("Contradição: incapacidade permanente sem impedimento de longo prazo");
    }
    const valores = (re, nome, esperado) => {
      const set = new Set(); for (const m of txt.matchAll(re)) set.add(normData(m[2]));
      set.delete(""); if (set.size > 1) add(`${nome} com valores diferentes no laudo`, [...set].join(" × "));
      const e = normData(esperado); if (e && set.size && !set.has(e)) add(`${nome} do laudo (${[...set].join(", ")}) diferente da Avaliação do perito (${e})`);
    };
    valores(/(\bDII\b|in[íi]cio da incapacidade)[^.\n|]{0,50}?(\d{1,2}\/\d{1,2}\/\d{4}|\d{1,2}\/\d{4})/gi, "DII", a.dii);
    valores(/(\bDID\b|in[íi]cio da doen[çc]a)[^.\n|]{0,50}?(\d{1,2}\/\d{1,2}\/\d{4}|\d{1,2}\/\d{4})/gi, "DID", a.did);
    const pcts = new Set(); for (const m of txt.matchAll(/(redu[çc][ãa]o|percentual)[^.\n|]{0,60}?(\d{1,3}(?:[.,]\d)?)\s?%/gi)) pcts.add(m[2].replace(",", "."));
    if (pcts.size > 1) add("Percentual de redução com valores diferentes no laudo", [...pcts].map(x => x + "%").join(" × "));
    const secs = secoesDe(fin), cidsDe = f => new Set(secs.filter(x => f(x.t)).flatMap(x => x.els.map(e => e.textContent)).join(" ").match(/\b[A-TV-Z]\d{2}(?:\.\d{1,2})?\b/g) || []);
    const cc = cidsDe(t => /CONCLUS[ÃA]O/i.test(t)), cq = cidsDe(t => /QUESITO/i.test(t));
    const fora = [...cq].filter(x => cc.size && !cc.has(x) && ![...cc].some(y => y.startsWith(x) || x.startsWith(y)));
    if (fora.length) add("CID nos quesitos diferente do CID da conclusão", fora.join(", ") + " × " + [...cc].join(", "));
  }
  return erros;
}
function pendenciasRevisao(html) {   // alertas que ficam só no painel do perito (não vão para o PDF)
  const d = document.createElement("div"), out = []; d.innerHTML = html;
  d.querySelectorAll("span.red, span.investigar").forEach(s => { const t = s.textContent.replace(/\s+/g, " ").trim(); if (t && out.length < 60 && !out.includes(t)) out.push(t); });
  return out;
}
function bloquearPdf(erros) {
  modal({ title: "PDF bloqueado — revise antes de gerar", body: `<p>O laudo final ainda tem pontos que precisam da sua decisão. Corrija na folha ou na aba Avaliação do perito e gere de novo:</p><ul class="vallist">${erros.map(e => `<li>${esc(e)}</li>`).join("")}</ul>`, actions: [{ label: "Entendi", primary: true }] });
}

/* final: sem inconsistências, sem pontos a melhorar, sem itens vazios (fora dos quesitos), sem vermelho */
function buildFinal(html, { final = true } = {}) {
  const root = document.createElement("div"); root.innerHTML = tirarTituloDuplicado(html);
  root.querySelectorAll("img[data-sig]").forEach(i => { if (S.assinatura) i.src = S.assinatura; else i.closest("p")?.remove(); });
  if (!S.assinatura) root.querySelectorAll("p.sig.nomt").forEach(p => p.classList.remove("nomt"));
  if (!final) return root;
  const principal = S.doc !== "comp";
  let drop = false;
  for (const el of Array.from(root.children)) {
    if (/^H[12]$/.test(el.tagName)) { const t = el.textContent.trim(); drop = FINAL_DROP.test(t) || (principal && FINAL_DROP_PRINCIPAL.test(t)); }
    if (drop) el.remove();
  }
  // tudo o que é da revisão do perito sai: sugestões não aceitas, pontos a investigar/conferir e alertas em vermelho
  root.querySelectorAll("span.investigar, span.excesso, span.sugestao, span.red").forEach(s => s.remove());
  root.querySelectorAll("span.corrigido").forEach(s => s.replaceWith(...s.childNodes));
  root.normalize();                                                                  // junta os pedaços de texto que sobraram em volta das marcações
  normalizarOpcoes(root);                                                            // antes de tudo: "( ) Não (X) Sim" → "Sim."
  semIntervencaoIA(root);
  limparRedacao(root);
  removerItensVazios(root);
  if (principal) { ordenarSecoes(root); renumerarSecoes(root); }
  removerSecoesVazias(root);
  return root;
}

/* ===================== CONFERÊNCIA COM DOCUMENTO OFICIAL ===================== */
const CNJ_RE = /(\d{7})\s*-\s*(\d{2})\s*\.\s*(\d{4})\s*\.\s*(\d)\s*\.\s*(\d{2})\s*\.\s*(\d{4})/g;
const soDig = s => String(s || "").replace(/\D/g, "");
const cnjFmt = d => d.length === 20 ? `${d.slice(0, 7)}-${d.slice(7, 9)}.${d.slice(9, 13)}.${d[13]}.${d.slice(14, 16)}.${d.slice(16)}` : d;
function cnjValido(d) {            // Resolução CNJ 65/2008: DD = 98 − (NNNNNNN AAAA J TR OOOO 00 mod 97)
  if (d.length !== 20) return null;
  const n = d.slice(0, 7) + d.slice(9) + "00"; let r = 0; for (const ch of n) r = (r * 10 + +ch) % 97;
  return 98 - r === +d.slice(7, 9);
}
async function conferirIdent() {
  const c = S.cur; if (!c) return null;
  const off = c.docs.filter(d => d.categoria === "processo" && d.chars);
  const key = JSON.stringify([off.map(d => d.id + ":" + d.chars), c.processo.numero || "", c.periciando.nome || ""]);
  if (c.conf?.key === key) return c.conf;
  const nd = soDig(c.processo.numero), r = { key, at: Date.now(), docs: off.map(d => d.nome), cnjValido: nd.length === 20 ? cnjValido(nd) : null };
  if (!off.length) r.semDoc = true;
  else {
    let txt = ""; for (const d of off) txt += "\n" + await getText(d);
    const found = new Set(); for (const m of txt.matchAll(CNJ_RE)) found.add(m.slice(1).join("")); for (const m of txt.matchAll(/(?<!\d)\d{20}(?!\d)/g)) found.add(m[0]);
    r.numerosAutos = [...found].map(cnjFmt).slice(0, 6);
    r.numero = !nd ? "vazio" : found.has(nd) ? "ok" : found.size ? "divergente" : "nao_encontrado";
    const nn = norm(c.periciando.nome).replace(/\s+/g, " ").trim(), nt = norm(txt).replace(/\s+/g, " ");
    if (!nn) r.nome = "vazio";
    else if (nt.includes(nn)) r.nome = "ok";
    else { const tk = nn.split(" ").filter(w => w.length > 2 && !["dos", "das", "de", "da", "do", "e"].includes(w)); const hit = tk.filter(w => new RegExp("\\b" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b").test(nt)).length; r.nome = tk.length && hit / tk.length >= 0.6 ? "parcial" : "nao_encontrado"; }
    const cand = new Set(), re = /(?:autora?|requerente|reclamante|periciand[oa]|parte autora|exequente|impetrante|segurad[oa])\s*[:\-–]\s*([A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ' ]{5,80}[A-ZÁÉÍÓÚÂÊÔÃÕÇ])/gi;
    for (const m of txt.matchAll(re)) { const nm = m[1].trim().replace(/\s+/g, " "); if (nm === nm.toUpperCase()) cand.add(nm); }
    r.nomesAutos = [...cand].slice(0, 4);
  }
  if (S.cur === c) { c.conf = r; saveCase(); }
  return r;
}
function confTexto(r) {
  if (!r) return "[conferência não realizada]";
  if (r.semDoc) return "[sem documento oficial da Justiça anexado para conferência]";
  const L = { ok: "confere com os autos", divergente: "NÃO confere com os autos", nao_encontrado: "não encontrado no texto dos autos", parcial: "confere parcialmente (grafia diferente)", vazio: "não preenchido" };
  return `nº do processo ${L[r.numero] || "-"}${r.cnjValido === false ? " (dígito verificador CNJ inválido)" : ""}${r.numero === "divergente" ? " — números nos autos: " + r.numerosAutos.join(", ") : ""}; nome do periciando ${L[r.nome] || "-"}${r.nome !== "ok" && r.nomesAutos?.length ? " — nomes nos autos: " + r.nomesAutos.join(", ") : ""}`;
}
const refreshConf = debounce(async () => { const r = await conferirIdent(); const b = $("#confbox"); if (b) b.innerHTML = confHTML(r); }, 600);
async function confOkParaExportar() {
  const r = await conferirIdent();
  if (!r || r.semDoc || (r.numero === "ok" && r.nome === "ok")) return true;
  if (r.numero !== "divergente" && r.nome !== "nao_encontrado" && r.cnjValido !== false) return true;
  return await confirmar("Conferência com os autos", "O nº do processo ou o nome do periciando não conferem com o documento oficial anexado. Confira antes de exportar. Exportar mesmo assim?", "Exportar mesmo assim", "danger");
}

/* ===================== ASSINATURA DO PERITO ===================== */
let SIGPAD = null, DOCX_SIG = false;
function initSigPad() {
  const cv = $("#sigpad"); if (!cv || cv.dataset.ready) return; cv.dataset.ready = "1";
  const g = cv.getContext("2d"); g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#1B2A4A"; g.lineWidth = 4.2;
  let drawing = false, pts = [];
  SIGPAD = { cv, g, used: false };
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  cv.addEventListener("pointerdown", e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); drawing = true; pts = [pos(e)]; SIGPAD.used = true; cv.parentElement.classList.add("inked"); });
  cv.addEventListener("pointermove", e => {
    if (!drawing) return; pts.push(pos(e)); if (pts.length < 3) return;
    const [a, b, c2] = pts.slice(-3), m1 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], m2 = [(b[0] + c2[0]) / 2, (b[1] + c2[1]) / 2];
    g.beginPath(); g.moveTo(m1[0], m1[1]); g.quadraticCurveTo(b[0], b[1], m2[0], m2[1]); g.stroke();
  });
  const end = () => { if (drawing && pts.length < 3 && pts[0]) { g.beginPath(); g.arc(pts[0][0], pts[0][1], 2, 0, Math.PI * 2); g.fillStyle = g.strokeStyle; g.fill(); } drawing = false; };
  cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
}
function sigClear() { if (!SIGPAD) return; SIGPAD.g.clearRect(0, 0, SIGPAD.cv.width, SIGPAD.cv.height); SIGPAD.used = false; SIGPAD.cv.parentElement.classList.remove("inked"); }
function cropToInk(src) {             // recorta as bordas vazias e devolve PNG com fundo transparente
  const g = src.getContext("2d"), { width: W, height: H } = src, d = g.getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const pad = 12; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
  const w = x1 - x0 + 1, h = y1 - y0 + 1, sc = Math.min(1, 600 / w, 220 / h), out = document.createElement("canvas");
  out.width = Math.round(w * sc); out.height = Math.round(h * sc);
  out.getContext("2d").drawImage(src, x0, y0, w, h, 0, 0, out.width, out.height);
  return { d: out.toDataURL("image/png"), w: out.width, h: out.height };
}
async function storeSig(r) {
  if (!r) { toast("Nenhum traço encontrado. Assine no quadro primeiro.", "err"); return; }
  S.assinatura = r.d; S.sigSize = { w: r.w, h: r.h };
  await KV.set("assinatura", { d: r.d, w: r.w, h: r.h }); render(); toast("Assinatura salva. Ela entra no final dos próximos laudos montados.", "ok");
}
function sigSave() { if (!SIGPAD?.used) { toast("Assine no quadro primeiro.", "err"); return; } storeSig(cropToInk(SIGPAD.cv)); }
function sigFromImage(file) {
  const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => {
    const sc = Math.min(1, 1400 / Math.max(img.width, img.height)), cv = document.createElement("canvas");
    cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
    const g = cv.getContext("2d"); g.drawImage(img, 0, 0, cv.width, cv.height);
    const id = g.getImageData(0, 0, cv.width, cv.height), p = id.data;
    for (let i = 0; i < p.length; i += 4) { const lum = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]; if (lum > 190) p[i + 3] = 0; else { p[i + 3] = Math.min(255, (190 - lum) * 3); p[i] = 27; p[i + 1] = 42; p[i + 2] = 74; } }
    g.putImageData(id, 0, 0); URL.revokeObjectURL(url); storeSig(cropToInk(cv));
  };
  img.onerror = () => { URL.revokeObjectURL(url); toast("Não foi possível ler esta imagem.", "err"); };
  img.src = url;
}
function sigDrawing() {
  DOCX_SIG = true;
  const { w, h } = S.sigSize || { w: 600, h: 200 }, cx = 1920240, cy = Math.min(Math.round(cx * h / w), 822960);
  const cx2 = Math.round(cy * w / h) < cx ? Math.round(cy * w / h) : cx;
  return `<w:p><w:pPr><w:spacing w:before="240" w:after="0"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx2}" cy="${cy}"/><wp:docPr id="901" name="Assinatura"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="901" name="assinatura.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdAssin"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx2}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}


/* ===================== UM CLIQUE: documentos → perícia preenchida ===================== */
async function aiTudo() {
  if (!needAI() || S.running || S.autoRun?.on) return;
  const c = S.cur;
  if (!c.docs.length) { toast("Envie os documentos primeiro.", "err"); return; }
  const labels = [["fich", "Fichamento completo: fica para a hora de gerar o laudo (leitura direta agora)"], ["img", "Analisando imagens e exames de imagem"], ["campos", "Preenchendo processo, periciando, anamnese e exames"], ["ques", "Buscando os quesitos nos autos"], ["mod", "Marcando os modelos de quesitos da modalidade"]];
  S.autoRun = { on: true, labels, st: Object.fromEntries(labels.map(([k]) => [k, "pend"])) };
  const set = (k, v) => { if (S.cur === c) { S.autoRun.st[k] = v; rerenderTab(); } };
  try {
    set("fich", "skip");   // leitura direta: o fichamento completo fica para a hora de gerar o laudo
    set("img", "run");
    const imgs = c.docs.filter(d => d.categoria === "imagens" && !d.analisado && S.files[d.id]);
    for (const d of imgs) await analyzeImage(d);
    set("img", imgs.length ? "ok" : "skip");
    set("campos", "run"); await buscarCidsDocs(true); await aiCompletar(true); set("campos", "ok");
    set("ques", "run"); if (c.docs.some(d => (d.fichOk || d.chars) && d.categoria !== "imagens")) await aiQuesitos(true); set("ques", "ok");
    set("mod", "run");
    const sug = S.qt.filter(t => (t.tags || []).includes(c.processo.beneficio)).map(t => t.id);
    set("mod", c.quesitos.templates.length ? "ok" : "skip");
    c.autoAt ||= Date.now(); saveCase();
    toast("Pronto. Veja abaixo o que falta completar e revise os campos dourados.", "ok");
  } catch (e) {
    if (e?.code !== "stopped") toast(aiMsg(e), "err");
    for (const k in S.autoRun.st) if (S.autoRun.st[k] === "run") S.autoRun.st[k] = "err";
  } finally { S.autoRun.on = false; rerenderTab(); }
}


/* ===================== REVISÃO DA MINUTA (marcações) ===================== */
function marcarOrigem(html) {          // guarda o texto original de cada marcação para saber quando foi corrigido
  const d = document.createElement("div"); d.innerHTML = html;
  d.querySelectorAll("span.red, span.excesso, span.sugestao").forEach(s => { s.dataset.o = s.textContent.trim(); });
  return d.innerHTML;
}
function autoUnmark(root) {
  let n = 0; const sel = getSelection(), an = sel?.anchorNode, ao = sel?.anchorOffset;   // guarda o cursor: desmarcar move os nós de texto
  root.querySelectorAll("span.red, span.excesso, span.sugestao").forEach(s => { if (s.dataset.o == null) { s.dataset.o = s.textContent.trim(); return; } if (s.textContent.trim() !== s.dataset.o) { s.replaceWith(...s.childNodes); n++; } });
  if (n) { if (an && an.isConnected && root.contains(an)) { try { sel.collapse(an, ao); } catch (e) {} } hideRevPop(); refreshRevBar(); }
}
function refreshRevBar() { const b = $(".revbar"); if (b) { S.html = $("#paper")?.innerHTML ?? S.html; b.outerHTML = reviewBarHTML(); } }
let REV_EL = null;
function showRevPop(el) {
  REV_EL = el; let p = $("#revpop");
  if (!p) { p = document.createElement("div"); p.id = "revpop"; document.body.appendChild(p); }
  const tipo = el.classList.contains("sugestao") ? "sug" : el.classList.contains("investigar") ? "inv" : el.classList.contains("excesso") ? "exc" : "red";
  p.innerHTML = tipo === "sug" ? `<span><b>Sugestão da IA</b>, fundamentada nos autos e no exame. A decisão é sua.</span><button class="btn sm primary" data-rev="concordo">${I.check} Concordo</button><button class="btn sm" data-rev="altero">Altero</button><button class="btn sm ghost" data-rev="del">Descartar</button>`
    : tipo === "red" ? `<span>Erro, inconsistência ou dado não averiguado. Corrija o texto (o vermelho some sozinho) ou:</span><button class="btn sm" data-rev="ok">${I.check} Marcar como revisado</button>`
    : tipo === "exc" && el.classList.contains("ref") ? `<span><b>Referência a conferir.</b> Só vai para o laudo final se você marcar como conferida.</span><button class="btn sm primary" data-rev="ok">${I.check} Conferida</button><button class="btn sm danger" data-rev="del">Remover</button>`
    : tipo === "exc" ? `<span>Trecho marcado como desnecessário.</span><button class="btn sm danger" data-rev="del">Remover trecho</button><button class="btn sm" data-rev="ok">Manter trecho</button>`
    : `<span>Ponto a investigar (não vai para o laudo final).</span><button class="btn sm" data-rev="del">${I.check} Concluído — apagar nota</button>`;
  const r = el.getBoundingClientRect();
  p.style.top = (window.scrollY + r.bottom + 6) + "px"; p.style.left = Math.max(8, Math.min(window.scrollX + r.left, window.scrollX + document.documentElement.clientWidth - 360)) + "px"; p.style.display = "flex";
}
function hideRevPop() { const p = $("#revpop"); if (p) p.style.display = "none"; REV_EL = null; }
function revAction(a) {
  const el = REV_EL, paper = $("#paper"); if (!el || !paper || !paper.contains(el)) return hideRevPop();
  if (a === "altero") {         // vira trecho em vermelho para o perito reescrever; ao editar, fica preto
    const s = document.createElement("span"); s.className = "red"; s.textContent = el.textContent; s.dataset.o = s.textContent.trim(); el.replaceWith(s);
    hideRevPop(); S.html = paper.innerHTML; syncSlot(); saveHtml(); refreshRevBar(); marcarEditado();
    const r = document.createRange(); r.selectNodeContents(s); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); paper.focus();
    toast("Reescreva o trecho selecionado com a sua posição. Ao alterar, ele fica preto.", "ok"); return;
  }
  if (a === "concordo" && el.dataset.campo && el.dataset.valor) aceitarValorAval(el.dataset.campo, el.dataset.valor);
  if (a === "del") el.remove(); else el.replaceWith(...el.childNodes);
  hideRevPop(); S.html = paper.innerHTML; syncSlot(); saveHtml(); refreshRevBar(); marcarEditado();
}
function proxMarca() {
  const els = $$("#paper span.red, #paper span.excesso, #paper span.investigar, #paper span.sugestao"); if (!els.length) return;
  const y = window.scrollY + 120, next = els.find(e => e.getBoundingClientRect().top + window.scrollY > y + 5) || els[0];
  next.scrollIntoView({ behavior: "smooth", block: "center" }); next.classList.add("flash"); setTimeout(() => next.classList.remove("flash"), 1400);
}


/* ===================== LAUDO FINAL SEM INTERVENÇÃO DA IA ===================== */
// comentário da IA dentro de <red> (não é dado do caso)
const META_RED = /(\bperit[oa]s?\b|gerou\s+d[uú]vida|recomenda|suger|verificar|confirmar|checar|investigar|esclarecer|\bIA\b|intelig[eê]ncia\s+artificial|n[aã]o\s+(foi|foram)\s+poss[ií]vel|n[aã]o\s+(informad|registrad|const|localizad|identificad|encontrad|apresentad|mencionad|especificad|document)|aus[eê]ncia\s+de\s+(dado|informa|registro|document)|dado\s+ausente|pendente|diverg|contradi|inconsist|incoer|\?|^\[|\]$)/i;
// frase/trecho com comentário da IA fora das marcações
const META_FRASE = [
  /\bperit[oa]\b[^.;]{0,60}?\b(n[aã]o\s+(mencion|inform|relat|registr|descrev|avali|esclarec|especific|detalh|document|cit|aborda)|dev[ea]\b|dever[aá]|precisa|poder[aá]|recomend|suger)/i,
  /(recomenda-se|sugere-se|conv[eé]m|cabe|recomendo|sugiro)\s+(ao|à|que\s+o|que\s+a)\s+perit/i,
  /gerou\s+d[uú]vida|\ba\s+IA\b|\bpela\s+IA\b|intelig[eê]ncia\s+artificial|modelo\s+de\s+linguagem|\bminuta\b/i,
  /(necess[aá]rio|deve-se|recomenda-se|sugere-se|conv[eé]m|importante|cabe)\s+(\S+\s+){0,2}(verificar|confirmar|checar|investigar|esclarecer|solicitar)/i,
  /\b(verificar|confirmar|checar)\s+(com|junto|se\b|a\s+data|o\s+dado)/i,
  /\bn[aã]o\s+(informad|registrad|mencionad)[oa]s?\b/i,
  /\[[^\]]{2,80}\]/
];
const ehMetaFrase = t => META_FRASE.some(r => r.test(t));
function soltarRotulo(node) {       // remove o nó; se o item ficar só com o rótulo ("1.3. CPF:"), o rótulo sai junto
  let prev = node.previousSibling; const nx = node.nextSibling; node.remove();
  while (prev && prev.nodeType === 3 && !prev.nodeValue.trim()) prev = prev.previousSibling;
  const fim = !nx || nx.nodeName === "BR" || (nx.nodeType === 3 && !nx.nodeValue.trim() && (!nx.nextSibling || nx.nextSibling.nodeName === "BR"));
  if (fim && prev && prev.nodeType === 1 && /^(STRONG|B)$/.test(prev.tagName) && /:\s*$/.test(prev.textContent)) { prev.remove(); if (nx && nx.nodeName === "BR") nx.remove(); else if (nx?.nextSibling?.nodeName === "BR") nx.nextSibling.remove(); }
}
function semIntervencaoIA(root) {
  let inQ = false; const emQuesito = new WeakSet();
  for (const el of Array.from(root.children)) { if (/^H[12]$/.test(el.tagName)) inQ = /QUESITO/i.test(el.textContent); if (inQ) emQuesito.add(el); }
  const quesito = n => { let e = n.nodeType === 1 ? n : n.parentElement; while (e && e.parentElement !== root) e = e.parentElement; return e && emQuesito.has(e); };
  // 1) <red> que é comentário da IA: sai (nos quesitos vira "Prejudicado.")
  root.querySelectorAll("span.red").forEach(s => {
    const t = s.textContent.trim(); if (!t || !META_RED.test(t) || /^n[aã]o registrad[oa] no exame\.?$/i.test(t)) return;   // dado do exame não registrado: o texto fica no laudo (só perde o vermelho)
    if (quesito(s) && /n[aã]o\s+(informad|registrad|const|document|apresentad)|aus[eê]ncia|dado\s+ausente/i.test(t)) s.replaceWith(document.createTextNode("Prejudicado."));
    else soltarRotulo(s);
  });
  // 2) frases com comentário da IA fora das marcações (cabeçalhos e assinatura preservados)
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [];
  while (w.nextNode()) { const n = w.currentNode; if (!n.parentElement.closest("h1,h2,h3,h4,.sig,span.red")) nodes.push(n); }
  for (const n of nodes) {
    const v = n.nodeValue; if (!ehMetaFrase(v)) continue;
    const partes = v.match(/[^.;!?]+[.;!?]*\s*|[.;!?]+\s*/g) || [v];
    const novo = partes.map(p => {
      if (!ehMetaFrase(p)) return p;
      return quesito(n) && /n[aã]o\s+(informad|registrad|mencionad)/i.test(p) && partes.length === 1 ? " Prejudicado. " : "";
    }).join("");
    n.nodeValue = novo.replace(/\s{2,}/g, " ");
    if (!n.nodeValue.trim()) {            // o item ficou só com o rótulo ("1.3. CPF:"): rótulo sai junto
      const lab = n.previousSibling;
      if (lab && lab.nodeType === 1 && /^(STRONG|B)$/.test(lab.tagName) && /:\s*$/.test(lab.textContent)) {
        const nx = n.nextSibling; lab.remove(); n.remove(); if (nx && nx.nodeName === "BR") nx.remove();
      }
    }
  }
  // 3) limpezas: pontuação solta, parênteses vazios
  root.querySelectorAll("p, li, td").forEach(e => {
    if (/\(\s*\)/.test(e.innerHTML)) e.innerHTML = e.innerHTML.replace(/\(\s*\)/g, "");
    let last = e.lastChild; while (last && last.nodeType === 3 && !last.nodeValue.trim()) last = last.previousSibling;
    if (last?.nodeType === 3) last.nodeValue = last.nodeValue.replace(/\s*[;,]\s*$/, ".");
  });
}


/* ===================== AVALIAÇÃO DO PERITO: sugestão da IA (nunca preenche sozinha) ===================== */
async function aiAvaliacao() {
  if (!needAI() || S.avalBusy) return;
  const c = S.cur; S.avalBusy = true; rerenderTab();
  try {
    const o = await ask(fullPrompt(await fillVars(S.prompts.aux.avaliacao)), { json: true, op: "avaliacao", tier: tierFor("avaliacao", "complex", VEL()) });
    const sug = {}; for (const [k] of F_AVALIACAO) { const x = o?.[k]; if (x && typeof x === "object") sug[k] = { valor: String(x.valor ?? "").trim(), justificativa: String(x.justificativa ?? "").trim(), faltam: String(x.faltam ?? "").trim() }; else if (typeof x === "string" && x.trim()) sug[k] = { valor: x.trim(), justificativa: "", faltam: "" }; }
    if (o?.geral) sug.geral = String(o.geral);
    c.avaliacaoSug = sug; saveCase(); toast("Sugestões prontas. Revise e aceite só o que concordar.", "ok");
  } catch (e) { toast(aiMsg(e), "err"); }
  finally { S.avalBusy = false; rerenderTab(); }
}
function aceitarSug(k) {
  const c = S.cur, sg = c.avaliacaoSug?.[k]; if (!sg?.valor) return;
  aceitarValorAval(k, sg.valor, true); rerenderTab();
}
function aceitarValorAval(k, valor, forcar) {          // grava a decisão do perito no campo da Avaliação (se ainda vazio, ou quando ele aceita no quadro)
  const c = S.cur, f = F_AVALIACAO.find(x => x[0] === k); if (!f) return;
  if (!forcar && String(c.avaliacao?.[k] ?? "").trim()) return;
  let v = String(valor).trim(); if (!v || v.includes("|")) return;
  if (f?.[2] === "sel") { const lv = v.toLowerCase(), ops = f[3].filter(([val]) => val); const o = ops.find(([val]) => val.toLowerCase() === lv) || ops.filter(([val]) => lv.startsWith(val.toLowerCase())).sort((a, b) => b[0].length - a[0].length)[0]; if (o) v = o[0]; }
  if (k === "percentual") v = v.replace(/\s*%$/, "");
  c.avaliacao = c.avaliacao || {}; c.avaliacao[k] = v; saveCase();
}


/* ===================== LAUDO COMPLEMENTAR ===================== */
function syncSlot() { if (S.doc === "comp") S.htmlC = S.html; else S.htmlP = S.html; }
function marcarEditado() {
  const c = S.cur;
  if (S.doc === "comp") { c.complementar = c.complementar || {}; if (!c.complementar.editado) { c.complementar.editado = true; saveCase(); } }
  else if (!c.laudoEditado) { c.laudoEditado = true; saveCase(); }
}
function setDoc(d, silent) {
  d = d === "comp" ? "comp" : "principal"; if (S.doc === d) return;
  syncSlot(); S.doc = d; S.html = d === "comp" ? S.htmlC : S.htmlP; S.laudoView = "conf"; hideRevPop();
  if (!silent) rerenderTab();
}
async function fichamentosNovos() {
  const out = [];
  for (const d of S.cur.docs.filter(x => x.categoria === "poslaudo")) { const f = await getFich(d); if (f) out.push(`### DOCUMENTO: ${d.nome}${d.paginas ? " (" + d.paginas + " pág.)" : ""}\n${f}`); }
  return out.join("\n\n") || "[Nenhum documento novo juntado após o laudo]";
}
function htmlParaTexto(el) {
  const out = [];
  for (const n of Array.from(el.children)) {
    const t = n.textContent.replace(/\s+/g, " ").trim(); if (!t) continue;
    if (/^H[1-4]$/.test(n.tagName)) out.push("\n" + "#".repeat(Math.max(2, +n.tagName[1])) + " " + t);
    else if (n.tagName === "TABLE") out.push(Array.from(n.rows).map(r => Array.from(r.cells).map(x => x.textContent.trim()).join(" | ")).join("\n"));
    else if (n.tagName === "UL" || n.tagName === "OL") out.push(Array.from(n.children).map(li => "- " + li.textContent.replace(/\s+/g, " ").trim()).join("\n"));
    else out.push(t);
  }
  return out.join("\n");
}
const laudoPrincipalHtml = () => (S.doc === "comp" ? S.htmlP : S.html) || "";
function laudoOriginalTexto() {
  const h = laudoPrincipalHtml();
  if (h) return htmlParaTexto(buildFinal(h));
  const t = allSteps().filter(s => s.ordemLaudo > 0 && S.out.outputs[s.id]).sort((a, b) => a.ordemLaudo - b.ordemLaudo).map(s => S.out.outputs[s.id].text).join("\n\n");
  return t || "[Laudo original não encontrado na plataforma]";
}
/* conclusão + conclusão simplificada do laudo pericial, como estão na folha (com as correções do perito) */
function conclusaoOriginalHtml() {
  const h = laudoPrincipalHtml();
  if (h) {
    const el = buildFinal(h), kids = Array.from(el.children);
    const i = kids.findIndex(n => /^H[1-3]$/.test(n.tagName) && /^\s*5\.?\s*CONCLUS|CONCLUSÃO MÉDICO-PERICIAL/i.test(n.textContent));
    if (i >= 0) {
      const sel = [];
      for (const n of kids.slice(i)) {
        if (n.classList.contains("sig") || n.querySelector?.("img.sigimg")) break;
        if (n.tagName === "P" && /^[^,]{2,60},\s*\d{1,2}º?\s+de\s+\S+\s+de\s+\d{4}\.?$/.test(n.textContent.trim())) break;
        if (/^H[12]$/.test(n.tagName) && sel.length && !/CONCLUS/i.test(n.textContent)) break;
        sel.push(n.outerHTML);
      }
      if (sel.length) return sel.join("");
    }
  }
  const o = S.out.outputs.conclusao?.text; return o ? md(o) : "";
}
const compPronto = () => { const c = S.cur; if (!c || c.docs.some(d => d.status === "extraindo")) return false; return temLaudoPlataforma() ? (c.docs.some(d => d.categoria === "poslaudo") || !!(c.complementar?.texto || "").trim()) : c.docs.some(d => d.chars); };
async function compGerar() {
  if (!needAI() || S.running) return;
  const c = S.cur; c.complementar = c.complementar || {}; const k = c.complementar;
  const novos = c.docs.filter(d => d.categoria === "poslaudo");
  const autos = !temLaudoPlataforma();
  if (!autos && !novos.length && !(k.texto || "").trim()) { toast("Envie a impugnação (arquivo) ou cole o texto dela.", "err"); return; }
  if (autos) {
    if (!c.docs.some(d => d.chars)) { toast("Envie os autos (PDF com texto) com o laudo anterior e a impugnação.", "err"); return; }
    if (c.docs.some(d => d.status === "extraindo")) { toast("Aguarde terminar a leitura dos arquivos.", "err"); return; }
    S.locAutos = await localizarLaudoNosAutos();
    k.loc = S.locAutos ? { ok: true, doc: S.locAutos.doc, chars: S.locAutos.laudo.length, conc: !!S.locAutos.conclusao, desp: S.locAutos.nDesp, cit: S.locAutos.nCit } : { ok: false }; saveCase();
    if (!S.locAutos) {   // não achou o laudo pelo título: segue com os trechos úteis dos autos, e a IA localiza
      let todo = ""; for (const d of c.docs.filter(x => x.chars)) todo += `\n\n===== DOCUMENTO: ${d.nome} =====\n\n` + prepDocText(await getText(d), d.pagSel);
      S.locAutos = { doc: "(não localizado automaticamente)", laudo: "[LAUDO ANTERIOR NÃO LOCALIZADO AUTOMATICAMENTE: localize-o no TRECHO DOS AUTOS abaixo (procure \"LAUDO\", \"CONCLUSÃO\", \"CRM\"); se não estiver lá, escreva no início <red>Laudo pericial anterior não localizado nos autos enviados</red>.]", conclusao: "", depois: trechoDireto(todo, 150000, 0.15, 0.35), score: 0 };
      toast("O laudo anterior não foi achado pelo título; a IA vai procurá-lo nos autos.", "ok");
    }
  }
  if (S.htmlC && k.editado && !(await confirmar("Gerar de novo?", "Você já corrigiu o laudo complementar nesta folha. Gerar de novo APAGA essas correções. Continuar?", "Gerar de novo", "danger"))) return;
  if (novos.some(d => d.status === "imagem" || d.status === "ocr")) toast("Há imagens ou páginas digitalizadas ainda não lidas pela IA na impugnação — leia-as na aba Documentos.", "err");
  const ctl = new AbortController(); S.running = { ctl, steps: new Set(["complementar"]), label: "", text: "" };
  if (S.doc !== "comp") setDoc("comp", true); rerenderTab();
  try {
    const pend = autos ? [] : novos.filter(d => d.chars && !d.fichOk);   // nos autos, o texto é usado direto (sem fichar 400 páginas)
    if (pend.length && !(await ficharDocs(pend, ctl.signal))) throw { code: "stopped" };
    const faltaDado = () => ["processo.numero", "processo.juizo", "processo.autor", "processo.reu", "processo.data", "processo.local", "periciando.nome"].some(k => !String(getPath(c, k) ?? "").trim());
    if (autos && S.locAutos && faltaDado()) {   // impugnação aberta pelo Painel: 1º lê os dados direto do laudo anterior; a IA só completa o que faltar
      let autosTxt = ""; for (const d of c.docs.filter(x => x.chars).slice(0, 2)) autosTxt += (await getText(d)).slice(0, 30000);
      const det = dadosDoLaudo(S.locAutos.score ? S.locAutos.laudo : "", autosTxt);
      applyJSON(det, Object.keys(det)); c.periciando.idade = idadeEm(c.periciando.nasc, c.processo.data); saveCase();
    }
    if (autos && S.locAutos && faltaDado()) {
      streamSet("Lendo os dados do laudo anterior", "");
      try {
        const defs = [...F_PROCESSO.filter(d => d[2] !== "yn").map(d => ["processo." + d[0], d[1]]), ...F_PERICIANDO.filter(d => d[0] !== "idade").map(d => ["periciando." + d[0], d[1]])];
        const campos = defs.map(([k, l]) => `${k}: ${l}${k === "processo.beneficio" ? " (use um destes códigos: " + BENEFICIOS.map(b => b[0]).join(", ") + ")" : ""}`).join("\n");
        const obj = await ask(fullPrompt(await fillVars(S.prompts.aux.dados, { CAMPOS: campos, FICHAMENTOS: "### LAUDO PERICIAL ANTERIOR (extraído dos autos)\n" + (S.locAutos.score ? S.locAutos.laudo : S.locAutos.depois).slice(0, 40000) })), { json: true, op: "dados", tier: "default", signal: ctl.signal });
        applyJSON(obj, defs.map(d => d[0])); c.periciando.idade = idadeEm(c.periciando.nasc, c.processo.data); saveCase();
      } catch (e) { if (e?.code === "cancelled") throw e; console.warn("dados do laudo anterior:", e); }
    }
    const label = "Laudo complementar"; streamSet(label, "");
    const out = await ask(fullPrompt(await fillVars(S.prompts.aux.complementar)), { op: "complementar", tier: tierFor("complementar", "complex", VEL()), signal: ctl.signal, onText: ({ text }) => streamSet(label, text) });
    const sm = /Sugest[ãa]o:\s*(MANTER|ALTERAR)\s*[—–-]?\s*([^<\n]*)/i.exec(out);
    if (sm) { k.sugestao = sm[1].toUpperCase(); k.sugMotivo = sm[2].trim().slice(0, 300); } else if (k.decisao) { k.sugestao = null; }
    let dec = DECISAO_COMP(c);
    if (dec === "AUTOMÁTICA") dec = k.sugestao === "ALTERAR" || /CONCLUS[ÃA]O[^\n]*\(ATUALIZADA\)/i.test(out) ? "ALTERAR" : "MANTER";
    let corpo = md(out);
    if (dec !== "ALTERAR" && !(autos && !S.locAutos?.conclusao && /CONCLUS[ÃA]O RATIFICADA/i.test(out))) {   // a IA já transcreveu quando a plataforma não separou
      const conc = autos ? conclusaoAutosHtml() : conclusaoOriginalHtml();
      if (conc) corpo += (dec === "MANTER" ? "<h2>CONCLUSÃO RATIFICADA (LAUDO ANTERIOR)</h2>" : '<h2>CONCLUSÃO DO LAUDO ANTERIOR</h2><p><span class="red">Provisória: aguarda a decisão do perito sobre manter ou alterar.</span></p>') + conc;
    }
    S.html = semSecoesRepetidas(tirarTituloDuplicado(marcarOrigem(marcarProbabilisticos(posicionarSecoes("<h1>LAUDO MÉDICO PERICIAL COMPLEMENTAR</h1>" + dadosPericiaHTML() + corpo + md(assinaturaMd(today())))))));
    S.htmlC = S.html; k.at = Date.now(); k.editado = false; saveCase();
    KV.set("chtml_" + c.id, { html: S.html });
    toast(dec === "PENDENTE" ? "Laudo complementar gerado. Veja a sugestão da IA e decida: mantém ou altera a conclusão." : `Laudo de impugnação gerado — conclusão ${dec === "ALTERAR" ? "ALTERADA" : "RATIFICADA"}. Revise os pontos marcados.`, "ok");
  } catch (e) {
    if (e?.code === "cancelled" || e?.code === "stopped") toast("Execução interrompida."); else toast(aiMsg(e), "err");
  } finally { S.running = null; rerenderTab(); }
}

/* ===================== LAUDO ANTERIOR FEITO FORA DA PLATAFORMA: localizar nos autos ===================== */
const temLaudoPlataforma = () => !!(laudoPrincipalHtml() || S.out.outputs.conclusao);
const linhaTitulo = l => { const t = l.trim(); return t.length > 3 && t.length < 90 && t === t.toUpperCase() && /[A-ZÀ-Ú]{4}/.test(t); };
/* Impugnação com laudo nos autos: a IA recebe só do laudo em diante (laudo + impugnações + despachos + documentos novos).
   Do que vem antes do laudo entram apenas: despachos que delimitam quesitos e documentos citados na impugnação (por Id ou folha). */
const LIM_LAUDO = 110000, LIM_TOTAL = 185000, LIM_DESP = 20000, LIM_CIT = 30000;
const RE_TIT_LAUDO = /LAUDO\s+(M[ÉE]DICO[\s-]+)?PERICIAL|LAUDO\s+DE\s+PER[ÍI]CIA(\s+M[ÉE]DICA)?|LAUDO\s+M[ÉE]DICO|RELAT[ÓO]RIO\s+M[ÉE]DICO[\s-]+PERICIAL|PER[ÍI]CIA\s+M[ÉE]DICA/gi;   // maiúsculas ou não ("Laudo médico pericial de Fulano")
const tituloFraco = s => /^PER[ÍI]CIA\s+M[ÉE]DICA/i.test(s);   // "PERÍCIA MÉDICA" sozinho: só vale se nenhum título "LAUDO…" levar à mesma conclusão
const RE_CONC = /(?:(?:^|\n)[ \t]*(?:\d+(?:\.\d+)*\.?[ \t]*[-–—]?[ \t]*)?|[ \t]\d+(?:\.\d+)*\.[ \t]*)(?:CONCLUS[ÃA]O|CONCLUS[ÕO]ES)\b|(?:^|\n|[ \t])[ \t]*\d+(?:\.\d+)*\.?[ \t]+Conclus(?:[ãa]o|[õo]es)\b/g;   // "CONCLUSÃO" ou título numerado "14. Conclusão médico-pericial"   // título em maiúsculas (início de linha ou "5. CONCLUSÃO" emendado)
const posConc = c => c.index + c[0].search(/\S/);
const RE_DESP_Q = /(indefir|defir|deferid|admit|rejeit|impertinen|pertinen|delimit|homolog|responder)[^\n]{0,250}quesit|quesit[^\n]{0,250}(indefir|defir|deferid|admit|rejeit|impertinen|pertinen|delimit|homolog|prejudicad)/gi;
const ehId = x => /\d/.test(x) && /[a-f]/i.test(x);
const idsRodape = s => new Set([...s.matchAll(/assinado eletronicamente[^\n]{0,220}?\s-\s*([0-9a-f]{7})\b|\bId\.?\s*([0-9a-f]{7})\s*-\s*P[áa]g/gi)].map(m => (m[1] || m[2]).toLowerCase()).filter(ehId));
const idsCitados = t => [...new Set([...t.matchAll(/\bIDs?\b[\s.,:nº°]{0,6}([0-9a-f]{7})\b/gi)].map(m => m[1].toLowerCase()).filter(ehId))];
const crmPerito = () => (String(S.profile?.crm || "").match(/\d{3,}/) || [""])[0];
const paginaEm = (t, pos) => { let p = 0; for (const m of t.slice(0, pos).matchAll(/^--- página (\d+) ---$/gm)) p = +m[1]; return p; };
const paginasTexto = (t, a, b) => t.split(/(?=^--- página \d+ ---$)/m).filter(pg => { const m = /^--- página (\d+) ---/.exec(pg); return m && +m[1] >= a && +m[1] <= b; }).join("");
function janelas(t, re, max, antes = 1500, depois = 3500) {
  const sel = [];
  for (const m of t.matchAll(re)) { const a = Math.max(0, m.index - antes), b = Math.min(t.length, m.index + depois); const s = sel.find(([x, y]) => a <= y && b >= x); if (s) { s[0] = Math.min(s[0], a); s[1] = Math.max(s[1], b); } else sel.push([a, b]); }
  const prio = ([a, b]) => (/DESPACHO|DECIS[ÃA]O|determino|Intime-se|Juiz[ao]? do Trabalho|JUIZ[AO]? (FEDERAL|DE DIREITO)/i.test(t.slice(a, b)) ? 0 : 1);
  const ord = sel.map(x => [...x, prio(x)]).sort((x, y) => x[2] - y[2] || y[0] - x[0]);   // despachos primeiro; entre iguais, os mais recentes
  const fica = []; let tot = 0;
  for (const [a, b] of ord) { if (tot >= max) break; const fim = Math.min(b, a + max - tot); fica.push([a, fim]); tot += fim - a; }
  return fica.sort((x, y) => x[0] - y[0]).map(([a, b]) => t.slice(a, b)).join("\n[...]\n");
}
function fimDoLaudo(win, concPos) {
  const crm = crmPerito();
  let f = null;
  const nome = String(S.profile?.nome || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/^\s*(dra?\.?)\s+/i, "").trim().toUpperCase();
  if (nome.length > 5) {   // PJe: a última página do laudo traz "Documento assinado eletronicamente por <PERITO>"
    const r = /Documento assinado eletronicamente por ([^,\n]+)/gi; r.lastIndex = concPos; let m;
    while ((m = r.exec(win)) && m.index - concPos < 60000) if (m[1].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().includes(nome.split(/\s+/)[0])) {
      let ult = m; const id = (/\s-\s*([0-9a-f]{7})\b/i.exec(win.slice(m.index, m.index + 300)) || [])[1];
      if (id) { const r2 = new RegExp("Documento assinado eletronicamente por [^\\n]{0,200}?-\\s*" + id + "\\b", "gi"); r2.lastIndex = m.index + 1; let x; while ((x = r2.exec(win)) && x.index - ult.index < 12000) ult = x; }   // o carimbo se repete em cada página do mesmo documento
      const k = win.indexOf("\n--- página ", ult.index); return { end: k < 0 ? win.length : k, fimAss: null };
    }
  }
  const cabecalho = i => { const k = win.lastIndexOf("--- página ", i); return k >= 0 && i - k < 160; };   // CRM no cabeçalho de cada página não é a assinatura
  if (crm) { const r = new RegExp("\\n[^\\n]*CRM[^\\n]{0,20}" + crm + "[^\\n]*", "gi"); r.lastIndex = concPos; while ((f = r.exec(win)) && cabecalho(f.index)); if (f && f.index - concPos > 40000) f = null; }
  if (!f) { const fimRe = /\n[^\n]*(CRM[\s\-\/:–]*[A-Z]{0,2}[\s\-\/:–]*\d{3,}|_{8,})[^\n]*/g; fimRe.lastIndex = concPos; while ((f = fimRe.exec(win)) && cabecalho(f.index)); }
  let end = f ? f.index + f[0].length : Math.min(win.length, concPos + 25000);
  if (f && !/CRM/i.test(f[0])) { const c2 = /\n[^\n]*CRM[^\n]*/i.exec(win.slice(end, end + 400)); if (c2) end += c2.index + c2[0].length; }
  else if (f) { const esp = /^\n[^\n]{0,80}(?=\n)/.exec(win.slice(end)); if (esp && /especialista|perito|médic/i.test(esp[0])) end += esp[0].length; }
  return { end: Math.min(end, win.length), fimAss: f ? f.index : null };
}
function fimPorIdPJe(t, idPag, concAbs) {   // no PDF do PJe, o laudo termina na última página que tem o mesmo Id
  if (!idPag) return null;
  const pc = paginaEm(t, concAbs); if (!pc) return null;
  for (const r of Object.values(idPag)) if (r[0] <= pc && pc <= r[1]) { const k = t.indexOf(`\n--- página ${r[1] + 1} ---`); return k < 0 ? t.length : k; }
  return null;
}
function avaliarLaudo(t, st, concPosAbs, idPag) {
  const win = t.slice(st, st + 160000), concPos = concPosAbs - st;
  let { end, fimAss } = fimDoLaudo(win, concPos);
  const fp = fimPorIdPJe(t, idPag, concPosAbs);
  if (fp && fp - concPosAbs > 0 && fp - concPosAbs < 60000 && fp - st <= win.length) { end = fp - st; fimAss = null; }
  const laudo = win.slice(0, end); if (laudo.length < 2500) return null;
  const crm = crmPerito();
  const score = (/QUESITO/i.test(laudo) ? 2 : 0) + (/EXAME\s+(F[ÍI]SICO|CL[ÍI]NICO|PERICIAL)/i.test(laudo) ? 2 : 0) + (/ANAMNESE|HIST[ÓO]RI/i.test(laudo) ? 1 : 0) + (/CRM/i.test(laudo) ? 1 : 0) + (/PERITO/i.test(laudo) ? 1 : 0) + (crm && laudo.includes(crm) ? 3 : 0);
  // conclusão + conclusão simplificada: tira cabeçalhos/rodapés que se repetem em cada página e carimbos do PJe (que podem cair no meio dela)
  const freq = new Map(); { let pos = 99; for (const l of laudo.split("\n")) { const k = l.trim(); if (/^--- página \d+ ---$/.test(k)) { pos = 0; continue; } if (++pos <= 6 && k && k.length < 200) freq.set(k, (freq.get(k) || 0) + 1); } }   // só o cabeçalho de cada página
  const lixo = l => { const k = l.trim(); return !k || (freq.get(k) || 0) >= 3 || /^--- página \d+ ---$/.test(k) || (k.length < 220 && /P[áa]gina \d+ de \d+/.test(k)) || /Documento assinado eletronicamente|https?:\/\/|^N[úu]mero do (processo|documento)|^Fls\.?:?\s*\d+$/i.test(k) || /^(CRM[\s\-\/A-Z]*\d{3,}[\s\-\/A-Z]*|AVALIAÇÕES E LAUDOS PERICIAIS)$/i.test(k); };
  const linhas = [];
  for (const l of laudo.slice(concPos, end).split("\n")) {
    const k = l.trim();
    if (linhas.length > 2 && (/^(\d+(\.\d+)*\.?\s*)?(REFER[ÊE]NCIAS|QUALIFICA[ÇC][ÃA]O DO PERITO)/i.test(k) || /^(M[ée]dic[oa]\s+Perit[oa]|_{5,})/i.test(k) || /^[^,]{2,60},\s*\d{1,2}º?\s+de\s+[a-zç]+\s+de\s+\d{4}\.?$/i.test(k))) break;   // fim: referências ou assinatura
    if (!lixo(l)) linhas.push(l);
  }
  let conclusao = linhas.join("\n").replace(/\n(Dra?\.?\s[^\n]{3,60})\s*$/i, "").trim();
  return { st, end: st + end, laudo, conclusao, score };
}
/* dados da identificação do laudo anterior, lidos direto do texto (sem IA): rótulos usuais dos laudos ("Processo", "Juízo", "Reclamante", "Data / horário"…) */
function dadosDoLaudo(laudo, autos = "") {
  const ini = String(laudo || "").slice(0, 9000), L = ini.split("\n").map(l => l.trim()).filter(l => l && !/^--- página/.test(l));
  const ROT = /^(?:\d+(?:\.\d+)*\.?\s*)?(processo(?: n[ºo°.]*)?|n[ºo°] do processo|ju[ií]zo|vara\s*\/\s*ju[ií]zo|vara|[óo]rg[ãa]o julgador|natureza|classe|reclamante(?:\s*\/\s*periciad[oa])?(?:\s*\/\s*periciand[oa])?|autor(?:\(a\)|a)?|requerente|periciand[oa](?:\(a\))?(?: — nome completo)?|periciad[oa]|reclamad[oa]|r[ée]u|requerid[oa]|data(?: da per[ií]cia(?: m[ée]dica)?)?(?:\s*\/\s*hor[áa]rio)?|hor[áa]rio|local(?: da per[ií]cia)?|objeto|perito(?: m[ée]dico)?(?: respons[áa]vel)?.*?)\s*[:\-–]?\s+(.+)$/i;
  const out = {}, achados = [];
  for (let i = 0; i < L.length; i++) { const m = ROT.exec(L[i]); if (m) achados.push({ rot: m[1].toLowerCase(), val: m[2].trim(), i }); }
  const cont = a => {   // valor que continua na linha seguinte (ex.: "TRT da 23ª" + "Região")
    let v = a.val; const prox = L[a.i + 1] || "";
    if (prox && !ROT.test(prox) && prox.length < 70 && (/[,—–-]\s*(Av\.|Rua)?$|\bda$|\bde$|\bdo$|\(em$|\bA[vV]\.$|ª$/.test(v) || /^[a-zà-ú(]|^Região|^judicial/.test(prox))) v += " " + prox;
    return v.replace(/\s+/g, " ").replace(/[.;]$/, "").trim();
  };
  const set = (k, v) => { if (v && !out[k]) out[k] = v; };
  for (const a of achados) {
    const r = a.rot, v = cont(a);
    if (/^processo|^n[ºo°] do processo/.test(r)) set("processo.numero", (/\d{7}-?\d{2}\.?\d{4}\.?\d\.?\d{2}\.?\d{4}/.exec(v) || [])[0]);
    else if (/ju[ií]zo|^vara|julgador/.test(r)) set("processo.juizo", v);
    else if (/^natureza|^classe/.test(r)) set("processo.natureza", v);
    else if (/^reclamante|^autor|^requerente/.test(r)) { set("processo.autor", v); if (/periciad|periciand/.test(r)) set("periciando.nome", v); }
    else if (/^periciand|^periciad/.test(r)) set("periciando.nome", v);
    else if (/^reclamad|^r[ée]u|^requerid/.test(r)) set("processo.reu", v);
    else if (/^data/.test(r)) { const d = /(\d{2})\/(\d{2})\/(\d{4})/.exec(v); if (d) set("processo.data", `${d[3]}-${d[2]}-${d[1]}`); const h = /(\d{1,2})\s*h\s*(\d{2})?|(\d{1,2}):(\d{2})/.exec(v.replace(/^\S+/, "")); if (h) set("processo.horario", `${String(h[1] || h[3]).padStart(2, "0")}:${h[2] || h[4] || "00"}`); }
    else if (/^hor[áa]rio/.test(r)) { const h = /(\d{1,2})\s*[h:]\s*(\d{2})?/.exec(v); if (h) set("processo.horario", `${h[1].padStart(2, "0")}:${h[2] || "00"}`); }
    else if (/^local/.test(r)) set("processo.local", v);
  }
  // reserva: cabeçalho do PJe nos autos ("RECLAMANTE: X", "ATOrd 0000…") e o título "Laudo … de Fulano"
  const A = String(autos || "");
  if (!out["processo.numero"]) set("processo.numero", (/\b\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}\b/.exec(ini + "\n" + A) || [])[0]);
  if (!out["processo.autor"]) set("processo.autor", (/\n(?:RECLAMANTE|AUTOR|REQUERENTE)\s*:\s*([^\n]+)/.exec(A) || [])[1]?.trim());
  if (!out["processo.reu"]) set("processo.reu", (/\n(?:RECLAMAD[OA]|R[ÉE]U|REQUERID[OA])\s*:\s*([^\n]+)/.exec(A) || [])[1]?.trim());
  if (!out["periciando.nome"]) { const t = /laudo[^\n]{0,40}\bde\s+([A-ZÀ-Ú][^\n]{3,60})(?:\n([A-ZÀ-Ú][a-zà-ú]+)\n)?/i.exec(ini); if (t) set("periciando.nome", (t[1] + (t[2] ? " " + t[2] : "")).trim()); else set("periciando.nome", out["processo.autor"]); }
  if (!out["processo.beneficio"] && /trabalh|reclamante|reclamad/i.test(ini)) out["processo.beneficio"] = "trabalhista";
  return out;
}
async function localizarLaudoNosAutos() {
  const partes = [];
  for (const d of S.cur.docs.filter(x => x.chars)) partes.push({ d, t: await getText(d) });
  let melhor = null;
  const considera = (pi, cand) => { if (cand && cand.score >= 3 && (!melhor || cand.score > melhor.score || (cand.score === melhor.score && (pi < melhor.pi || (pi === melhor.pi && cand.st < melhor.st))))) melhor = { ...cand, pi }; };
  partes.forEach(({ t }, pi) => {
    // a) pelo título "LAUDO PERICIAL" (linha em maiúsculas, não complementar/esclarecimentos)
    let achou = false; const cands = [];
    for (const m of t.matchAll(RE_TIT_LAUDO)) {
      const ini = t.lastIndexOf("\n", m.index) + 1, fimL = t.indexOf("\n", m.index), linha = t.slice(ini, fimL < 0 ? t.length : fimL);
      if (!/^[\s\dIVXivx.\-–—:)]*$/.test(t.slice(ini, m.index)) || /COMPLEMENTAR|ESCLARECIMENTO|IMPUGNA|CALIBRA/i.test(linha)) continue;
      const rc = new RegExp(RE_CONC); rc.lastIndex = m.index + 800; const c = rc.exec(t);
      if (!c || c.index - m.index > 160000) continue;
      const fraco = tituloFraco(m[0]);
      if (fraco && t.slice(ini, fimL < 0 ? t.length : fimL).trim().length > 70) continue;   // "PERÍCIA MÉDICA" tem de ser a linha do título
      const cand = avaliarLaudo(t, ini, posConc(c), partes[pi].d.idPag);
      if (cand) { cand.conc = posConc(c); cand.fraco = fraco; cands.push(cand); }
    }
    // para a mesma conclusão, vale o título "LAUDO…" mais próximo dela; "PERÍCIA MÉDICA" só se não houver outro
    const porConc = new Map();
    for (const x of cands) { const y = porConc.get(x.conc); if (!y || (y.fraco && !x.fraco) || (y.fraco === x.fraco && x.st > y.st)) porConc.set(x.conc, x); }
    for (const x of porConc.values()) { achou = true; considera(pi, x); }
    // b) sem título: "CONCLUSÃO" seguida do CRM do perito; o início é o último "LAUDO"/"IDENTIFICAÇÃO" antes dela
    const crm = crmPerito();
    if (!achou && crm) {
      const feitos = new Set();
      for (const m of t.matchAll(new RegExp("CRM[^\\n]{0,20}" + crm, "gi"))) {
        const trecho = t.slice(Math.max(0, m.index - 40000), m.index); let ult = null;
        for (const c of trecho.matchAll(RE_CONC)) ult = c;
        if (!ult) continue;
        const concAbs = m.index - trecho.length + posConc(ult);
        if (feitos.has(concAbs)) continue; feitos.add(concAbs);
        // início: volta página a página enquanto as páginas trazem o CRM do perito (papel timbrado); sem páginas, ~60 mil caracteres antes
        let st = Math.max(0, concAbs - 60000);
        const pgs = [...t.slice(0, concAbs).matchAll(/^--- página \d+ ---$/gm)].map(x => x.index);
        if (pgs.length) { let k = pgs.length - 1; while (k > 0 && t.slice(pgs[k - 1], pgs[k]).includes(crm) && concAbs - pgs[k - 1] < 150000) k--; st = pgs[k]; }
        st = t.lastIndexOf("\n", st) + 1;
        considera(pi, avaliarLaudo(t, st, concAbs, partes[pi].d.idPag));
      }
    }
  });
  if (!melhor) return null;
  const { pi } = melhor, { d, t } = partes[pi];
  // depois do laudo: resto deste documento + documentos seguintes
  let depois = (t.slice(melhor.end) + partes.slice(pi + 1).map(p => `\n\n===== DOCUMENTO: ${p.d.nome} =====\n\n` + p.t).join("")).trim();
  const impug = depois + "\n" + (S.cur.complementar?.texto || "");
  // antes do laudo: só despachos sobre quesitos e documentos citados na impugnação
  const antesTxt = partes.slice(0, pi).map(p => `\n\n===== DOCUMENTO: ${p.d.nome} =====\n\n` + p.t).join("") + "\n\n" + t.slice(0, melhor.st);
  const despAntes = janelas(antesTxt, RE_DESP_Q, LIM_DESP);
  const pagLaudo = paginaEm(t, melhor.st) || Infinity;
  const cit = []; let totCit = 0; const vistos = new Set();
  const addCit = (rotulo, txt) => { if (!txt || totCit >= LIM_CIT || vistos.has(rotulo)) return; vistos.add(rotulo); const x = txt.slice(0, Math.min(15000, LIM_CIT - totCit)); cit.push(`### ${rotulo}\n${x}`); totCit += x.length; };
  for (const id of idsCitados(impug)) {
    partes.forEach((p, k) => { const r = p.d.idPag?.[id]; if (!r || k > pi) return; const a = r[0], b = Math.min(r[1], a + 8); if (k === pi && a >= pagLaudo) return; addCit(`Id ${id} — ${p.d.nome}, págs. ${a}${b > a ? "–" + b : ""}`, paginasTexto(p.t, a, b)); });
  }
  for (const m of impug.matchAll(/\bfls?\.?\s*(\d{1,4})(?:\s*(?:[-–\/]|a|e)\s*(\d{1,4}))?/gi)) {
    const a = +m[1], b = Math.min(Math.max(a, +(m[2] || a)), a + 5);
    if (a >= pagLaudo || !/^--- página \d+ ---$/m.test(t)) continue;
    addCit(`Fl. ${a}${b > a ? "–" + b : ""} — ${d.nome}`, paginasTexto(t, a, b));
  }
  // orçamento total (laudo + depois + extras) para caber numa única chamada
  const orc = Math.max(60000, LIM_TOTAL - Math.min(melhor.laudo.length, LIM_LAUDO) - despAntes.length - totCit);
  let despDepois = "";
  if (depois.length > orc) { despDepois = janelas(depois, RE_DESP_Q, LIM_DESP); depois = trechoDireto(depois, orc - despDepois.length, 0.2, 0.35); }
  const semMapaId = idsCitados(impug).length && !partes.some(p => p.d.idPag);
  let extra = "";
  if (despAntes || despDepois) extra += "\n\n===== DESPACHOS SOBRE QUESITOS (trechos dos autos" + (despAntes ? ", inclusive anteriores ao laudo" : "") + ") =====\n" + [despAntes, despDepois].filter(Boolean).join("\n[...]\n");
  if (cit.length) extra += "\n\n===== DOCUMENTOS ANTERIORES AO LAUDO CITADOS NA IMPUGNAÇÃO =====\n" + cit.join("\n\n");
  if (semMapaId) extra += "\n\n[Obs.: a impugnação cita documentos por Id, mas estes autos foram importados antes do mapeamento de Id. Se precisar deles, reenvie o PDF dos autos.]";
  return { doc: d.nome, laudo: melhor.laudo.slice(0, LIM_LAUDO), conclusao: melhor.conclusao.slice(0, 30000), depois: (depois || "[nenhum texto após o laudo]") + extra, score: melhor.score, nDesp: !!(despAntes || despDepois), nCit: cit.length };
}
function conclusaoAutosHtml() {
  const t = S.locAutos?.conclusao; if (!t) return '<p><span class="red">A conclusão do laudo anterior não foi separada automaticamente dos autos: cole aqui a conclusão e a conclusão simplificada.</span></p>';
  const out = []; let par = [];
  const flush = () => { if (par.length) { out.push(`<p>${esc(par.join(" ")).replace(/\u0000/g, "<strong>").replace(/\u0001/g, "</strong>")}</p>`); par = []; } };
  for (const l of t.split("\n")) {
    const s = l.trim(); if (!s) { flush(); continue; }
    if (linhaTitulo(s) || /^\d+(\.\d+)*\.?\s+Conclus/i.test(s)) { flush(); out.push(`<h2>${esc(s)}</h2>`); }
    else if (/^[A-ZÀ-Ú][A-ZÀ-Ú0-9 \/().-]{2,60}:\s/.test(s) || /^[A-ZÀ-Ú][a-zà-ú][A-Za-zÀ-ú0-9 \/().-]{1,45}:\s/.test(s)) { flush(); const m = /^([^:]+:)\s*(.*)$/.exec(s); par.push(`\u0000${m[1]}\u0001 ${m[2]}`); }
    else if (/^(\d+(\.\d+)+\.?|[a-z]\)|[-•])\s/.test(s)) { flush(); par.push(s); flush(); }
    else par.push(s);
  }
  flush(); return out.join("");
}


/* ===================== CORREÇÕES DITADAS PELO PERITO ===================== */
const normWS = t => String(t || "").replace(/\s+/g, " ").trim();
function inlineSimples(t) { return esc(t).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>"); }
function aplicarEdicoes(root, edicoes) {
  const blocos = () => Array.from(root.querySelectorAll("h1,h2,h3,h4,p,li,td,th")).filter(b => !b.querySelector("p,li,table") && !b.closest(".sig"));
  let ok = 0; const falhas = [];
  for (const e of edicoes || []) {
    const tr = normWS(e.trecho), novo = String(e.novo ?? "").trim(), acao = e.acao || "substituir";
    if (!tr) continue;
    const b = blocos().find(x => normWS(x.textContent).includes(tr));
    if (!b) { falhas.push(tr.slice(0, 80)); continue; }
    if (acao === "inserir_apos") {
      const n = document.createElement(b.tagName === "LI" ? "li" : "p"); n.innerHTML = `<span class="corrigido">${inlineSimples(novo)}</span>`;
      if (/^T[DH]$/.test(b.tagName)) { b.appendChild(document.createElement("br")); b.appendChild(n.firstChild); } else b.after(n);
      ok++; continue;
    }
    // 1) o trecho está inteiro num só nó de texto: troca só ele
    const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); let feito = false;
    while (w.nextNode()) {
      const t = w.currentNode, i = t.nodeValue.indexOf(e.trecho);
      if (i < 0) continue;
      const depois = t.splitText(i); depois.nodeValue = depois.nodeValue.slice(e.trecho.length);
      if (novo) { const s = document.createElement("span"); s.className = "corrigido"; s.innerHTML = inlineSimples(novo); depois.before(s); }
      feito = true; break;
    }
    // 2) o trecho atravessa negrito/marcações: reescreve o parágrafo, mantendo o rótulo em negrito
    if (!feito) {
      const txt = normWS(b.textContent), lab = b.firstElementChild?.matches("strong,b") && txt.startsWith(normWS(b.firstElementChild.textContent)) ? b.firstElementChild : null;
      const labT = lab ? normWS(lab.textContent) : "";
      if (lab && tr.length && txt.indexOf(tr) >= labT.length) {
        const resto = txt.slice(labT.length).replace(tr, novo);
        b.innerHTML = lab.outerHTML + " " + `<span class="corrigido">${inlineSimples(resto.trim())}</span>`;
      } else b.innerHTML = `<span class="corrigido">${inlineSimples(txt.replace(tr, novo))}</span>`;
    }
    if (!normWS(b.textContent) && !b.querySelector("img")) b.remove();
    ok++;
  }
  return { ok, falhas };
}
async function aplicarCorrecoes() {
  if (!needAI() || S.corrBusy) return;
  const c = S.cur, comp = S.doc === "comp", texto = normWS(comp ? c.complementar?.correcoes : c.correcoes);
  if (!texto) { toast("Dite ou escreva as correções primeiro.", "err"); return; }
  const paper = $("#paper"); if (!paper) return;
  S.corrBusy = true; S.corrMsg = ""; rerenderTab();
  try {
    const o = await ask(fullPrompt(await fillVars(S.prompts.aux.correcoes, { CORRECOES: texto, LAUDO_ATUAL: htmlParaTexto($("#paper") || paper) })), { json: true, op: "correcoes", tier: tierFor("correcoes", "complex", VEL()) });
    const root = $("#paper"); const r = aplicarEdicoes(root, o?.edicoes);
    autoUnmark(root); S.html = root.innerHTML; syncSlot(); saveHtml(); marcarEditado();
    const nao = [...(o?.nao_aplicadas || []), ...r.falhas.map(f => "trecho não localizado: “" + f + "…”")];
    S.corrMsg = `${r.ok} correção(ões) aplicada(s) — em verde na folha.` + (nao.length ? ` <span class="warnline">Não aplicadas: ${nao.map(esc).join("; ")}</span>` : "");
    if (r.ok) { if (comp) c.complementar.correcoes = ""; else c.correcoes = ""; saveCase(); }
    toast(r.ok ? "Correções aplicadas. Confira os trechos em verde." : "Nenhuma correção pôde ser aplicada.", r.ok ? "ok" : "err");
  } catch (e) { toast(aiMsg(e), "err"); }
  finally { S.corrBusy = false; rerenderTab(); }
}


/* o título "LAUDO MÉDICO PERICIAL" é inserido pela plataforma: repetições escritas pela IA (ou vindas do modelo) saem */
function tirarTituloDuplicado(html) {
  if (!html) return html;
  const d = document.createElement("div"); d.innerHTML = html; let primeiro = true, mudou = false;
  for (const el of Array.from(d.children).slice(0, 8)) {
    const t = el.textContent.replace(/\s+/g, " ").trim();
    if (!/^LAUDO\s+M[ÉE]DICO[\s-]+PERICIAL/i.test(t) || t.length > 180 || el.querySelector("img")) continue;
    if (primeiro && el.tagName === "H1") { primeiro = false; continue; }
    el.remove(); mudou = true;
  }
  return mudou ? d.innerHTML : html;
}


/* ===================== SEÇÕES REPETIDAS (rede de segurança) ===================== */
// se uma etapa repetir uma seção que já saiu (ex.: "1. IDENTIFICAÇÃO", "DADOS DA PERÍCIA"), a repetição sai inteira
function semSecoesRepetidas(html) {
  if (!html) return html;
  const d = document.createElement("div"); d.innerHTML = html;
  const kids = Array.from(d.children), vistos = new Set(); let tirar = false, mudou = false;
  for (const el of kids) {
    if (el.matches?.(".sig, .sigimgp") || el.querySelector?.("img[data-sig]")) { tirar = false; continue; }
    if (/^H[12]$/.test(el.tagName)) {
      const k = el.textContent.replace(/\s+/g, " ").trim().toUpperCase();
      tirar = vistos.has(k); vistos.add(k);
    }
    if (tirar) { el.remove(); mudou = true; }
  }
  return mudou ? d.innerHTML : html;
}

/* ===================== CIDs dos documentos e do perito ===================== */
async function buscarCidsDocs(silent) {
  const c = S.cur; if (!c) return 0;
  const list = await loadCid("10"); if (!list) return 0;
  const tab = new Map(list.map(([cd, ds]) => [cd.toUpperCase(), [cd, ds]]));
  const fontes = [];
  for (const d of c.docs.filter(x => x.chars && x.categoria !== "poslaudo")) { const t = await getText(d); if (t) fontes.push(["docs", t]); const f = await getFich(d); if (f) fontes.push(["docs", f]); }
  const perito = [...Object.values(c.anamnese || {}), ...(c.entrevistas || []).map(e => e.texto || e.text || "")].filter(v => typeof v === "string").join("\n");
  if (perito) fontes.push(["perito", perito]);
  const achados = new Map();
  const add = (raw, origem) => {
    let k = raw.toUpperCase().replace(/\s+/g, "").replace(",", ".");
    if (/^[A-Z]\d{3}$/.test(k)) k = k.slice(0, 3) + "." + k[3];
    const hit = tab.get(k) || tab.get(k.replace(/\.\d$/, "")); if (!hit) return;
    const a = achados.get(hit[0]) || { n: 0, origem }; a.n++; if (origem === "perito") a.origem = "perito"; achados.set(hit[0], a);
  };
  for (const [origem, t] of fontes) {
    for (const m of t.matchAll(/\bCID(?:[\s-]*10)?\s*[:\-–nº°.]*\s*((?:[A-TV-Z]\s?\d{2}(?:[.,]?\d)?[\s,;/e]*){1,6})/gi)) for (const cd of m[1].matchAll(/[A-TV-Z]\s?\d{2}(?:[.,]?\d)?/gi)) add(cd[0], origem);
    for (const m of t.matchAll(/(?<![\w.])([A-TV-Z]\d{2}\.\d)(?![\w.])/g)) add(m[1], origem);
  }
  c.cids ||= []; let novos = 0;
  for (const [cd, a] of [...achados].sort((x, y) => y[1].n - x[1].n).slice(0, 12)) {
    if (c.cids.some(y => y.c10 === cd)) continue;
    const x = { c10: cd, d10: tab.get(cd.toUpperCase())[1], origem: a.origem };
    c.cids.push(x); novos++;
    const an = c.anamnese.cid || ""; if (!an.includes(cd)) c.anamnese.cid = (an ? an.replace(/\s+$/, "") + "\n" : "") + cidLine(x);
  }
  if (novos) { saveCase(); if (!S.running) rerenderTab(); }
  if (!silent) toast(novos ? `${novos} CID(s) encontrado(s) e adicionado(s) ao diagnóstico da anamnese. Confira e remova os que não se aplicam.` : "Nenhum CID novo encontrado nos documentos.", novos ? "ok" : undefined);
  return novos;
}


/* ===================== QUADRO "DADOS DA PERÍCIA" (sempre o mesmo formato) ===================== */
const fmtCPF = v => { const d = String(v || "").replace(/\D/g, ""); return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : ""; };
const fmtCRM = (v, uf) => { const t = String(v || "").trim(), d = (t.match(/\d{3,}/) || [""])[0]; if (!d) return t; const u = (t.match(/\b(A[CLMP]|BA|CE|DF|ES|GO|M[AGST]|P[ABEIR]|R[JNORS]|S[CEP]|TO)\b/) || [])[1] || uf || S.profile?.uf || "MT"; return `CRM-${u} ${d}`; };
function dadosPericiaHTML() {
  const c = S.cur, p = S.profile, pr = c.processo || {}, x = c.indireta || {};
  const nat = [benefLabel(pr.beneficio), pr.natureza].filter(Boolean).join(" — ").replace(/^Outr[oa]s?\s*[—–-]\s*/i, "");
  const ast = pr.assistente === "Sim" ? [pr.assistenteNome, pr.assistenteCRM, pr.assistenteEsp].filter(Boolean).join(" — ") || "Sim" : pr.assistente === "Não" ? "Não compareceu" : "";
  const falta = '<span class="red">Não informado</span>';
  const pc = c.periciando || {}, idade = pc.idade || idadeEm(pc.nasc, pr.data);
  const mesmo = (a, b) => norm(a).replace(/[^a-z ]/g, "").trim() && norm(a).replace(/[^a-z ]/g, "").trim() === norm(b).replace(/[^a-z ]/g, "").trim();
  const autorEhPericiando = mesmo(pr.autor, pc.nome);
  const rows = [
    ["Processo nº", pr.numero, true], ["Juízo / Vara", pr.juizo], ["Natureza / benefício", nat],
    [autorEhPericiando ? "Parte autora / periciando(a)" : "Parte autora", autorEhPericiando ? (pc.nome || pr.autor) : pr.autor], ["Parte ré", pr.reu],
    ...(autorEhPericiando ? [] : [["Periciando(a)", pc.nome, true]]), ["CPF", fmtCPF(pc.cpf)], ["Data de nascimento / idade", [fmtDate(pc.nasc), idade && `${idade}`].filter(Boolean).join(" — ")],
    ["Escolaridade", pc.escolaridade], ["Ocupação", pc.ocupacao || pc.profissao],
    ["Perito(a)", p.nome, true], ["CRM", fmtCRM(p.crm), true], ["Local da perícia", pr.local], ["Data da perícia", fmtDate(pr.data), true], ["Horário", pr.horario],
    ["Modalidade", x.sim ? `Indireta — informante: ${[x.nome, x.parentesco && "(" + x.parentesco + ")"].filter(Boolean).join(" ") || "não informado"}${x.motivo ? "; motivo da ausência: " + x.motivo : ""}` : "Presencial"],
    ["Telemedicina", pr.telemedicina === "Sim" ? "Sim" : ""], ["Assistente técnico", ast]
  ].filter(([, v, obrig]) => String(v ?? "").trim() || obrig);
  return `<h2>DADOS DA PERÍCIA</h2><table class="dados"><tbody>${rows.map(([k, v]) => `<tr><td><strong>${esc(k)}</strong></td><td>${String(v ?? "").trim() ? esc(v) : falta}</td></tr>`).join("")}</tbody></table>`;
}


/* ===================== REVISÃO: termos probabilísticos na conclusão, quesitos e esclarecimentos ===================== */
const TERMOS_PROB = /\b(possíve(?:l|is)|possivelmente|prováve(?:l|is)|provavelmente|probabilidades?|hipóteses?|plausíve(?:l|is)|plausibilidade|não se pode (?:descartar|excluir)|não é possível (?:descartar|excluir))\b/gi;
const SECAO_DECISORIA = /CONCLUS|QUESITO|ESCLARECIMENT|RESPOSTA|REPERCUSS|INTERNAÇÃO/i;
function marcarProbabilisticos(html) {
  const d = document.createElement("div"); d.innerHTML = html; let alvo = false, n = 0;
  for (const el of Array.from(d.children)) {
    if (/^H[12]$/.test(el.tagName)) { alvo = SECAO_DECISORIA.test(el.textContent); continue; }
    if (!alvo || /^H\d$/.test(el.tagName) || el.matches(".sig, .sigimgp")) continue;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [];
    while (w.nextNode()) { const t = w.currentNode; if (!t.parentElement.closest("strong, b, h1, h2, h3, h4, span.red, span.sugestao, span.investigar, span.excesso, .sig")) nodes.push(t); }
    for (const t of nodes) {
      const v = t.nodeValue; TERMOS_PROB.lastIndex = 0; if (!TERMOS_PROB.test(v)) continue;
      const frag = document.createDocumentFragment(); let last = 0; TERMOS_PROB.lastIndex = 0; let m;
      while ((m = TERMOS_PROB.exec(v))) {
        if (m.index > last) frag.appendChild(document.createTextNode(v.slice(last, m.index)));
        const s = document.createElement("span"); s.className = "red"; s.textContent = m[0]; frag.appendChild(s); n++; last = m.index + m[0].length;
      }
      if (last < v.length) frag.appendChild(document.createTextNode(v.slice(last)));
      t.replaceWith(frag);
    }
  }
  return n ? d.innerHTML : html;
}


/* ===================== SÍNTESE NO INÍCIO, VALORAÇÃO JURÍDICA NO FIM ===================== */
function posicionarSecoes(html) {
  const d = document.createElement("div"); d.innerHTML = html;
  const kids = () => Array.from(d.children);
  const fimSecao = el => /^H[12]$/.test(el.tagName) || el.matches(".sig, .sigimgp") || !!el.querySelector?.("img[data-sig]") || (el.tagName === "P" && /^[^,]{2,60},\s*\d{1,2}º?\s+de\s+\S+\s+de\s+\d{4}\.?$/.test(el.textContent.trim()));
  const pegar = re => { const h = kids().find(e => e.tagName === "H2" && re.test(e.textContent)); if (!h) return null; const bloco = [h]; let n = h.nextElementSibling; while (n && !fimSecao(n)) { bloco.push(n); n = n.nextElementSibling; } bloco.forEach(e => e.remove()); return bloco; };
  const sint = pegar(/S[ÍI]NTESE PARA O JU[ÍI]ZO/i), pont = pegar(/VALORA[ÇC][ÃA]O JUR[ÍI]DICA/i);
  if (S.doc !== "comp") ordenarSecoes(d);
  if (!sint && !pont) return d.innerHTML;
  if (sint) { const ref = d.querySelector("table.dados") || d.querySelector("h1"); let at = ref; for (const e of sint) { if (at) at.after(e); else d.prepend(e); at = e; } }
  if (pont) { const fim = kids().find(e => e.matches(".sig, .sigimgp") || e.querySelector?.("img[data-sig]") || (e.tagName === "P" && /^[^,]{2,60},\s*\d{1,2}º?\s+de\s+\S+\s+de\s+\d{4}\.?$/.test(e.textContent.trim()))); for (const e of pont) fim ? fim.before(e) : d.append(e); }
  return d.innerHTML;
}

/* ===================== PENDÊNCIAS DO EXAME (antes de gerar) ===================== */
async function pendenciasExame() {
  const c = S.cur, b = c.processo?.beneficio, out = [];
  if (c.indireta?.sim || ["internacao", "corpodelito", "ir", "pensao"].includes(b)) return out;
  const vazio = v => !String(v ?? "").trim(), t = c.testes || {};
  if (!c.docs.some(d => d.chars)) out.push("Documentos dos autos lidos antes do exame (nenhum documento com texto enviado)");
  if (vazio(c.anamnese?.dominante)) out.push("Membro dominante");
  const bil = Object.values(t.gonio || {}).flatMap(o => Object.values(o || {})).some(g => g && String(g.d ?? "").trim() && String(g.e ?? "").trim());
  if (!bil) out.push("Goniometria bilateral (direita e esquerda)");
  if (vazio(c.exame?.forca) || !/[0-5]/.test(c.exame.forca)) out.push("Força muscular por grau MRC (0 a 5)");
  if (!Object.values(t.res || {}).some(r => r?.r && r.r !== "Não realizado") && vazio(c.exame?.testes)) out.push("Testes especiais realizados e o resultado de cada um");
  if (vazio(t.dor?.valor)) out.push("Dor de 0 a 10");
  if (vazio(c.anamnese?.extralaborais)) out.push("Fatores extralaborais pesquisados");
  if (["trabalhista", "auxacidente"].includes(b)) {
    let tem = false; const re = /\b(AET|an[áa]lise ergon[ôo]mica|PGR|PCMSO|PPP|LTCAT)\b/i;
    for (const d of c.docs.filter(x => x.chars)) { if (re.test(d.nome) || re.test((await getText(d)) || "")) { tem = true; break; } }
    if (!tem) out.push("AET, PGR, PCMSO ou PPP nos autos (nenhum localizado nos documentos)");
  }
  return out;
}
async function confirmarPendenciasExame() {   // não para mais: gera direto e o que faltar sai em vermelho no laudo
  const p = await pendenciasExame();
  if (p.length) toast(`${p.length} item(ns) do exame sem registro — ficam fora do laudo (item em branco não aparece). Complete se quiser que constem.`, "");
  return true;
}
