/* Verificação humana da Cloudflare (Turnstile), a mesma da Área do Cliente. */

// Não é segredo: é feita para ficar no código do navegador.
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '0x4AAAAAAEoCYWIrfz5DDpH5';

type Turnstile = { render(element: HTMLElement, options: Record<string, unknown>): string; remove(id: string): void };
const loaded = () => (window as unknown as { turnstile?: Turnstile }).turnstile;
let loading: Promise<Turnstile> | null = null;

export function loadTurnstile() {
  loading ||= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () => { const turnstile = loaded(); if (turnstile) resolve(turnstile); else reject(new Error('turnstile')); };
    script.onerror = () => reject(new Error('turnstile'));
    document.head.append(script);
  }).catch(error => { loading = null; throw error; }); // permite nova tentativa
  return loading;
}

/* Quase sempre invisível. `onVisible` avisa quando a pessoa precisa de clicar. */
export async function turnstileToken(box: HTMLElement, onVisible: () => void) {
  let id: string | undefined, timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('turnstile')), 45000); });
  const check = async () => {
    const turnstile = await loadTurnstile();
    return new Promise<string>((resolve, reject) => {
      const fail = () => { reject(new Error('turnstile')); return true; };
      id = turnstile.render(box, {
        sitekey: TURNSTILE_SITE_KEY, theme: 'dark', size: 'flexible', language: 'pt', appearance: 'interaction-only',
        callback: resolve, 'before-interactive-callback': onVisible,
        'error-callback': fail, 'timeout-callback': fail, 'unsupported-callback': fail,
      });
    });
  };
  try { return await Promise.race([check(), limit]); }
  finally { clearTimeout(timer); if (id) loaded()?.remove(id); }
}
