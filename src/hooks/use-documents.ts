'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import {
  uploadProjectDocument,
  deleteProjectDocument,
  getProjectDocumentUrl,
} from '@/lib/storage'

export const DOCUMENTS_KEY = 'project-documents'

/** 25 MB, matching the bucket's file_size_limit. */
export const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024

export interface ProjectDocument {
  id: string
  project_id: string
  name: string
  description: string | null
  storage_path: string
  mime_type: string | null
  size_bytes: number | null
  uploaded_by: string
  created_at: string
  uploader_name: string | null
}

export function useDocuments(projectId: string) {
  const supabase = createClient()

  return useQuery({
    queryKey: [DOCUMENTS_KEY, projectId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('project_documents')
        .select(
          'id, project_id, name, description, storage_path, mime_type, size_bytes, uploaded_by, created_at, profiles(full_name)',
        )
        .eq('project_id', projectId)
        .order('created_at', { ascending: false })

      if (error) throw new Error(error.message)

      return (data ?? []).map((row) => {
        const { profiles, ...doc } = row
        return { ...doc, uploader_name: profiles?.full_name ?? null }
      }) as ProjectDocument[]
    },
    enabled: !!projectId,
  })
}

export function useUploadDocument(projectId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      file,
      userId,
      description,
    }: {
      file: File
      userId: string
      description?: string
    }) => {
      if (file.size > MAX_DOCUMENT_BYTES) {
        throw new Error(
          `"${file.name}" is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 25 MB.`,
        )
      }

      const { path } = await uploadProjectDocument(file, projectId)

      const supabase = createClient()
      const { error } = await supabase.from('project_documents').insert({
        project_id: projectId,
        name: file.name,
        description: description || null,
        storage_path: path,
        mime_type: file.type || null,
        size_bytes: file.size,
        uploaded_by: userId,
      })

      if (error) {
        // Don't leave an orphaned object behind if the row insert is rejected.
        await deleteProjectDocument(path)
        throw new Error(error.message)
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [DOCUMENTS_KEY, projectId] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Upload failed')
    },
  })
}

export function useDeleteDocument(projectId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, storagePath }: { id: string; storagePath: string }) => {
      const supabase = createClient()
      const { error } = await supabase.from('project_documents').delete().eq('id', id)
      if (error) throw new Error(error.message)
      await deleteProjectDocument(storagePath)
    },
    onSuccess: () => {
      toast.success('Document removed')
      queryClient.invalidateQueries({ queryKey: [DOCUMENTS_KEY, projectId] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to remove document')
    },
  })
}

/** Opens a private document through a short-lived signed URL. */
export function useOpenDocument() {
  return useMutation({
    mutationFn: (storagePath: string) => getProjectDocumentUrl(storagePath),
    onSuccess: (url) => {
      window.open(url, '_blank', 'noopener,noreferrer')
    },
    onError: () => {
      toast.error('Could not open this document')
    },
  })
}
