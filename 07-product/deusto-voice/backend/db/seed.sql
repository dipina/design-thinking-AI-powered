-- Seed sample participation opportunities so /for-you and /admin have
-- something to show on first run. Admin account itself is bootstrapped by
-- the backend at startup (see src/utils/bootstrapAdmin.js) because it needs
-- bcrypt to hash ADMIN_DEFAULT_PASSWORD.

INSERT INTO opportunities
    (title, description, category, target_roles, date_from, date_to, location, organiser, estimated_time_minutes, url, is_active)
VALUES
    ('Presupuesto Participativo 2026',
     'Vota cómo se asignan 120.000€ del presupuesto de mejora del campus entre 8 proyectos preseleccionados.',
     'spaces',
     ARRAY['student','staff','faculty'],
     NOW(), NOW() + INTERVAL '14 days',
     'Online (5 minutos)', 'Rectorado', 5,
     'https://participa.deusto.es/presupuesto-2026', TRUE),

    ('Grupo de trabajo: nuevo sistema de asistencia',
     'Ayuda a definir cómo funcionará el nuevo sistema de control de asistencia para el próximo curso.',
     'teaching',
     ARRAY['faculty','staff'],
     NOW(), NOW() + INTERVAL '21 days',
     'Sala 204, Edificio Central', 'Vicerrectorado de Docencia', 60,
     'https://participa.deusto.es/asistencia-2026', TRUE),

    ('Encuesta: horarios de la biblioteca',
     'Cuéntanos qué horarios de apertura de la biblioteca funcionan mejor para ti.',
     'services',
     ARRAY['student','researcher'],
     NOW(), NOW() + INTERVAL '10 days',
     'Online (3 minutos)', 'Servicios Bibliotecarios', 3,
     'https://participa.deusto.es/horarios-biblioteca', TRUE),

    ('Piloto: nueva plataforma de campus virtual',
     'Prueba la nueva versión del campus virtual y comparte tu opinión antes del despliegue general.',
     'digital',
     ARRAY['student','faculty','staff'],
     NOW(), NOW() + INTERVAL '30 days',
     'Online', 'Oficina de Innovación Digital', 15,
     'https://participa.deusto.es/piloto-campus-virtual', TRUE),

    ('Jornada de puertas abiertas — Vida Universitaria',
     'Participa organizando o proponiendo actividades para la próxima jornada de vida universitaria.',
     'campus_life',
     ARRAY['student'],
     NOW(), NOW() + INTERVAL '25 days',
     'Campus Bilbao', 'Equipo de Experiencia Estudiantil', 20,
     'https://participa.deusto.es/jornada-vida-universitaria', TRUE);
