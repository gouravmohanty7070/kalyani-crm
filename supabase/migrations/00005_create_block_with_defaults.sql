-- RPC function: create a block and auto-populate it with the standard
-- civil construction milestone + checklist task templates.
-- Called from the client as: supabase.rpc('create_block_with_defaults', {...})

CREATE OR REPLACE FUNCTION create_block_with_defaults(
  p_project_id UUID,
  p_block_name TEXT,
  p_sort_order INTEGER DEFAULT 0
)
RETURNS UUID AS $$
DECLARE
  v_block_id UUID;
  v_milestone_id UUID;
  v_milestone_order INTEGER := 0;
  v_task_order INTEGER;
BEGIN
  -- Create the block
  INSERT INTO blocks (id, project_id, name, sort_order)
  VALUES (gen_random_uuid(), p_project_id, p_block_name, p_sort_order)
  RETURNING id INTO v_block_id;

  -- Foundation
  INSERT INTO milestones (id, block_id, name, sort_order, status)
  VALUES (gen_random_uuid(), v_block_id, 'Foundation', v_milestone_order, 'pending')
  RETURNING id INTO v_milestone_id;

  v_task_order := 0;
  INSERT INTO checklist_tasks (id, milestone_id, title, sort_order, status) VALUES
    (gen_random_uuid(), v_milestone_id, 'TS - Point Marking', v_task_order, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Excavation', v_task_order + 1, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Footing', v_task_order + 2, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Sand Filling', v_task_order + 3, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Footing PCC', v_task_order + 4, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'T.S Marking For Column', v_task_order + 5, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Steel Bar Bending (Footing & Column)', v_task_order + 6, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Steel Bar Fixing', v_task_order + 7, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Footing Shuttering', v_task_order + 8, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Foot Casting', v_task_order + 9, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Short Column Casting', v_task_order + 10, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Deshuttering', v_task_order + 11, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Sand Filling / Back Filling', v_task_order + 12, 'pending');

  v_milestone_order := v_milestone_order + 1;

  -- Tie Beam
  INSERT INTO milestones (id, block_id, name, sort_order, status)
  VALUES (gen_random_uuid(), v_block_id, 'Tie Beam', v_milestone_order, 'pending')
  RETURNING id INTO v_milestone_id;

  v_task_order := 0;
  INSERT INTO checklist_tasks (id, milestone_id, title, sort_order, status) VALUES
    (gen_random_uuid(), v_milestone_id, 'Brick Soling', v_task_order, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Steel Bar Bending', v_task_order + 1, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Shuttering', v_task_order + 2, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Tie Beam Casting', v_task_order + 3, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Sand Compaction', v_task_order + 4, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Floor PCC', v_task_order + 5, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Deshuttering', v_task_order + 6, 'pending');

  v_milestone_order := v_milestone_order + 1;

  -- Ground Floor
  INSERT INTO milestones (id, block_id, name, sort_order, status)
  VALUES (gen_random_uuid(), v_block_id, 'Ground Floor', v_milestone_order, 'pending')
  RETURNING id INTO v_milestone_id;

  v_task_order := 0;
  INSERT INTO checklist_tasks (id, milestone_id, title, sort_order, status) VALUES
    (gen_random_uuid(), v_milestone_id, 'T.S Marking for Column', v_task_order, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'T.S Marking for Slab', v_task_order + 1, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Steel Bar Bending', v_task_order + 2, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Column Shuttering', v_task_order + 3, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Column Casting', v_task_order + 4, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Roof Slab Shuttering', v_task_order + 5, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Steel Bar Bending (Slab)', v_task_order + 6, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Electric Wiring Pipe Installation', v_task_order + 7, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Roof Slab Casting', v_task_order + 8, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Water Ponding', v_task_order + 9, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Deshuttering Roof Slab (after 10 days)', v_task_order + 10, 'pending');

  v_milestone_order := v_milestone_order + 1;

  -- Floor Housekeeping (no tasks)
  INSERT INTO milestones (id, block_id, name, sort_order, status)
  VALUES (gen_random_uuid(), v_block_id, 'Floor Housekeeping / Scrap Collection', v_milestone_order, 'pending');

  v_milestone_order := v_milestone_order + 1;

  -- Floor Brick Layout
  INSERT INTO milestones (id, block_id, name, sort_order, status)
  VALUES (gen_random_uuid(), v_block_id, 'Floor Brick Layout', v_milestone_order, 'pending')
  RETURNING id INTO v_milestone_id;

  v_task_order := 0;
  INSERT INTO checklist_tasks (id, milestone_id, title, sort_order, status) VALUES
    (gen_random_uuid(), v_milestone_id, 'Brick Joint', v_task_order, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Lintal - Steel Bar Bending', v_task_order + 1, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Lintal - Shuttering', v_task_order + 2, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Lintal - Casting', v_task_order + 3, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Wall Complete', v_task_order + 4, 'pending');

  v_milestone_order := v_milestone_order + 1;

  -- Pre-Plaster (Interior)
  INSERT INTO milestones (id, block_id, name, sort_order, status)
  VALUES (gen_random_uuid(), v_block_id, 'Pre-Plaster (Interior)', v_milestone_order, 'pending')
  RETURNING id INTO v_milestone_id;

  v_task_order := 0;
  INSERT INTO checklist_tasks (id, milestone_id, title, sort_order, status) VALUES
    (gen_random_uuid(), v_milestone_id, 'Wall Electric Wiring', v_task_order, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Door/Window Installation', v_task_order + 1, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Chicken Mesh Fixing', v_task_order + 2, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Ceiling Slab Chipping', v_task_order + 3, 'pending'),
    (gen_random_uuid(), v_milestone_id, 'Plaster', v_task_order + 4, 'pending');

  RETURN v_block_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
