/**
 * 차량 10단계의 옆모습. 말랑한 장난감 질감이라 선과 줄무늬 없이 덩어리와 빛으로만 그린다.
 * 좌표는 x 4~204, y -12~110 상자 기준이고 오른쪽을 보고 달린다.
 * squeeze 는 차체만 가로로 줄이는 값이고, 바퀴와 운전자는 둥근 비율을 그대로 둔다.
 */
export type CarLayer =
    | { t: 'body'; d: string; hl?: string }
    | { t: 'dome'; d: string; hl?: string }
    | { t: 'stroke'; d: string; color: string; w: number; opacity?: number }
    | { t: 'fill'; d: string; color: string }
    | { t: 'rect'; x: number; y: number; w: number; h: number; r: number; color: string }
    | { t: 'dot'; x: number; y: number; r: number; color: string }
    | { t: 'lamp'; x: number; y: number; r?: number }
    | { t: 'glow'; cx: number; cy: number; rx: number; ry: number };

export type CarWheel = { cx: number; cy: number; r: number; hub?: string; knob?: boolean };

export type CarSpec = {
    color: string;
    squeeze: number;
    /** 노면에 닿는 y */
    ground: number;
    shadow?: { x: number; w: number };
    head: { x: number; y: number; s: number };
    back?: CarLayer[];
    backWheels?: CarWheel[];
    layers: CarLayer[];
    wheels: CarWheel[];
};

const DARK = '#3A3A46';
const RED = '#F5264A';
const tail = (x: number, y: number): CarLayer => ({ t: 'dot', x, y, r: 3.2, color: '#E8152F' });

export const CAR_SPECS: Record<number, CarSpec> = {
    1: {
        color: '#DDB892', squeeze: 1, ground: 105,
        shadow: { x: 98, w: 60 },
        head: { x: 58, y: -4, s: 70 },
        layers: [
            { t: 'body', d: 'M36 72C36 62 42 58 52 58H142C152 58 158 62 158 72V80C158 88 152 92 142 92H52C42 92 36 88 36 80Z', hl: 'M50 64H134' },
            { t: 'stroke', d: 'M40 74H154M40 83H154', color: '#A9825C', w: 2, opacity: 0.45 },
            { t: 'stroke', d: 'M158 72C174 72 174 54 188 56', color: '#A9825C', w: 3 },
            { t: 'dot', x: 190, y: 56, r: 5, color: '#FF8E7F' },
        ],
        wheels: [{ cx: 62, cy: 93, r: 12, hub: '#F5E6D3' }, { cx: 134, cy: 93, r: 12, hub: '#F5E6D3' }],
    },
    2: {
        color: '#FF8E7F', squeeze: 0.94, ground: 107,
        shadow: { x: 102, w: 72 },
        head: { x: 56, y: -6, s: 74 },
        layers: [
            { t: 'body', d: 'M20 80C20 66 32 60 50 60H128C156 60 180 66 188 78C192 88 184 94 172 94H36C26 94 20 90 20 80Z', hl: 'M40 66H126C142 66 156 69 166 74' },
            { t: 'stroke', d: 'M128 62C132 54 138 48 146 46', color: DARK, w: 5 },
            { t: 'lamp', x: 182, y: 78 },
        ],
        wheels: [{ cx: 54, cy: 92, r: 15 }, { cx: 150, cy: 92, r: 15 }],
    },
    3: {
        color: '#7ED8C5', squeeze: 1, ground: 106,
        shadow: { x: 102, w: 62 },
        head: { x: 40, y: -17, s: 68 },
        layers: [
            { t: 'stroke', d: 'M144 36C142 30 138 26 130 24', color: DARK, w: 5 },
            { t: 'rect', x: 42, y: 50, w: 66, h: 14, r: 7, color: DARK },
            { t: 'body', d: 'M44 78C44 66 56 62 72 62H100C108 62 110 68 114 74H128L134 36C136 26 150 26 152 36L160 78C162 92 152 98 140 98H64C52 98 44 92 44 78Z', hl: 'M139 38L135 66' },
            { t: 'lamp', x: 156, y: 50 },
        ],
        wheels: [{ cx: 66, cy: 94, r: 12 }, { cx: 146, cy: 94, r: 12 }],
    },
    4: {
        color: '#FFC95C', squeeze: 0.88, ground: 108,
        shadow: { x: 102, w: 80 },
        head: { x: 68, y: -2, s: 62 },
        layers: [
            { t: 'dome', d: 'M50 62C50 22 76 -2 102 -2C128 -2 146 24 148 62Z', hl: 'M64 36C68 22 78 12 90 9' },
            { t: 'body', d: 'M16 84C14 68 24 58 44 58H150C172 58 190 66 194 80C196 90 188 96 178 96H32C22 96 17 92 16 84Z', hl: 'M34 65H150C164 65 174 69 182 75' },
            { t: 'lamp', x: 188, y: 78 },
            tail(20, 74),
        ],
        wheels: [{ cx: 56, cy: 92, r: 16 }, { cx: 154, cy: 92, r: 16 }],
    },
    5: {
        color: '#86ACFF', squeeze: 0.82, ground: 108,
        shadow: { x: 104, w: 90 },
        head: { x: 80, y: 0, s: 58 },
        layers: [
            { t: 'dome', d: 'M58 62C62 22 86 -2 110 -2C136 -2 152 26 158 62Z', hl: 'M73 38C78 22 90 11 100 9' },
            { t: 'body', d: 'M8 84C6 70 16 62 34 60L60 58H158L184 62C198 66 204 74 204 84C204 92 198 96 188 96H24C14 96 9 92 8 84Z', hl: 'M26 68L60 65H156L184 69' },
            { t: 'lamp', x: 198, y: 78 },
            tail(12, 74),
        ],
        wheels: [{ cx: 52, cy: 92, r: 16 }, { cx: 162, cy: 92, r: 16 }],
    },
    6: {
        color: '#FF5F6D', squeeze: 0.82, ground: 107.5,
        shadow: { x: 104, w: 92 },
        head: { x: 86, y: 4, s: 54 },
        layers: [
            { t: 'dome', d: 'M68 62C74 24 108 0 132 12C148 20 158 44 166 62Z', hl: 'M84 38C92 24 104 15 114 13' },
            { t: 'body', d: 'M6 82C6 72 18 66 38 62C68 56 130 52 158 58C180 62 200 70 204 80C206 90 198 96 186 96H22C12 96 6 92 6 82Z M6 66C14 58 24 56 34 57L40 62L14 70Z', hl: 'M28 71C60 62 120 59 156 64' },
            { t: 'lamp', x: 198, y: 78, r: 3.5 },
            tail(11, 76),
        ],
        wheels: [{ cx: 50, cy: 91, r: 16.5 }, { cx: 162, cy: 91, r: 16.5 }],
    },
    7: {
        color: '#9CBF7E', squeeze: 0.86, ground: 108,
        shadow: { x: 106, w: 94 },
        head: { x: 78, y: -4, s: 54 },
        layers: [
            { t: 'dome', d: 'M46 50C46 20 58 -2 78 -2H136C152 -2 162 22 166 50Z', hl: 'M60 32C62 18 68 9 78 7' },
            { t: 'rect', x: 62, y: -9, w: 84, h: 6, r: 3, color: DARK },
            { t: 'body', d: 'M12 82V62C12 50 22 46 34 46H182C194 46 202 56 202 68V82C202 92 194 98 182 98H32C20 98 12 92 12 82Z', hl: 'M28 54H176C184 54 189 58 192 63' },
            { t: 'rect', x: 4, y: 54, w: 12, h: 28, r: 6, color: DARK },
            { t: 'lamp', x: 196, y: 68 },
        ],
        wheels: [{ cx: 54, cy: 88, r: 20, knob: true }, { cx: 160, cy: 88, r: 20, knob: true }],
    },
    8: {
        color: '#F0283C', squeeze: 0.82, ground: 107,
        shadow: { x: 104, w: 96 },
        head: { x: 92, y: 10, s: 46 },
        layers: [
            { t: 'dome', d: 'M74 60C82 30 112 8 134 20C148 28 154 46 160 60Z', hl: 'M90 40C96 30 106 22 116 20' },
            { t: 'body', d: 'M4 80C4 70 16 66 36 62C70 56 104 54 130 54C160 54 186 66 204 76C210 82 208 94 194 96H18C8 96 4 90 4 80Z M4 58H34C38 58 38 62 34 62L12 72C6 70 4 64 4 58Z', hl: 'M30 71C70 63 118 60 150 64' },
            { t: 'lamp', x: 202, y: 80, r: 3 },
            tail(9, 78),
        ],
        wheels: [{ cx: 50, cy: 90, r: 17, hub: '#FFE08A' }, { cx: 166, cy: 90, r: 17, hub: '#FFE08A' }],
    },
    9: {
        color: '#8B6CFF', squeeze: 0.82, ground: 105.5,
        head: { x: 98, y: 14, s: 42 },
        layers: [
            { t: 'glow', cx: 104, cy: 103, rx: 98, ry: 6.5 },
            { t: 'dome', d: 'M80 62C90 34 116 14 136 24C148 30 154 48 158 62Z', hl: 'M96 42C102 32 112 26 122 24' },
            { t: 'body', d: 'M2 84L8 68C40 62 80 60 112 56C150 52 186 68 208 80C212 86 208 96 196 96H16C6 96 2 92 2 84Z M2 56L38 56L14 70L6 68Z', hl: 'M22 74C70 66 124 62 160 68' },
            { t: 'stroke', d: 'M30 88H176', color: '#BDF3FF', w: 2.5 },
            { t: 'lamp', x: 204, y: 82, r: 2.6 },
        ],
        wheels: [{ cx: 50, cy: 90, r: 15.5, hub: '#BDF3FF' }, { cx: 166, cy: 90, r: 15.5, hub: '#BDF3FF' }],
    },
    10: {
        color: '#FFFFFF', squeeze: 0.86, ground: 104,
        shadow: { x: 106, w: 98 },
        head: { x: 72, y: 8, s: 46 },
        backWheels: [{ cx: 46, cy: 84, r: 20 }],
        back: [{ t: 'stroke', d: 'M64 60C78 26 110 26 124 60', color: DARK, w: 3.5 }],
        layers: [
            { t: 'rect', x: 4, y: 34, w: 34, h: 9, r: 4.5, color: RED },
            { t: 'stroke', d: 'M18 43V66', color: DARK, w: 5 },
            { t: 'body', d: 'M30 78C30 66 44 62 62 60C76 46 106 46 120 60L190 72C200 74 202 84 194 86H42C34 86 30 84 30 78Z', hl: 'M126 64L180 73' },
            { t: 'fill', d: 'M58 80H194C202 80 200 86 194 86H52C46 86 50 80 58 80Z', color: RED },
            { t: 'rect', x: 170, y: 88, w: 40, h: 7, r: 3.5, color: RED },
        ],
        wheels: [{ cx: 162, cy: 86, r: 17 }],
    },
};

export const clampLevel = (level?: number | null) => Math.min(10, Math.max(1, Math.round(level ?? 1)));
