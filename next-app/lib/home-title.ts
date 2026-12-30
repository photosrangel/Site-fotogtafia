/* Título gigante da página inicial: as linhas vêm do Admin; o tamanho ajusta-se ao texto. */
export function titleLines(title: string): string[][] {
  const lines = title.replace(/\r\n?/g, '\n').split('\n').map(line => line.split(/\s+/).filter(Boolean)).filter(words => words.length);
  // Sem quebra manual, a última palavra vai para a segunda linha (a mesma regra da prévia do Admin).
  if (lines.length === 1 && lines[0].length > 1) return [lines[0].slice(0, -1), lines[0].slice(-1)];
  return lines;
}

/* Medidas aprovadas para "Você, como / sempre foi."; textos maiores encolhem na mesma proporção. */
export function titleSizes(lines: string[][]) {
  const words = lines.flat();
  const line = Math.max(11, ...lines.map(item => item.join(' ').length));
  const word = Math.max(5, ...words.map(item => item.length));
  return {
    '--f-larg': `${(21.4 * 11 / line).toFixed(2)}vw`,
    '--f-n': (2 / Math.max(2, lines.length)).toFixed(3),
    '--f-tel': `${(Math.min(165 / word, 110 / Math.max(4, words.length))).toFixed(2)}vw`
  };
}
