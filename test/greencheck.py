# regresna kontrola na screenshote: pozadie mimo chatu (prompt, terminal/sidebar, stavovy riadok) musi byt #020a03,
# chat s dazdom cierny #000000. Pouzitie: python3 greencheck.py shot.png [...]
import sys
from collections import Counter
from PIL import Image
G, B = (2, 10, 3), (0, 0, 0)
def dom(im, box):
    c = Counter(im.crop(box).get_flattened_data() if hasattr(im, "get_flattened_data") else im.crop(box).getdata())
    return c.most_common(1)[0][0]
fail = 0
for f in sys.argv[1:]:
    im = Image.open(f).convert("RGB"); W, H = im.size
    # stlpce: najdi dominantnu farbu v kazdom pase sirky 2 % v strede vysky a v pase promptu
    mid = [dom(im, (int(x * W / 50), int(H * .3), int((x + 1) * W / 50), int(H * .6))) for x in range(1, 49)]
    prm = dom(im, (int(W * .05), int(H * .86), int(W * .3), int(H * .9)))
    greens = sum(1 for c in mid if c == G); blacks = sum(1 for c in mid if c == B)
    ok = prm == G and greens >= 8 and blacks >= 8
    if not ok: fail += 1
    print(f"{'OK  ' if ok else 'FAIL'} {f}: prompt={prm} stlpce zelene={greens} cierne(chat)={blacks}")
print("GREEN CHECK " + ("FAILED" if fail else "PASSED"))
sys.exit(1 if fail else 0)
