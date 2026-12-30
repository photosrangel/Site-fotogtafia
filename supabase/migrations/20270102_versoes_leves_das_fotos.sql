-- Versões leves das fotos: exibição (WebP 94, até 2560 px) e miniatura (600 px no lado menor).
-- Vazio = a foto ainda não tem versões e o site mostra o original. Os originais (url, image_url) não mudam.
alter table public.fotos add column if not exists display_url text, add column if not exists thumb_url text;
alter table public.gallery_photos add column if not exists display_url text, add column if not exists thumb_url text;

-- Endereços temporários já criados, para a mesma foto não receber um endereço novo a cada entrada.
-- Cada um continua a valer 1 hora no máximo. Só o servidor lê esta tabela.
create table if not exists public.signed_photo_links (
  ensaio_id uuid not null references public.ensaios(id) on delete cascade,
  path text not null,
  url text not null,
  expires_at timestamptz not null,
  primary key (ensaio_id, path)
);
alter table public.signed_photo_links enable row level security;
revoke all on public.signed_photo_links from public, anon, authenticated;
grant select, insert, update, delete on public.signed_photo_links to service_role;
notify pgrst, 'reload schema';
