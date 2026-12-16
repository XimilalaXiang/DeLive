import { FileAudio, Check, AlertCircle, Loader2, X, ArrowRight, RotateCw } from 'lucide-react'
import type { FileTranscriptionJob } from '../types/fileTranscription'
import { formatFileSize } from '../types/fileTranscription'
import { useUIStore } from '../stores/uiStore'

interface FileTranscriptionProgressProps {
  jobs: FileTranscriptionJob[]
  onCancel: (jobId: string) => void
  onResume?: (jobId: string) => void
  onOpenResult: (jobId: string) => void
  onRemove: (jobId: string) => void
}

export function FileTranscriptionProgress({
  jobs,
  onCancel,
  onResume,
  onOpenResult,
  onRemove,
}: FileTranscriptionProgressProps) {
  const { t } = useUIStore()

  const statusLabels = {
    queued: t.file?.statusQueued || 'Queued',
    uploading: t.file?.statusUploading || 'Uploading',
    transcribing: t.file?.statusTranscribing || 'Transcribing',
    completed: t.file?.statusCompleted || 'Completed',
    error: t.file?.statusError || 'Error',
    cancelled: t.file?.statusCancelled || 'Cancelled',
  }

  if (jobs.length === 0) return null

  const JobStatusIcon = ({ status }: { status: string }) => {
    switch (status) {
      case 'completed':
        return <Check className="h-4 w-4 text-emerald-500" />
      case 'error':
        return <AlertCircle className="h-4 w-4 text-destructive" />
      case 'cancelled':
        return <X className="h-4 w-4 text-muted-foreground" />
      default:
        return <Loader2 className="h-4 w-4 text-primary animate-spin" />
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        {t.file?.progressTitle || 'Transcription Tasks'}
      </p>
      {jobs.map((job) => (
        <div
          key={job.id}
          className={`flex items-center gap-3 rounded-lg border p-3 transition-all ${
            job.status === 'completed'
              ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-800/50 dark:bg-emerald-950/20'
              : job.status === 'error'
                ? 'border-destructive/30 bg-destructive/5'
                : 'border-border bg-card'
          }`}
        >
          <FileAudio className="h-4 w-4 text-muted-foreground flex-shrink-0" />

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-medium truncate">{job.fileName}</p>
              <span className="text-xs text-muted-foreground">{formatFileSize(job.fileSize)}</span>
            </div>

            <div className="mt-1 flex items-center gap-2">
              <JobStatusIcon status={job.status} />
                <span className="text-xs text-muted-foreground">
                  {statusLabels[job.status as keyof typeof statusLabels] || job.status}
                </span>
              {job.audioDurationMs && job.status === 'completed' && (
                <span className="text-xs text-muted-foreground">
                  · {Math.round(job.audioDurationMs / 1000)}s
                </span>
              )}
            </div>

            {(job.status === 'uploading' || job.status === 'transcribing' || job.status === 'queued') && (
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-500"
                  style={{ width: `${job.progress}%` }}
                />
              </div>
            )}

            {job.error && (
              <p className="mt-1 text-xs text-destructive truncate">{job.error}</p>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {job.status === 'completed' && job.sessionId && (
              <button
                onClick={() => onOpenResult(job.id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary hover:text-primary-foreground transition-all"
              >
                {t.file?.viewTranscript || 'View Transcript'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
            {(job.status === 'uploading' || job.status === 'transcribing' || job.status === 'queued') && (
              <button
                onClick={() => onCancel(job.id)}
                className="rounded-md p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                title={t.file?.cancel || 'Cancel'}
              >
                <X className="h-4 w-4" />
              </button>
            )}
            {onResume && job.status === 'error' && (
              (job.provider === 'soniox' && job.sonioxTranscriptionId)
              || (job.provider === 'gladia' && job.gladiaTranscriptionId)
              || (job.provider === 'assemblyai' && job.assemblyaiTranscriptionId)
            ) && (
              <button
                onClick={() => onResume(job.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-accent transition-colors"
                title={t.file?.resume || 'Resume'}
              >
                <RotateCw className="h-3.5 w-3.5" />
                {t.file?.resume || 'Resume'}
              </button>
            )}
            {(job.status === 'completed' || job.status === 'error' || job.status === 'cancelled') && (
              <button
                onClick={() => onRemove(job.id)}
                className="rounded-md p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                title={t.file?.remove || 'Remove'}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
