-- Vote Daily members other than Nathan open only /vd.
-- This updates vd_members only. It does not touch personal Wild Success tables.

update public.vd_members
set vd_only = true
where user_id is distinct from '6a066109-a638-44ff-a811-cccd16cb0935';
