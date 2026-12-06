import { BlurStyle, Skia, SkImage, SkPath } from '@shopify/react-native-skia';

/**
 * 풍선처럼 부풀린 입체.
 * 몸 실루엣을 흐리게 번진 '높이 지도'로 만들어 두고, 셰이더가 픽셀마다 그 기울기로 면의 방향을 구해
 * 확산광 · 반사광 · 가장자리 빛 · 바닥 반사광을 계산한다. 그라디언트로 흉내 낸 명암과 달리
 * 덩어리의 어느 쪽이 둥글게 말려 들어가는지가 실루엣마다 정확히 나온다.
 */
export const INFLATE = Skia.RuntimeEffect.Make(`
uniform shader height;
uniform float3 base;
uniform float3 shade;
uniform float2 light;
uniform float spec;
uniform float shin;
uniform float rim;
uniform float depth;

float H(float2 p) {
    float a = height.eval(p).a;
    // 가장자리에서 0, 안쪽으로 갈수록 둥글게 솟는 돔 단면
    return sqrt(clamp((a - 0.5) * 2.0, 0.0, 1.0));
}

half4 main(float2 xy) {
    float e = 1.4;
    float hx = H(xy + float2(e, 0.0)) - H(xy - float2(e, 0.0));
    float hy = H(xy + float2(0.0, e)) - H(xy - float2(0.0, e));
    float3 n = normalize(float3(-hx * depth, -hy * depth, 1.0));
    float3 L = normalize(float3(light, 0.8));
    float diff = max(dot(n, L), 0.0);
    float3 hv = normalize(L + float3(0.0, 0.0, 1.0));
    float s = pow(max(dot(n, hv), 0.0), shin) * spec;
    float fres = pow(1.0 - n.z, 2.5) * rim;
    // 아래를 향한 면은 바닥에서 튀어 오른 빛을 조금 받는다
    float bounce = max(n.y, 0.0) * 0.35;
    // 밝은 면은 몸 색, 돌아 들어가는 면은 그늘색 — 검정을 섞지 않으니 색이 맑게 남는다
    float t = smoothstep(0.05, 0.95, 0.3 + 0.75 * diff);
    float3 c = mix(shade, base, t);
    c += (base * 0.5 + 0.5) * bounce * 0.6;
    c = mix(c, float3(1.0), fres * 0.55);
    c += s;
    return half4(c, 1.0);
}
`)!;

const RES = 2;

/** 실루엣 → 높이 지도. 모양이 바뀔 때만 한 번 굽는다 */
export function bakeHeight(path: SkPath, soft = 13): SkImage | null {
    const surface = Skia.Surface.Make(200 * RES, 200 * RES);
    if (!surface) return null;
    const canvas = surface.getCanvas();
    canvas.scale(RES, RES);
    const paint = Skia.Paint();
    paint.setColor(Skia.Color('#FFFFFF'));
    paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, soft, true));
    canvas.drawPath(path, paint);
    surface.flush();
    return surface.makeImageSnapshot();
}

export function rgb(hex: string): [number, number, number] {
    const n = parseInt(hex.slice(1), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** 질감별 재질 — 입체는 매트, 젤리는 강한 광택, 털은 거의 반사 없이 */
export const MATERIAL = {
    clay: { spec: 0.22, shin: 26, rim: 0.42, depth: 11 },
    jelly: { spec: 0.8, shin: 70, rim: 0.6, depth: 9 },
    fur: { spec: 0.05, shin: 10, rim: 0.25, depth: 7 },
} as const;
