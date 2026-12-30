-- Desfaz 20270102_versoes_leves_das_fotos.sql.
-- Antes: publicar a versão anterior do site e das funções client-access e session-lifecycle.
-- Os originais não são tocados. Os ficheiros "-exibicao.webp" e "-miniatura.webp" ficam no Storage até serem apagados à parte.
drop table if exists public.signed_photo_links;
alter table public.fotos drop column if exists display_url, drop column if exists thumb_url;
alter table public.gallery_photos drop column if exists display_url, drop column if exists thumb_url;
notify pgrst, 'reload schema';
