/* Kadıköy manzarası ve hava simgeleri. Çizimler bu uygulama için yapıldı; metin ya da dış veri içermez.
   Karşıda tarihi yarımada, sağda Haydarpaşa Garı, önde vapur ve martılar. */
(function (g) {
  'use strict';
  /* Her açılışta aynı yerde duran, rastgele görünen noktalar. */
  const nokta = (i, a, b) => { const x = Math.sin((i + 1) * a + b) * 43758.5453; return x - Math.floor(x); };
  const bulut = (x, y, o, sinif) => `<g transform="translate(${x} ${y}) scale(${o})"><g class="${sinif}"><path class="bulut" d="M14 34a14 14 0 0 1 2-27.8A21 21 0 0 1 55 4a16 16 0 0 1 21 12 10 10 0 0 1-2 20H14z"/></g></g>`;
  const marti = (x, y, o, gecikme) => `<g transform="translate(${x} ${y}) scale(${o})"><path class="marti" style="animation-delay:${gecikme}s" d="M0 6Q6-1 12 6Q18-1 24 6Q18 3 12 9Q6 3 0 6Z"/></g>`;

  function gok(tur, evre) {
    const gece = evre === 'gece';
    const gorunur = tur === 'acik' || tur === 'parcali';
    let s = '';
    if (gece) {
      if (gorunur || tur === 'bulutlu') for (let i = 0; i < 22; i++) s += `<circle class="yildiz" style="animation-delay:${(i % 7) * .6}s" cx="${Math.round(nokta(i, 389, 31) * 360)}" cy="${Math.round(8 + nokta(i, 211, 57) * 150)}" r="${i % 3 ? 1 : 1.6}"/>`;
      s += '<g class="ay"><circle class="hale" cx="306" cy="104" r="30"/><path d="M312 84a22 22 0 1 0 14 35a18 18 0 0 1-14-35z"/></g>';
    } else if (gorunur || evre !== 'gunduz') {
      const y = evre === 'gunduz' ? 104 : 196;
      s += `<g class="gunes"><circle class="hale" cx="298" cy="${y}" r="42"/><circle cx="298" cy="${y}" r="24"/></g>`;
    }
    return s;
  }

  function sehir(gece) {
    const pencere = (x, y, i) => `<path class="cam${gece && i % 4 !== 1 ? ' yanik' : ''}" d="M${x} ${y + 9}v-6a3 3 0 0 1 6 0v6z"/>`;
    let camlar = '', i = 0;
    for (const y of [214, 228]) for (let x = 262; x <= 316; x += 9) camlar += pencere(x, y, i++);
    for (const x of [243, 335]) for (const y of [206, 220, 232]) camlar += pencere(x, y, i++);
    const minare = (x, y) => `<path d="M${x} 244V${y}l2-9 2 9v${244 - y}z"/>`;
    return `<g class="uzak"><path d="M-400 244v-8H0v-8h14v-4q12-14 24 0v4h14q22-34 44 0h10v-6q9-11 18 0v6h14v-16h14v16h8q10-12 22 0h14v16z"/>${minare(46, 196)}${minare(100, 194)}${minare(112, 206)}
      <path d="M176 244v-40h-2v-4h2l8-16 8 16h2v4h-2v40z"/></g>
    <g class="gar">
      <path class="govde" d="M252 244v-46h74v46z"/><path class="cati" d="M250 199l8-13h62l8 13zM276 186l13-17 13 17z"/>
      <circle class="saat-yuzu" cx="289" cy="186" r="4"/>
      <path class="govde" d="M236 244v-52h20v52zM322 244v-52h20v52z"/>
      <path class="cati" d="M234 193q1-16 12-22q11 6 12 22zM320 193q1-16 12-22q11 6 12 22z"/>
      <path class="alem" d="M246 172v-10M332 172v-10"/>${camlar}
      <path class="rihtim" d="M222 244h150v6H222z"/>
    </g>`;
  }

  function vapur(gece) {
    let cam = '';
    for (let x = 18; x <= 68; x += 10) cam += `<rect class="cam${gece ? ' yanik' : ''}" x="${x}" y="9" width="6" height="5" rx="1"/>`;
    for (let x = 28; x <= 54; x += 9) cam += `<rect class="cam${gece ? ' yanik' : ''}" x="${x}" y="2" width="5" height="4" rx="1"/>`;
    return `<g class="vapur-yol"><g class="vapur"><g transform="translate(0 252) scale(1.15)">
      <circle class="duman d1" cx="47" cy="-14" r="4"/><circle class="duman d2" cx="47" cy="-14" r="4"/><circle class="duman d3" cx="47" cy="-14" r="4"/>
      <path class="baca" d="M41-10h12v11H41z"/><path class="serit" d="M41-8h12v4H41z"/>
      <path class="beyaz" d="M24 0h44v8H24zM13 7h68v10H13z"/>
      <path class="beyaz" d="M0 16h94l-9 12H9z"/><path class="serit" d="M3 20h88l-3 4H6z"/>${cam}</g></g></g>`;
  }

  function yagis(tur) {
    let s = '';
    if (tur === 'yagmur' || tur === 'firtina') for (let i = 0; i < 60; i++) {
      const x = Math.round(nokta(i, 421, 13) * 480 - 60), y = Math.round(nokta(i, 263, 71) * 320 - 40);
      s += `<path class="damla" style="animation-delay:-${(nokta(i, 97, 3) * 1.1).toFixed(2)}s" d="M${x} ${y}l-4 13"/>`;
    }
    if (tur === 'kar') for (let i = 0; i < 55; i++) {
      const x = Math.round(nokta(i, 421, 13) * 420 - 30), y = Math.round(nokta(i, 263, 71) * 320 - 40);
      s += `<circle class="tane" style="animation-delay:-${(nokta(i, 97, 3) * 7).toFixed(2)}s" cx="${x}" cy="${y}" r="${i % 3 ? 1.8 : 2.8}"/>`;
    }
    if (tur === 'firtina') s += '<path class="simsek" d="M190 120l-16 30h12l-10 28 30-38h-13l11-20z"/>';
    if (tur === 'sis') s += [170, 205, 232].map((y, i) => `<rect class="sis-bandi s${i}" x="-120" y="${y}" width="600" height="15" rx="8"/>`).join('');
    return s;
  }

  function manzara(tur, evre) {
    const gece = evre === 'gece' || evre === 'aksam';
    const kapali = !['acik', 'parcali'].includes(tur);
    const bulutlar = tur === 'acik' ? bulut(30, 128, .55, 'suzul yavas')
      : bulut(8, 132, .8, 'suzul yavas') + bulut(196, 112, .6, 'suzul') + (kapali ? bulut(232, 12, 1.15, 'suzul') + bulut(250, 76, 1.1, 'suzul yavas') + bulut(106, 150, 1, 'suzul') + bulut(-70, 96, 1, 'suzul') : '');
    let dalga = '';
    for (const [y, sinif] of [[256, 'a'], [276, 'b'], [296, 'c']]) dalga += `<path class="dalga ${sinif}" d="M-440 ${y}${'q10-5 20 0t20 0'.repeat(31)}"/>`;
    return `<svg viewBox="0 0 360 320" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">
      ${gok(tur, evre)}${bulutlar}${sehir(gece)}
      <path class="deniz" d="M-400 244H760V340H-400z"/>${dalga}${vapur(gece)}
      ${marti(180, 170, .9, 0)}${marti(210, 188, .65, -1.2)}${marti(168, 140, .55, -2.1)}
      ${yagis(tur)}</svg>`;
  }

  const GUNES_SIMGE = '<circle class="s-gunes" cx="16" cy="16" r="7"/><path class="s-isin" d="M16 2v4M16 26v4M2 16h4M26 16h4M6 6l3 3M23 23l3 3M6 26l3-3M23 9l3-3"/>';
  const BULUT_SIMGE = (y) => `<path class="s-bulut" d="M8 ${y + 14}a6 6 0 0 1 1-12 8.5 8.5 0 0 1 16 1 5.6 5.6 0 0 1-1 11z"/>`;
  function simge(tur) {
    const ic = {
      acik: GUNES_SIMGE,
      parcali: `<g transform="translate(6 -3) scale(.75)">${GUNES_SIMGE}</g>${BULUT_SIMGE(12)}`,
      bulutlu: BULUT_SIMGE(8),
      yagmur: BULUT_SIMGE(4) + '<path class="s-damla" d="M11 23l-2 5M17 23l-2 5M23 23l-2 5"/>',
      firtina: BULUT_SIMGE(4) + '<path class="s-gunes" d="M17 18l-5 8h4l-2 6 8-10h-4l3-4z"/>',
      kar: BULUT_SIMGE(4) + '<g class="s-kar"><circle cx="10" cy="25" r="1.8"/><circle cx="17" cy="28" r="1.8"/><circle cx="23" cy="24" r="1.8"/></g>',
      sis: BULUT_SIMGE(2) + '<path class="s-isin" d="M5 22h22M8 27h17"/>'
    }[tur] || BULUT_SIMGE(8);
    return `<svg class="hava-simge" viewBox="0 0 32 32" aria-hidden="true" focusable="false">${ic}</svg>`;
  }

  g.BAN_MANZARA = { manzara, simge };
})(globalThis);
