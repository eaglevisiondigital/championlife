(() => {
  'use strict';

  function image(token) {
    if (typeof window.qrcode !== 'function' || typeof token !== 'string' ||
        !/^[A-Za-z0-9:_-]{6,100}$/.test(token)) return null;
    const qr = window.qrcode(0, 'M');
    qr.addData(token, 'Byte');
    qr.make();
    const result = document.createElement('img');
    result.width = (qr.getModuleCount() + 8) * 4;
    result.height = result.width;
    result.src = qr.createDataURL(4);
    result.alt = 'Check-in security QR code';
    return result;
  }

  // Code 128, set B. Entries are alternating bar and space widths in modules.
  // The check symbol can be any value from 0 to 102, even for an eight-digit code.
  const widths = [
    '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
    '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
    '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
    '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
    '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
    '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
    '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
    '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
    '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
    '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
    '114131','311141','411131','211412','211214','211232','2331112'
  ];
  function barcode(code) {
    if (typeof code !== 'string' || !/^[0-9A-F]{8}$/.test(code)) return null;
    const data = [...code].map(character => character.charCodeAt(0) - 32);
    const check = data.reduce((sum, symbol, i) => sum + (i + 1) * symbol, 104) % 103;
    const namespace = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(namespace, 'svg');
    const bars = document.createElementNS(namespace, 'path');
    let x = 10; // Preserve a ten-module quiet zone on each side.
    let path = '';
    for (const symbol of [104, ...data, check, 106]) {
      [...widths[symbol]].forEach((width, i) => {
        if (i % 2 === 0) path += `M${x} 0h${width}v32h-${width}z`;
        x += Number(width);
      });
    }
    svg.setAttribute('viewBox', `0 0 ${x + 10} 32`);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Check-In Security Barcode');
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.style.cssText = 'display:block;width:100%;max-width:100%;background:white';
    bars.setAttribute('d', path);
    bars.setAttribute('fill', '#000');
    svg.append(bars);
    return svg;
  }

  window.ClassroomCheckinQr = Object.freeze({ image, barcode });
})();
