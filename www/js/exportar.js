/* Exportação: XLSX, CSV, KML, GeoJSON, GPX (Garmin) e backup (JSON). */
(function (root) {
  'use strict';
  const semVirgula = s => String(s).replace(/,/g, '').replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, '_');
  const hoje = () => new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const nomeArquivo = (proj, sufixo, ext) => `${semVirgula(proj.nome)}_${sufixo}_${hoje()}.${ext}`;
  const r = (v, d = 4) => (v == null || isNaN(v)) ? null : Math.round(v * 10 ** d) / 10 ** d;

  async function entregar(blob, nome) {
    if (Plataforma.nativo) {
      const r = await Plataforma.salvarArquivo(blob, nome);
      const m = App.modal(`<h3>Arquivo salvo</h3><p>${r.local ? `Em <b>${r.local}</b>` : 'Na pasta do app'}</p><p class="mudo">${nome}</p>
        <div class="botoes"><button class="sec" data-m="ok">OK</button><button data-m="enviar">Enviar…</button></div>`);
      m.addEventListener('click', async e => {
        const a = e.target.dataset.m; if (!a) return; m.remove();
        if (a === 'enviar') { try { await Plataforma.compartilhar(r.uri, nome); } catch (err) { App.toast('Não deu para enviar: ' + err.message, 'erro'); } }
      });
      return;
    }
    const file = new File([blob], nome, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: nome }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = nome;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  // manda direto para o WhatsApp, e-mail, Drive… (no Android grava antes em Documentos/Inventario)
  async function enviar(blob, nome) {
    if (Plataforma.nativo) { const r = await Plataforma.salvarArquivo(blob, nome); await Plataforma.compartilhar(r.uri, nome); return; }
    return entregar(blob, nome);
  }

  function utm(lat, lon, zona) { const u = Geo.paraUTM(lat, lon, zona); return [r(u.E, 2), r(u.N, 2)]; }

  // ---------- XLSX ----------
  function planilhaXLSX(proj, parcelas, pontos, R, fotos = []) {
    const wb = XLSX.utils.book_new();
    const add = (nome, linhas) => {
      const ws = XLSX.utils.aoa_to_sheet(linhas);
      ws['!cols'] = (linhas[0] || []).map((_, i) => ({ wch: Math.min(40, Math.max(10, ...linhas.slice(0, 60).map(l => String(l[i] ?? '').length + 2))) }));
      XLSX.utils.book_append_sheet(wb, ws, nome);
    };
    const P = proj.params, euc = proj.tipo === 'eucalipto', z = proj.zonaUTM;
    const amTxt = n => { const a = App.ameaca(proj, n); return a && !a.genero ? `${a.cat} — ${a.catNome}` : ''; };

    add('Parametros', [
      ['Parâmetro', 'Valor'],
      ['Projeto', proj.nome], ['Tipo', euc ? 'Reflorestamento (eucalipto)' : 'Cerrado nativo'],
      ['Parcela (m)', `${P.comprimento} x ${P.largura}`], ['Área da parcela (m²)', P.comprimento * P.largura],
      ...(euc ? [['Fator de forma', P.fatorForma], ['Método principal', App.METODOS[P.metodo]], ['Espaçamento', P.espacamento || '']] : [['CAP mínimo (cm)', P.capMin]]),
      ...(euc ? [['Método simplificado (planilha)', 'V = (CAP/628,32)² × 3,1416 × H × fator de forma — H medida ou, sem ela, estimada pela regressão'],
          ['Equação dos métodos "Equação": V = b0·DAP^b1·H^b2·fator', ''], ['b0', P.eq.b0], ['b1', P.eq.b1], ['b2', P.eq.b2], ['fator', P.eq.fator]]
        : [['Fisionomia padrão', (Calc.EQUACOES[P.fisionomia] || {}).nome || 'Cerrado'],
          ...['cerrado', 'cerradao'].map(k => { const q = (P.eqs || {})[k] || Calc.EQUACOES[k]; return [`Equação ${Calc.EQUACOES[k].nome} (DAP cm, H m)`, `V = ${q.b0} × DAP^${q.b1} × H^${q.b2}`]; }),
          ...(proj.estratos || []).map(e => [`Fisionomia do estrato ${e.nome}`, (Calc.EQUACOES[e.fisionomia || P.fisionomia] || {}).nome || 'Cerrado'])]),
      ['Probabilidade', P.prob], ['Erro admissível', P.erroAdm], ['Fator de empilhamento (st/m³)', P.fatorEmp],
      ['Desvio padrão', P.desvio === 'populacional' ? 'populacional' : 'amostral'], ['Correção de população finita', P.fpc ? 'sim' : 'não'],
      ['Zona UTM', `${z || ''} S — SIRGAS 2000`], ['Exportado em', new Date().toLocaleString('pt-BR')]
    ]);

    // Dados (uma linha por árvore ou fuste)
    const dados = [];
    if (euc) {
      dados.push(['Parcela', 'Estrato', 'Árvore', 'Fuste', 'Falha', 'CAP (cm)', 'DAP (cm)', 'H medida (m)', 'H estimada (m)', 'H usada no simplificado (m)', 'g (m²)', 'Volume simplificado (m³)', 'Volume II (m³)', 'Equação (m³)']);
      R.porParcela.forEach(({ pc, r: rp }) => {
        const cont = {};
        pc.arvores.forEach(s => {
          cont[s.arvore] = (cont[s.arvore] || 0) + 1;
          const f = rp.fustes.find(x => x.id === s.id);
          dados.push([pc.numero, pc.estrato || '', s.arvore, s.falha ? '' : cont[s.arvore], s.falha ? 'F' : '', s.CAP ?? '',
            s.CAP ? r(s.CAP / Math.PI, 2) : '', s.H ?? '', f ? r(f.hEst, 2) : '', f ? r(f.hSimpl, 2) : '', s.CAP ? r(Calc.gDeCap(s.CAP), 6) : '',
            f ? r((f.CAP / 628.32) ** 2 * 3.1416 * f.hSimpl * P.fatorForma, 6) : '',
            f ? r(Calc.gDeCap(f.CAP) * f.hEst * P.fatorForma, 6) : '', f ? r(Calc.volEquacao(f.CAP / Math.PI, f.hEst, P.eq), 6) : '']);
        });
      });
    } else {
      dados.push(['Parcela', 'Estrato', 'Fisionomia', 'Árvore nº', 'Nome popular', 'Nome científico', 'Família', 'H (m)', 'CAP (cm)', 'CAPs extras (fustes)', 'CAP equivalente (cm)', 'DAP (cm)', 'g (m²)', 'Incluída?', 'VTcc (m³)', 'Imune de corte', 'Ameaçada (Portaria GM/MMA 1.783/2026)', 'Observação']);
      R.porParcela.forEach(({ pc, r: rp }) => rp.arvores.forEach(({ t, c }, i) => dados.push([
        pc.numero, pc.estrato || '', (Calc.EQUACOES[App.fisionomiaDe(proj, pc)] || {}).nome || '', i + 1, t.nome || '', App.cientifico(proj, t.nome), Familias.de(App.cientifico(proj, t.nome)), t.H ?? '', t.CAP ?? '', (t.fustesExtras || []).join(' + '),
        r(c.capEq, 2), r(c.dap, 2), r(c.g, 6), c.incluida ? 'sim' : 'não', r(c.v, 6), App.imune(t.nome) ? 'SIM' : '', amTxt(t.nome), t.obs || ''])));
    }
    add('Dados', dados);

    // Parcelas
    const cab = ['Parcela', 'Estrato', 'Situação', 'Nº vértices', 'Área usada no cálculo (m²)', 'Área GPS (m²)', 'Latitude centro', 'Longitude centro', 'E centro (m)', 'N centro (m)'];
    const parc = [euc ? [...cab, 'Árvores/ha', 'Fustes/ha', 'Falhas', 'CAP médio', 'H média', 'H estimada média', 'R² regressão', 'G (m²/ha)',
      'Simplificada (m³/ha)', 'Padrão (m³/ha)', 'Árv. média H reg. (m³/ha)', 'Volume II (m³/ha)', 'Equação árv. média (m³/ha)', 'Equação por fuste (m³/ha)', 'Observação']
      : [...cab, 'Nº árvores', 'Excluídas (CAP < mín.)', 'N/ha', 'G (m²/ha)', 'V (m³/ha)', 'Observação']];
    R.porParcela.forEach(({ pc, r: rp, geo, area }) => {
      const base = [pc.numero, pc.estrato || '', pc.fechada ? 'fechada' : 'aberta', pc.vertices.length, r(area, 2), geo?.area ? r(geo.area, 1) : '',
        geo?.c ? r(geo.c.lat, 7) : '', geo?.c ? r(geo.c.lon, 7) : '', geo?.c ? r(geo.cu.E, 1) : '', geo?.c ? r(geo.cu.N, 1) : ''];
      parc.push(euc ? [...base, r(rp.ha.arvores, 1), r(rp.ha.fustes, 1), rp.nFalhas, r(rp.capMed, 2), r(rp.hMed, 2), r(rp.hEstMed, 2),
        rp.regressao ? r(rp.regressao.r2, 4) : '', r(rp.ha.g, 4), r(rp.ha.simplificada, 3), r(rp.ha.padrao, 3), r(rp.ha.arvMediaReg, 3), r(rp.ha.vol2, 3), r(rp.ha.eqMedia, 3), r(rp.ha.eqFuste, 3), pc.obs || '']
        : [...base, rp.nIncluidas, rp.nExcluidas, r(rp.ha.arvores, 1), r(rp.ha.g, 4), r(rp.ha.v, 4), pc.obs || '']);
    });
    add('Parcelas', parc);

    // Estatística
    const E = R.est, A = R.antigo;
    const est = [['Estatística', 'Valor', 'Critério das planilhas antigas (desvio populacional, sem correção finita)'],
      ['Variável', euc ? `V/ha — ${App.METODOS[P.metodo]}` : 'VTcc (m³/ha)', ''],
      ['Nº de parcelas (n)', E.n, A.n], ['Área total (ha)', R.areaHa, R.areaHa], ['Média (m³/ha)', r(E.media), r(A.media)],
      ['Variância', r(E.variancia), r(A.variancia)], ['Desvio padrão', r(E.desvio), r(A.desvio)], ['CV (%)', r(E.cv, 2), r(A.cv, 2)],
      ['Erro padrão da média', r(E.sx), r(A.sx)], ['t de Student', r(E.t), r(A.t)], ['Erro de amostragem (m³/ha)', r(E.erroAbs), r(A.erroAbs)],
      ['Erro de amostragem (%)', r(E.erroRel, 2), r(A.erroRel, 2)], ['Atende ao erro admissível?', E.atende ? 'SIM' : 'NÃO', A.atende ? 'SIM' : 'NÃO'],
      ['IC (m³/ha)', `${r(E.icMin, 2)} a ${r(E.icMax, 2)}`, `${r(A.icMin, 2)} a ${r(A.icMax, 2)}`],
      ['Volume total (m³)', r(E.total, 2), r(A.total, 2)], ['IC total (m³)', `${r(E.totalMin, 1)} a ${r(E.totalMax, 1)}`, `${r(A.totalMin, 1)} a ${r(A.totalMax, 1)}`],
      ['Volume total (st)', r(E.totalSt, 1), r(A.totalSt, 1)], ['Parcelas necessárias', E.parcelasNecessarias, A.parcelasNecessarias]];
    if (R.metodos) {
      est.push([], ['Comparação dos métodos', 'm³/ha', 'Total (m³)', 'Total (st)', 'Erro (%)']);
      Object.entries(R.metodos).forEach(([k, s]) => est.push([App.METODOS[k], r(s.media, 3), r(s.total, 1), r(s.totalSt, 1), r(s.erroRel, 2)]));
    }
    if (R.estrat) {
      const S = R.estrat;
      est.push([], ['Amostragem estratificada', 'Área (ha)', 'n', 'Média (m³/ha)', 'Variância']);
      S.estratos.forEach(l => est.push([l.nome, l.areaHa, l.n, r(l.media, 3), r(l.variancia, 3)]));
      est.push(['Média estratificada (m³/ha)', r(S.media, 3)], ['Erro padrão', r(S.sx, 4)], ['GL efetivos', r(S.gl, 2)], ['t', r(S.t, 4)],
        ['Erro (%)', S.semErro || r(S.erroRel, 2)], ['Total (m³)', r(S.total, 1)], ['Total (st)', r(S.totalSt, 1)]);
    }
    add('Estatistica', est);

    // planilha de campo no formato do item 5.2.3 do TR do PIA: uma linha por fuste
    if (!euc) {
      const cien = n => App.cientifico(proj, n).replace(/\s*\(conferir\)/, '');
      const L = [['Estrato', 'Parcela', 'Nº da árvore', 'Nº do fuste', 'Nome científico', 'Nome vulgar', 'Família', 'Grupo ecológico', 'CAP (cm)', 'DAP (cm)', 'Altura total (m)', 'Volume (m³)', 'Incluída (CAP ≥ mínimo)']];
      R.porParcela.forEach(({ pc, r: rp }) => rp.arvores.forEach(({ t, c }, i) => {
        const eq = App.paramsParcela ? App.paramsParcela(proj, pc).eq : P.eq;
        [t.CAP, ...(t.fustesExtras || [])].filter(v => v > 0).forEach((cap, k) => L.push([pc.estrato || '', pc.numero, i + 1, k + 1, cien(t.nome), t.nome || '', Familias.de(cien(t.nome)), App.grupoEco(proj, t.nome),
          r(cap, 1), r(cap / Math.PI, 2), t.H ?? '', c.incluida && t.H > 0 ? r(Calc.volEquacao(cap / Math.PI, t.H, eq), 5) : 0, c.incluida ? 'sim' : 'não']));
      }));
      add('Planilha_Campo_PIA', L);
    }
    if (R.fito) add('Fitossociologia', [['Nome popular', 'Nome científico', 'Família', 'N', 'Parcelas', 'G (m²)', 'DA (ind/ha)', 'DR (%)', 'FA (%)', 'FR (%)', 'DoA (m²/ha)', 'DoR (%)', 'VC (%)', 'VI (%)', 'V (m³)', 'V/ha (m³/ha)', 'Imune de corte', 'Ameaçada (Portaria GM/MMA 1.783/2026)'],
      ...R.fito.map(s => [s.nome, App.cientifico(proj, s.nome), s.familia || 'Indeterminada', s.N, s.nParcelas, r(s.G, 5), r(s.DA, 2), r(s.DR, 2), r(s.FA, 2), r(s.FR, 2), r(s.DoA, 4), r(s.DoR, 2), r(s.VC, 2), r(s.VI, 2), r(s.V, 4), r(s.Vha, 4), App.imune(s.nome) ? 'SIM' : '', amTxt(s.nome)])]);
    if (R.familias) add('Familias', [['Família', 'Nº de espécies', '% das espécies', 'Nº de indivíduos', '% dos indivíduos', 'G (m²)', '% da área basal', 'V (m³)'],
      ...R.familias.map(f => [f.familia, f.especies, r(f.pS, 2), f.N, r(f.pN, 2), r(f.G, 5), r(f.pG, 2), r(f.V, 4)])]);
    if (R.div) {
      const D = R.div;
      add('Diversidade', [['Índice', 'Valor', 'Fórmula'],
        ['Riqueza observada (S)', D.S, 'nº de espécies (fora árvores mortas e sem nome)'], ['Indivíduos (N)', D.N, ''],
        ["Shannon (H')", r(D.H, 4), "H' = −Σ pi·ln pi, pi = ni/N"], ["H' máximo", r(D.Hmax, 4), 'ln S'],
        ['Equabilidade de Pielou (J)', D.J != null ? r(D.J, 4) : '', "J = H' / ln S"], ['Simpson (C)', D.C != null ? r(D.C, 4) : '', 'C = 1 − Σ ni(ni−1) / N(N−1)'],
        ['Espécies em uma só parcela (Q1)', D.Q1, ''], ['Espécies em duas parcelas (Q2)', D.Q2, ''], ['Riqueza estimada — Jackknife 1ª ordem', r(D.jack1, 2), 'S + Q1·(n−1)/n'],
        ['Acréscimo de espécies nos últimos ' + r(D.areaFinal, 0) + '% da área (%)', D.acrescimo10 != null ? r(D.acrescimo10, 2) : '', 'pela curva média'],
        ['Espécies observadas / estimadas (%)', r(D.pctEstimado, 1), 'S / Jackknife × 100'],
        ['Curva tende à estabilização?', D.estabilizando ? 'sim' : 'não', 'acréscimo de espécies < metade do acréscimo de área e S ≥ 85% do estimado'],
        [], ['Curva espécie × área'], ['Parcelas', 'Área acumulada (ha)', 'Espécies — ordem de medição', 'Espécies — média de 200 ordens aleatórias'],
        ...D.curva.map(c => [c.parcelas, r(c.areaHa, 4), c.observada, r(c.media, 2)])]);
    }
    if (R.classes) add('Classes_DAP', [['DAP (cm)', 'Nº', '% nº', '% volume'], ...R.classes.map(c => [`${c.min} a ${c.max}`, c.n, r(c.pn, 2), r(c.pv, 2)])]);

    const vert = [['Parcela', 'Vértice', 'Nome', 'Latitude', 'Longitude', 'E (m)', 'N (m)', 'Precisão (m)', 'Leituras', 'Data/hora', 'Gerado (não marcado)']];
    parcelas.forEach(pc => pc.vertices.forEach((v, i) => vert.push([pc.numero, i + 1, v.nome || '', r(v.lat, 7), r(v.lon, 7), ...utm(v.lat, v.lon, z), r(v.acc, 1), v.n || '', v.hora || '', v.gerado ? 'sim' : ''])));
    add('Vertices', vert);
    add('Pontos', [['Tipo', 'Nome / espécie', 'Situação', 'Latitude', 'Longitude', 'E (m)', 'N (m)', 'Precisão (m)', 'Data/hora', 'Parcela', 'Observação'],
      ...pontos.map(p => [p.tipo, p.especie || p.nome || '', p.situacao || '', r(p.lat, 7), r(p.lon, 7), ...utm(p.lat, p.lon, z), r(p.acc, 1), p.hora || '', p.parcela || '', p.obs || ''])]);
    if (fotos.length) add('Fotos', linhasFotos(proj, parcelas, pontos, fotos));
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  // ---------- fotos ----------
  /* Nome de arquivo de cada foto: P001_parcela_1.jpg, P001_arvore12_1.jpg, ponto_pequi_2.jpg (sem vírgula) */
  function nomesFotos(proj, parcelas, pontos, fotos) {
    const cont = {}, out = new Map();
    const ord = [...fotos].sort((a, b) => String(a.hora).localeCompare(String(b.hora)));
    ord.forEach(f => {
      const pc = parcelas.find(p => p.id === f.parcelaId), pt = pontos.find(p => p.id === f.pontoId);
      let base;
      if (f.arvoreId && pc) {
        const i = pc.arvores.findIndex(a => a.id === f.arvoreId), a = pc.arvores[i];
        base = `P${pc.numero}_arvore${proj.tipo === 'eucalipto' ? (a?.arvore ?? i + 1) : i + 1}`;
      } else if (pc) base = `P${pc.numero}_parcela`;
      else if (pt) base = `ponto_${pt.especie || pt.nome || 'sem_nome'}`;
      else base = 'foto';
      base = semVirgula(base).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      cont[base] = (cont[base] || 0) + 1;
      out.set(f.id, `${base}_${cont[base]}.jpg`);
    });
    return out;
  }
  function linhasFotos(proj, parcelas, pontos, fotos) {
    const nomes = nomesFotos(proj, parcelas, pontos, fotos);
    return [['Arquivo', 'Tipo', 'Parcela', 'Árvore', 'Ponto', 'Latitude', 'Longitude', 'Data/hora', 'Legenda'],
      ...fotos.map(f => {
        const pc = parcelas.find(p => p.id === f.parcelaId), pt = pontos.find(p => p.id === f.pontoId);
        const i = pc && f.arvoreId ? pc.arvores.findIndex(a => a.id === f.arvoreId) : -1;
        return [nomes.get(f.id), f.tipo, pc?.numero || pt?.parcela || '', i >= 0 ? (proj.tipo === 'eucalipto' ? pc.arvores[i].arvore : i + 1) : '',
          pt ? (pt.especie || pt.nome || '') : '', r(f.lat, 7) ?? '', r(f.lon, 7) ?? '', f.hora || '', f.legenda || ''];
      })];
  }

  // ---------- CSV (uma linha por árvore/fuste) ----------
  function csv(proj, parcelas) {
    const linhas = [proj.tipo === 'eucalipto' ? ['parcela', 'estrato', 'arvore', 'falha', 'cap_cm', 'h_m'] : ['parcela', 'estrato', 'nome', 'h_m', 'cap_cm', 'caps_extras', 'obs']];
    parcelas.forEach(pc => pc.arvores.forEach(a => linhas.push(proj.tipo === 'eucalipto'
      ? [pc.numero, pc.estrato || '', a.arvore, a.falha ? 'F' : '', a.CAP ?? '', a.H ?? '']
      : [pc.numero, pc.estrato || '', a.nome || '', a.H ?? '', a.CAP ?? '', (a.fustesExtras || []).join('+'), a.obs || ''])));
    const txt = linhas.map(l => l.map(v => { const s = String(v).replace('.', ','); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(';')).join('\r\n');
    return new Blob(['﻿' + txt], { type: 'text/csv;charset=utf-8' });
  }

  // ---------- GeoJSON / KML ----------
  function feicoes(proj, parcelas, pontos) {
    const F = [];
    (proj.estratos || []).forEach(e => e.coords && F.push({ type: 'Feature', properties: { tipo: 'estrato', nome: e.nome, area_ha: e.areaHa },
      geometry: { type: 'Polygon', coordinates: [e.coords.map(c => [c.lon, c.lat]).concat([[e.coords[0].lon, e.coords[0].lat]])] } }));
    parcelas.forEach(pc => {
      const v = App.verticesOrdenados(proj, pc);
      if (v.length >= 3) F.push({ type: 'Feature', properties: { tipo: 'parcela', nome: `Parcela ${pc.numero}`, estrato: pc.estrato || '' },
        geometry: { type: 'Polygon', coordinates: [v.map(c => [c.lon, c.lat]).concat([[v[0].lon, v[0].lat]])] } });
      else v.forEach((c, i) => F.push({ type: 'Feature', properties: { tipo: 'vertice', nome: `P${pc.numero} V${i + 1}` }, geometry: { type: 'Point', coordinates: [c.lon, c.lat] } }));
    });
    pontos.forEach(p => F.push({ type: 'Feature', properties: { tipo: p.tipo, nome: p.especie || p.nome || '', situacao: p.situacao || '', obs: p.obs || '' },
      geometry: { type: 'Point', coordinates: [p.lon, p.lat] } }));
    return F;
  }
  function geojson(proj, parcelas, pontos) {
    return new Blob([JSON.stringify({ type: 'FeatureCollection', features: feicoes(proj, parcelas, pontos) }, null, 1)], { type: 'application/geo+json' });
  }
  function kml(proj, parcelas, pontos) {
    const x = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const cor = { estrato: '7d2e7d32', parcela: '7d00a5ff', arvore: 'ff0000ff', planejado: 'ffff0000', outro: 'ff00ffff', vertice: 'ff00a5ff' };
    const estilos = Object.entries(cor).map(([k, c]) => `<Style id="${k}"><LineStyle><color>${c.replace(/^7d/, 'ff')}</color><width>2</width></LineStyle><PolyStyle><color>${c}</color></PolyStyle><IconStyle><color>${c.replace(/^7d/, 'ff')}</color></IconStyle></Style>`).join('');
    const pm = feicoes(proj, parcelas, pontos).map(f => {
      const g = f.geometry, d = Object.entries(f.properties).filter(([k, v]) => v !== '' && k !== 'nome').map(([k, v]) => `${k}: ${v}`).join('\n');
      const geom = g.type === 'Point' ? `<Point><coordinates>${g.coordinates.join(',')}</coordinates></Point>`
        : `<Polygon><outerBoundaryIs><LinearRing><coordinates>${g.coordinates[0].map(c => c.join(',')).join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon>`;
      return `<Placemark><name>${x(f.properties.nome)}</name><description>${x(d)}</description><styleUrl>#${f.properties.tipo}</styleUrl>${geom}</Placemark>`;
    }).join('\n');
    return new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${x(proj.nome)}</name>${estilos}\n${pm}\n</Document></kml>`], { type: 'application/vnd.google-earth.kml+xml' });
  }
  /* ---------- GPX para o GPS Garmin (GPSMAP 64sx/64sc) ----------
     Waypoints: parcelas planejadas ainda a fazer (P01…), centro das parcelas lançadas (P01),
     vértices (P01-V1…, o mesmo padrão que a importação de KML entende) e os demais pontos.
     Os estratos (talhões) vão como trilhas fechadas, que o Garmin desenha no mapa.
     Copie o arquivo para a pasta Garmin/GPX do aparelho. */
  function gpx(proj, parcelas, pontos) {
    const x = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const n7 = v => (+v).toFixed(7);
    const quando = h => { if (!h) return ''; const d = new Date(String(h).replace(' ', 'T')); return isNaN(d) ? '' : `<time>${d.toISOString()}</time>`; };
    const usados = new Set();
    const unico = nome => { let base = String(nome || 'Ponto').trim() || 'Ponto', s = base, k = 2; while (usados.has(s)) s = `${base} (${k++})`; usados.add(s); return s; };
    const wpts = [];
    const wpt = (lat, lon, nome, o = {}) => {
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
      wpts.push(`<wpt lat="${n7(lat)}" lon="${n7(lon)}">${Number.isFinite(o.alt) ? `<ele>${o.alt.toFixed(1)}</ele>` : ''}${quando(o.hora)}<name>${x(unico(nome))}</name>${o.desc ? `<desc>${x(o.desc)}</desc>` : ''}<sym>${x(o.sym || 'Waypoint')}</sym></wpt>`);
    };
    const nomeP = num => /^\d+$/.test(String(num)) ? `P${num}` : String(num);
    pontos.filter(p => p.tipo === 'planejado' && !p.feito).forEach(p =>
      wpt(p.lat, p.lon, p.nome, { sym: 'Flag, Blue', desc: ['Parcela planejada (a fazer)', p.estrato].filter(Boolean).join(' · ') }));
    parcelas.filter(pc => !pc.censo && !pc.excluir).forEach(pc => {
      const v = App.verticesOrdenados(proj, pc); if (!v.length) return;
      const c = v.length >= 3 ? Geo.deUTM(Geo.centro(v).E, Geo.centro(v).N, v[0].zona, v[0].lat < 0) : null;
      if (c) wpt(c.lat, c.lon, nomeP(pc.numero), { sym: 'Flag, Green', desc: ['Parcela lançada', pc.estrato].filter(Boolean).join(' · ') });
      // numerados na ordem em que foram marcados, como aparecem na tela da parcela
      pc.vertices.forEach((p, i) => wpt(p.lat, p.lon, `${nomeP(pc.numero)}-V${i + 1}`, { sym: 'Pin, Green', alt: p.alt, hora: p.hora,
        desc: p.gerado ? 'vértice gerado pelo app' : (p.acc != null ? `±${(+p.acc).toFixed(1)} m · ${p.n || 1} leitura${(p.n || 1) > 1 ? 's' : ''}` : '') }));
    });
    pontos.filter(p => p.tipo !== 'planejado').forEach(p =>
      wpt(p.lat, p.lon, p.especie || p.nome || p.tipo, { hora: p.hora, alt: p.alt, desc: [p.situacao, p.obs].filter(Boolean).join(' · ') }));
    const trks = (proj.estratos || []).filter(e => e.coords?.length >= 3).map(e => {
      const c = [...e.coords, e.coords[0]];
      return `<trk><name>${x(e.nome)}</name><desc>${x(`Estrato · ${e.areaHa ?? ''} ha`)}</desc><trkseg>${c.map(p => `<trkpt lat="${n7(p.lat)}" lon="${n7(p.lon)}"/>`).join('')}</trkseg></trk>`;
    });
    const txt = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Inventario Florestal" xmlns="http://www.topografix.com/GPX/1/1">\n`
      + `<metadata><name>${x(proj.nome)}</name><time>${new Date().toISOString()}</time></metadata>\n${wpts.join('\n')}\n${trks.join('\n')}\n</gpx>\n`;
    return new Blob([txt], { type: 'application/gpx+xml' });
  }

  // ---------- censo de árvores isoladas (TR do IEF e item 5.3 do PIA) ----------
  function censoXLSX(proj, R, fotos = []) {
    const wb = XLSX.utils.book_new(), C = R.censo, P = proj.params, z = proj.zonaUTM || null;
    const add = (nome, linhas) => { const ws = XLSX.utils.aoa_to_sheet(linhas); ws['!cols'] = (linhas[0] || []).map((_, i) => ({ wch: Math.min(40, Math.max(10, ...linhas.slice(0, 60).map(l => String(l[i] ?? '').length + 2))) })); XLSX.utils.book_append_sheet(wb, ws, nome); };
    const cien = n => App.cientifico(proj, n).replace(/\s*\(conferir\)/, '');
    const prot = n => { const im = App.imune(n), am = App.ameaca(proj, n); return { sim: im || (am && !am.genero), txt: [im && 'Imune de corte — Lei MG nº 20.308/2012', am && !am.genero && `${am.catNome} (${am.cat}) — Portaria GM/MMA nº 1.783/2026`].filter(Boolean).join('; ') }; };
    const eq = (P.eqs || {})[P.fisionomia] || Calc.EQUACOES[P.fisionomia] || Calc.EQUACOES.cerrado;
    const zz = z || (C.arvores.find(x => Number.isFinite(x.t.lat)) ? Geo.zonaDe(C.arvores.find(x => Number.isFinite(x.t.lat)).t.lon) : null);
    const L = [['Nº do indivíduo', 'Nº do fuste', 'Nome vulgar', 'Nome científico', 'Família', 'CAP (cm)', 'DAP (cm)', 'Altura total (m)', 'Volume do fuste (m³)',
      `X — E UTM ${zz ? zz + 'S' : ''} (m)`, `Y — N UTM ${zz ? zz + 'S' : ''} (m)`, 'Latitude', 'Longitude', 'Precisão GPS (m)', 'No censo (DAP ≥ 5 cm e H ≥ 2 m)', 'Situação legal', 'Anotado por']];
    C.arvores.forEach(({ t, c, pc }) => {
      const u = Number.isFinite(t.lat) && zz ? Geo.paraUTM(t.lat, t.lon, zz) : null;
      [t.CAP, ...(t.fustesExtras || [])].filter(v => v > 0).forEach((cap, k) => L.push([t.num, k + 1, t.nome || '', cien(t.nome), Familias.de(cien(t.nome)), r(cap, 1), r(cap / Math.PI, 2), t.H ?? '',
        c.incluida && t.H > 0 ? r(Calc.volEquacao(cap / Math.PI, t.H, eq), 5) : 0, u ? r(u.E, 2) : '', u ? r(u.N, 2) : '', r(t.lat, 7) ?? '', r(t.lon, 7) ?? '', r(t.acc, 1) ?? '',
        c.incluida ? 'sim' : c.baixa ? 'não (H < 2 m)' : 'não (DAP < 5 cm)', prot(t.nome).txt, pc.autor || '']));
    });
    add('Planilha_de_Campo', L);
    add('Especies', [['Nome científico', 'Nome vulgar', 'Família', 'Espécie ameaçada de extinção, imune de corte ou especialmente protegida?', 'Grau de vulnerabilidade (fonte)', 'Número de indivíduos', 'Volume (m³)'],
      ...C.especies.map(e => { const p = prot(e.nome); return [cien(e.nome), e.nome, e.familia || '', p.sim ? 'Sim' : 'Não', p.txt, e.N, r(e.V, 4)]; }),
      ['TOTAL', '', '', '', '', C.n, r(C.V, 4)]]);
    const coords = C.inc.filter(x => Number.isFinite(x.t.lat)).map(x => { const u = Geo.paraUTM(x.t.lat, x.t.lon, zz); return `${x.t.num}: ${r(u.E, 0)};${r(u.N, 0)}`; }).join(' · ');
    add('Relatorio_Final', [['Item (TR de árvores isoladas / PIA 5.3.3)', 'Valor'],
      ['Nomes das espécies', C.especies.map(e => `${e.nome} (${cien(e.nome) || '—'})`).join('; ')],
      ['Número de espécies identificadas', C.nEsp], ['Número de indivíduos mensurados', C.n], ['DAP médio (cm)', r(C.dapMedio, 2)], ['Altura (H) média (m)', r(C.hMedia, 2)],
      ['Volume total (m³)', r(C.V, 4)], ['Volume total (st)', r(C.st, 4)], ['Fator de empilhamento (st/m³)', P.fatorEmp ?? 1.5],
      ['Fórmula do volume', `V = ${eq.b0} × DAP^${eq.b1} × H^${eq.b2} por fuste (DAP em cm, H em m); árvore com vários fustes soma os volumes`],
      ['Coordenadas de localização (X;Y) — UTM SIRGAS 2000' + (zz ? ` zona ${zz}S` : ''), coords || '—']]);
    if (C.classes?.length) add('Classes_DAP', [['Classe DAP (cm)', 'Nº de indivíduos', '% do número', '% do volume'], ...C.classes.map(c => [`${c.min}–${c.max}`, c.n, r(c.pn, 1), r(c.pv, 1)])]);
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function backup(proj, parcelas, pontos, fotos = []) {
    return new Blob([JSON.stringify({ formato: 'inventario-florestal', versao: 2, exportado: new Date().toISOString(), enviadoPor: (root.App && App.equipe && App.equipe()) || '', projeto: proj, parcelas, pontos, fotos })], { type: 'application/json' });
  }

  root.Exportar = { entregar, enviar, nomeArquivo, planilhaXLSX, censoXLSX, csv, geojson, kml, gpx, backup, nomesFotos, semVirgula };
})(window);
