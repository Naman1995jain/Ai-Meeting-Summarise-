export interface AIModel {
    name: string;
    textEndpoint: string;
    audioEndpoint: string;
    logoUrl: string;
  }
  
  export const aiModels: AIModel[] = [
    {
      name: "NVIDIA",
      textEndpoint: "/nvidia/analyze/text",
      audioEndpoint: "/analyze/nvidia/audio",
      logoUrl: "/nvidia.png",
    },
    {
      name: "Gemini 2.0 Flash",
      textEndpoint: "/gemini/analyze/text",
      audioEndpoint: "/analyze/gemini/audio",
      logoUrl: "/gemini-color.png",
    },  
    {
      name: "Gemini 2.5 Pro",
      textEndpoint: "/gemini-2-5-pro/analyze/text",
      audioEndpoint: "/analyze/gemini-2-5-pro/audio",
      logoUrl: "/gemini-color.png",
    },
    /*
    {
      name: "Spacy",
      textEndpoint: "/spacy/analyze/text",
      audioEndpoint: "/analyze/spacy/audio",
      logoUrl: "/spacy.jpg",
    },
    */
    {
      name: "Groq",
      textEndpoint: "/groq/analyze/text",
      audioEndpoint: "/analyze/groq/audio",
      logoUrl: "/images.png",
    },
    /*
    {
      name: "Ollama",
      textEndpoint: "/ollama/analyze/text",
      audioEndpoint: "/analyze/ollama/audio",
      logoUrl: "/ollama.png",
    },
    */
  ];