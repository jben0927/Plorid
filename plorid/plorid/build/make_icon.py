from PIL import Image, ImageDraw
import math

SIZE = 512
BG = (255, 255, 255, 0)
P_COLOR = (30, 136, 92)       # 딥 그린 (줄기/P 느낌)
PETAL_COLOR = (255, 255, 255)
PETAL_OUTLINE = (225, 225, 225)
CENTER_COLOR = (255, 196, 40)  # 데이지 중심 노란색

def draw_daisy(draw, cx, cy, r_petal, n_petals=8):
    for i in range(n_petals):
        angle = (2 * math.pi / n_petals) * i
        px = cx + math.cos(angle) * r_petal * 0.62
        py = cy + math.sin(angle) * r_petal * 0.62
        bbox = [px - r_petal * 0.42, py - r_petal * 0.62, px + r_petal * 0.42, py + r_petal * 0.62]
        petal = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
        pd = ImageDraw.Draw(petal)
        pd.ellipse(bbox, fill=PETAL_COLOR, outline=PETAL_OUTLINE, width=3)
        petal = petal.rotate(math.degrees(angle) + 90, center=(cx, cy))
        draw.bitmap((0, 0), petal.convert("L"), fill=None) if False else None
        # composite properly
        base.alpha_composite(petal)
    draw.ellipse([cx - r_petal * 0.34, cy - r_petal * 0.34, cx + r_petal * 0.34, cy + r_petal * 0.34],
                 fill=CENTER_COLOR, outline=(210, 150, 10), width=2)

base = Image.new("RGBA", (SIZE, SIZE), BG)
draw = ImageDraw.Draw(base)

# --- 대문자 P (두꺼운 산세리프 스타일, 직접 그리기) ---
stem_x = SIZE * 0.30
stem_top = SIZE * 0.30
stem_bottom = SIZE * 0.86
stem_w = SIZE * 0.13

draw.rounded_rectangle(
    [stem_x, stem_top, stem_x + stem_w, stem_bottom],
    radius=stem_w * 0.35, fill=P_COLOR
)

# P의 둥근 루프 부분
loop_cx = stem_x + stem_w * 0.55
loop_cy = stem_top + SIZE * 0.16
loop_outer_r = SIZE * 0.205
loop_inner_r = SIZE * 0.10

loop_img = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
loop_draw = ImageDraw.Draw(loop_img)
loop_draw.pieslice(
    [loop_cx - loop_outer_r, loop_cy - loop_outer_r, loop_cx + loop_outer_r, loop_cy + loop_outer_r],
    start=-100, end=100, fill=P_COLOR
)
loop_draw.ellipse(
    [loop_cx - loop_inner_r, loop_cy - loop_inner_r, loop_cx + loop_inner_r, loop_cy + loop_inner_r],
    fill=(0, 0, 0, 0)
)
base.alpha_composite(loop_img)
# 다시 구멍 뚫기 (destination-out 유사 처리)
mask_hole = Image.new("L", (SIZE, SIZE), 0)
mh_draw = ImageDraw.Draw(mask_hole)
mh_draw.ellipse(
    [loop_cx - loop_inner_r, loop_cy - loop_inner_r, loop_cx + loop_inner_r, loop_cy + loop_inner_r],
    fill=255
)
transparent = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
base = Image.composite(transparent, base, mask_hole)
draw = ImageDraw.Draw(base)

# --- 데이지 꽃 (P의 줄기 꼭대기 위) ---
flower_cx = stem_x + stem_w / 2
flower_cy = stem_top - SIZE * 0.045
draw_daisy(draw, flower_cx, flower_cy, SIZE * 0.10, n_petals=8)

base.save("/home/claude/plorid/build/icon.png")

sizes = [16, 24, 32, 48, 64, 128, 256]
base.save("/home/claude/plorid/build/icon.ico", sizes=[(s, s) for s in sizes])
print("saved")
