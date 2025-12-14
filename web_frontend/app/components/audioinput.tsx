"use client";

import { useState, useRef } from "react";
import { Button } from "./ui/button";
import { Mic, MicOff, Upload, X } from "lucide-react";

interface AudioInputProps {
  onAudioCapture: (file: File) => Promise<void>;
  isProcessing: boolean;
}

export default function AudioInput({ onAudioCapture, isProcessing }: AudioInputProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [audioURL, setAudioURL] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Convert blob to WAV format
  const convertToWav = async (blob: Blob): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const fileReader = new FileReader();
      
      fileReader.onload = async (e) => {
        try {
          const arrayBuffer = e.target?.result as ArrayBuffer;
          const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
          
          // Convert to WAV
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

  // Helper function to convert AudioBuffer to WAV format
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
    
    // WAV header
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
    
    // Convert audio data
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

  // Start recording audio
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Try to use WAV format if supported, otherwise fall back to available formats
      let mimeType = 'audio/webm;codecs=opus';
      if (MediaRecorder.isTypeSupported('audio/wav')) {
        mimeType = 'audio/wav';
      } else if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        mimeType = 'audio/webm;codecs=opus';
      } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
        mimeType = 'audio/mp4';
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
          
          // Convert to WAV format
          const wavBlob = await convertToWav(originalBlob);
          const audioURL = URL.createObjectURL(wavBlob);
          setAudioURL(audioURL);
          
          // Create a File object from the WAV Blob
          const audioFile = new File([wavBlob], "recording.wav", { type: 'audio/wav' });
          setUploadedFile(audioFile);
        } catch (error) {
          console.error("Error converting audio to WAV:", error);
          // Fallback to original format if conversion fails
          const originalBlob = new Blob(chunksRef.current, { type: mimeType });
          const audioURL = URL.createObjectURL(originalBlob);
          setAudioURL(audioURL);
          
          const audioFile = new File([originalBlob], "recording.webm", { type: mimeType });
          setUploadedFile(audioFile);
        }
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error("Error accessing microphone:", error);
      alert("Could not access microphone. Please check your browser permissions.");
    }
  };

  // Stop recording
  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      
      // Stop all audio tracks
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  // Handle file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Check if file type is audio
      if (!file.type.startsWith('audio/') && file.type !== 'video/webm') {
        alert("Please upload an audio file (MP3, WAV, WebM, etc.)");
        return;
      }
      
      setUploadedFile(file);
      setAudioURL(URL.createObjectURL(file));
    }
  };

  // Clear selected audio
  const clearAudio = () => {
    if (audioURL) {
      URL.revokeObjectURL(audioURL);
    }
    setAudioURL(null);
    setUploadedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Submit the audio file
  const submitAudio = async () => {
    if (uploadedFile && !isProcessing) {
      await onAudioCapture(uploadedFile);
      clearAudio();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 w-full items-stretch">
        {/* File Upload Button - overlay the invisible input to ensure iOS picks audio files reliably */}
        <div className="relative w-full sm:w-auto">
          <Button
            type="button"
            disabled={isRecording || isProcessing}
            className="bg-gray-800 hover:bg-gray-700 text-white rounded-lg px-4 py-2 flex items-center gap-2 justify-center w-full sm:w-auto"
          >
            <Upload className="w-4 h-4" />
            <span>Upload Audio</span>
          </Button>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept="audio/*,.mp3,.wav,.webm,.aac,.m4a,.flac,.ogg,.amr"
            className="absolute inset-0 w-full h-full opacity-0"
            aria-hidden="true"
          />
        </div>

        {/* Record Button */}
        {isRecording ? (
          <Button
            type="button"
            onClick={stopRecording}
            className="bg-red-600 hover:bg-red-700 text-white rounded-lg px-4 py-2 flex items-center gap-2 justify-center w-full sm:w-auto"
          >
            <MicOff className="w-4 h-4" />
            <span>Stop Recording</span>
          </Button>
        ) : (
          <Button
            type="button"
            onClick={startRecording}
            disabled={!!audioURL || isProcessing}
            className="bg-gray-800 hover:bg-gray-700 text-white rounded-lg px-4 py-2 flex items-center gap-2 justify-center w-full sm:w-auto"
          >
            <Mic className="w-4 h-4" />
            <span>Record Audio</span>
          </Button>
        )}
      </div>

      {/* Audio Preview */}
      {audioURL && (
        <div className="p-3 bg-gray-800 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-300">
              {uploadedFile ? uploadedFile.name : "Voice Recording (WAV)"}
            </span>
            <Button
              type="button"
              onClick={clearAudio}
              className="h-6 w-6 p-0 bg-gray-700 hover:bg-gray-600 rounded-full flex items-center justify-center"
            >
              <X className="w-3 h-3" />
            </Button>
          </div>
          <audio controls src={audioURL} className="w-full" />
          <div className="flex justify-end mt-2">
            <Button
              type="button"
              onClick={submitAudio}
              disabled={isProcessing}
              className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-2 text-sm"
            >
              {isProcessing ? "Processing..." : "Analyze Audio"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}