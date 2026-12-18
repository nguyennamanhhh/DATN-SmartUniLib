"use client";

import { useEffect, useRef } from "react";

export function CampusCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.width = 1680;
    canvas.height = 660;
    const c = canvas.getContext("2d");
    if (!c) return;

    c.scale(2, 2);

    let seed = 125;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

    function poly(color: string, ...a: number[]) {
      if (!c) return;
      c.fillStyle = color;
      c.beginPath();
      for (let i = 0; i < a.length; i += 2) {
        c.lineTo(a[i], a[i + 1]);
      }
      c.closePath();
      c.fill();
    }

    function dot(x: number, y: number, w: number, h: number, color: string) {
      if (!c) return;
      c.beginPath();
      c.ellipse(x, y, w, h, 0, 0, 7);
      c.fillStyle = color;
      c.fill();
    }

    function line(color: string, w: number, ...a: number[]) {
      if (!c) return;
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      for (let i = 0; i < a.length; i += 2) {
        c.lineTo(a[i], a[i + 1]);
      }
      c.stroke();
    }

    function rect(
      x: number,
      y: number,
      w: number,
      h: number,
      color: string | CanvasGradient,
    ) {
      if (!c) return;
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    }

    const sky = c.createLinearGradient(0, 0, 0, 320);
    sky.addColorStop(0, "#85c6ff");
    sky.addColorStop(1, "#eafaff");
    rect(0, 0, 840, 330, sky);

    const clouds: Array<[number, number, number]> = [
      [145, 160, 1],
      [352, 87, 0.48],
      [710, 90, 1.1],
      [555, 141, 1],
      [230, 215, 0.7],
    ];
    for (const [x, y, s] of clouds) {
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      for (let i = 0; i < 16; i++) {
        const t = r() * 180;
        dot(
          t,
          -4,
          20 + r() * 27,
          4 + Math.sin((t / 180) * Math.PI) * r() * 42,
          "#f5fcff",
        );
      }
      rect(-48, 0, 286, 4, "#f5fcff");
      c.restore();
    }

    for (let i = 0; i < 65; i++) {
      const x = r() * 840;
      const y = 190 + r() * 83;
      rect(x, y, 14 + r() * 34, 120, "#add6fa");
    }

    function tree(x: number, y: number, s: number, dark: boolean) {
      if (!c) return;
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      const shades = dark
        ? ["#1956a4", "#2674c4", "#4094e4", "#70b7fb"]
        : ["#508fd2", "#65a8e9", "#8ac5fa", "#a2daff"];
      for (let j = 0; j < 4; j++) {
        for (let i = 0; i < 40; i++) {
          const a = r() * 6.28;
          const t = r() * 27;
          dot(
            Math.cos(a) * t + 6 - j * 4,
            -61 + Math.sin(a) * t * 1.2 - j * 5,
            6 + r() * 10,
            6 + r() * 11,
            shades[j],
          );
        }
      }
      line("#285b95", 3, 0, 2, 0, -68);
      line("#285b95", 1.6, 0, -28, -17, -61, 0, -42, 17, -70);
      c.restore();
    }

    for (let i = 0; i < 28; i++) {
      tree(130 + r() * 710, 316, 0.45 + r() * 0.65, false);
    }

    function face(
      x: number,
      y: number,
      w: number,
      dy: number,
      h: number,
      cols: number,
      rows: number,
      lit: boolean,
    ) {
      if (!c) return;
      c.save();
      c.transform(1, dy / w, 0, 1, x, y);
      rect(0, 0, w, h, lit ? "#ecf9ff" : "#8cbbea");
      const a = w / cols;
      const b = h / rows;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const X = i * a;
          const Y = j * b;
          rect(
            X,
            Y,
            a,
            b,
            lit
              ? ["#4d96d7", "#67a9e7", "#427fc3", "#77baef"][i % 4]
              : ["#2362aa", "#286eb7", "#19559c"][i % 3],
          );
          rect(X, Y, a, 7, "#214d863b");
          rect(X, Y, a * 0.12, b, "#b7dffc");
          rect(X + a * 0.53, Y, 1.5, b, "#bbe1ff");
          rect(X, Y + b * 0.55, a, 1.5, "#acdcff");
          poly(
            "#ffffff24",
            X + 3,
            Y + b * 0.8,
            X + a,
            Y + 4,
            X + a,
            Y + 20,
            X + 3,
            Y + b,
          );
        }
        rect(-3, j * b - 2, w + 6, 7, lit ? "#f7fdff" : "#bcdcff");
        rect(-3, j * b + 5, w + 6, 2, "#3674b7");
      }
      rect(-6, -9, w + 12, 10, lit ? "white" : "#bddcf5");
      rect(-8, -11, w + 16, 3, "#f4fcff");
      c.restore();
    }

    face(260, 210, 142, -31, 110, 6, 3, true);
    face(606, 166, 149, 42, 125, 6, 3, false);
    face(371, 162, 143, -61, 180, 6, 4, true);
    face(514, 101, 168, 55, 179, 7, 4, false);
    face(404, 148, 110, -48, 170, 5, 4, true);

    c.save();
    c.transform(1, -0.43, 0, 1, 404, 148);
    rect(-9, -18, 130, 21, "#f8fcff");
    rect(0, 0, 7, 173, "white");
    rect(102, 0, 8, 173, "white");
    c.restore();

    c.save();
    c.transform(1, 0.327, 0, 1, 514, 100);
    rect(0, -18, 178, 21, "#cee5fa");
    rect(0, -18, 178, 3, "white");
    for (let i = 0; i < 8; i++) rect(i * 24, 0, 5, 177, "#c1defb");
    c.restore();

    face(337, 251, 174, -39, 72, 7, 2, true);
    face(511, 212, 190, 39, 73, 8, 2, false);

    poly("#fff", 318, 228, 510, 181, 510, 221, 318, 261);
    poly("#cee7fc", 510, 181, 716, 235, 716, 266, 510, 221);

    c.save();
    c.transform(1, -0.223, 0, 1, 371, 240);
    c.font = "bold 16px Inter, Arial, sans-serif";
    c.fillStyle = "#175491";
    c.fillText("L I B R A R Y", 0, 0);
    c.restore();

    for (let i = 0; i < 5; i++) {
      const x = 334 + i * 42;
      rect(x, 257 - i * 9, 10, 65, "#f7fdff");
      rect(x + 10, 257 - i * 9, 5, 65, "#93bbe3");
    }

    for (let j = 0; j < 5; j++) {
      poly(
        "#eaf7ff",
        324 - j * 9,
        307 + j * 6,
        510,
        278 + j * 6,
        700 + j * 8,
        308 + j * 6,
        478,
        330 + j * 6,
      );
      line(
        "#92b9e5",
        2,
        324 - j * 9,
        310 + j * 6,
        510,
        281 + j * 6,
        700 + j * 8,
        311 + j * 6,
      );
    }

    const fgTrees: Array<[number, number, number]> = [
      [250, 310, 0.86],
      [296, 319, 1.15],
      [660, 305, 0.92],
      [725, 324, 1.3],
      [799, 310, 1.85],
      [190, 320, 0.68],
    ];
    for (const [x, y, s] of fgTrees) {
      tree(x, y, s, true);
    }

    for (let i = 0; i < 400; i++) {
      const x = r() * 840;
      if (x > 340 && x < 600) continue;
      dot(
        x,
        332 + r() * 17 - (x > 680 ? 25 : 13),
        7 + r() * 17,
        6 + r() * 18,
        ["#397fc4", "#1e63ae", "#539ae2", "#80baf4"][i % 4],
      );
    }

    const birds: Array<[number, number, number]> = [
      [370, 57, 1],
      [407, 36, 0.7],
      [310, 110, 0.6],
      [646, 65, 0.85],
      [673, 50, 0.5],
    ];
    for (const [x, y, s] of birds) {
      c.beginPath();
      c.moveTo(x - 11 * s, y - 5 * s);
      c.quadraticCurveTo(x - 2 * s, y - 4 * s, x, y + 2 * s);
      c.quadraticCurveTo(x + 4 * s, y - 5 * s, x + 10 * s, y - 7 * s);
      c.strokeStyle = "#29659d";
      c.lineWidth = 1.8 * s;
      c.stroke();
    }
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" />;
}
