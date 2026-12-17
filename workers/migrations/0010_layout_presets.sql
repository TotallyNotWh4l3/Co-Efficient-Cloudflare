-- Initial empty default presets; richer presets can be added later.
INSERT INTO layout_resources (id,scope,device,name,data,updated_at) VALUES
('default-desktop','preset','desktop','Default','{"schemaVersion":2,"canvas":{"width":1920,"height":1080},"modules":[],"gap":16,"padding":16}',strftime('%Y-%m-%dT%H:%M:%fZ','now')),
('default-phone','preset','phone','Default','{"schemaVersion":2,"canvas":{"width":1080,"height":1920},"modules":[],"gap":16,"padding":16}',strftime('%Y-%m-%dT%H:%M:%fZ','now'));
