// Field Scan: take a photo with the device camera, in the page. The picture
// is drawn to a canvas and handed over as an in-memory JPEG (no location or
// other metadata). The camera stops on capture, on close, on Escape, on any
// error and when the learner leaves the page. If the camera is refused,
// missing or not supported, a plain message points to the other ways in:
// choosing a photo, or just describing what you see.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { strings } from '../../content/strings'

const t = strings.fieldScan

/** Biggest side of a captured picture (pixels). A memory bound, not a science value. */
const MAX_SIDE = 4096

export function cameraSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function'
}

function cameraError(e: unknown): string {
  const name = (e as { name?: string } | null)?.name
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') return t.cameraDenied
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') return t.cameraNone
  return t.cameraFailed
}

export function CameraCapture({ onPhoto, retake }: { onPhoto: (file: File) => void; retake: boolean }) {
  const [phase, setPhase] = useState<'idle' | 'starting' | 'live'>('idle')
  const [problem, setProblem] = useState('')
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const openRef = useRef<HTMLButtonElement>(null)
  const takeRef = useRef<HTMLButtonElement>(null)
  const alive = useRef(true)
  const supported = cameraSupported()

  function stop() {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      stop()
    }
  }, [])

  useEffect(() => {
    const video = videoRef.current
    if (phase !== 'live' || !video || !streamRef.current) return
    video.srcObject = streamRef.current
    void video.play().catch(() => undefined)
    takeRef.current?.focus()
  }, [phase])

  async function open() {
    setProblem('')
    setPhase('starting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      if (!alive.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      streamRef.current = stream
      setPhase('live')
    } catch (e) {
      stop()
      if (!alive.current) return
      setProblem(cameraError(e))
      setPhase('idle')
    }
  }

  function close() {
    stop()
    setPhase('idle')
    requestAnimationFrame(() => openRef.current?.focus())
  }

  async function take() {
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) return
    const scale = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
    canvas.width = 0
    canvas.height = 0
    stop()
    if (!alive.current) return
    setPhase('idle')
    if (blob) onPhoto(new File([blob], 'camera.jpg', { type: 'image/jpeg' }))
    else setProblem(t.cameraFailed)
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.preventDefault()
      close()
    }
  }

  if (!supported) return <p className="fs-note" data-camera="unsupported">{t.cameraUnsupported}</p>

  return (
    <div className="fs-camera" data-camera={phase}>
      {phase === 'idle' && (
        <button type="button" ref={openRef} className="rc-btn rc-btn--sm" onClick={() => void open()}>
          {retake ? t.cameraRetake : t.cameraOpen}
        </button>
      )}
      {phase === 'starting' && <p role="status">{t.cameraStarting}</p>}
      {phase === 'live' && (
        <div className="fs-camera-live" role="group" aria-label={t.cameraView} onKeyDown={onKeyDown}>
          <video ref={videoRef} className="fs-camera-video" muted playsInline aria-label={t.cameraView} />
          <p className="fs-photo-actions">
            <button type="button" ref={takeRef} className="rc-btn rc-btn--primary rc-btn--sm" onClick={() => void take()}>
              {t.cameraTake}
            </button>
            <button type="button" className="rc-btn rc-btn--sm" onClick={close}>
              {t.cameraClose}
            </button>
          </p>
        </div>
      )}
      {problem && (
        <p className="coast-notice" role="alert" data-camera-problem>
          {problem}
        </p>
      )}
    </div>
  )
}
