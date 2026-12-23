"""Field Scan preprocessing fixtures (Phase 1 scaffolding).

Makes small *procedural* test images (gradients, shapes and seeded noise; no
photographs) and the reference model input for each, computed the way the v1
contract describes it: EXIF transpose, RGB, PIL bilinear resize to 160x160,
planar CHW. The reference is stored as uint8 (the model input is these values
divided by 255), gzipped.

Also writes the seeded synthetic-array references used by the Vitest resampler
test (src/fieldscan/preprocess.test.ts).

Run:  python3 -I scripts/fieldscan/make_fixtures.py
Needs Pillow and NumPy. Output: e2e/fixtures/fieldscan/ and
src/fieldscan/preprocess.fixtures.json.
"""
import gzip, hashlib, io, json, os
import numpy as np
from PIL import Image, ImageDraw, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'e2e', 'fixtures', 'fieldscan')
os.makedirs(OUT, exist_ok=True)
SIZE = 160

def lcg_bytes(n, seed):
    # Same generator as src/fieldscan/preprocess.test.ts
    out = bytearray(n)
    s = seed & 0xFFFFFFFF
    for i in range(n):
        s = (s * 1664525 + 1013904223) & 0xFFFFFFFF
        out[i] = (s >> 24) & 0xFF
    return bytes(out)

def reference(img):
    img = ImageOps.exif_transpose(img).convert('RGB')
    small = img.resize((SIZE, SIZE), Image.BILINEAR)
    arr = np.asarray(small, dtype=np.uint8)            # H, W, C
    return np.ascontiguousarray(arr.transpose(2, 0, 1)).tobytes()  # C, H, W

def scene(w, h, seed):
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:h, 0:w]
    base = np.stack([
        (x * 255 // max(w - 1, 1)),
        (y * 255 // max(h - 1, 1)),
        ((x + y) * 255 // max(w + h - 2, 1)),
    ], axis=-1).astype(np.int32)
    base += rng.integers(-6, 7, size=base.shape)
    img = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8), 'RGB')
    d = ImageDraw.Draw(img)
    # An asymmetric mark so a wrong rotation is obvious.
    d.rectangle([w // 10, h // 10, w // 3, h // 4], fill=(200, 40, 30))
    d.ellipse([w // 2, h // 2, w - w // 8, h - h // 6], fill=(20, 90, 160))
    d.line([0, h - 1, w // 2, 0], fill=(250, 250, 240), width=5)
    return img

fixtures = []

def emit(name, data, img_for_ref, note):
    with open(os.path.join(OUT, name), 'wb') as f:
        f.write(data)
    ref = reference(img_for_ref)
    with open(os.path.join(OUT, name + '.ref.bin.gz'), 'wb') as f:
        f.write(gzip.compress(ref, mtime=0))
    fixtures.append({'file': name, 'bytes': len(data), 'refSha256': hashlib.sha256(ref).hexdigest(), 'note': note})

base = scene(480, 360, 7)

buf = io.BytesIO(); base.save(buf, 'PNG', optimize=True)
png = buf.getvalue()
emit('scene-480x360.png', png, Image.open(io.BytesIO(png)), 'lossless; browser result must match PIL exactly')

buf = io.BytesIO(); base.save(buf, 'JPEG', quality=90, subsampling=2)
jpg = buf.getvalue()
emit('scene-480x360.jpg', jpg, Image.open(io.BytesIO(jpg)), 'JPEG 4:2:0; decoders may differ slightly')

# Same pixels stored sideways with EXIF Orientation=6 ("rotate 90 CW to view").
stored = base.transpose(Image.ROTATE_90)  # 480 x 640 stored
exif = Image.Exif(); exif[0x0112] = 6
buf = io.BytesIO(); stored.save(buf, 'JPEG', quality=90, subsampling=2, exif=exif.tobytes())
rot = buf.getvalue()
emit('scene-exif6.jpg', rot, Image.open(io.BytesIO(rot)), 'EXIF Orientation 6; must be turned upright before resizing')

with open(os.path.join(OUT, 'manifest.json'), 'w') as f:
    json.dump({'generator': 'scripts/fieldscan/make_fixtures.py', 'pillow': Image.__version__, 'size': SIZE, 'fixtures': fixtures}, f, indent=2)

# Synthetic arrays for the pure resampler unit test (exact match expected).
cases = []
for (w, h, seed) in [(37, 23, 1), (401, 257, 2), (160, 160, 3), (1000, 90, 4), (161, 640, 5)]:
    raw = lcg_bytes(w * h * 3, seed)
    img = Image.frombytes('RGB', (w, h), raw)
    small = img.resize((SIZE, SIZE), Image.BILINEAR) if (w, h) != (SIZE, SIZE) else img.copy()
    chw = np.ascontiguousarray(np.asarray(small, dtype=np.uint8).transpose(2, 0, 1)).tobytes()
    cases.append({'width': w, 'height': h, 'seed': seed, 'sha256': hashlib.sha256(chw).hexdigest(),
                  'first8': list(chw[:8]), 'last8': list(chw[-8:])})
with open(os.path.join(ROOT, 'src', 'fieldscan', 'preprocess.fixtures.json'), 'w') as f:
    json.dump({'generator': 'scripts/fieldscan/make_fixtures.py', 'pillow': Image.__version__, 'resample': 'PIL.Image.BILINEAR', 'cases': cases}, f, indent=2)
print(json.dumps(fixtures, indent=2))
