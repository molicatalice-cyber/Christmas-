"""明信片 4x6 吋：原圖 4:5 往上延伸粉紅底成 2:3，並把 Merry Xmas 的字往上移。"""
import sys
from PIL import Image
import numpy as np, cv2
SHIFT = int(sys.argv[2]) if len(sys.argv) > 2 else 180
a = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32); H, W, _ = a.shape
rng = np.random.default_rng(1)
pad = round(W * 1.5) - H
def bg(shape):                                   # 用原圖最上面乾淨的背景逐像素取樣
    return a[rng.integers(0, 30, size=shape), rng.integers(0, W, size=shape)]
# 找出字（深紅色、位置在帽子上方的連通區塊）
red = ((a[..., 0] > 140) & (a[..., 1] < 95) & (a[..., 2] < 95)).astype('uint8')
n, lab, st, _ = cv2.connectedComponentsWithStats(red, connectivity=8)
text = np.zeros((H, W), 'uint8')
for i in range(1, n):
    x, y, w, h, ar = st[i]
    if ar > 300 and y + h < 245: text[lab == i] = 1          # 九個字母；帽子邊緣的小碎塊不算
E = lambda d: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (d, d))
m = cv2.dilate(text, E(41))                                          # 連同陰影一起帶走
# 保護帽子、毛球、雪花等其他圖案：明顯不是背景、又不屬於字的區塊
base = np.median(a[:8].reshape(-1, 3), axis=0)
other = ((np.abs(a - base).sum(2) > 95) & (cv2.dilate(text, E(7)) == 0)).astype('uint8')
n2, lab2, st2, _ = cv2.connectedComponentsWithStats(other, connectivity=8)
keep = np.isin(lab2, [i for i in range(1, n2) if st2[i][4] > 400 and st2[i][1] + st2[i][3] > 262])  # 字的陰影都在 262 列以上，不算.astype('uint8')
m[cv2.dilate(keep, E(7)) > 0] = 0
m[cv2.dilate(text, E(17)) > 0] = 1                                   # 緊貼字的陰影一定帶走
alpha = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 2.5)[..., None]
canvas = np.vstack([bg((pad, W)), a])
m_full = np.vstack([np.zeros((pad, W, 1), np.float32), alpha])
layer = canvas.copy()
canvas = canvas * (1 - m_full) + bg(canvas.shape[:2]) * m_full       # 原位置補成背景
up = np.roll(layer, -SHIFT, axis=0); up_m = np.roll(m_full, -SHIFT, axis=0)
canvas = canvas * (1 - up_m) + up * up_m                             # 字貼到上面
out = Image.fromarray(np.clip(canvas, 0, 255).astype('uint8')).resize((1200, 1800), Image.LANCZOS)
out.save('print/cover/postcard_4x6.jpg', quality=96, dpi=(300, 300))
S = '/tmp/claude-0/-home-user-Christmas-/69fc4b52-9197-5d60-9cb7-56f52d456d4b/scratchpad/'
out.resize((400, 600)).save(S + 'pc.png'); out.crop((0, 0, 1200, 700)).save(S + 'top.png')
