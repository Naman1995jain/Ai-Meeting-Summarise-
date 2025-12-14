import { Cpu, Zap, Bot, Sparkles } from "lucide-react";

export interface Model {
  name: string;
  url: string;
  logo: React.ComponentType<{ className?: string }>;
}

export const availableModels: Model[] = [
  {
    name: "T5",
    url: "t5",
    logo: Cpu,
  },
  {
    name: "NVIDIA",
    url: "nvidia",
    logo: Zap,
  },
  {
    name: "Gemini",
    url: "gemini",
    logo: Sparkles,
  },
  {
    name: "Gemini 2.5 Pro",
    url: "gemini-2-5-pro",
    logo: Sparkles,
  },
  {
    name: "Groq",
    url: "groq",
    logo: Bot,
  },
  /*
  {
    name: "Ollama",
    url: "ollama",
    logo: Bot,
  },
  */
];