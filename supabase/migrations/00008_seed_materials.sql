-- Seed the materials master list with common construction materials
INSERT INTO materials (id, name, category, unit, reorder_threshold) VALUES
  -- Running materials
  (gen_random_uuid(), 'Cement', 'running', 'bags', 50),
  (gen_random_uuid(), 'Sand', 'running', 'cubic ft', 100),
  (gen_random_uuid(), 'Steel Bar', 'running', 'kg', 200),
  (gen_random_uuid(), 'Brick', 'running', 'nos', 1000),
  (gen_random_uuid(), 'Aggregate 10mm', 'running', 'cubic ft', 50),
  (gen_random_uuid(), 'Aggregate 20mm', 'running', 'cubic ft', 50),
  (gen_random_uuid(), 'Aggregate 40mm', 'running', 'cubic ft', 30),
  (gen_random_uuid(), 'Cover Block', 'running', 'nos', 100),
  (gen_random_uuid(), 'Binding Wire', 'running', 'kg', 20),
  (gen_random_uuid(), 'Chicken Mesh', 'running', 'sq ft', 200),
  (gen_random_uuid(), 'Plaster Sand', 'running', 'cubic ft', 100),
  (gen_random_uuid(), 'Chemical for Brick', 'running', 'litre', 20),
  (gen_random_uuid(), 'Shuttering Oil', 'running', 'litre', 10),
  (gen_random_uuid(), 'Wiring Pipe', 'running', 'metre', 100),
  (gen_random_uuid(), 'Nails', 'running', 'bags', 5),
  (gen_random_uuid(), 'Hessen Cloth', 'running', 'metre', 50),
  (gen_random_uuid(), 'Electrical Wire', 'running', 'metre', 100),
  (gen_random_uuid(), 'Green Net', 'running', 'sq ft', 200),
  -- Reusable materials/tools
  (gen_random_uuid(), 'Plywood (Shuttering)', 'reusable', 'nos', 5),
  (gen_random_uuid(), 'Staging Material', 'reusable', 'set', 2),
  (gen_random_uuid(), 'Steel Cutter Machine 14"', 'reusable', 'nos', 1),
  (gen_random_uuid(), 'Needle Machine', 'reusable', 'nos', 1),
  (gen_random_uuid(), 'Needle Pipe', 'reusable', 'nos', 1),
  (gen_random_uuid(), 'Plate Vibrator', 'reusable', 'nos', 1),
  (gen_random_uuid(), 'Breaker 13kg', 'reusable', 'nos', 1),
  (gen_random_uuid(), 'Water Tank 1000L', 'reusable', 'nos', 1),
  (gen_random_uuid(), 'Helmet', 'reusable', 'nos', 10),
  (gen_random_uuid(), 'Safety Jacket', 'reusable', 'nos', 10),
  (gen_random_uuid(), 'Gloves', 'reusable', 'pairs', 10),
  (gen_random_uuid(), 'GC Sheet', 'reusable', 'nos', 10);

-- RLS: all authenticated users can read materials (it's a reference table)
ALTER TABLE materials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can read materials" ON materials;
CREATE POLICY "Authenticated users can read materials"
  ON materials FOR SELECT
  USING (auth.uid() IS NOT NULL);
