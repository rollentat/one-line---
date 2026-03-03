import React, { useEffect, useRef, useState } from "react";
import * as math from "mathjs";

interface MathCanvasProps {
  formula: string;
  params: Record<string, number>;
  color?: string;
  calcMode?: 'none' | 'derivative' | 'integral';
}

export function MathCanvas({
  formula,
  params,
  color = "#00E5FF",
  calcMode = 'none',
}: MathCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [scale, setScale] = useState(50); // pixels per unit
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const isDragging = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });
  const activePointers = useRef<Map<number, {x: number, y: number}>>(new Map());
  const lastPinchDist = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();

      if (
        canvas.width !== rect.width * dpr ||
        canvas.height !== rect.height * dpr
      ) {
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const width = rect.width;
      const height = rect.height;

      ctx.clearRect(0, 0, width, height);

      const unitSize = scale;
      const originX = width / 2 + offset.x;
      const originY = height / 2 + offset.y;

      // Draw Grid
      ctx.beginPath();
      ctx.strokeStyle = "#2A2A2A";
      ctx.lineWidth = 1;

      const startX = originX % unitSize;
      for (let x = startX - (startX < 0 ? 0 : unitSize); x < width; x += unitSize) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }

      const startY = originY % unitSize;
      for (let y = startY - (startY < 0 ? 0 : unitSize); y < height; y += unitSize) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // Draw Axes
      ctx.beginPath();
      ctx.strokeStyle = "#555555";
      ctx.lineWidth = 2;

      if (originY >= 0 && originY <= height) {
        ctx.moveTo(0, originY);
        ctx.lineTo(width, originY);
      }
      if (originX >= 0 && originX <= width) {
        ctx.moveTo(originX, 0);
        ctx.lineTo(originX, height);
      }
      ctx.stroke();

      // Draw Function
      try {
        const compiled = math.compile(formula);
        const step = Math.max(1, 100 / scale);

        const getY = (x: number) => {
          const y = compiled.evaluate({ ...params, x });
          return isFinite(y) ? y : NaN;
        };

        if (calcMode === 'integral') {
          // Draw Area
          ctx.beginPath();
          ctx.fillStyle = `${color}33`; // 20% opacity
          let firstPoint = true;
          let startPx = 0;
          let endPx = width;

          const f_vals = [];

          for (let px = 0; px <= width; px += step) {
            const x = (px - originX) / unitSize;
            const y = getY(x);
            f_vals.push({ px, x, y });

            if (isNaN(y)) continue;
            
            const py = originY - y * unitSize;
            if (firstPoint) {
              ctx.moveTo(px, originY);
              ctx.lineTo(px, py);
              startPx = px;
              firstPoint = false;
            } else {
              ctx.lineTo(px, py);
            }
            endPx = px;
          }
          if (!firstPoint) {
            ctx.lineTo(endPx, originY);
            ctx.closePath();
            ctx.fill();
          }

          // Draw Integral Curve F(x) = \int_0^x f(t)dt
          let zeroIdx = 0;
          let minAbsX = Infinity;
          for (let i = 0; i < f_vals.length; i++) {
            if (Math.abs(f_vals[i].x) < minAbsX) {
              minAbsX = Math.abs(f_vals[i].x);
              zeroIdx = i;
            }
          }
          
          const F_vals = new Array(f_vals.length).fill(0);
          
          // Integrate right
          let sum = 0;
          for (let i = zeroIdx + 1; i < f_vals.length; i++) {
            const dx = f_vals[i].x - f_vals[i-1].x;
            const y1 = f_vals[i-1].y;
            const y2 = f_vals[i].y;
            if (!isNaN(y1) && !isNaN(y2)) {
              sum += (y1 + y2) / 2 * dx;
            }
            F_vals[i] = sum;
          }
          
          // Integrate left
          sum = 0;
          for (let i = zeroIdx - 1; i >= 0; i--) {
            const dx = f_vals[i+1].x - f_vals[i].x;
            const y1 = f_vals[i].y;
            const y2 = f_vals[i+1].y;
            if (!isNaN(y1) && !isNaN(y2)) {
              sum -= (y1 + y2) / 2 * dx;
            }
            F_vals[i] = sum;
          }

          ctx.beginPath();
          ctx.strokeStyle = '#B388FF'; // Purple for integral curve
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          ctx.lineJoin = "round";
          ctx.lineCap = "round";
          
          firstPoint = true;
          for (let i = 0; i < f_vals.length; i++) {
            const px = f_vals[i].px;
            const py = originY - F_vals[i] * unitSize;
            if (isNaN(F_vals[i])) {
              firstPoint = true;
              continue;
            }
            if (firstPoint) {
              ctx.moveTo(px, py);
              firstPoint = false;
            } else {
              ctx.lineTo(px, py);
            }
          }
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Main function curve
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.shadowBlur = 15;
        ctx.shadowColor = color;

        let firstPoint = true;

        for (let px = 0; px <= width; px += step) {
          const x = (px - originX) / unitSize;
          const y = getY(x);

          if (isNaN(y)) {
            firstPoint = true;
            continue;
          }

          const py = originY - y * unitSize;

          if (firstPoint) {
            ctx.moveTo(px, py);
            firstPoint = false;
          } else {
            ctx.lineTo(px, py);
          }
        }

        ctx.stroke();
        ctx.shadowBlur = 0;

        if (calcMode === 'derivative') {
          ctx.beginPath();
          ctx.strokeStyle = '#FFD600'; // Yellow for derivative
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          ctx.lineJoin = "round";
          ctx.lineCap = "round";

          firstPoint = true;
          const h = 0.001;
          for (let px = 0; px <= width; px += step) {
            const x = (px - originX) / unitSize;
            const y1 = getY(x + h);
            const y2 = getY(x - h);
            if (isNaN(y1) || isNaN(y2)) {
              firstPoint = true;
              continue;
            }
            const dy = (y1 - y2) / (2 * h);
            const py = originY - dy * unitSize;
            
            if (firstPoint) {
              ctx.moveTo(px, py);
              firstPoint = false;
            } else {
              ctx.lineTo(px, py);
            }
          }
          ctx.stroke();
          ctx.setLineDash([]);
        }

      } catch (e) {
        // Compilation error
      }

      ctx.restore();
    };

    draw();

    const resizeObserver = new ResizeObserver(() => {
      draw();
    });

    resizeObserver.observe(canvas);

    return () => {
      resizeObserver.disconnect();
    };
  }, [formula, params, color, scale, offset, calcMode]);

  // Handle native wheel event to prevent page scrolling
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleWheelNative = (e: WheelEvent) => {
      e.preventDefault();
      const zoomSensitivity = 0.002;
      const delta = -e.deltaY * zoomSensitivity;

      setScale((prevScale) => {
        const newScale = Math.min(
          Math.max(10, prevScale * Math.exp(delta)),
          500
        );
        const scaleRatio = newScale / prevScale;

        const rect = canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        setOffset((prevOffset) => ({
          x:
            mouseX -
            (mouseX - prevOffset.x - rect.width / 2) * scaleRatio -
            rect.width / 2,
          y:
            mouseY -
            (mouseY - prevOffset.y - rect.height / 2) * scaleRatio -
            rect.height / 2,
        }));

        return newScale;
      });
    };

    canvas.addEventListener("wheel", handleWheelNative, { passive: false });
    return () => canvas.removeEventListener("wheel", handleWheelNative);
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.current.size === 1) {
      isDragging.current = true;
      lastPos.current = { x: e.clientX, y: e.clientY };
    } else if (activePointers.current.size === 2) {
      isDragging.current = false;
      const pts = Array.from(activePointers.current.values()) as {x: number, y: number}[];
      lastPinchDist.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (activePointers.current.has(e.pointerId)) {
      activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (activePointers.current.size === 1 && isDragging.current) {
      const dx = e.clientX - lastPos.current.x;
      const dy = e.clientY - lastPos.current.y;
      setOffset((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
      lastPos.current = { x: e.clientX, y: e.clientY };
    } else if (activePointers.current.size === 2) {
      const pts = Array.from(activePointers.current.values()) as {x: number, y: number}[];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinchDist.current !== null) {
        const zoom = dist / lastPinchDist.current;
        setScale(s => Math.min(Math.max(s * zoom, 10), 500));
      }
      lastPinchDist.current = dist;
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    activePointers.current.delete(e.pointerId);
    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    
    if (activePointers.current.size < 2) {
      lastPinchDist.current = null;
    }
    if (activePointers.current.size === 1) {
      isDragging.current = true;
      const pts = Array.from(activePointers.current.values()) as {x: number, y: number}[];
      lastPos.current = { x: pts[0].x, y: pts[0].y };
    } else if (activePointers.current.size === 0) {
      isDragging.current = false;
    }
  };

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full block cursor-grab active:cursor-grabbing"
      style={{ touchAction: "none" }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    />
  );
}
