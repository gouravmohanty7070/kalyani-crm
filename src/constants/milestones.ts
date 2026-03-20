export interface TaskTemplate {
  title: string
  description?: string
}

export interface MilestoneTemplate {
  name: string
  sort_order: number
  tasks: TaskTemplate[]
}

export const MILESTONE_TEMPLATES: MilestoneTemplate[] = [
  {
    name: 'Foundation',
    sort_order: 1,
    tasks: [
      { title: 'TS Point Marking' },
      { title: 'Excavation' },
      { title: 'PCC (Plain Cement Concrete)' },
      { title: 'Anti-Termite Treatment' },
      { title: 'Footing Steel Placement' },
      { title: 'Footing Shuttering' },
      { title: 'Footing Concrete Pouring' },
      { title: 'Footing Deshuttering' },
      { title: 'Column PCC up to Ground Level' },
      { title: 'Column Steel (Starter Rod) Placement' },
      { title: 'Column Shuttering' },
      { title: 'Column Concrete Pouring' },
      { title: 'Sand Filling / Back Filling' },
    ],
  },
  {
    name: 'Tie Beam',
    sort_order: 2,
    tasks: [
      { title: 'Brick Soling' },
      { title: 'Tie Beam Steel Placement' },
      { title: 'Tie Beam Shuttering' },
      { title: 'Tie Beam Concrete Pouring' },
      { title: 'Column Extension Steel' },
      { title: 'Column Shuttering' },
      { title: 'Deshuttering' },
    ],
  },
  {
    name: 'Ground Floor',
    sort_order: 3,
    tasks: [
      { title: 'TS Marking for Column' },
      { title: 'Column Steel Placement' },
      { title: 'Column Shuttering' },
      { title: 'Column Concrete Pouring' },
      { title: 'Beam Bottom & Props Setup' },
      { title: 'Beam Steel Placement' },
      { title: 'Slab Shuttering' },
      { title: 'Slab Steel (Bottom Layer)' },
      { title: 'MEP Conduit & Insert Placement' },
      { title: 'Slab Steel (Top Layer / Chairs)' },
      { title: 'Deshuttering Roof Slab' },
    ],
  },
  {
    name: 'Floor Housekeeping',
    sort_order: 4,
    tasks: [
      { title: 'Debris Removal & Cleaning' },
      { title: 'Slab Level Checking' },
      { title: 'Column Level Marking for Next Floor' },
    ],
  },
  {
    name: 'Floor Brick Layout',
    sort_order: 5,
    tasks: [
      {
        title: 'External Walls Brickwork',
        description: 'All external boundary walls',
      },
      {
        title: 'Internal Partition Brickwork',
        description: 'All internal partition walls',
      },
      {
        title: 'Lintel / Chajja Casting',
        description: 'Lintel beams over openings',
      },
    ],
  },
  {
    name: 'Pre-Plaster Interior',
    sort_order: 6,
    tasks: [
      { title: 'Electrical Conduit Chasing & Laying' },
      { title: 'Plumbing Rough-in (Internal)' },
      { title: 'Window & Door Frame Installation' },
      { title: 'Waterproofing (Wet Areas)' },
      { title: 'Surface Preparation & Hacking' },
    ],
  },
]

export const DEFAULT_MILESTONE_NAMES = MILESTONE_TEMPLATES.map((m) => m.name)
