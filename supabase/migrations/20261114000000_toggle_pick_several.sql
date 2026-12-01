-- Pick several Foods at once (spec 228): Toggle feature-227. Additive only (a row), so the deployed
-- app, which ignores Toggles it does not know, is unaffected.

insert into public.toggles (key, title)
values ('feature-227', 'Pick several Foods at once.')
on conflict do nothing;
