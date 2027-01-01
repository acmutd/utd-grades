export type Point = [x: number, y: number];

/** A smooth line through the points that never goes above or below them, like Recharts' "monotone". */
export function curve(points: Point[]): string {
  const slope = (i: number) => (points[i + 1]![1] - points[i]![1]) / (points[i + 1]![0] - points[i]![0]);
  const last = points.length - 1;
  const inner = points.map((_, i) => {
    if (i === 0 || i === last) return 0;
    const [before, after] = [slope(i - 1), slope(i)];
    const [left, right] = [points[i]![0] - points[i - 1]![0], points[i + 1]![0] - points[i]![0]];
    const middle = (before * right + after * left) / (left + right);
    return (Math.sign(before) + Math.sign(after)) * Math.min(Math.abs(before), Math.abs(after), Math.abs(middle) / 2);
  });
  const tangents = inner.map((own, i) =>
    i === 0 ? (3 * slope(0) - inner[1]!) / 2 : i === last ? (3 * slope(last - 1) - inner[last - 1]!) / 2 : own
  );
  return points
    .map(([x, y], i) => {
      if (i === 0) return `M${x},${y}`;
      const [fromX, fromY] = points[i - 1]!;
      const third = (x - fromX) / 3;
      return `C${fromX + third},${fromY + third * tangents[i - 1]!},${x - third},${y - third * tangents[i]!},${x},${y}`;
    })
    .join("");
}
