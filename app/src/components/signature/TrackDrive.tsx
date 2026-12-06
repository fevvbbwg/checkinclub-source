import { useScreenFocused } from './useLoopClock';
import React, { useEffect } from 'react';
import { Canvas, createPicture, Group, PaintStyle, Picture, Skia, SkCanvas, SkFont, SkPathBuilder, TileMode, Transforms3d, useFont } from '@shopify/react-native-skia';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
    SharedValue,
    useDerivedValue,
    useFrameCallback,
    useReducedMotion,
    useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import RearKart from './RearKart';

/**
 * 원근으로 그린 트랙 위를 내 차가 달린다. 매 프레임 UI 스레드에서 한 장의 그림으로 기록한다.
 * 도로는 색이 같은 조각끼리 한 패스로 묶어서 그리기 횟수를 일정하게 유지한다.
 */

export const SEG = 200;
const N = 64;
const CRUISE = 2600;
const BOOST = 7200;
const BRAKE = 1500;
/** 아래 버튼에 가리지 않도록 카트를 띄우는 높이 */
const KART_LIFT = 96;

export interface Sign { seg: number; title: string; sub: string; right: boolean; tone?: 'red' | 'dark' }

/** 같은 목표는 매번 같은 코스 — 시드 고정 난수로 굽이를 만든다 */
export function makeCurves(seed: number, total: number) {
    let s = (seed * 9301 + 49297) % 233280;
    const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    const out: number[] = [];
    const add = (n: number, v: number) => { for (let i = 0; i < n; i++) out.push(v); };
    add(24, 0);
    while (out.length < total + N + 40) {
        add(20 + Math.floor(r() * 40), Math.round((r() - 0.5) * 5.6 * 10) / 10);
        add(10 + Math.floor(r() * 30), 0);
    }
    // 결승 앞뒤는 곧게
    for (let i = total - 16; i < total + 30; i++) out[i] = 0;
    return out;
}

const C = (r: number, g: number, b: number, a = 1) => {
    'worklet';
    return Float32Array.of(r / 255, g / 255, b / 255, a);
};

function quad(b: SkPathBuilder, xa: number, wa: number, ya: number, xb: number, wb: number, yb: number) {
    'worklet';
    b.moveTo(xa - wa, ya);
    b.lineTo(xa + wa, ya);
    b.lineTo(xb + wb, yb);
    b.lineTo(xb - wb, yb);
    b.close();
}

function drawSign(c: SkCanvas, font: SkFont | null, sub: SkFont | null, x: number, y: number, sc: number, alpha: number, title: string, line: string, red: boolean) {
    'worklet';
    const bw = 150 * sc;
    const bh = 78 * sc;
    const p = Skia.Paint();
    p.setAntiAlias(true);
    p.setColor(C(58, 50, 72, alpha));
    c.drawRect(Skia.XYWHRect(x - 3 * sc, y - bh * 0.9, 6 * sc, bh * 0.9), p);
    const X = x - bw / 2;
    const Y = y - bh * 1.75;
    p.setColor(C(255, 255, 255, alpha));
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(X, Y, bw, bh), 10 * sc, 10 * sc), p);
    p.setColor(red ? C(245, 38, 74, alpha) : C(58, 50, 72, alpha));
    c.drawRect(Skia.XYWHRect(X + 6 * sc, Y, bw - 12 * sc, 7 * sc), p);
    if (sc > 0.16 && font && sub) {
        font.setSize(24 * sc);
        p.setColor(C(20, 20, 26, alpha));
        const tw = font.measureText(title).width;
        c.drawText(title, x - tw / 2, Y + bh * 0.53, p, font);
        sub.setSize(14 * sc);
        p.setColor(C(90, 90, 102, alpha));
        const sw = sub.measureText(line).width;
        c.drawText(line, x - sw / 2, Y + bh * 0.82, p, sub);
    }
}

export default function TrackDrive({ width: w, height: h, curves, finish, target, signs, level, head, boost, speed, progress, replay, onArrive }: {
    width: number;
    height: number;
    curves: number[];
    /** 결승선이 놓인 조각 번호 */
    finish: number;
    /** 0~1 — 이 지점까지 달리고 멈춘다 */
    target: number;
    signs: Sign[];
    level: number;
    head: string;
    boost: SharedValue<number>;
    /** 밖에서 읽는 속도 · 진행률 */
    speed: SharedValue<number>;
    progress: SharedValue<number>;
    /** 값이 바뀌면 출발선부터 다시 달린다 */
    replay: number;
    onArrive: () => void;
}) {
    const reduced = useReducedMotion();
    const focused = useScreenFocused();
    const font = useFont(require('../../../assets/font/wanted/WantedSans-Bold.ttf'), 24);
    const subFont = useFont(require('../../../assets/font/wanted/WantedSans-SemiBold.ttf'), 14);

    const goal = target * finish * SEG;
    const pos = useSharedValue(reduced ? goal : 0);
    const px = useSharedValue(0);
    const tx = useSharedValue(0);
    const bg = useSharedValue(0);
    const t = useSharedValue(0);
    const arrived = useSharedValue(reduced ? 1 : 0);
    const total = curves.length;

    useEffect(() => {
        pos.value = reduced ? goal : 0;
        speed.value = 0;
        arrived.value = reduced ? 1 : 0;
        progress.value = goal / (finish * SEG) * (reduced ? 1 : 0);
        if (reduced) scheduleOnRN(onArrive);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [replay, goal, reduced]);

    const frame = useFrameCallback((f) => {
        const dt = Math.min(f.timeSincePreviousFrame ?? 16, 50) / 1000;
        const steering = Math.abs(tx.value - px.value) > 0.001;
        if (arrived.value === 1 && !steering) return;
        if (arrived.value === 1) {
            px.value += (tx.value - px.value) * Math.min(dt * 5, 1);
            return;
        }
        t.value += dt;
        // 남은 거리에서 멈출 수 있는 속도를 넘지 않는다
        const left = Math.max(0, goal - pos.value);
        const cap = Math.sqrt(2 * BRAKE * left);
        const want = Math.min(boost.value ? BOOST : CRUISE, cap);
        let sp = speed.value + (want - speed.value) * Math.min(dt * 2.2, 1);
        if (sp > cap) sp = cap;
        speed.value = sp;
        pos.value = Math.min(goal, pos.value + sp * dt);
        px.value += (tx.value - px.value) * Math.min(dt * 5, 1);
        bg.value += curves[Math.floor(pos.value / SEG) % total] * sp * dt * 0.0009;
        progress.value = pos.value / (finish * SEG);
        if (left < 2 || (sp < 4 && left < 40)) {
            pos.value = goal;
            speed.value = 0;
            arrived.value = 1;
            scheduleOnRN(onArrive);
        }
    }, false);

    useEffect(() => {
        frame.setActive(focused && !reduced);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [focused, reduced]);

    const from = useSharedValue(0);
    const pan = Gesture.Pan()
        .minDistance(2)
        .onBegin(() => { from.value = tx.value; })
        .onUpdate((e) => {
            tx.value = Math.max(-0.75, Math.min(0.75, from.value + e.translationX / 110));
        })
        .onFinalize(() => { tx.value *= 0.2; });

    const picture = useDerivedValue(() => createPicture((c) => {
        const p0 = pos.value;
        const base = Math.floor(p0 / SEG);
        const fr = (p0 % SEG) / SEG;
        const cv0 = curves[base % total];
        const hor = h * 0.44;
        const paint = Skia.Paint();
        paint.setAntiAlias(true);

        // 하늘 — 노을
        const sky = Skia.Shader.MakeLinearGradient({ x: 0, y: 0 }, { x: 0, y: hor }, [C(90, 63, 168), C(226, 85, 143), C(255, 180, 138)], [0, 0.55, 1], TileMode.Clamp);
        paint.setShader(sky);
        c.drawRect(Skia.XYWHRect(0, 0, w, hor + 2), paint);
        paint.setShader(null);

        // 해 — 굽이를 따라 살짝 옆으로
        const sx = w / 2 - cv0 * 14;
        paint.setColor(C(255, 240, 205, 0.35));
        c.drawCircle(sx, hor - 8, 62, paint);
        paint.setColor(C(255, 241, 207));
        c.drawCircle(sx, hor - 8, 38, paint);

        // 언덕 두 겹 — 굽잇길에서 반대로 흐른다
        const hill = (scale: number, amp: number, col: Float32Array, lift: number) => {
            const b = Skia.PathBuilder.Make();
            b.moveTo(0, hor + 2);
            for (let x = 0; x <= w + 8; x += 8) {
                const u = (x + bg.value * scale) * 0.018;
                b.lineTo(x, hor - lift - amp * (Math.sin(u) * 0.6 + Math.sin(u * 2.3) * 0.3 + 0.5));
            }
            b.lineTo(w, hor + 2);
            b.close();
            paint.setColor(col);
            c.drawPath(b.detach(), paint);
        };
        hill(30, 26, C(122, 70, 150, 0.75), 8);
        hill(60, 18, C(92, 52, 120, 0.95), 2);

        // 도로 투영
        const ys: number[] = [];
        const xs: number[] = [];
        const ws: number[] = [];
        let x = 0;
        let dx = -(cv0 * fr);
        for (let n = 0; n <= N; n++) {
            const d = n + 1 - fr;
            const s = 1 / (0.18 * d + 0.28);
            ys.push(hor + s * (h - hor) * 0.47);
            xs.push(w / 2 + s * (x * 0.3 - px.value * w * 0.55));
            ws.push(s * w * 0.34);
            x += dx;
            dx += curves[(base + n) % total];
        }

        const g1 = Skia.PathBuilder.Make();
        const g2 = Skia.PathBuilder.Make();
        const rRed = Skia.PathBuilder.Make();
        const rWhite = Skia.PathBuilder.Make();
        const rd1 = Skia.PathBuilder.Make();
        const rd2 = Skia.PathBuilder.Make();
        const lane = Skia.PathBuilder.Make();
        const chk = Skia.PathBuilder.Make();
        const signAt: number[] = [];

        for (let n = N - 1; n >= 0; n--) {
            const ya = ys[n + 1];
            const yb = ys[n];
            if (ya > h + 80) continue;
            const i = base + n;
            const st = i % 8 < 4;
            (st ? g1 : g2).addRect(Skia.XYWHRect(0, ya, w, yb - ya + 1));
            quad(st ? rRed : rWhite, xs[n + 1], ws[n + 1] * 1.1, ya, xs[n], ws[n] * 1.1, yb + 1);
            quad(st ? rd1 : rd2, xs[n + 1], ws[n + 1], ya, xs[n], ws[n], yb + 1);
            if (i % 8 < 3) quad(lane, xs[n + 1], ws[n + 1] * 0.025, ya, xs[n], ws[n] * 0.025, yb + 1);
            // 결승선 — 두 줄 바둑판
            if (i === finish) {
                for (let k = 0; k < 10; k++) {
                    for (let row = 0; row < 2; row++) {
                        if ((k + row) % 2) continue;
                        const ta = row / 2;
                        const tb = (row + 1) / 2;
                        const y0 = ya + (yb - ya) * ta;
                        const y1 = ya + (yb - ya) * tb;
                        const xc0 = xs[n + 1] + (xs[n] - xs[n + 1]) * ta;
                        const xc1 = xs[n + 1] + (xs[n] - xs[n + 1]) * tb;
                        const w0 = ws[n + 1] + (ws[n] - ws[n + 1]) * ta;
                        const w1 = ws[n + 1] + (ws[n] - ws[n + 1]) * tb;
                        const u0 = -1 + (k / 10) * 2;
                        const u1 = -1 + ((k + 1) / 10) * 2;
                        chk.moveTo(xc0 + u0 * w0, y0);
                        chk.lineTo(xc0 + u1 * w0, y0);
                        chk.lineTo(xc1 + u1 * w1, y1);
                        chk.lineTo(xc1 + u0 * w1, y1);
                        chk.close();
                    }
                }
            }
            if (n > 0) for (let k = 0; k < signs.length; k++) if (signs[k].seg === i) signAt.push(k, n);
        }

        paint.setColor(C(255, 214, 190)); c.drawPath(g1.detach(), paint);
        paint.setColor(C(250, 196, 176)); c.drawPath(g2.detach(), paint);
        paint.setColor(C(245, 38, 74)); c.drawPath(rRed.detach(), paint);
        paint.setColor(C(255, 255, 255)); c.drawPath(rWhite.detach(), paint);
        paint.setColor(C(58, 50, 72)); c.drawPath(rd1.detach(), paint);
        paint.setColor(C(52, 45, 66)); c.drawPath(rd2.detach(), paint);
        paint.setColor(C(255, 255, 255)); c.drawPath(lane.detach(), paint);
        c.drawPath(chk.detach(), paint);

        // 지평선 쪽 안개
        const fog = Skia.Shader.MakeLinearGradient({ x: 0, y: hor }, { x: 0, y: hor + (h - hor) * 0.32 }, [C(255, 190, 170, 0.92), C(255, 190, 170, 0)], null, TileMode.Clamp);
        paint.setShader(fog);
        c.drawRect(Skia.XYWHRect(0, hor, w, (h - hor) * 0.32), paint);
        paint.setShader(null);

        // 표지판 — 먼 것부터
        for (let k = 0; k < signAt.length; k += 2) {
            const sg = signs[signAt[k]];
            const n = signAt[k + 1];
            const sc = ws[n] / 93;
            const f = n / N;
            const side = sg.right ? 1 : -1;
            const xsn = xs[n] + side * (ws[n] * 1.1 + 150 * sc * 0.34);
            drawSign(c, font, subFont, xsn, ys[n], sc, 1 - Math.pow(f, 3), sg.title, sg.sub, sg.tone === 'red');
        }

        // 부스트 — 바깥으로 흩어지는 속도선
        if (boost.value && arrived.value === 0) {
            paint.setColor(C(255, 255, 255, 0.55));
            paint.setStrokeWidth(1.5);
            paint.setStyle(PaintStyle.Stroke);
            const tt = t.value;
            for (let i = 0; i < 14; i++) {
                const a = (i / 14) * 6.28 + tt * 2;
                const r1 = 70 + ((tt * 520 + i * 53) % 190);
                const r2 = r1 + 26;
                c.drawLine(w / 2 + Math.cos(a) * r1, hor + 50 + Math.sin(a) * r1 * 0.7, w / 2 + Math.cos(a) * r2, hor + 50 + Math.sin(a) * r2 * 0.7, paint);
            }
        }
    }, { width: w, height: h }));

    const kartScale = Math.min(1.25, w / 320);
    const kart = useDerivedValue<Transforms3d>(() => {
        const moving = arrived.value === 0;
        const shake = moving && boost.value ? Math.sin(t.value * 50) * 1.2 : 0;
        const bob = moving ? Math.sin(t.value * 9) * 0.8 : 0;
        const cv = curves[Math.floor(pos.value / SEG) % total];
        return [
            { translateX: w / 2 + px.value * 22 },
            { translateY: h - 128 * kartScale - KART_LIFT + shake + bob },
            { rotate: (tx.value - px.value) * 0.5 + (moving ? cv * 0.02 : 0) },
            { scale: kartScale },
        ];
    });
    const flame = useDerivedValue(() => (speed.value > 3200 ? 0.7 + Math.sin(t.value * 40) * 0.3 : 0));
    const lamp = useDerivedValue<number>(() => (boost.value && arrived.value === 0 ? 1 : 0));

    return (
        <GestureDetector gesture={pan}>
            <Canvas style={{ width: w, height: h }}>
                <Picture picture={picture} />
                <Group>
                    <RearKart level={level} head={head} transform={kart} flame={flame} lamp={lamp} />
                </Group>
            </Canvas>
        </GestureDetector>
    );
}
