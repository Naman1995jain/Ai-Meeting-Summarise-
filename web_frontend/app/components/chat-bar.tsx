"use client";

import { useRef, useState, useEffect, useLayoutEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Mic, MicOff, Send, ChevronDown, Upload, X } from "lucide-react";
import ListeningOverlay from "./listening-overlay";
import { aiModels, AIModel } from "../lib/aimodels";

interface ChatBarProps {
  onSubmitText: (text: string, model: AIModel) => Promise<void>;
  onAudioFile: (file: File, model: AIModel) => Promise<void>;
  isProcessing: boolean;
  hide?: boolean;
}

export default function ChatBar({ onSubmitText, onAudioFile, isProcessing, hide = false }: ChatBarProps) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [selectedModel, setSelectedModel] = useState<AIModel>(aiModels[0]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [dropdownPos, setDropdownPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const selectorRef = useRef<HTMLButtonElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  // Allowed audio extensions (lowercase, without leading dot)
  const allowedAudioExtensions = new Set(["mp3", "wav", "webm", "aac", "m4a", "flac", "ogg", "amr"]);
  const [openUpwards, setOpenUpwards] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const rightControlsRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    // debug - ensure models are loaded
    // eslint-disable-next-line no-console
    console.log("ChatBar aiModels:", aiModels);
  }, []);

  // auto resize textarea when `text` changes (also handles clearing after submit)
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const max = 240; // px, clamp to avoid huge growth
    el.style.height = Math.min(el.scrollHeight, max) + 'px';
  }, [text]);

  // dynamically adjust textarea right padding so content never flows under the right controls
  useLayoutEffect(() => {
    const setPadding = () => {
      const ta = textareaRef.current;
      const rc = rightControlsRef.current;
      if (!ta) return;
      const rcWidth = rc ? rc.getBoundingClientRect().width : 0;
      const gap = 12; // px gap between text and controls
      // keep a sensible minimum so single-line text doesn't hug the border
      const padding = Math.max(16, Math.ceil(rcWidth + gap));
      ta.style.paddingRight = `${padding}px`;
    };

    // initial set
    setPadding();

    // Observe resize of the right controls (e.g., model name changes) and window resize
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && rightControlsRef.current) {
      ro = new ResizeObserver(() => setPadding());
      try { ro.observe(rightControlsRef.current); } catch (e) { ro = null; }
    }

    const onResize = () => setPadding();
    window.addEventListener('resize', onResize);

    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, [selectedModel, isDropdownOpen, isProcessing]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    // If a file was uploaded, process the audio on submit instead of text
    if (uploadedFile) {
      try {
        await onAudioFile(uploadedFile, selectedModel);
      } finally {
        // cleanup
        if (audioURL) {
          try { URL.revokeObjectURL(audioURL); } catch (e) {}
        }
        setUploadedFile(null);
        setAudioURL(null);
        try { if (fileRef.current) fileRef.current.value = ''; } catch (e) {}
      }
      return;
    }

    if (!text.trim()) return;
    await onSubmitText(text.trim(), selectedModel);
    setText("");
  };
  // Submit on Enter (without Shift). Shift+Enter should insert a newline.
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      // Call submit (no event) so it uses current text/uploadedFile state
      void handleSubmit();
    }
  };
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Basic runtime validation: check extension (fallback to MIME type when extension missing)
        const name = file.name || '';
        const ext = name.includes('.') ? name.split('.').pop()?.toLowerCase() : '';
        const type = (file.type || '').toLowerCase();

        const isExtAllowed = ext ? allowedAudioExtensions.has(ext) : false;
        const isTypeAllowed = type.startsWith('audio/') || ['audio/webm', 'audio/ogg'].includes(type);

        if (!isExtAllowed && !isTypeAllowed) {
          // Clear the input so the file picker can be re-used and give user feedback
          try { if (fileRef.current) fileRef.current.value = ''; } catch (e) {}
          // Provide a short warning — keep it non-blocking for accessibility
          // eslint-disable-next-line no-console
          console.warn('Unsupported file type selected:', file.name, file.type);
          alert('Unsupported file type. Please select an audio file: .mp3, .wav, .webm, .aac, .m4a, .flac, .ogg, or .amr');
          return;
        }

        // capture the actual input element before awaiting (React may recycle the event)
        // Do NOT auto-process. Save file locally and show filename — will be processed on Submit.
        try {
          // revoke old preview if any
          if (audioURL) try { URL.revokeObjectURL(audioURL); } catch (e) {}
          setUploadedFile(file);
          setAudioURL(URL.createObjectURL(file));
        } catch (err) {
          // still keep the file even if URL creation fails
          setUploadedFile(file);
        }
  };

  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [audioURL, setAudioURL] = useState<string | null>(null);
  const clearUploadedFile = () => {
    if (audioURL) {
      try { URL.revokeObjectURL(audioURL); } catch (e) {}
    }
    setUploadedFile(null);
    setAudioURL(null);
    try { if (fileRef.current) fileRef.current.value = ''; } catch (e) {}
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const onMicClick = () => {
    // open the full-screen listening UI (overlay) which handles recording
    // dispatch overlay events so other parts of the UI can react (hide cards/navbar state)
    try { window.dispatchEvent(new Event('overlay-open')); } catch (e) {}
    try { window.dispatchEvent(new Event('processing-start')); } catch (e) {}
    setShowListening(true);
  };

  const [showListening, setShowListening] = useState(false);

  // Authentication state: when unauthenticated we render a centered hero-style input
  const { data: session, status } = useSession();
  const isAuthenticated = status === "authenticated";

  // Recording helpers (adapted from audioinput.tsx)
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
    writeString(12, 'fmt ');48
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

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Determine mimeType
      let mimeType = 'audio/webm;codecs=opus';
      if ((MediaRecorder as any).isTypeSupported && (MediaRecorder as any).isTypeSupported('audio/wav')) {
        mimeType = 'audio/wav';
      } else if ((MediaRecorder as any).isTypeSupported && (MediaRecorder as any).isTypeSupported('audio/webm;codecs=opus')) {
        mimeType = 'audio/webm;codecs=opus';
      }

      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = async () => {
        try {
          const originalBlob = new Blob(chunksRef.current, { type: mimeType });

          // Try to convert to WAV
          let wavBlob: Blob;
          try {
            wavBlob = await convertToWav(originalBlob);
          } catch (err) {
            // fallback to original blob
            wavBlob = originalBlob;
          }

          const audioFile = new File([wavBlob], 'recording.wav', { type: 'audio/wav' });
          await onAudioFile(audioFile, selectedModel);
        } catch (error) {
          // eslint-disable-next-line no-console
          console.error('Error converting/handling recorded audio:', error);
        } finally {
          setIsRecording(false);
          // stop tracks
          if (mediaRecorderRef.current && (mediaRecorderRef.current as any).stream) {
            try { (mediaRecorderRef.current as any).stream.getTracks().forEach((t: any) => t.stop()); } catch (e) {}
          }
          mediaRecorderRef.current = null;
        }
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Error accessing microphone:', error);
      alert('Could not access microphone. Please check your browser permissions.');
    }
  };
  // Close dropdown on outside click, Escape, resize or scroll
  useEffect(() => {
    if (!isDropdownOpen) return;

    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (selectorRef.current && selectorRef.current.contains(target)) return;
      if (dropdownRef.current && dropdownRef.current.contains(target)) return;
      setIsDropdownOpen(false);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsDropdownOpen(false);
    };

    const onResize = () => setIsDropdownOpen(false);

    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);

    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
    };
  }, [isDropdownOpen]);

  return (
    <>
      {showListening && (
        <ListeningOverlay
          onClose={(cancelled?: boolean) => {
            setShowListening(false);
            try { window.dispatchEvent(new Event('overlay-close')); } catch (e) {}
            try { window.dispatchEvent(new Event('processing-end')); } catch (e) {}
            // If user explicitly cancelled via the X, navigate to home
            if (cancelled) {
              try { router.push('/'); } catch (e) { /* ignore navigation errors */ }
            }
          }}
          onFinish={async (file: File) => {
            // pass recorded file to parent handler and close overlay
            await onAudioFile(file, selectedModel);
            setShowListening(false);
            try { window.dispatchEvent(new Event('overlay-close')); } catch (e) {}
            try { window.dispatchEvent(new Event('processing-end')); } catch (e) {}
          }}
        />
      )}

  {isAuthenticated ? (
    <form onSubmit={handleSubmit} className="fixed left-0 right-0 bottom-3 sm:bottom-6 flex justify-center pointer-events-none z-40 px-2 sm:px-4" style={{ display: hide || showListening ? 'none' : 'flex' }}>
  <div className="pointer-events-auto w-full max-w-[640px] overflow-visible">
        <div
          className="rounded-[20px] sm:rounded-[25px] p-[1px] bg-gradient-to-r from-[#2563EB] via-[#B326BF] to-[#604FDF]"
          style={{ boxShadow: '0 -2px 10px 3px rgba(37,99,235,0.3)' }}
        >
            <div className={`relative flex flex-col bg-black rounded-[19px] sm:rounded-[24px] transition-all duration-300 ${uploadedFile ? 'p-[6px] sm:p-[10px] md:p-[12px] pb-[6px] sm:pb-[10px] md:pb-[12px]' : 'p-[6px] sm:p-[10px] md:p-[12px]'}`}>
            {/* Upload preview card - appears at top when file is selected */}
            {uploadedFile && (
              <div className="mb-3 bg-[#0b0b0d] border border-gray-800 rounded-lg px-3 py-2.5 flex items-center gap-3 animate-in fade-in slide-in-from-top-2 duration-200">
                {/* thumbnail removed - show filename and size only */}
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-200 truncate">{uploadedFile.name}</div>
                  <div className="text-xs text-gray-400 mt-0.5">{typeof uploadedFile.size === 'number' ? formatBytes(uploadedFile.size) : ''}</div>
                </div>
                <button 
                  type="button" 
                  onClick={clearUploadedFile} 
                  className="text-gray-400 hover:text-white hover:bg-gray-800 rounded-full p-1 transition-colors flex-shrink-0"
                  aria-label="Remove file"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Input row with controls */}
            <div className="relative flex items-end">
            {/* left controls - positioned absolute so textarea can start at the left border */}
            <div className="absolute left-0 bottom-0 flex items-center gap-2 sm:gap-1.5 md:gap-2 z-10">
              {/* Upload file button */}
          <div className="relative inline-flex flex-shrink-0 z-10" style={{ width: '40px', height: '40px' }}>
            <button
              type="button"
              // keep semantics: button provides visible affordance; input is overlaid to capture the tap on mobile
              className="w-10 h-10 sm:w-8 sm:h-8 md:w-9 md:h-9 lg:w-10 lg:h-10 rounded-full bg-[#0b0b0d] border border-gray-800 flex items-center justify-center text-white shadow-md hover:bg-[#1a1a1d] transition-colors"
              aria-label="Upload audio file"
              title="Upload audio file"
            >
              <Upload className="w-4 h-4 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4" />
            </button>

            {/* Invisible file input over the button - ensure it only covers the upload button and not neighboring controls */}
            <input
              ref={fileRef}
              type="file"
              accept=".mp3,.wav,.webm,.aac,.m4a,.flac,.ogg,.amr"
              onChange={handleFileChange}
              className="absolute inset-0 w-full h-full opacity-0"
              aria-hidden="true"
            />
          </div>
          {/* Microphone / record placeholder (currently opens file picker as well) */}
          <button
            type="button"
            onClick={onMicClick}
            className="w-10 h-10 sm:w-8 sm:h-8 md:w-9 md:h-9 lg:w-10 lg:h-10 rounded-full bg-[#0b0b0d] border border-gray-800 flex items-center justify-center text-white shadow-md hover:bg-[#1a1a1d] transition-colors z-20"
            aria-label="Record audio"
            title="Record audio"
          >
            <Mic className="w-4 h-4 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4" />
          </button>
            </div>

            <textarea
            ref={textareaRef}
            aria-label="Message input"
            value={text}
              onKeyDown={handleKeyDown}
            onChange={(e) => setText(e.target.value)}
            onInput={() => {
              // auto-resize: reset then set to scrollHeight (clamp to max)
              const el = textareaRef.current;
              if (!el) return;
              el.style.height = 'auto';
              const max = 200; // px max height ~ 12 lines
              el.style.height = Math.min(el.scrollHeight, max) + 'px';
            }}
            rows={1}
              placeholder="Start typing..."
                className="flex-1 w-full pl-[96px] sm:pl-[130px] md:pl-[145px] pr-[92px] sm:pr-[95px] md:pr-[115px] py-3 sm:py-2.5 md:py-3 bg-transparent outline-none text-white placeholder-white/40 text-base sm:text-base font-medium leading-[1.4] resize-none min-h-[48px] sm:min-h-[44px] md:min-h-[48px] max-h-[160px] sm:max-h-[180px] md:max-h-[200px] overflow-auto scrollbar-hide box-border"
          />

          {/* Model selector */}
          {/* right controls - positioned absolute on the right */}
          <div ref={rightControlsRef} className="absolute right-0 bottom-0 flex items-center gap-2 sm:gap-1.5 md:gap-2 z-10">
            <div className="relative flex-shrink-0">
            <button
              ref={selectorRef}
              type="button"
              onClick={() => {
        if (!isDropdownOpen && selectorRef.current) {
          const rect = selectorRef.current.getBoundingClientRect();
          // choose dropdown width (at least 160px, at most 320px)
          const minW = 140;
          const maxW = 280;
          const preferred = Math.max(minW, Math.min(rect.width * 2, maxW));
          // decide whether to open upwards based on available space
          const itemHeight = 44; // approx per item
          const dropdownHeight = Math.min(aiModels.length * itemHeight + 8, 400);
          const spaceBelow = window.innerHeight - rect.bottom;
          const shouldOpenUp = spaceBelow < dropdownHeight && rect.top > dropdownHeight;
          setOpenUpwards(shouldOpenUp);
          // align right edges of button and dropdown via width
          const left = rect.left + window.scrollX + rect.width - preferred;
          setDropdownPos({ top: rect.bottom + window.scrollY + 8, left, width: preferred });
                }
                setIsDropdownOpen(!isDropdownOpen);
              }}
              className="flex items-center gap-0.5 sm:gap-1 px-2 sm:px-2 md:px-2.5 py-1 sm:py-1.5 rounded-full bg-[#111214] border border-gray-800 text-gray-200 text-[10px] sm:text-xs md:text-sm hover:bg-[#1a1a1d] transition-colors flex-shrink-0 max-w-[120px] sm:max-w-none z-50"
            >
              <img src={selectedModel.logoUrl} alt={selectedModel.name} className="w-5 h-5 sm:w-3.5 sm:h-3.5 flex-shrink-0" />
              <span className="whitespace-nowrap overflow-hidden text-ellipsis max-w-[70px] md:max-w-[90px]">{selectedModel.name}</span>
              <ChevronDown className="w-2 h-2 sm:w-2.5 sm:h-2.5 md:w-3 md:h-3 text-gray-400 flex-shrink-0" />
            </button>

            {isDropdownOpen && dropdownPos && (
              <div
                ref={dropdownRef}
                style={{ width: dropdownPos.width }}
                className={`absolute right-0 ${openUpwards ? 'bottom-full mb-2' : 'top-full mt-2'} bg-[#0b0b0d] border border-gray-800 rounded-lg shadow-lg overflow-hidden z-50 max-h-[300px] overflow-y-auto`}
              >
                {aiModels.length === 0 ? (
                  <div className="px-4 py-3 text-sm text-gray-300">No models available</div>
                ) : (
                  aiModels.map((m) => (
                    <button
                      key={m.name}
                      type="button"
                      onClick={() => {
                        setSelectedModel(m);
                        setIsDropdownOpen(false);
                      }}
                      className={`w-full text-left flex items-center gap-2 sm:gap-3 px-2 sm:px-3 py-2 hover:bg-[#111214] transition-colors ${m.name === selectedModel.name ? 'bg-[#111214]' : ''}`}
                    >
                      <img src={m.logoUrl} alt={m.name} className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
                      <span className="text-xs sm:text-sm text-white truncate">{m.name}</span>
                    </button>
                  ))
                )}
              </div>
            )}
            </div>
            <button
              type="submit"
              disabled={isProcessing || (!text.trim() && !uploadedFile)}
              className="w-9 h-9 sm:w-8 sm:h-8 md:w-9 md:h-9 lg:w-10 lg:h-10 rounded-full bg-gradient-to-br from-[#4EA1FF] to-[#6C63FF] hover:from-[#6fb4ff] hover:to-[#7f6bff] flex items-center justify-center text-white shadow-lg disabled:opacity-50 transition-all flex-shrink-0"
              aria-label="Send"
            >
              <Send className="w-4 h-4 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4" />
            </button>
          </div>
          </div>
          </div>
        </div>
      </div>
    </form>
  ) : (
    // Unauthenticated: show a centered hero-style input with heading and decorative background
    <form
      onSubmit={handleSubmit}
      className="flex flex-col items-center justify-center pointer-events-none w-full"
      // Use viewport-based min-height so the hero truly centers in the visible area
      // subtract a bit to account for the navbar / header space so centering looks correct
      // move the hero slightly higher so heading/subhead sit closer to the chat input
      style={{ minHeight: 'calc(100vh - 240px)', display: hide || showListening ? 'none' : 'flex' }}
    >
      {/* Add bottom padding on mobile so the fixed bottom input pill doesn't overlap hero content */}
      <div className="pointer-events-auto w-full max-w-[920px] mx-auto px-6 pb-36 sm:pb-0">
  <div className="relative flex flex-col items-center gap-3">
          {/* Decorative blurred gradient / 'glow' behind the hero content (visual effect similar to provided image) */}
          <div aria-hidden className="absolute -top-28 w-full flex justify-center pointer-events-none -z-10">
            <div
              className="w-[760px] h-[300px] rounded-full opacity-60"
              style={{
                filter: 'blur(34px)',
                background: 'radial-gradient(circle at 20% 30%, rgba(37,99,235,0.28), rgba(179,38,191,0.22) 30%, rgba(96,79,223,0.18) 55%, transparent 70%)',
                boxShadow: '0 30px 120px -40px rgba(0,0,0,0.6)'
              }}
            />
          </div>

          {/* Heading and subtext to match the hero shown in the image */}
          <div className="flex flex-col items-center px-4 w-full max-w-[552px] -translate-y-5 sm:translate-y-0" style={{ gap: 12, height: 74 }}>
            {/* Figma: Plus Jakarta Sans, Bold/Display 2, weight 800, size 32px, line-height 120% */}
            <h2
              // hidden on mobile, visible on sm+ so desktop/web unchanged
              className="hidden sm:block text-[32px] font-extrabold leading-[1.2] tracking-[0px] text-white text-center w-full"
              style={{
                fontWeight: 800,
                letterSpacing: '0px'
              }}
            >
              Get to the point, <span style={{
                // gradient highlight for the emphasized word
                background: 'linear-gradient(90deg, rgba(255,255,255,1) 0%, rgba(201,224,255,1) 100%)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                color: 'transparent'
              }}>faster.</span>
            </h2>
            <p
              className="hidden sm:block text-[16px] font-medium leading-[1.5] text-white/60 text-center tracking-[0px]"
              style={{ width: 552, height: 24 }}
            >
              Summarize anything with text or voice. Smart, simple, and always private.
            </p>
          </div>

          {/* Subtle decorative 'grass' / wavy glow under the heading to echo the hero in the design */}
          <div aria-hidden className="mt-2 w-full flex justify-center pointer-events-none -z-10">
            <svg className="opacity-40" width="720" height="48" viewBox="0 0 720 48" fill="none" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet" style={{ filter: 'blur(6px)' }}>
              <defs>
                <linearGradient id="heroGrassGradient" x1="0" x2="1">
                  <stop offset="0" stopColor="#2549E8" stopOpacity="0.06" />
                  <stop offset="1" stopColor="#7B39D4" stopOpacity="0.06" />
                </linearGradient>
              </defs>
              <path d="M0 36 C20 12 40 12 60 36 C80 60 100 12 120 36 C140 60 160 12 180 36 C200 60 220 12 240 36 C260 60 280 12 300 36 C320 60 340 12 360 36 C380 60 400 12 420 36 C440 60 460 12 480 36 C500 60 520 12 540 36 C560 60 580 12 600 36 C620 60 640 12 660 36 C700 36 720 36 720 36" fill="url(#heroGrassGradient)" />
            </svg>
          </div>

          <button
            type="button"
            onClick={onMicClick}
            // Mobile: position the mic button just above the fixed chat pill (centered) with higher z-index to prevent overlap issues
            // Desktop (sm:): keep previous placement (static flow with -mt-12)
            className="w-16 h-16 rounded-full bg-gradient-to-br from-[#6C63FF] to-[#4EA1FF] flex items-center justify-center text-white shadow-2xl fixed left-1/2 bottom-[180px] transform -translate-x-1/2 z-30 sm:static sm:-mt-12 sm:z-auto"
            aria-label="Record audio"
          >
            <Mic className="w-6 h-6" />
          </button>

          <div
            // Mobile: make the hero input act like a bottom-centered pill; Desktop (sm:) remains static inside the hero
            className="fixed left-4 right-4 bottom-6 z-40 rounded-[20px] p-[1px] bg-gradient-to-r from-[#2563EB] via-[#B326BF] to-[#604FDF] w-auto sm:static sm:left-auto sm:right-auto sm:bottom-auto sm:rounded-[28px] sm:w-full sm:p-[1px]"
            style={{ boxShadow: '0 8px 30px -10px rgba(0,0,0,0.6)' }}
          >
            <div className={`relative flex flex-col bg-black rounded-[19px] sm:rounded-[26px] transition-all duration-300 ${uploadedFile ? 'p-[6px] sm:p-[18px]' : 'p-[6px] sm:p-[18px]'}`}>
              {/* Upload preview card - appears at top when file is selected */}
              {uploadedFile && (
                <div className="mb-3 bg-[#0b0b0d] border border-gray-800 rounded-lg px-3 py-2.5 flex items-center gap-3 animate-in fade-in slide-in-from-top-2 duration-200">
                  {/* thumbnail removed - show filename and size only */}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-gray-200 truncate">{uploadedFile.name}</div>
                    <div className="text-xs text-gray-400 mt-0.5">{typeof uploadedFile.size === 'number' ? formatBytes(uploadedFile.size) : ''}</div>
                  </div>
                  <button 
                    type="button" 
                    onClick={clearUploadedFile} 
                    className="text-gray-400 hover:text-white hover:bg-gray-800 rounded-full p-1 transition-colors flex-shrink-0"
                    aria-label="Remove file"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Input row with controls */}
              <div className="relative flex items-end gap-4">
              {/* reuse existing left controls, textarea, and right controls inside hero layout */}
              <div className="absolute left-0 bottom-0 flex items-center gap-2 sm:gap-3 z-10">
                <div className="relative">
                  <button
                    type="button"
                    className="w-10 h-10 sm:w-10 sm:h-10 rounded-full bg-[#0b0b0d] border border-gray-800 flex items-center justify-center text-white shadow-md hover:bg-[#1a1a1d] transition-colors"
                    aria-label="Upload audio file"
                    title="Upload audio file"
                  >
                    <Upload className="w-4 h-4 sm:w-4 sm:h-4" />
                  </button>

                  <input
                    ref={fileRef}
                    type="file"
                    accept=".mp3,.wav,.webm,.aac,.m4a,.flac,.ogg,.amr"
                    onChange={handleFileChange}
                    className="absolute inset-0 w-full h-full opacity-0"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <textarea
                ref={textareaRef}
                aria-label="Message input"
                value={text}
                onKeyDown={handleKeyDown}
                onChange={(e) => setText(e.target.value)}
                onInput={() => {
                  const el = textareaRef.current;
                  if (!el) return;
                  el.style.height = 'auto';
                  const max = 240;
                  el.style.height = Math.min(el.scrollHeight, max) + 'px';
                }}
                rows={1}
                placeholder="Start by writing or pasting your content..."
                  className="flex-1 min-w-0 w-full pl-12 sm:pl-14 pr-32 sm:pr-36 py-3 sm:py-4 bg-transparent outline-none text-white placeholder-white/40 text-base sm:text-base font-medium leading-[1.4] resize-none min-h-[48px] sm:min-h-[64px] max-h-[200px] sm:max-h-[360px] overflow-auto scrollbar-hide"
              />

              <div ref={rightControlsRef} className="absolute right-0 bottom-0 flex items-center gap-2 sm:gap-2.5 z-10">
                <div className="relative">
                  <button
                    ref={selectorRef}
                    type="button"
                    onClick={() => {
                      if (!isDropdownOpen && selectorRef.current) {
                        const rect = selectorRef.current.getBoundingClientRect();
                        const minW = 160;
                        const maxW = 320;
                        const preferred = Math.max(minW, Math.min(rect.width, maxW));
                        const itemHeight = 44;
                        const dropdownHeight = Math.min(aiModels.length * itemHeight + 8, 400);
                        const spaceBelow = window.innerHeight - rect.bottom;
                        const shouldOpenUp = spaceBelow < dropdownHeight && rect.top > dropdownHeight;
                        setOpenUpwards(shouldOpenUp);
                        const left = rect.left + window.scrollX + rect.width - preferred;
                        setDropdownPos({ top: rect.bottom + window.scrollY + 8, left, width: preferred });
                      }
                      setIsDropdownOpen(!isDropdownOpen);
                    }}
                    className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-full bg-[#111214] border border-gray-800 text-gray-200 text-xs sm:text-sm flex-shrink-0 z-50"
                  >
                    <img src={selectedModel.logoUrl} alt={selectedModel.name} className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
                    <span className="whitespace-nowrap overflow-hidden text-ellipsis max-w-[70px] sm:max-w-[90px]">{selectedModel.name}</span>
                    <ChevronDown className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-gray-400" />
                  </button>

                  {isDropdownOpen && dropdownPos && (
                    <div
                      ref={dropdownRef}
                      style={{ width: dropdownPos.width }}
                      className={`absolute right-0 ${openUpwards ? 'bottom-full mb-2' : 'top-full mt-2'} bg-[#0b0b0d] border border-gray-800 rounded-lg shadow-lg overflow-hidden z-[100] max-h-[280px] sm:max-h-[320px] overflow-y-auto`}
                    >
                      {aiModels.length === 0 ? (
                        <div className="px-4 py-3 text-sm text-gray-300">No models available</div>
                      ) : (
                        aiModels.map((m) => (
                          <button
                            key={m.name}
                            type="button"
                            onClick={() => {
                              setSelectedModel(m);
                              setIsDropdownOpen(false);
                            }}
                            className={`w-full text-left flex items-center gap-2 sm:gap-3 px-3 py-2.5 sm:py-2 hover:bg-[#111214] ${m.name === selectedModel.name ? 'bg-[#111214]' : ''}`}
                          >
                            <img src={m.logoUrl} alt={m.name} className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
                            <span className="text-xs sm:text-sm text-white truncate">{m.name}</span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isProcessing || (!text.trim() && !uploadedFile)}
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white text-black flex items-center justify-center shadow-lg disabled:opacity-50 self-end flex-shrink-0"
                  aria-label="Send"
                >
                  <Send className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              </div>
            </div>
            </div>
          </div>
        </div>
      </div>
    </form>
  )}
    </>
  );
}
