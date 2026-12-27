import { useEffect, useRef } from 'react';

// Editorial cutaway of a queue. Vector paths are drawn at device resolution.
export function Illustration({ topic }: { topic: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext('2d');
    if (!c) return;
    const ink = '#233fa6',
      blue = '#3659ee',
      light = '#a5bdfd',
      paper = '#f8faff';
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, 680, 173);
    c.lineJoin = 'round';
    function line(points: number[][], color = ink, fill?: string, w = 1.5) {
      if (!c) return;
      c.beginPath();
      points.forEach(([x, y], i) => (i ? c.lineTo(x!, y!) : c.moveTo(x!, y!)));
      if (fill) {
        c.closePath();
        c.fillStyle = fill;
        c.fill();
      }
      c.strokeStyle = color;
      c.lineWidth = w;
      c.stroke();
    }
    function tile(x: number, y: number, r: number, h: number, top = paper, side = light) {
      line(
        [
          [x - r, y],
          [x, y + r * 0.48],
          [x, y + r * 0.48 + h],
          [x - r, y + h],
        ],
        ink,
        side,
      );
      line(
        [
          [x, y + r * 0.48],
          [x + r, y],
          [x + r, y + h],
          [x, y + r * 0.48 + h],
        ],
        ink,
        top === blue ? ink : '#7897f8',
      );
      line(
        [
          [x, y - r * 0.48],
          [x + r, y],
          [x, y + r * 0.48],
          [x - r, y],
        ],
        ink,
        top,
      );
    }
    for (let i = -50; i < 780; i += 31) {
      line(
        [
          [i, 0],
          [i - 360, 173],
        ],
        '#cfdaf9',
        undefined,
        0.7,
      );
      line(
        [
          [i - 200, 0],
          [i + 160, 173],
        ],
        '#cfdaf9',
        undefined,
        0.7,
      );
    }
    function stack(x: number, y: number, r: number, n: number) {
      for (let z = n - 1; z >= 0; z--) {
        const pos = y + z * 14;
        tile(x, pos, r, 10, z === 0 ? blue : paper);
        for (let i = 0; i < 3; i++)
          line(
            [
              [x + 7 + i * 6, pos + r * 0.48 + 1 - i * 3],
              [x + 7 + i * 6, pos + r * 0.48 + 5 - i * 3],
            ],
            paper,
            undefined,
            2.4,
          );
      }
      for (let i = -1; i <= 1; i++)
        line(
          [
            [x - 15 + i * 7, y + 7 + i * 3.5],
            [x + 15 + i * 7, y - 7 + i * 3.5],
          ],
          paper,
          undefined,
          3,
        );
    }
    function burst(x: number, y: number) {
      for (let a = 0; a < 8; a++) {
        const t = (Math.PI * a) / 4;
        line(
          [
            [x + 3 * Math.cos(t), y + 3 * Math.sin(t)],
            [x + 9 * Math.cos(t), y + 9 * Math.sin(t)],
          ],
          ink,
          undefined,
          1.6,
        );
      }
    }
    c.setLineDash([5, 4]);
    for (let i = -1; i <= 1; i++) {
      line(
        [
          [-10, 80 + i * 61],
          [114, 80 + i * 61],
          [215, 80],
          [449, 80],
          [546, 80 + i * 61],
          [704, 80 + i * 61],
        ],
        blue,
        undefined,
        1.65,
      );
    }
    c.setLineDash([]);
    if (topic === 0) {
      for (let i = -1; i <= 1; i++) {
        tile(95, 75 + i * 57, 24, 8);
        tile(95, 69 + i * 57, 24, 3, paper);
        line(
          [
            [85, 69 + i * 57],
            [95, 74 + i * 57],
            [106, 68 + i * 57],
          ],
          blue,
          undefined,
          3,
        );
      }
      for (let i = 0; i < 5; i++) {
        const x = 210 + i * 56;
        tile(x, 75, 22, 17, i === 4 ? '#fed77e' : blue, i === 4 ? '#ffba61' : '#6888ff');
      }
      stack(572, 51, 53, 4);
      burst(491, 30);
      burst(151, 126);
    } else if (topic === 1) {
      stack(120, 51, 52, 4);
      stack(560, 51, 52, 4);
      for (let i = 2; i >= 0; i--) tile(340, 66 + i * 17, 73, 11, i === 0 ? '#ffdb8b' : paper);
      line(
        [
          [315, 66],
          [336, 76],
          [369, 57],
        ],
        ink,
        undefined,
        5,
      );
      burst(244, 107);
      burst(432, 38);
    } else {
      stack(105, 50, 52, 4);
      stack(575, 51, 52, 4);
      c.strokeStyle = blue;
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(340, 84, 115, 55, 0, 0.25, 5.95);
      c.stroke();
      line(
        [
          [431, 60],
          [453, 68],
          [450, 47],
        ],
        ink,
        blue,
      );
      tile(340, 76, 40, 20, '#ffdb8b');
      line(
        [
          [324, 76],
          [338, 83],
          [357, 70],
        ],
        ink,
        undefined,
        4,
      );
      burst(205, 42);
      burst(488, 133);
    }
  }, [topic]);
  return <canvas width={1360} height={346} className="illustration" ref={ref} aria-hidden="true" />;
}
