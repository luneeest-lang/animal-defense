# 블렌더로 움직임 곡선을 만든다 (docs/superpowers/specs §67). 그림은 그대로, 움직임 타이밍만 블렌더 곡선 편집으로.
# 빈 물체(rig) 하나에 키프레임을 넣고(베지어·튕김 BACK 가속), 1/60초마다 값을 읽어 js/data/motionCurves.js로 쓴다.
# 축: location x = 앞쪽 이동(칸 비율), location z = 위로 뜸(그림 크기 비율), scale x·z = 가로·세로 배율,
#     rotation y = 앞으로 숙임(도, 양수가 바라보는 쪽으로 숙임)
# 사용: pip install bpy (블렌더 5.x 파이썬 모듈) 후  python tools/art/blender/motion_curves.py
import json
import math
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'js/data/motionCurves.js'
FPS = 60

# 동작마다 (프레임, 값들, 들어오는 가속) 목록. 값: dx, dy, sx, sy, rot(도)
# 가속: 'BEZIER'(부드럽게), 'BACK'(살짝 지나쳤다 돌아옴), 'EXPO'(확 튀어나감)
REST = dict(dx=0, dy=0, sx=1, sy=1, rot=0)
MOTIONS = {
    # 동물 공격 약 0.25초: 뒤로 웅크림 → 앞으로 쭉 튀어나감 → 살짝 지나쳤다 제자리
    'attack': [
        (0, REST, 'BEZIER'),
        (4, dict(dx=-0.04, dy=0, sx=1.1, sy=0.88, rot=-7), 'BEZIER'),
        (8, dict(dx=0.13, dy=0, sx=1.12, sy=0.93, rot=9), 'EXPO'),
        (12, dict(dx=0.02, dy=0, sx=0.96, sy=1.05, rot=-2), 'BEZIER'),
        (15, REST, 'BACK'),
    ],
    # 신수 공격 약 0.35초: 낮게 웅크림 → 뛰어올라 덮침 → 착지하며 납작 → 튕기며 제자리
    'mythicAttack': [
        (0, REST, 'BEZIER'),
        (6, dict(dx=-0.05, dy=0, sx=1.14, sy=0.84, rot=-6), 'BEZIER'),
        (11, dict(dx=0.12, dy=0.2, sx=0.9, sy=1.12, rot=10), 'EXPO'),
        (15, dict(dx=0.16, dy=0, sx=1.16, sy=0.85, rot=2), 'BEZIER'),
        (21, REST, 'BACK'),
    ],
    # 요괴 걷기 한 걸음 둘(그림 두 장과 박자를 맞춘다): 걸음마다 통통 뜨고 좌우로 기우뚱
    'walk': [
        (0, dict(dx=0, dy=0, sx=1.05, sy=0.95, rot=-4), 'BEZIER'),
        (6, dict(dx=0, dy=0.07, sx=0.97, sy=1.04, rot=0), 'BEZIER'),
        (12, dict(dx=0, dy=0, sx=1.05, sy=0.95, rot=4), 'BEZIER'),
        (18, dict(dx=0, dy=0.07, sx=0.97, sy=1.04, rot=0), 'BEZIER'),
        (24, dict(dx=0, dy=0, sx=1.05, sy=0.95, rot=-4), 'BEZIER'),
    ],
}
CHANNELS = [('dx', 'location', 0), ('dy', 'location', 2), ('sx', 'scale', 0), ('sy', 'scale', 2), ('rot', 'rotation_euler', 1)]


def bake(keys):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS
    rig = bpy.data.objects.new('rig', None)
    scene.collection.objects.link(rig)
    for frame, v, _ in keys:
        rig.location = (v['dx'], 0, v['dy'])
        rig.scale = (v['sx'], 1, v['sy'])
        rig.rotation_euler = (0, math.radians(v['rot']), 0)
        for path in ('location', 'scale', 'rotation_euler'):
            rig.keyframe_insert(path, frame=frame)
    ease = {frame: kind for frame, _, kind in keys}
    # 블렌더 4.4+ 층 구조 액션(layers → strips → channelbag)에서 곡선을 꺼낸다
    action = rig.animation_data.action
    bag = action.layers[0].strips[0].channelbag(action.slots[0])
    curves = {(fc.data_path, fc.array_index): fc for fc in bag.fcurves}
    for fc in curves.values():
        pts = fc.keyframe_points
        for i, kp in enumerate(pts):
            # 키프레임의 interpolation은 "이 키에서 다음 키까지" 구간을 정한다 → 다음 키의 가속을 쓴다
            nxt = ease.get(int(pts[i + 1].co.x)) if i + 1 < len(pts) else 'BEZIER'
            kp.interpolation = nxt
            if nxt in ('BACK', 'EXPO'):
                kp.easing = 'EASE_OUT'
            kp.handle_left_type = kp.handle_right_type = 'AUTO_CLAMPED'
        fc.update()
    last = keys[-1][0]
    frames = []
    for f in range(last + 1):
        row = []
        for name, path, idx in CHANNELS:
            val = curves[(path, idx)].evaluate(f)
            if name == 'rot':
                val = math.degrees(val)
            row.append(round(val, 4))
        frames.append(row)
    return {'ms': round(last * 1000 / FPS), 'frames': frames}


def main():
    data = {name: bake(keys) for name, keys in MOTIONS.items()}
    body = json.dumps(data, separators=(',', ':')).replace('],[', '],\n    [')
    OUT.write_text(
        '// 블렌더로 만든 움직임 곡선 (tools/art/blender/motion_curves.py가 만든 파일, 손으로 고치지 않는다).\n'
        '// 동작마다 ms(길이)와 frames(1/60초마다 [dx 앞쪽 이동 칸 비율, dy 위로 뜸 그림 비율, sx, sy, rot 앞으로 숙임 도]).\n'
        f'export const MOTION_CURVES = {body};\n',
        encoding='utf-8',
    )
    print(OUT, {k: (v['ms'], len(v['frames'])) for k, v in data.items()})


main()
