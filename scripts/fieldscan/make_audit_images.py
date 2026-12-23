"""Extra procedural inputs for the Field Scan UI audit (developer tool).

Writes to --out (outside the repository): copies of nothing private, only
seeded procedural textures (no photographs), each as PNG, JPEG and a JPEG
stored sideways with EXIF Orientation 6, plus the Pillow reference model input
(EXIF transpose, RGB, PIL bilinear 160x160, planar CHW uint8) for each.

Procedural textures say nothing about whether the model recognises real
corrosion; they only let the audit compare browser and native numbers and
check that the interface shows the decision the locked 0.98 policy implies.

Run: python3 -I scripts/fieldscan/make_audit_images.py OUT_DIR
"""
import io, json, os, sys
import numpy as np
from PIL import Image, ImageFilter, ImageOps

OUT = os.path.abspath(sys.argv[1])
os.makedirs(OUT, exist_ok=True)
SIZE = 160

def reference(img):
    img = ImageOps.exif_transpose(img).convert('RGB')
    small = img.resize((SIZE, SIZE), Image.BILINEAR)
    return np.ascontiguousarray(np.asarray(small, dtype=np.uint8).transpose(2, 0, 1)).tobytes()

def texture(seed, w=640, h=480, rust=0.6):
    rng = np.random.default_rng(seed)
    steel = np.full((h, w, 3), (120, 122, 126), np.float32) + rng.normal(0, 8, (h, w, 1))
    mask = Image.fromarray((rng.random((h // 16, w // 16)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
    mask = np.asarray(mask.filter(ImageFilter.GaussianBlur(6)), np.float32) / 255
    m = np.clip((mask - (1 - rust)) * 6, 0, 1)[..., None]
    rustc = np.stack([150 + rng.normal(0, 25, (h, w)), 70 + rng.normal(0, 18, (h, w)), 25 + rng.normal(0, 10, (h, w))], -1)
    img = steel * (1 - m) + rustc * m
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), 'RGB')

out = []
def emit(name, data):
    with open(os.path.join(OUT, name), 'wb') as f: f.write(data)
    with open(os.path.join(OUT, name + '.ref.bin'), 'wb') as f: f.write(reference(Image.open(io.BytesIO(data))))
    out.append(name)

for seed, rust in [(11, 0.85), (12, 0.6), (13, 0.3)]:
    img = texture(seed, rust=rust)
    b = io.BytesIO(); img.save(b, 'PNG'); emit(f'texture-{seed}.png', b.getvalue())
    b = io.BytesIO(); img.save(b, 'JPEG', quality=90); emit(f'texture-{seed}.jpg', b.getvalue())
    exif = Image.Exif(); exif[0x0112] = 6
    b = io.BytesIO(); img.transpose(Image.ROTATE_90).save(b, 'JPEG', quality=90, exif=exif.tobytes()); emit(f'texture-{seed}-exif6.jpg', b.getvalue())

print(json.dumps(out))
