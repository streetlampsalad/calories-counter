-- Pick several Foods at once (spec 228): Toggle feature-227 exists, in Testing.
begin;
select plan(2);

select is(
  (select state from public.toggles where key = 'feature-227'),
  'testing',
  'Toggle feature-227 exists in Testing'
);
select is(
  (select title from public.toggles where key = 'feature-227'),
  'Pick several Foods at once.',
  'Toggle feature-227 is titled for the Feature'
);

select * from finish();
rollback;
