"use client";

import { useState, useEffect } from 'react';
import { Loader2, BrainCircuit, Search, Sparkles, Telescope, BookOpen, Rocket } from 'lucide-react';

const loadingMessages = [
  { text: "Processing...", icon: <Loader2 className="animate-spin" /> },
  { text: "Diving into the text abyss...", icon: <Telescope /> },
  { text: "Summoning the knowledge spirits...", icon: <Sparkles /> },
  { text: "Reading between the lines...", icon: <BookOpen /> },
  { text: "Launching semantic rockets...", icon: <Rocket /> },
  { text: "Connecting neural pathways...", icon: <BrainCircuit /> },
  { text: "Looking for the point (we swear it's here somewhere)...", icon: <Search /> },
];

export default function LoadingPopup() {
  const [currentMessageIndex, setCurrentMessageIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentMessageIndex((prev) => (prev + 1) % loadingMessages.length);
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black">
      <div className="relative p-8 rounded-xl bg-gradient-to-br from-black via-gray-900 to-black border border-gray-800 shadow-2xl max-w-md w-full">
        {/* Animated gradient border */}
        <div className="absolute inset-0 rounded-xl p-[2px]">
          <div className="absolute inset-0 bg-gradient-to-r from-purple-600 to-blue-500 rounded-xl opacity-20 animate-gradient-rotate"></div>
        </div>
        
        <div className="flex flex-col items-center justify-center space-y-6 text-center relative z-10">
          <div className="text-5xl animate-bounce">
            {loadingMessages[currentMessageIndex].icon}
          </div>
          
          <h3 className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-blue-500 bg-clip-text text-transparent">
            AI is working its magic
          </h3>
          
          <p className="text-gray-300 text-lg">
            {loadingMessages[currentMessageIndex].text}
          </p>
          
          <div className="w-full bg-gray-800 rounded-full h-2.5 mt-4 overflow-hidden">
            <div 
              className="bg-gradient-to-r from-purple-500 to-blue-500 h-2.5 rounded-full transition-all duration-500 ease-in-out" 
              style={{ width: `${(currentMessageIndex + 1) * (100 / loadingMessages.length)}%` }}
            ></div>
          </div>
          
          <p className="text-sm text-gray-500 mt-2">
            This won't take long... probably
          </p>
        </div>
      </div>
    </div>
  );
}