"use client";

import { useState } from "react";
import { Button } from "../components/ui/button";
import { Loader2, Send, Settings, Download, SquareCheckBig } from "lucide-react";
import AudioInput from "../components/audioinput";
import Link from "next/link";
import HoverHint from "../components/ui/hoverhint";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { availableModels, Model } from "../lib/summaryutils";
import LoadingPopup from "../components/popup";
import ProtectedRoute from "../components/ProtectedRoute";
// Define types for our API responses
interface SummaryResponse {
  summary: string;
  transcription?: string;
}

export default function MeetingsPage() {
  const [meetingText, setMeetingText] = useState("");
  const [summary, setSummary] = useState<string | null>(null);
  const [transcription, setTranscription] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'text' | 'audio'>('text');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<Model>(availableModels[0]);

  // Handle text submission
  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!meetingText.trim()) return;

    setIsLoading(true);
    setError(null);
    setSummary(null);
    setTranscription(null);

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/summarize/${selectedModel.url}/text`, {


        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ conversation: meetingText }),
      });

      if (!response.ok) {
        throw new Error(`API responded with status: ${response.status}`);
      }

      const data: SummaryResponse = await response.json();
      setSummary(data.summary);
    } catch (error) {
      console.error("Error summarizing meeting:", error);
      setError("Failed to summarize meeting. Please try again or check API connection.");
    } finally {
      setIsLoading(false);
    }
  };

  // Handle audio file submission
  const handleAudioSubmit = async (file: File) => {
    setIsLoading(true);
    setError(null);
    setSummary(null);
    setTranscription(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`http://127.0.0.1:8000/summarize/${selectedModel.url}/audio`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`API responded with status: ${response.status}`);
      }

      const data: SummaryResponse = await response.json();
      setSummary(data.summary);
      if (data.transcription) {
        setTranscription(data.transcription);
      }
    } catch (error) {
      console.error("Error processing audio:", error);
      setError("Failed to process audio. Please try again or check API connection.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ProtectedRoute>
      <main className="min-h-screen bg-black text-gray-100 p-4 md:p-8">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8 bg-[#232424] rounded-xl overflow-hidden">
            <div className="bg-[#3B3B3B] px-6 py-4 flex justify-between items-center">
              <h2 className="text-lg font-medium">Meeting Input</h2>
              <div className="flex items-center gap-4">
                <span className="text-sm text-gray-400">Model:</span>
                <Select
                  value={selectedModel.url}
                  onValueChange={(value) => {
                    const model = availableModels.find((m) => m.url === value);
                    if (model) setSelectedModel(model);
                  }}
                >
                  <SelectTrigger className="bg-[#1A1A1A] border-gray-800 text-gray-100 w-40">
                    <SelectValue placeholder="Select model" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1A1A1A] border-gray-800 text-gray-100">
                    {availableModels.map((model) => (
                      <SelectItem key={model.url} value={model.url}>
                        <div className="flex items-center gap-2">
                          <model.logo className="w-4 h-4" />
                          {model.name}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Input Type Tabs */}
            <div className="flex border-b border-gray-800">
              <button
                onClick={() => setActiveTab('text')}
                className={`flex-1 py-3 font-medium text-sm ${activeTab === 'text'
                    ? 'border-b-2 border-blue-500 text-blue-400'
                    : 'text-gray-400 hover:text-gray-300'
                  }`}
              >
                Text Input
              </button>
              <button
                onClick={() => setActiveTab('audio')}
                className={`flex-1 py-3 font-medium text-sm ${activeTab === 'audio'
                    ? 'border-b-2 border-blue-500 text-blue-400'
                    : 'text-gray-400 hover:text-gray-300'
                  }`}
              >
                Voice Input
              </button>
            </div>

            <div className="p-6">
              {activeTab === 'text' ? (
                <form onSubmit={handleTextSubmit}>
                  <textarea
                    className="w-full min-h-40 p-4 bg-[#1A1A1A] border border-gray-800 rounded-lg text-gray-100 focus:outline-none focus:ring-2 focus:ring-gray-700 resize-none"
                    placeholder="Paste your meeting transcript or conversation here..."
                    value={meetingText}
                    onChange={(e) => setMeetingText(e.target.value)}
                  />
                  <div className="flex justify-end mt-4">
                    <Button
                      type="submit"
                      disabled={isLoading || !meetingText.trim()}
                      className="bg-gray-800 hover:bg-gray-700 text-white rounded-lg px-6 py-2 flex items-center gap-2 disabled:opacity-50"
                    >
                      {isLoading ? (
                        <>
                          <LoadingPopup />
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>Summarize</span>
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              ) : (
                <AudioInput
                  onAudioCapture={handleAudioSubmit}
                  isProcessing={isLoading}
                />
              )}
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-8 p-4 border border-red-500 bg-red-500/10 rounded-lg text-red-400">
              {error}
            </div>
          )}

          {/* Transcription Section (only for audio input) */}
          {transcription && (
            <div className="mb-8 bg-[#232424] rounded-xl overflow-hidden">
              <div className="bg-[#3B3B3B] px-6 py-4 flex items-center gap-2">
                <selectedModel.logo className="w-5 h-5 text-gray-400" />
                <h2 className="text-lg font-medium">Transcription ({selectedModel.name})</h2>
              </div>
              <div className="p-6">
                <div className="bg-[#1A1A1A] border border-gray-800 rounded-lg p-4">
                  <div className="whitespace-pre-wrap">{transcription}</div>
                </div>
              </div>
            </div>
          )}

          {/* Results Section */}
          {summary && (
            <div className="bg-[#232424] rounded-xl overflow-hidden">
              <div className="bg-[#3B3B3B] px-6 py-4 flex items-center gap-2">
                <selectedModel.logo className="w-5 h-5 text-gray-400" />
                <h2 className="text-lg font-medium">Meeting Summary ({selectedModel.name})</h2>
              </div>
              <div className="p-6">
                <div className="bg-[#1A1A1A] border border-gray-800 rounded-lg p-4">
                  <div className="whitespace-pre-wrap">{summary}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </ProtectedRoute>
  );
}