'use client'

import { useRef, useState } from 'react'
import {
  FileText,
  FileSpreadsheet,
  FileImage,
  File as FileIcon,
  Upload,
  Trash2,
  Loader2,
  Download,
} from 'lucide-react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import {
  useDocuments,
  useUploadDocument,
  useDeleteDocument,
  useOpenDocument,
  type ProjectDocument,
} from '@/hooks/use-documents'
import { useUser } from '@/hooks/use-user'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import type { UserRole } from '@/types/roles'

interface DocumentsSectionProps {
  projectId: string
  userProjectRole: UserRole | null
}

function iconFor(mime: string | null, name: string) {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  if (mime?.startsWith('image/')) return FileImage
  if (mime === 'application/pdf' || ext === 'pdf') return FileText
  if (['xls', 'xlsx', 'csv'].includes(ext)) return FileSpreadsheet
  if (['doc', 'docx'].includes(ext)) return FileText
  return FileIcon
}

function formatSize(bytes: number | null) {
  if (bytes == null) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function DocumentsSection({ projectId, userProjectRole }: DocumentsSectionProps) {
  const { user } = useUser()
  const { data: documents, isLoading } = useDocuments(projectId)
  const uploadDocument = useUploadDocument(projectId)
  const deleteDocument = useDeleteDocument(projectId)
  const openDocument = useOpenDocument()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)

  // Every project member can contribute drawings and approvals.
  const canUpload = !!userProjectRole

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return
    if (!user) {
      toast.error('Please sign in again to upload')
      return
    }

    let uploaded = 0
    for (const file of Array.from(files)) {
      try {
        await uploadDocument.mutateAsync({ file, userId: user.id })
        uploaded++
      } catch {
        // The hook toasts the reason; stop so the user isn't flooded.
        break
      }
    }

    if (uploaded > 0) {
      toast.success(uploaded === 1 ? 'Document uploaded' : `${uploaded} documents uploaded`)
    }
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function canDelete(doc: ProjectDocument) {
    return (
      doc.uploaded_by === user?.id ||
      userProjectRole === 'owner' ||
      userProjectRole === 'project_manager'
    )
  }

  return (
    <div className="rounded-xl bg-surface-container p-5 inner-glow">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h3 className="font-headline text-base font-semibold text-on-surface">Documents</h3>
          <p className="mt-0.5 text-xs text-muted">
            Drawings, approvals, contracts and site paperwork
          </p>
        </div>
        {canUpload && (
          <Button
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            isLoading={uploadDocument.isPending}
          >
            <Upload className="h-4 w-4" />
            <span className="hidden sm:inline">Upload</span>
          </Button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.dwg,.zip,image/*"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {canUpload && (
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setIsDragging(false)
            handleFiles(e.dataTransfer.files)
          }}
          className={`mb-4 hidden rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors sm:block ${
            isDragging
              ? 'border-primary bg-primary/5 text-primary'
              : 'border-[rgba(56,58,55,0.5)] text-muted'
          }`}
        >
          <p className="text-sm">
            Drop files here, or{' '}
            <button
              onClick={() => fileInputRef.current?.click()}
              className="font-medium text-primary hover:text-primary-container"
            >
              browse
            </button>
          </p>
          <p className="mt-1 text-xs text-muted">PDF, images, Word, Excel or DWG · up to 25 MB</p>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      ) : !documents || documents.length === 0 ? (
        <div className="flex flex-col items-center gap-1.5 py-8 text-center">
          <FileText className="h-7 w-7 text-muted" />
          <p className="text-sm font-medium text-on-surface">No documents yet</p>
          <p className="text-xs text-muted">
            {canUpload
              ? 'Upload the first drawing or approval for this project.'
              : 'Nothing has been shared for this project.'}
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {documents.map((doc) => {
            const Icon = iconFor(doc.mime_type, doc.name)
            const isOpening = openDocument.isPending && openDocument.variables === doc.storage_path

            return (
              <li
                key={doc.id}
                className="flex items-center gap-3 rounded-lg bg-surface-container-high p-3"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </span>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-on-surface">{doc.name}</p>
                  <p className="truncate text-xs text-muted">
                    {[
                      formatSize(doc.size_bytes),
                      doc.uploader_name,
                      format(new Date(doc.created_at), 'd MMM yyyy'),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>

                <button
                  onClick={() => openDocument.mutate(doc.storage_path)}
                  disabled={isOpening}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-input hover:text-primary"
                  aria-label={`Open ${doc.name}`}
                >
                  {isOpening ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                </button>

                {canDelete(doc) && (
                  <button
                    onClick={() =>
                      deleteDocument.mutate({ id: doc.id, storagePath: doc.storage_path })
                    }
                    disabled={deleteDocument.isPending}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-error/10 hover:text-error"
                    aria-label={`Delete ${doc.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
