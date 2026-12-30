/*
 * A agenda da capa e o rodapé passam a 2027 a pedido do Rangel. Os textos guardados no Admin ainda dizem 2026
 * e são os que o site no ar usa; quando forem atualizados lá, esta troca deixa de fazer efeito e pode sair.
 */
export const currentYear = (text: unknown) => String(text ?? '').replace(/\b2026\b/g, '2027');
