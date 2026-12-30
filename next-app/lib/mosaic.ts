/* Mosaico sem cortes: cada bloco tem colunas de larguras diferentes, calculadas para acabarem todas à mesma altura
   com as fotografias inteiras. As medidas são [a, b] = a × largura do mosaico + b × espaço entre fotografias. */
export type Length = [number, number];
export type Tile = { x: Length; y: Length; w: Length };
export type Mosaic = { tiles: Tile[]; height: Length };
type Block = { cost: number; columns: number[][] };

const over = (value: number, limit: number) => Math.max(0, value - limit) * 8;

function bestBlock(ratios: number[], start: number, size: number, count: number, phone: boolean, turn: number): Block {
  const best: Block = { cost: Infinity, columns: [] };
  const total = count ** size;
  const place = new Array<number>(size), sums = new Array<number>(count);
  for (let code = 0; code < total; code += 1) {
    sums.fill(0);
    for (let i = 0, rest = code; i < size; i += 1) { place[i] = rest % count; rest = Math.floor(rest / count); sums[place[i]] += 1 / ratios[start + i]; }
    if (sums.some(sum => !sum)) continue;
    const height = 1 / sums.reduce((all, sum) => all + 1 / sum, 0);
    const widths = sums.map(sum => height / sum), widest = Math.max(...widths);
    let cost = .05 + (count > 1 ? Math.abs(widest - Math.min(...widths) - (phone ? .16 : .11)) * .6 : 0);
    if (count > 1 && widths[turn % count] < widest - .001) cost += .03;
    for (let i = 0; i < size; i += 1) {
      const width = widths[place[i]], [least, most] = ratios[start + i] > 1.1 ? (phone ? [.5, 1] : [.32, .62]) : (phone ? [.36, .64] : [.22, .41]);
      cost += over(width, most) + over(least, width);
    }
    if (cost < best.cost) { best.cost = cost; best.columns = Array.from({ length: count }, (_, column) => place.flatMap((value, i) => value === column ? [start + i] : [])); }
  }
  return best;
}

const known = new Map<string, Mosaic>();

export function mosaic(input: number[], phone: boolean): Mosaic {
  const ratios = input.map(ratio => Math.round(ratio * 100) / 100), n = ratios.length;
  const key = `${phone}|${input.join()}`, saved = known.get(key);
  if (saved) return saved;
  const largest = phone ? 7 : n <= 9 ? n : 8;
  const best: { cost: number; start: number; turn: number; columns: number[][] }[] = [{ cost: 0, start: 0, turn: 0, columns: [] }];
  for (let end = 1; end <= n; end += 1) {
    best[end] = { cost: Infinity, start: 0, turn: 0, columns: [] };
    for (let size = 1; size <= Math.min(largest, end); size += 1) {
      const start = end - size;
      for (const count of phone ? [1, 2] : [1, 2, 3]) {
        if (count > size || (count === 1 && size > 1)) continue;
        const block = bestBlock(ratios, start, size, count, phone, best[start].turn), cost = best[start].cost + block.cost;
        if (cost < best[end].cost) best[end] = { cost, start, turn: best[start].turn + 1, columns: block.columns };
      }
    }
  }
  const blocks: number[][][] = [];
  for (let end = n; end > 0; end = best[end].start) blocks.unshift(best[end].columns);

  const tiles: Tile[] = [];
  let top: Length = [0, 0];
  blocks.forEach((columns, index) => {
    if (index) top = [top[0], top[1] + 1];
    const sums = columns.map(column => column.reduce((all, i) => all + 1 / input[i], 0));
    const inverse = sums.reduce((all, sum) => all + 1 / sum, 0);
    const height: Length = [1 / inverse, (columns.reduce((all, column, k) => all + (column.length - 1) / sums[k], 0) - columns.length + 1) / inverse];
    let x: Length = [0, 0];
    columns.forEach((column, k) => {
      const w: Length = [height[0] / sums[k], (height[1] - column.length + 1) / sums[k]];
      let y: Length = [...top];
      column.forEach(i => { tiles[i] = { x, y, w }; y = [y[0] + w[0] / input[i], y[1] + w[1] / input[i] + 1]; });
      x = [x[0] + w[0], x[1] + w[1] + 1];
    });
    top = [top[0] + height[0], top[1] + height[1]];
  });
  const result = { tiles, height: top };
  if (known.size > 200) known.clear();
  known.set(key, result);
  return result;
}

export const css = ([a, b]: Length) => `calc(${(a * 100).toFixed(4)}cqi + ${b.toFixed(5)}*var(--vg))`;
