/**
 * Development seed script for Kalyani - Construction Management.
 * Run with: npx ts-node supabase/seed/index.ts
 *
 * This inserts demo materials only — users/projects are created
 * through the app's auth flow during local development.
 */

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:54321'
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''

const supabase = createClient(supabaseUrl, supabaseKey)

const MATERIALS = [
  { name: 'Cement (OPC 53)', category: 'running', unit: 'bags', reorder_threshold: 100 },
  { name: 'Sand (River)', category: 'running', unit: 'cft', reorder_threshold: 500 },
  { name: 'Aggregate 20mm', category: 'running', unit: 'cft', reorder_threshold: 300 },
  { name: 'Aggregate 40mm', category: 'running', unit: 'cft', reorder_threshold: 200 },
  { name: 'Steel (8mm TMT)', category: 'running', unit: 'kg', reorder_threshold: 1000 },
  { name: 'Steel (10mm TMT)', category: 'running', unit: 'kg', reorder_threshold: 1000 },
  { name: 'Steel (12mm TMT)', category: 'running', unit: 'kg', reorder_threshold: 1000 },
  { name: 'Steel (16mm TMT)', category: 'running', unit: 'kg', reorder_threshold: 500 },
  { name: 'Steel (20mm TMT)', category: 'running', unit: 'kg', reorder_threshold: 500 },
  { name: 'Bricks (Class A)', category: 'running', unit: 'nos', reorder_threshold: 5000 },
  { name: 'Plywood 12mm', category: 'reusable', unit: 'sheets', reorder_threshold: 20 },
  { name: 'Plywood 18mm', category: 'reusable', unit: 'sheets', reorder_threshold: 10 },
  { name: 'MS Props', category: 'reusable', unit: 'nos', reorder_threshold: 50 },
  { name: 'Shuttering Plates', category: 'reusable', unit: 'nos', reorder_threshold: 30 },
  { name: 'Binding Wire', category: 'running', unit: 'kg', reorder_threshold: 50 },
  { name: 'PVC Pipe 4 inch', category: 'running', unit: 'mtrs', reorder_threshold: 100 },
  { name: 'Water', category: 'running', unit: 'KL', reorder_threshold: 50 },
  { name: 'Wood (Casuarina)', category: 'reusable', unit: 'bundle', reorder_threshold: 10 },
  { name: 'Nails (3 inch)', category: 'running', unit: 'kg', reorder_threshold: 10 },
  { name: 'Anti-termite Chemical', category: 'running', unit: 'ltr', reorder_threshold: 20 },
] as const

async function seed() {
  console.warn('Seeding materials...')
  const { error } = await supabase.from('materials').upsert(MATERIALS, { onConflict: 'name' })
  if (error) {
    console.error('Seed failed:', error.message)
    process.exit(1)
  }
  console.warn(`Inserted ${MATERIALS.length} materials.`)
  console.warn('Seed complete.')
}

seed()
