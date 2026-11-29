/* PIA — Projeto de Intervenção Ambiental (Estudos de Flora), no modelo do Termo de Referência do IEF/SEMAD
   (versão 1.2, Res. Conjunta SEMAD/IEF nº 3.102/2021) e do TR de Autorização Simplificada para Corte de
   Árvores Isoladas (versão 2.0). Mantém a numeração e as tabelas do TR. Inventário em parcelas → item 5.2;
   censo de árvores isoladas → item 5.3. O que o app não sabe sai entre colchetes, em amarelo. */
(function (root) {
  'use strict';

  async function gerar(proj, parcelas, pontos, fotos, R) {
    const D = Relatorio.docx; D.iniciar();
    const { br, run, runs, par, P, H1, H2, legenda, marcador, tabela, imagem } = D;
    const rel = proj.relatorio || {}, Pm = R.p, censo = !!proj.censo;
    const f = (v, ph) => (v != null && String(v).trim()) ? String(v).trim() : `[${ph}]`;
    const H3 = t => par(run(t, { b: true }), { manter: true, antes: 160, depois: 80 });
    const cien = n => App.cientifico(proj, n).replace(/\s*\(conferir\)/, '');
    const prot = n => { const im = App.imune(n), am = App.ameaca(proj, n); return { sim: !!(im || (am && !am.genero)), txt: [im && 'Imune de corte — Lei Estadual nº 20.308/2012', am && !am.genero && `${am.catNome} (${am.cat}) — Portaria GM/MMA nº 1.783/2026`].filter(Boolean).join('; ') }; };
    const bioma = f(rel.bioma, 'bioma');
    const mata = /atl[aâ]ntica/i.test(rel.bioma || '');
    const fatorSt = Pm.fatorEmp ?? 1.5, fatorMDC = parseFloat(String(rel.fatorMDC || '').replace(',', '.'));
    const tocos = parseFloat(String(rel.tocos || '').replace(',', '.'));
    let tab = 0, fig = 0;
    const T = t => par(run(`Tabela ${++tab} – ${t}`, { i: true, sz: 18 }), { jc: 'center', antes: 120, depois: 60, manter: true });
    const z = proj.zonaUTM || null;
    const b = [];
    const lista = itens => itens.forEach(t => b.push(marcador(t)));

    // ---------- capa ----------
    b.push(par(run('PROJETO DE INTERVENÇÃO AMBIENTAL – PIA'), { estilo: 'Titulo' }));
    b.push(par(run(censo ? 'Corte ou aproveitamento de árvores isoladas nativas vivas — Inventário Florestal 100% (Censo)' : 'Supressão de vegetação nativa — Inventário Florestal Quali-quantitativo', { b: true, sz: 22 }), { jc: 'center', depois: 60 }));
    b.push(par(runs(`${f(rel.propriedade, 'denominação do imóvel')} — ${f(rel.municipio, 'município/UF')}`, { sz: 22 }), { jc: 'center', depois: 120 }));
    b.push(par(run('Elaborado conforme o Termo de Referência do IEF/SEMAD para Projeto de Intervenção Ambiental (Resolução Conjunta SEMAD/IEF nº 3.102/2021)' + (censo ? ' e o Termo de Referência para Autorização Simplificada para Corte de Árvores Isoladas' : '') + '.', { i: true, sz: 18 }), { jc: 'center', depois: 360 }));

    // ---------- 1. Informações gerais ----------
    b.push(H1('1. Informações Gerais'));
    const quadro = linhas => b.push(tabela(['Item', 'Informação'], linhas, [42, 58]));
    b.push(H2('1.1. Dados do requerente ou empreendedor'));
    quadro([['1.1.1. Nome', f(rel.requerente, 'nome')], ['1.1.2. CPF/CNPJ', f(rel.documento, 'CPF/CNPJ')]]);
    b.push(H2('1.2. Dados do proprietário do imóvel'));
    quadro(rel.proprietario ? [['1.2.1. Nome', rel.proprietario], ['1.2.2. CPF/CNPJ', f(rel.docProprietario, 'CPF/CNPJ')]] : [['1.2.1. Nome', '[preencher se o imóvel for de terceiro; senão, "o próprio requerente"]'], ['1.2.2. CPF/CNPJ', '[—]']]);
    b.push(H2('1.3. Dados do imóvel rural e empreendimento objeto da intervenção ambiental'));
    quadro([['1.3.1. Nome do empreendimento', f(rel.empreendimento, 'quando couber')], ['1.3.2. Denominação do imóvel', f(rel.propriedade, 'denominação')],
      ['1.3.3. Nº do recibo do CAR', f(rel.car, 'nº do recibo do CAR')], ['1.3.4. Atividades desenvolvidas', f(rel.atividades, 'atividades conforme a DN COPAM nº 217/2017')], ['Município / UF', f(rel.municipio, 'município/UF')]]);
    b.push(H2('1.4. Dados do responsável técnico pelo projeto de intervenção ambiental'));
    const rt = [['Nome', f(rel.responsavel, 'nome')], ['CPF', f(rel.cpfResp, 'CPF')], ['E-mail', f(rel.email, 'e-mail')], ['Telefone(s)', f(rel.telefone, 'telefone')],
      ['Formação', f(rel.formacao, 'formação')], ['Nº de registro em conselho de classe', f(rel.registro, 'registro')], ['Nº ART', f(rel.art, 'nº da ART')], ['CTF/AIDA', f(rel.ctf, 'CTF/AIDA')]];
    quadro(rt.map(([k, v], i) => [`1.4.${i + 1}. ${k}`, v]));

    // ---------- 2. Objetivo ----------
    b.push(H1('2. Objetivo da Intervenção Ambiental'));
    const C = R.censo;
    const areaTxt = `${br(R.areaHa, 4)} ha`;
    const opcoes = [
      ['Supressão de cobertura vegetal nativa, para uso alternativo do solo – área requerida:', !censo, !censo ? areaTxt : ''],
      ['Intervenção, com ou sem supressão de cobertura vegetal nativa, em Áreas de Preservação Permanente – APP – área requerida:', false, ''],
      ['Supressão de sub-bosque nativo, em áreas com florestas plantadas – área requerida:', false, ''],
      ['Manejo sustentável – área requerida:', false, ''],
      ['Destoca em área remanescente de supressão de vegetação nativa – área requerida:', false, ''],
      ['Corte ou aproveitamento de árvores isoladas nativas vivas – área requerida e número de indivíduos:', censo, censo ? `${R.areaHa ? areaTxt + '; ' : '[área] ha; '}${C.n} indivíduos` : ''],
      ['Aproveitamento de material lenhoso – volume requerido:', false, '']];
    opcoes.forEach(([t, x, v]) => b.push(par(runs(`( ${x ? 'X' : '  '} ) ${t} ${v}`), { recuo: 284, depois: 60 })));
    b.push(H2('2.1. Finalidade da intervenção requerida'));
    b.push(P(f(rel.finalidade, 'detalhar o uso dado (autorização corretiva) ou a ser dado à área objeto da intervenção')));

    // ---------- 3. Diagnóstico ----------
    b.push(H1('3. Diagnóstico Socioambiental'));
    b.push(H2('3.1. Delimitação da área diretamente afetada pela intervenção ambiental'));
    if ((proj.estratos || []).length) {
      b.push(P(`A área diretamente afetada soma ${br(R.areaHa, 4)} ha, delimitada pelos polígonos da Tabela ${tab + 1} e do mapa do Anexo I.`));
      b.push(T('Áreas objeto da intervenção'));
      b.push(tabela(['Área', 'Fitofisionomia', 'Área (ha)'], [...proj.estratos.map(e => [e.nome, (Calc.EQUACOES[e.fisionomia || Pm.fisionomia] || {}).nome || 'Cerrado', br(+e.areaHa || 0, 4)]), ['Total', '', br(R.areaHa, 4)]], [45, 30, 25], { al: ['l', 'l', 'r'], totalUltima: true }));
    } else b.push(P(R.areaHa ? `A área diretamente afetada soma ${br(R.areaHa, 4)} ha. [Descrever a delimitação.]` : '[Apresentar a área diretamente afetada pela intervenção.]'));
    b.push(H2('3.2. Caracterização do meio biótico'));
    b.push(P(`Bioma: ${bioma}. [Descrever sucintamente as tipologias vegetais e a biodiversidade do contexto local, a partir de informações secundárias.]`));
    b.push(H2('3.3. Caracterização do meio abiótico'));
    [['3.3.1. Clima', 'descrever'], ['3.3.2. Solos', 'descrever'], ['3.3.3. Hidrografia', 'bacia, sub-bacias, rios, nascentes e olhos d’água no imóvel'], ['3.3.4. Topografia', 'relevo predominante: fortemente ondulado, ondulado, suavemente ondulado ou plano']]
      .forEach(([t, ph]) => b.push(par(runs(`${t}: [${ph}]`), { jc: 'both' })));
    b.push(H2('3.5. Caracterização socioeconômica'));
    b.push(P('[Caracterizar as atividades do imóvel e justificar a necessidade da intervenção do ponto de vista socioeconômico.]'));

    // ---------- 4. Caracterização da intervenção ----------
    b.push(H1('4. Caracterização da Intervenção Ambiental'));
    b.push(H2('4.1. Técnica a ser usada na intervenção ambiental'));
    b.push(P('[Descrever a derrubada, a limpeza, a destoca e o transporte, justificando a metodologia, e o aproveitamento e a destinação do material lenhoso.]'));
    b.push(H2('4.2. Cronograma de execução'));
    b.push(T('Cronograma de execução'));
    b.push(tabela(['Etapa', 'Início', 'Término'], [['Corte / derrubada', '[mês/ano]', '[mês/ano]'], ['Desgalhamento, traçamento e empilhamento', '[mês/ano]', '[mês/ano]'], ['Destoca e limpeza', '[mês/ano]', '[mês/ano]'], ['Transporte do material lenhoso', '[mês/ano]', '[mês/ano]']], [50, 25, 25]));

    // ---------- 5. Estudos de flora ----------
    b.push(H1('5. Estudos de Flora'));
    b.push(H2('5.1. Responsável Técnico pelo Estudo da Flora'));
    quadro([['5.1.1. Nome', f(rel.responsavel, 'nome')], ['5.1.2. Formação', f(rel.formacao, 'formação')], ['5.1.3. Registro no Conselho de Classe', f(rel.registro, 'registro')],
      ['5.1.4. Nº ART', f(rel.art, 'nº da ART')], ['5.1.5. E-mail', f(rel.email, 'e-mail')], ['5.1.6. Telefone', f(rel.telefone, 'telefone')], ['5.1.7. CTF/AIDA', f(rel.ctf, 'CTF/AIDA')]]);

    const eqTexto = k => { const q = (Pm.eqs || {})[k] || Calc.EQUACOES[k]; return `${Calc.EQUACOES[k].nome}: VTcc = ${String(q.b0).replace('.', ',')} × DAP^${String(q.b1).replace('.', ',')} × H^${String(q.b2).replace('.', ',')}`; };
    const ameacadas = [];

    if (!censo) {
      // ===== 5.2 inventário quali-quantitativo =====
      const E = R.est, n = E.n, aP = Pm.areaParcela, amostraHa = R.amostraHa ?? n * aP / 10000, estr = R.estrat && !R.estrat.semErro ? R.estrat : null;
      const fis = [...new Set(R.porParcela.map(x => App.fisionomiaDe(proj, x.pc)))];
      b.push(H2('5.2. Inventário florestal quali-quantitativo'));
      b.push(P(`Foi realizado inventário florestal por amostragem ${estr ? 'casual estratificada' : 'casual simples'}, com ${n} unidades amostrais retangulares de ${br(Pm.comprimento, 0)} m × ${br(Pm.largura, 0)} m (${br(aP, 0)} m²), localizadas dentro do perímetro da área requerida. Foram mensurados todos os indivíduos arbóreos com DAP igual ou superior a ${br(Pm.capMin / Math.PI, 1)} cm (CAP ≥ ${br(Pm.capMin, 1)} cm), identificados pelo número correspondente nas planilhas de campo, com registro do nome vulgar, do nome científico, da circunferência de cada fuste e da altura total. Os vértices das parcelas foram georreferenciados por GPS (SIRGAS 2000). [Descrever o material usado na demarcação das parcelas em campo.]`));
      b.push(H2('5.2.1. Metodologia utilizada'));
      b.push(H3('5.2.1.1. Relações volumétricas utilizadas'));
      b.push(H3('5.2.1.1.1. Definição e justificativa do método de amostragem utilizado'));
      b.push(P(estr ? `Adotou-se a amostragem casual estratificada, com ${R.estrat.estratos.length} estratos (Tabela 1), porque as áreas apresentam diferenças de fitofisionomia ou de características que influenciam a estimativa volumétrica. [Complementar a justificativa.]`
        : 'Adotou-se a amostragem casual simples. [Justificar: área homogênea quanto à fitofisionomia e ao sítio. Se a alocação das parcelas foi sistemática, apresentar o cálculo do intervalo K.]'));
      b.push(H3('5.2.1.1.2. Definição e cálculo da intensidade amostral'));
      b.push(P(`Foram medidas ${n} parcelas, que somam ${br(amostraHa, 4)} ha, ou ${br(R.areaHa ? amostraHa / R.areaHa * 100 : null, 2)}% da área de ${br(R.areaHa, 4)} ha. A suficiência foi verificada pelo número de parcelas necessárias para erro de ${br(Pm.erroAdm * 100, 0)}% a ${br(Pm.prob * 100, 0)}% de probabilidade, n = t² · CV² / (E%² + t² · CV² / N): ${E.parcelasNecessarias ?? '—'} parcelas (CV = ${br(E.cv, 2)}%; t = ${br(E.t, 3)}; N = ${br(E.N, 0)} parcelas possíveis).`));
      b.push(H3('5.2.1.1.3. Método de cubagem rigorosa utilizado'));
      b.push(P('Não se aplica: o volume foi estimado por equações já ajustadas e publicadas (item 5.2.1.1.4), sem cubagem rigorosa.'));
      b.push(H3('5.2.1.1.4. Método utilizado para cálculo de estimativas de volume (equação volumétrica)'));
      b.push(P(`Volume total com casca por fuste: ${(fis.length ? fis : ['cerrado']).map(eqTexto).join('; ')} (DAP em cm, H em m; DAP = CAP / π). O volume do indivíduo é a soma dos volumes dos seus fustes. Fonte: ${f(rel.fonteEquacoes, 'indicar a equação do Inventário Florestal de Minas Gerais (Scolforo et al., 2008) ou do CETEC (1995) adequada à região e à fitofisionomia')}. Não foi usado o método do fator de forma.`));
      b.push(H3('5.2.1.1.5. Equação hipsométrica utilizada'));
      const semH = R.porParcela.reduce((s, x) => s + x.r.semAltura, 0);
      b.push(P(semH ? `[${semH} indivíduo(s) sem altura medida: informar a equação hipsométrica usada ou medir as alturas.]` : 'Não se aplica: a altura total foi medida em campo em todos os indivíduos.'));
      b.push(H3('5.2.1.1.6. Método de estimativa da volumetria de tocos e raízes'));
      b.push(P(Number.isFinite(tocos) ? `Volume de tocos e raízes considerado: ${br(tocos, 2)} m³. [Descrever o método, conforme o parágrafo único do art. 17 da Resolução Conjunta SEMAD/IEF nº 3.102/2021.]` : '[Quando for o caso, descrever o método, conforme o parágrafo único do art. 17 da Resolução Conjunta SEMAD/IEF nº 3.102/2021.]'));
      b.push(H3('5.2.1.2. Cálculo e justificativas para o estabelecimento do quantitativo, tamanho e forma das unidades amostrais'));
      b.push(P(`As unidades amostrais são retangulares, de ${br(aP, 0)} m², em número de ${n}, calculado conforme o item 5.2.1.1.2. [Justificar o tamanho e a forma.]${R.areasDiferentes?.length ? ` As parcelas ${R.areasDiferentes.map(x => `${x.pc.numero} (${br(x.area, 1)} m²)`).join(', ')} ficaram com área diferente da padrão, por restrição de campo; para elas, os valores por hectare foram calculados com a área real. [Descrever o motivo.]` : ''} As coordenadas abaixo são as do centro de cada parcela; as dos vértices estão no Anexo II.`));
      b.push(T('Parcelas e coordenadas UTM (Datum SIRGAS 2000)' + (z ? `, zona ${z}S` : '')));
      b.push(tabela(['Estrato (se for o caso)', 'Parcela', 'Coord. UTM X', 'Coord. UTM Y'],
        R.porParcela.map(x => [x.pc.estrato || '—', x.pc.numero, x.geo?.cu ? br(x.geo.cu.E, 0) : '—', x.geo?.cu ? br(x.geo.cu.N, 0) : '—']), [34, 18, 24, 24], { al: ['l', 'c', 'r', 'r'], sz: 17 }));

      b.push(H2('5.2.2. Resultados do inventário florestal'));
      b.push(H3('5.2.2.1. Composição florística'));
      b.push(T('Composição florística'));
      b.push(tabela(['Nome científico', 'Nome vulgar', 'Família', 'Grupo ecológico', 'Ameaçada, imune de corte ou especialmente protegida?', 'Grau de vulnerabilidade (fonte)'],
        [...R.fito].sort((a, c) => (cien(a.nome) || a.nome).localeCompare(cien(c.nome) || c.nome)).map(s => { const p = prot(s.nome); if (p.sim) ameacadas.push({ nome: s.nome, txt: p.txt, n: s.N }); return [cien(s.nome) || '[nome científico]', s.nome, s.familia || '[família]', App.grupoEco(proj, s.nome) || '[grupo]', p.sim ? 'Sim' : 'Não', p.txt || '—']; }),
        [21, 15, 14, 13, 12, 25], { al: ['l', 'l', 'l', 'l', 'c', 'l'], sz: 15 }));
      b.push(H3('5.2.2.2. Estrutura horizontal'));
      b.push(T('Estrutura horizontal'));
      b.push(tabela(['Espécie', 'n', 'P', 'G (m²)', 'DA (n/ha)', 'DR (%)', 'FA (%)', 'FR (%)', 'DoA (m²/ha)', 'DoR (%)', 'IVC (%)', 'IVI (%)'],
        R.fito.map(s => [s.nome, String(s.N), String(s.nParcelas), br(s.G, 4), br(s.DA, 1), br(s.DR, 2), br(s.FA, 1), br(s.FR, 2), br(s.DoA, 3), br(s.DoR, 2), br(s.VC, 2), br(s.VI, 2)]),
        [17, 6, 5, 9, 8, 7, 7, 7, 9, 7, 9, 9], { al: ['l', 'r', 'r', 'r', 'r', 'r', 'r', 'r', 'r', 'r', 'r', 'r'], sz: 13 }));
      b.push(P('n = número de indivíduos; P = parcelas em que a espécie ocorreu; G = área basal; DA e DR = densidade absoluta e relativa; FA e FR = frequência absoluta e relativa; DoA e DoR = dominância absoluta e relativa; IVC = (DR + DoR)/2; IVI = (DR + FR + DoR)/3, em porcentagem.', { sz: 18 }));

      // estrutura vertical: estratos de altura pela média e o desvio padrão das alturas
      b.push(H3('5.2.2.3. Estrutura vertical'));
      const comH = R.porParcela.flatMap(x => x.r.arvores.filter(a => a.c.incluida && a.c.H > 0));
      if (comH.length >= 3) {
        const Hs = comH.map(a => a.c.H), hm = Hs.reduce((a, c) => a + c, 0) / Hs.length, sd = Math.sqrt(Hs.reduce((a, c) => a + (c - hm) ** 2, 0) / (Hs.length - 1));
        const li = hm - sd, ls = hm + sd, cls = h => h < li ? 0 : h < ls ? 1 : 2;
        const m = new Map(); comH.forEach(a => { const k = a.t.nome.trim(); if (!m.has(k)) m.set(k, [0, 0, 0]); m.get(k)[cls(a.c.H)]++; });
        const tot = [0, 1, 2].map(i => [...m.values()].reduce((s, v) => s + v[i], 0));
        b.push(P(`Os estratos verticais foram definidos pela altura média (H̄ = ${br(hm, 2)} m) e pelo desvio padrão (s = ${br(sd, 2)} m) das alturas: inferior, H < ${br(li, 2)} m; médio, ${br(li, 2)} ≤ H < ${br(ls, 2)} m; superior, H ≥ ${br(ls, 2)} m. ${mata ? '' : '[O TR pede este item para fitofisionomias florestais; avaliar a pertinência para a fitofisionomia da área.]'}`));
        b.push(T('Estrutura vertical: número de indivíduos por estrato de altura'));
        b.push(tabela(['Espécie', 'Inferior', 'Médio', 'Superior', 'Total'], [...[...m.entries()].sort((a, c) => (c[1][0] + c[1][1] + c[1][2]) - (a[1][0] + a[1][1] + a[1][2])).map(([k, v]) => [k, String(v[0]), String(v[1]), String(v[2]), String(v[0] + v[1] + v[2])]),
          ['Total', String(tot[0]), String(tot[1]), String(tot[2]), String(tot[0] + tot[1] + tot[2])]], [40, 15, 15, 15, 15], { al: ['l', 'r', 'r', 'r', 'r'], sz: 16, totalUltima: true }));
      } else b.push(P('[Alturas insuficientes para definir os estratos verticais.]'));

      b.push(H3('5.2.2.4. Distribuição diamétrica'));
      await distribuicao(R.classes);

      b.push(H3('5.2.2.5. Definição do estágio sucessional'));
      if (mata) {
        b.push(P('5.2.2.5.1. Fitofisionomia: [indicar].'));
        b.push(P('5.2.2.5.2. Estágio sucessional da floresta: [análise conclusiva com base na Resolução CONAMA nº 392/2007 e na DN COPAM nº 107/2007].'));
        b.push(P('5.2.2.5.3. Características indicadoras do estágio sucessional: [preencher a tabela do Anexo I do TR].'));
      } else b.push(P(`Não se aplica: o item vale apenas para as fitofisionomias do bioma Mata Atlântica, e a área está no bioma ${bioma}.`));

      b.push(H3('5.2.2.6. Estatísticas de amostragem'));
      b.push(T('Estatísticas por parcela'));
      b.push(tabela(['Estrato', 'Parcela', 'DAP médio (cm)', 'H média (m)', 'n', 'G (m²)', 'Vol (m³)', 'n/ha', 'G/ha', 'Vol/ha'],
        R.porParcela.map(({ pc, r: rp }) => {
          const inc = rp.arvores.filter(a => a.c.incluida), comHp = inc.filter(a => a.c.H > 0);
          return [pc.estrato || '—', pc.numero, inc.length ? br(inc.reduce((s, a) => s + a.c.dap, 0) / inc.length, 1) : '—', comHp.length ? br(comHp.reduce((s, a) => s + a.c.H, 0) / comHp.length, 1) : '—',
            String(rp.nIncluidas), br(rp.g, 4), br(rp.v, 4), br(rp.ha.arvores, 0), br(rp.ha.g, 3), br(rp.ha.v, 3)];
        }), [14, 9, 10, 9, 6, 10, 10, 9, 10, 13], { al: ['l', 'c', 'r', 'r', 'r', 'r', 'r', 'r', 'r', 'r'], sz: 14 }));
      b.push(H3('5.2.2.6.1. Dados estatísticos'));
      const porParc = v => v == null ? null : v * (R.areaMedia || aP) / 10000;
      lista([...(estr ? [`Número de estratos: ${R.estrat.estratos.length}`, `Área de cada estrato: ${R.estrat.estratos.map(e => `${e.nome} — ${br(e.areaHa, 4)} ha`).join('; ')}`] : []),
        `Área total inventariada (ha): ${br(R.areaHa, 4)}`, `Intensidade amostral (número de parcelas amostradas): ${n}`, `Percentual da área amostrada: ${br(R.areaHa ? amostraHa / R.areaHa * 100 : null, 3)}%`,
        `Média volumétrica: ${br(E.media, 4)} m³/ha (${br(porParc(E.media), 4)} m³ por parcela)`, `Variância: ${br(E.variancia, 4)} (m³/ha)²`, `Desvio-padrão: ${br(E.desvio, 4)} m³/ha`,
        `Coeficiente de variação: ${br(E.cv, 2)}%`, `Erro padrão da média, considerando população finita: ${br(E.sx, 4)} m³/ha`, `Valor de "t" de Student a ${br(Pm.prob * 100, 0)}% de probabilidade: ${br(E.t, 4)}`,
        `Erro de amostragem absoluto: ${br(E.erroAbs, 4)} m³/ha`, `Erro de amostragem: ${br(E.erroRel, 2)}%`]);
      if (estr) {
        b.push(P(`Amostragem casual estratificada: média ${br(estr.media, 4)} m³/ha; erro de amostragem ${br(estr.erroRel, 2)}% (graus de liberdade efetivos ${br(estr.gl, 1)}; t = ${br(estr.t, 3)}).`));
        b.push(T('Estatísticas por estrato'));
        b.push(tabela(['Estrato', 'Área (ha)', 'Parcelas', 'Média (m³/ha)', 'Variância', 'Total (m³)'], R.estrat.estratos.map(e => [e.nome, br(e.areaHa, 4), String(e.n), e.n ? br(e.media, 3) : '—', e.n > 1 ? br(e.variancia, 3) : '—', e.n ? br(e.total, 2) : '—']), [28, 14, 12, 16, 14, 16], { al: ['l', 'r', 'r', 'r', 'r', 'r'], sz: 16 }));
      }
      b.push(H3('5.2.2.6.2. Volumetria'));
      const tot = estr ? estr.total : E.total, er = estr ? estr.erroRel : E.erroRel;
      const lim = estr ? [tot * (1 - er / 100), tot * (1 + er / 100)] : [E.totalMin, E.totalMax];
      volumetria(tot, lim);
      b.push(H2('5.2.3. Planilhas de Campo e Planilha de Resultados'));
      b.push(P('As planilhas de campo e de resultados seguem em arquivo .xlsx anexo. A aba "Planilha_Campo_PIA" traz, por fuste: estrato, parcela, número da árvore, número do fuste, nome científico, nome vulgar, família, grupo ecológico, diâmetro, altura e volume; as demais abas trazem os resultados (estatística, fitossociologia, distribuição diamétrica e coordenadas).'));
      b.push(H2('5.3. Inventário Florestal a 100% (Censo Florestal)'));
      b.push(P('Não se aplica: o estudo foi feito por amostragem (item 5.2).'));
      b.push(H2('5.4. Inventário Fitossociológico'));
      b.push(P('Dispensado: o inventário florestal quali-quantitativo (item 5.2) já contempla o levantamento fitossociológico.'));
    } else {
      // ===== 5.3 censo =====
      const eq = (Pm.eqs || {})[Pm.fisionomia] || Calc.EQUACOES[Pm.fisionomia] || Calc.EQUACOES.cerrado;
      b.push(H2('5.2. Inventário florestal quali-quantitativo'));
      b.push(P('Não se aplica: trata-se de corte de árvores isoladas, para o qual o estudo obrigatório é o inventário florestal 100% (item 5.3).'));
      b.push(H2('5.3. Inventário Florestal a 100% (Censo Florestal)'));
      b.push(P(`Foram mensurados todos os indivíduos arbóreos isolados com DAP igual ou superior a 5,0 cm e altura igual ou superior a 2 m, num total de ${C.n} indivíduos. Cada indivíduo recebeu numeração sequencial em campo, igual à das planilhas de campo, e foi georreferenciado por GPS (média de leituras, Datum SIRGAS 2000). Foram registrados o número do indivíduo, o número de fustes, o nome vulgar, o nome científico, a CAP de cada fuste, o DAP, a altura total e a coordenada geográfica.${C.foraCriterio ? ` ${C.foraCriterio} registro(s) abaixo do critério de inclusão constam da planilha, mas não dos totais.` : ''}`));
      b.push(H2('5.3.1. Método para cálculo de volume'));
      b.push(P(`Volume total com casca por fuste: V = ${String(eq.b0).replace('.', ',')} × DAP^${String(eq.b1).replace('.', ',')} × H^${String(eq.b2).replace('.', ',')} (DAP em cm, H em m; DAP = CAP / π), equação de ${(Calc.EQUACOES[Pm.fisionomia] || Calc.EQUACOES.cerrado).nome}. O volume do indivíduo é a soma dos volumes dos seus fustes. Fonte: ${f(rel.fonteEquacoes, 'indicar a equação do Inventário Florestal de Minas Gerais (Scolforo et al., 2008) ou do CETEC (1995)')}. [Justificar tecnicamente a escolha da equação.]`));
      b.push(H2('5.3.2. Listagem das espécies florestais'));
      b.push(T('Espécies identificadas no censo'));
      b.push(tabela(['Nome científico', 'Nome vulgar', 'Família', 'Ameaçada, imune de corte ou especialmente protegida?', 'Grau de vulnerabilidade (fonte)', 'Número de indivíduos', 'Volume (m³)'],
        [...C.especies.map(e => { const p = prot(e.nome); if (p.sim) ameacadas.push({ nome: e.nome, txt: p.txt, n: e.N }); return [cien(e.nome) || '[nome científico]', e.nome, e.familia || '[família]', p.sim ? 'Sim' : 'Não', p.txt || '—', String(e.N), br(e.V, 4)]; }),
          ['Total', '', '', '', '', String(C.n), br(C.V, 4)]], [19, 14, 13, 11, 21, 10, 12], { al: ['l', 'l', 'l', 'c', 'l', 'r', 'r'], sz: 15, totalUltima: true }));
      b.push(H2('5.3.3. Relatório final'));
      lista([`Nomes das espécies: ${C.especies.map(e => `${e.nome} (${cien(e.nome) || '—'})`).join('; ')}`, `Número de espécies identificadas: ${C.nEsp}`, `Número de indivíduos mensurados: ${C.n}`,
        `DAP médio (cm): ${br(C.dapMedio, 2)}`, `Altura (H) média (m): ${br(C.hMedia, 2)}`, `Volume total (m³): ${br(C.V, 4)} — fórmula do item 5.3.1`, `Coordenadas de localização (X;Y): na Tabela ${tab + 1} e no mapa do Anexo I`]);
      volumetria(C.V, null);
      const zz = z || (C.inc.find(x => Number.isFinite(x.t.lat)) ? Geo.zonaDe(C.inc.find(x => Number.isFinite(x.t.lat)).t.lon) : null);
      b.push(T('Planilha de campo do censo' + (zz ? ` — coordenadas UTM SIRGAS 2000, zona ${zz}S` : '')));
      const L = [];
      C.arvores.forEach(({ t, c }) => {
        const u = Number.isFinite(t.lat) && zz ? Geo.paraUTM(t.lat, t.lon, zz) : null;
        [t.CAP, ...(t.fustesExtras || [])].filter(v => v > 0).forEach((cap, k) => L.push([String(t.num ?? '—'), String(k + 1), t.nome || '—', cien(t.nome) || '—', br(cap, 1), br(cap / Math.PI, 1), t.H != null ? br(t.H, 1) : '—',
          u ? br(u.E, 0) : '[sem GPS]', u ? br(u.N, 0) : '', c.incluida ? '' : '*']));
      });
      b.push(tabela(['Nº', 'Fuste', 'Nome vulgar', 'Nome científico', 'CAP (cm)', 'DAP (cm)', 'H (m)', 'X', 'Y', ''], L, [6, 6, 15, 21, 9, 9, 7, 12, 12, 3], { al: ['c', 'c', 'l', 'l', 'r', 'r', 'r', 'r', 'r', 'c'], sz: 13 }));
      if (L.some(l => l[9])) b.push(P('* Fora do critério de inclusão (DAP < 5 cm ou H < 2 m): não entra nos totais.', { sz: 18 }));
      b.push(H3('Distribuição diamétrica'));
      await distribuicao(C.classes);
      b.push(H2('5.4. Inventário Fitossociológico'));
      b.push(P('Não se aplica: exigido no bioma Mata Atlântica e em fitofisionomia campestre acima de 10 ha. [Confirmar o enquadramento.]'));
    }

    // 5.5 e 5.6
    b.push(H2('5.5. Levantamento florístico de espécies não-arbóreas'));
    b.push(P(mata ? '[Obrigatório no bioma Mata Atlântica: descrever o método e discorrer sobre epífitas, trepadeiras, herbáceas, regeneração natural e serapilheira, com a lista das espécies.]'
      : `Não se aplica: o levantamento é exigido no bioma Mata Atlântica e em fitofisionomia campestre acima de 10 ha nos biomas Cerrado e Caatinga. [Confirmar o enquadramento.]`));
    b.push(H2('5.6. Espécies da Flora Ameaçadas de Extinção'));
    const am = ameacadas.filter(a => /Portaria/.test(a.txt));
    if (am.length) {
      b.push(P(`Foram registradas espécies da Lista Nacional Oficial de Espécies da Flora Ameaçadas de Extinção (Portaria GM/MMA nº 1.783/2026): ${am.map(a => `${a.nome} (${a.n} indivíduo${a.n > 1 ? 's' : ''})`).join('; ')}.`));
      ['5.6.1. Proposta de execução de programas de resgate da flora: [descrever ou justificar a inviabilidade técnica].', '5.6.2. Programas de monitoramento para essas espécies: [descrever].',
        '5.6.3. Medidas mitigadoras para assegurar a conservação das espécies (art. 67 da Lei nº 20.922/2013; art. 26 do Decreto nº 47.749/2019): [descrever].',
        '5.6.4. Análise do risco de sobrevivência in situ das espécies: [mapas de ocorrência, presença em áreas conservadas da região, dados secundários].'].forEach(t => b.push(P(t)));
    } else b.push(P('Não foram registradas espécies da Lista Nacional Oficial de Espécies da Flora Ameaçadas de Extinção (Portaria GM/MMA nº 1.783/2026). A conferência foi feita pelo nome científico de cada espécie.'));
    const imunes = ameacadas.filter(a => /Imune/.test(a.txt));
    if (imunes.length) b.push(P(`Espécies imunes de corte em Minas Gerais (Lei Estadual nº 20.308/2012) registradas: ${imunes.map(a => `${a.nome} (${a.n})`).join('; ')}. [Indicar o enquadramento legal da supressão e a compensação devida.]`));
    b.push(H2('5.7. Referências citadas'));
    b.push(P('Ver item 9.'));

    // ---------- 6 a 9 ----------
    b.push(H1('6. Estudos de Fauna'));
    b.push(P('6.1. Responsável técnico: [nome, formação, registro, ART, e-mail, telefone, CTF/AIDA].'));
    b.push(P(`6.2. Relatório de fauna: [considerações sobre as principais espécies da fauna da região e a ocorrência de espécies ameaçadas, conforme o Relatório de Fauna do IEF/SEMAD${R.areaHa > 50 ? '; acima de 50 ha, apresentar também o programa de afugentamento (item 6.5)' : ''}].`));
    b.push(H1('7. Anuência do Ibama'));
    b.push(P(mata ? '[Verificar a necessidade de anuência prévia (art. 14 da Lei nº 11.428/2006 e art. 19 do Decreto nº 6.660/2008).]' : 'Não se aplica: a anuência prévia do Ibama refere-se ao bioma Mata Atlântica. [Confirmar.]'));
    b.push(H1('8. Análise dos Impactos Ambientais Gerados'));
    b.push(T('Impactos ambientais e medidas'));
    b.push(tabela(['Impacto ambiental', 'Medidas mitigadoras e compensatórias'], [['Supressão da vegetação nativa e perda de habitat', '[medida]'], ['Exposição do solo e risco de erosão', '[medida]'], ['Afugentamento da fauna', '[medida]'], ['[outro impacto]', '[medida]']], [45, 55]));
    b.push(H1('9. Referências'));
    ['BRASIL. Ministério do Meio Ambiente e Mudança do Clima. Portaria GM/MMA nº 1.783, de 26 de outubro de 2026. Lista Nacional Oficial de Espécies da Flora Ameaçadas de Extinção.',
      'CETEC. Desenvolvimento de equações volumétricas aplicáveis ao manejo sustentado de florestas nativas do estado de Minas Gerais e outras regiões do país. Belo Horizonte: 1995.',
      'MINAS GERAIS. Lei Estadual nº 20.308, de 27 de julho de 2012.', 'MINAS GERAIS. Resolução Conjunta SEMAD/IEF nº 3.102, de 26 de outubro de 2021.',
      'SCOLFORO, J. R. S. et al. Inventário Florestal de Minas Gerais: equações de volume, peso de matéria seca e carbono para diferentes fisionomias da flora nativa. Lavras: Editora UFLA, 2008. 216 p.',
      '[Acrescentar as demais referências usadas.]'].forEach(t => b.push(par(runs(t), { depois: 80 })));

    // assinatura
    b.push(par(runs(`${f(rel.local, 'cidade')}, ${new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}.`), { jc: 'right', antes: 480, depois: 720, manter: true }));
    b.push(par(run('_______________________________________________'), { jc: 'center', depois: 0, manter: true }));
    b.push(par(runs(f(rel.responsavel, 'nome do responsável técnico'), { b: true }), { jc: 'center', depois: 0, manter: true }));
    b.push(par(runs(`${f(rel.formacao, 'formação')} — ${f(rel.registro, 'registro')}`), { jc: 'center', depois: 0, manter: true }));
    b.push(par(runs(`ART nº ${f(rel.art, 'número')}`), { jc: 'center' }));

    // ---------- anexos ----------
    b.push(par(run(censo ? 'ANEXO I – PLANTA COM A LOCALIZAÇÃO DAS ÁRVORES' : 'ANEXO I – MAPA DA ÁREA E DAS PARCELAS'), { estilo: 'Titulo1', quebra: true }));
    try {
      const pts = censo ? [...pontos, ...App.pontosCenso('num')] : pontos;
      const png = await MapaPNG.gerar(proj, parcelas.filter(p => !p.censo), pts, fotos);
      b.push(await imagem(png, 'png', 16, 21));
      b.push(legenda(`Figura ${++fig} – ${censo ? 'Árvores isoladas numeradas conforme a planilha de campo' : 'Áreas inventariadas e parcelas'} (UTM, SIRGAS 2000).`));
    } catch (e) { b.push(P(`[Mapa não gerado: ${e.message}]`)); }
    if (!censo) {
      b.push(par(run('ANEXO II – COORDENADAS DOS VÉRTICES DAS PARCELAS'), { estilo: 'Titulo1', quebra: true }));
      const V = []; parcelas.filter(p => !p.censo).forEach(pc => App.verticesOrdenados(proj, pc).forEach((v, i) => V.push([pc.estrato || '—', pc.numero, `V${i + 1}`, br(v.E, 2), br(v.N, 2), br(v.lat, 7), br(v.lon, 7)])));
      b.push(P(`Datum SIRGAS 2000; projeção UTM, zona ${z || '—'}S.`));
      b.push(V.length ? tabela(['Estrato', 'Parcela', 'Vértice', 'X (m)', 'Y (m)', 'Latitude', 'Longitude'], V, [16, 11, 10, 15, 16, 16, 16], { al: ['l', 'c', 'c', 'r', 'r', 'r', 'r'], sz: 14 }) : P('[Sem vértices marcados no GPS.]'));
    }
    if (fotos.length) {
      b.push(par(run(`ANEXO ${censo ? 'II' : 'III'} – REGISTRO FOTOGRÁFICO`), { estilo: 'Titulo1', quebra: true }));
      for (const ft of [...fotos].sort((a, c) => String(a.hora).localeCompare(String(c.hora)))) {
        const pc = parcelas.find(p => p.id === ft.parcelaId), a = pc && ft.arvoreId ? pc.arvores.find(x => x.id === ft.arvoreId) : null;
        const quem = a ? (censo ? `Árvore nº ${a.num} — ${a.nome}` : `${a.nome || 'Árvore'}, parcela ${pc.numero}`) : pc && !pc.censo ? `Parcela ${pc.numero}` : 'Foto';
        const u = Number.isFinite(ft.lat) && z ? Geo.paraUTM(ft.lat, ft.lon, z) : null;
        try { b.push(await imagem(ft.data, 'jpeg', 12, 11)); } catch (e) { continue; }
        b.push(legenda(`Figura ${++fig} – ${ft.legenda ? ft.legenda + ' — ' : ''}${quem}. ${ft.hora ? ft.hora.slice(0, 16).replace('T', ' ') : ''}${u ? ` · X ${br(u.E, 0)}; Y ${br(u.N, 0)}` : ''}`));
      }
    }
    b.push(par(run(`ANEXO ${censo ? (fotos.length ? 'III' : 'II') : fotos.length ? 'IV' : 'III'} – ANOTAÇÃO DE RESPONSABILIDADE TÉCNICA`), { estilo: 'Titulo1', quebra: true }));
    b.push(P('[Anexar a ART.]'));

    return D.pacote(b, { titulo: 'PIA — Estudos de Flora — ' + proj.nome, cab: `PIA — ${rel.propriedade || proj.nome}`, autor: rel.responsavel });

    // ----- partes reaproveitadas -----
    async function distribuicao(cl) {
      if (!cl?.length) { b.push(P('[Sem dados.]')); return; }
      try { b.push(await imagem(await D.barrasPNG(cl.map(c => `${c.min}–${c.max}`), cl.map(c => c.n), 'Classe de DAP (cm)', 'Número de indivíduos'), 'png', 15, 9)); b.push(legenda(`Figura ${++fig} – Distribuição diamétrica dos indivíduos.`)); }
      catch (e) { /* sem canvas: só a tabela */ }
      b.push(T('Distribuição diamétrica'));
      b.push(tabela(['Classe de DAP (cm)', 'Nº de indivíduos', '% do número', '% do volume'], cl.map(c => [`${c.min} a ${c.max}`, String(c.n), br(c.pn, 1), br(c.pv, 1)]), [34, 22, 22, 22], { al: ['c', 'r', 'r', 'r'] }));
    }
    function volumetria(tot, lim) {
      const itens = [`Fator de conversão de m³ para st empregado: ${br(fatorSt, 2)} st/m³ [justificar se for diferente do previsto na Resolução Conjunta SEMAD/IEF nº 3.102/2021]`,
        Number.isFinite(fatorMDC) ? `Fator de conversão de m³ para MDC empregado: ${br(fatorMDC, 3)}` : 'Fator de conversão de m³ para MDC: [se for o caso]',
        `Estimativa do volume total${lim ? ' da população' : ''}: ${br(tot, 2)} m³; ${br(tot * fatorSt, 2)} st${Number.isFinite(fatorMDC) ? `; ${br(tot * fatorMDC, 2)} MDC` : ''}`];
      if (lim) itens.push(`Intervalo de confiança para a população: limite inferior ${br(lim[0], 2)} m³ (${br(lim[0] * fatorSt, 2)} st); limite superior ${br(lim[1], 2)} m³ (${br(lim[1] * fatorSt, 2)} st)`);
      itens.push(Number.isFinite(tocos) ? `Volumetria de tocos e raízes: ${br(tocos, 2)} m³` : 'Volumetria de tocos e raízes (m³): [se for o caso]');
      itens.push(`Volumetria total (parte aérea + tocos e raízes): ${br(tot + (Number.isFinite(tocos) ? tocos : 0), 2)} m³${Number.isFinite(tocos) ? '' : ' [somar tocos e raízes, se houver]'}`);
      lista(itens);
    }
  }

  root.PIA = { gerar };
})(window);
