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

  window.ClassroomCheckinQr = Object.freeze({ image });
})();
