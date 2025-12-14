"use client";

import { useState, useRef, useEffect} from "react";
import { Button } from "./ui/button";
import { Loader2, Send, ChevronDown } from "lucide-react";
import AudioInput from "./audioinput";
import { aiModels, AIModel } from "../lib/aimodels";

interface InputFormProps {
  onSubmit: (content: string, model: AIModel) => Promise<void>;
  onAudioSubmit: (file: File, model: AIModel) => Promise<void>;
  isLoading: boolean;
}

export default function InputForm({ onSubmit, onAudioSubmit, isLoading }: InputFormProps) {
  const [content, setContent] = useState("");
  const [activeTab, setActiveTab] = useState<'text' | 'audio'>('text');
  const [selectedModel, setSelectedModel] = useState<AIModel>(aiModels[0]); // Default to first model
  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false);
  const modelDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent | TouchEvent) {
      if (!modelDropdownRef.current) return;
      if (!(e.target instanceof Node)) return;
      if (!modelDropdownRef.current.contains(e.target)) {
        setIsModelDropdownOpen(false);
      }
    }

    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setIsModelDropdownOpen(false);
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;

    await onSubmit(content, selectedModel);
    setContent("");
  };

  const handleAudioSubmit = async (file: File) => {
    await onAudioSubmit(file, selectedModel);
  };

  return (
  <div className="mb-6 sm:mb-8 bg-[#232424] rounded-xl overflow-visible w-full max-w-full box-border">
      <div className="bg-[#3B3B3B] px-4 sm:px-6 py-3 sm:py-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-0 w-full overflow-hidden">
        <h2 className="text-base sm:text-lg font-medium font-roboto-serif truncate w-full sm:w-auto">What did you work on today?</h2>

        <div className="relative group w-full sm:w-auto flex-shrink-0" ref={modelDropdownRef}>
          <div
            className="flex items-center gap-2 bg-[#1A1A1A] border border-gray-800 rounded-lg pl-3 pr-2 py-2 text-gray-100 cursor-pointer hover:bg-[#2A2A2A] transition-colors w-full sm:w-auto min-w-0"
            onClick={() => setIsModelDropdownOpen(!isModelDropdownOpen)}
          >
            <img
              src={selectedModel.logoUrl}
              alt={`${selectedModel.name} logo`}
              className="w-5 h-5 object-contain"
            />
            <span className="mr-1 flex-1 sm:flex-none">{selectedModel.name}</span>
            <ChevronDown className="w-4 h-4 text-gray-400 transition-transform group-hover:rotate-180" />
          </div>

          {/* Dropdown content */}
          {isModelDropdownOpen && (
            <div className="absolute right-0 mt-1 w-full min-w-[200px] bg-[#1A1A1A] border border-gray-800 rounded-lg shadow-lg z-50 max-h-56 overflow-auto">
              {aiModels.map((model) => (
                <div
                  key={model.name}
                  onClick={() => {
                    setSelectedModel(model);
                    setIsModelDropdownOpen(false);
                  }}
                  className={`flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-[#2A2A2A] transition-colors ${model.name === selectedModel.name ? 'bg-[#2A2A2A]' : ''
                    }`}
                >
                  <img
                    src={model.logoUrl}
                    alt={`${model.name} logo`}
                    className="w-5 h-5 object-contain"
                  />
                  <span className="flex-1">{model.name}</span>
                  {model.name === selectedModel.name && (
                    <span className="text-xs text-gray-400">Current</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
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

      <div className="p-4 sm:p-6">
        {activeTab === 'text' ? (
          <form onSubmit={handleSubmit}>
            <textarea
              className="w-full min-h-32 p-3 sm:p-4 bg-[#1A1A1A] border border-gray-800 rounded-lg text-gray-100 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-gray-700 resize-none"
              placeholder="Today I worked on the authentication module for the Graphos project. I spent about 2 hours and 20 minutes implementing OAuth integration and refining the design system..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
            <div className="flex justify-end mt-4">
              <Button
                type="submit"
                disabled={isLoading || !content.trim()}
                className="bg-gray-800 hover:bg-gray-700 text-white rounded-lg px-4 sm:px-6 py-2 flex items-center gap-2 disabled:opacity-50 text-sm sm:text-base"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processing</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Analyze</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        ) : (
          <AudioInput onAudioCapture={handleAudioSubmit} isProcessing={isLoading} />
        )}
      </div>
    </div>
  );
}