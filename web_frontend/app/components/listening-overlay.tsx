"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

interface ListeningOverlayProps {
  // cancelled param will be true when user explicitly closed via the X button
  onClose: (cancelled?: boolean) => void;
  onFinish: (file: File) => Promise<void>;
}

export default function ListeningOverlay({ onClose, onFinish }: ListeningOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const cancelledRef = useRef<boolean>(false);
  const chunksRef = useRef<BlobPart[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  // Convert to WAV (same logic as audioinput)
  const audioBufferToWav = (buffer: AudioBuffer): ArrayBuffer => {
    const length = buffer.length;
    const numberOfChannels = buffer.numberOfChannels;
    const sampleRate = buffer.sampleRate;
    const bytesPerSample = 2; // 16-bit
    const blockAlign = numberOfChannels * bytesPerSample;
    const byteRate = sampleRate * blockAlign;
    const dataSize = length * blockAlign;
    const bufferSize = 44 + dataSize;

    const arrayBuffer = new ArrayBuffer(bufferSize);
    const view = new DataView(arrayBuffer);

    const writeString = (offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };

    writeString(0, 'RIFF');
    view.setUint32(4, bufferSize - 8, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numberOfChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, dataSize, true);

    let offset = 44;
    for (let i = 0; i < length; i++) {
      for (let channel = 0; channel < numberOfChannels; channel++) {
        const sample = Math.max(-1, Math.min(1, buffer.getChannelData(channel)[i]));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
        offset += 2;
      }
    }

    return arrayBuffer;
  };

  const convertToWav = async (blob: Blob): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const fileReader = new FileReader();

      fileReader.onload = async (e) => {
        try {
          const arrayBuffer = e.target?.result as ArrayBuffer;
          const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
          const wavBuffer = audioBufferToWav(audioBuffer);
          const wavBlob = new Blob([wavBuffer], { type: 'audio/wav' });
          resolve(wavBlob);
        } catch (error) {
          reject(error);
        }
      };

      fileReader.onerror = () => reject(new Error('File reading failed'));
      fileReader.readAsArrayBuffer(blob);
    });
  };

  // draw waveform
  const draw = () => {
    const canvas = canvasRef.current;
    const analyser = analyserRef.current;
    if (!canvas || !analyser) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // Use frequencyBinCount for the buffer length and draw in CSS pixels
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    analyser.getByteTimeDomainData(dataArray);

    // Use clientWidth/clientHeight for drawing coordinates (we scaled the ctx for DPR)
    const width = canvas.clientWidth || 600;
    const height = canvas.clientHeight || 160;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(0, 0, width, height);

    ctx.lineWidth = 4;
    ctx.strokeStyle = '#9b5cff';
    ctx.beginPath();
    const sliceWidth = width / bufferLength;
    let x = 0;
    for (let i = 0; i < bufferLength; i++) {
      const v = dataArray[i] / 128.0;
      // center waveform vertically
      const y = (v * height) / 2;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      x += sliceWidth;
    }
    ctx.lineTo(width, height / 2);
    ctx.stroke();

    rafRef.current = requestAnimationFrame(draw);
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      const audioCtx = audioContextRef.current;
      // Some browsers start the AudioContext in 'suspended' state; resume to ensure analysis runs
      if (audioCtx.state === 'suspended') {
        try { await audioCtx.resume(); } catch (e) { /* ignore */ }
      }
      analyserRef.current = audioCtx.createAnalyser();
      analyserRef.current.fftSize = 2048;
      sourceRef.current = audioCtx.createMediaStreamSource(stream);
      sourceRef.current.connect(analyserRef.current);

      // resize canvas for DPR
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.floor((canvas.clientWidth || 600) * dpr);
        canvas.height = Math.floor((canvas.clientHeight || 160) * dpr);
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.scale(dpr, dpr);
      }

      // media recorder
      let mimeType = 'audio/webm;codecs=opus';
      if ((MediaRecorder as any).isTypeSupported && (MediaRecorder as any).isTypeSupported('audio/webm;codecs=opus')) {
        mimeType = 'audio/webm;codecs=opus';
      }

      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        try {
          // If the user explicitly cancelled (clicked the close 'X') we skip processing
          if (cancelledRef.current) {
            cleanup();
            return;
          }

          const originalBlob = new Blob(chunksRef.current, { type: mimeType });
          let wavBlob: Blob;
          try {
            wavBlob = await convertToWav(originalBlob);
          } catch (err) {
            wavBlob = originalBlob;
          }

          const audioFile = new File([wavBlob], 'recording.wav', { type: 'audio/wav' });
          await onFinish(audioFile);
        } catch (err) {
          // swallow - parent may handle
          // eslint-disable-next-line no-console
          console.error('Error handling recorded audio in overlay:', err);
        } finally {
          cleanup();
        }
      };

  // reset cancelled flag when (re)starting
  cancelledRef.current = false;
  mediaRecorder.start();
      setIsRecording(true);
      draw();
      } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Could not start recording:', error);
      alert('Could not access microphone. Please check permissions.');
      // not a user cancel — pass false/undefined
      onClose(false);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const cleanup = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (sourceRef.current && analyserRef.current) {
      try { sourceRef.current.disconnect(); } catch (e) {}
    }
    if (audioContextRef.current) {
      try { audioContextRef.current.close(); } catch (e) {}
    }
    if (streamRef.current) {
      try { streamRef.current.getTracks().forEach((t) => t.stop()); } catch (e) {}
    }
    mediaRecorderRef.current = null;
    audioContextRef.current = null;
    analyserRef.current = null;
    sourceRef.current = null;
    rafRef.current = null;
    streamRef.current = null;
  };

  useEffect(() => {
    startRecording();
    return () => {
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-b from-blue-900/80 to-black/90">
      {/* Overlay content box */}
      <div className="w-full max-w-3xl px-6 py-12 text-center">
        <div className="mb-6 flex justify-center">
          <div className="w-64 h-40 bg-black/40 rounded-2xl overflow-hidden shadow-2xl">
            <canvas ref={canvasRef} style={{ width: '100%', height: '100%' }} />
          </div>
        </div>

        <h2 className="text-white text-2xl font-semibold mb-2">Listening…</h2>
        <p className="text-white/60 mb-6">Speak now — we'll analyze what you say when you stop.</p>

        <div className="flex items-center justify-center gap-4">
          {/* Red stop pill */}
          <button
            onClick={() => stopRecording()}
            className="bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-full flex items-center gap-3 shadow-lg"
            aria-label="Stop recording"
          >
            <span className="w-3 h-3 bg-white rounded-sm inline-block" />
            <span className="font-medium">Stop</span>
          </button>

          {/* White circular close button with X - mirrors the design in your screenshot */}
          <button
            onClick={() => { cancelledRef.current = true; stopRecording(); onClose(true); }}
            className="w-12 h-12 rounded-full bg-white text-black flex items-center justify-center shadow-xl"
            aria-label="Close overlay"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
