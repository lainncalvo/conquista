-- Ciudades "Próximamente": se muestran en MapPicker como tarjetas grises con candado.
-- Sin equipos ni celdas. La grilla es un placeholder (cols/rows 1).
insert into public.maps
  (id, name, country, status, lat0, lng0, kx, ky, angle_deg, cell_u, cell_v,
   origin_u, origin_v, cols, rows, view_lat, view_lng, view_zoom, sort)
values
  ('cordoba', 'Córdoba', 'Argentina', 'soon',
   -31.4201, -64.1888, 94995, 110574, 0, 130, 130,
   0, 0, 1, 1, -31.4201, -64.1888, 11.6, 2),
  ('buenos-aires', 'Buenos Aires', 'Argentina', 'soon',
   -34.6037, -58.3816, 91654, 110574, 0, 130, 130,
   0, 0, 1, 1, -34.6037, -58.3816, 11.6, 3)
on conflict (id) do nothing;
