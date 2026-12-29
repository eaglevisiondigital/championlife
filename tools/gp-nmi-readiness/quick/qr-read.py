"""Decode real pixels. No generator, application code, transport or payment APIs."""
import ctypes as c
from ctypes.util import find_library
import json
from pathlib import Path
import sys

from PIL import Image
import zxingcpp

# libzbar's C API, independent from ZXing-C++. Only pure grayscale QR input.
zbar = c.CDLL(find_library('zbar') or 'libzbar.so.0')
ptr, uint = c.c_void_p, c.c_uint

def bind(name, ret, *args):
    func = getattr(zbar, 'zbar_' + name)
    func.restype, func.argtypes = ret, args
    return func

new_scanner = bind('image_scanner_create', ptr)
free_scanner = bind('image_scanner_destroy', None, ptr)
new_image = bind('image_create', ptr)
free_image = bind('image_destroy', None, ptr)
set_size = bind('image_set_size', None, ptr, uint, uint)
set_format = bind('image_set_format', None, ptr, c.c_ulong)
set_data = bind('image_set_data', None, ptr, c.c_char_p, c.c_ulong, ptr)
scan_image = bind('scan_image', c.c_int, ptr, ptr)
first = bind('image_first_symbol', ptr, ptr)
next_symbol = bind('symbol_next', ptr, ptr)
sym_type = bind('symbol_get_type', c.c_int, ptr)
sym_data = bind('symbol_get_data', c.c_char_p, ptr)

def read_zbar(im):
    scanner, image = new_scanner(), new_image()
    pixels = im.tobytes()
    try:
        set_size(image, *im.size)
        set_format(image, int.from_bytes(b'Y800', 'little'))
        set_data(image, pixels, len(pixels), None)
        if scan_image(scanner, image) < 0:
            raise ValueError('ZBar scan failed')
        decoded = []
        sym = first(image)
        while sym:
            if sym_type(sym) == 64:  # ZBAR_QRCODE
                decoded.append(sym_data(sym).decode('utf-8'))
            sym = next_symbol(sym)
        return decoded
    finally:
        free_image(image)
        free_scanner(scanner)

for name in sys.argv[1:]:
    with Image.open(Path(name)) as image:
        im = image.convert('L')
        print(json.dumps(dict(file=Path(name).name, size=im.size,
                              zxing=[r.text for r in zxingcpp.read_barcodes(im, formats=zxingcpp.BarcodeFormat.QRCode)],
                              zbar=read_zbar(im))))
