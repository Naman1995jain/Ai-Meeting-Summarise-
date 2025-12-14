// TaskFeedbackButtons.tsx
// Glass-style icon feedback buttons (Figma-inspired)

import { useState } from 'react';
import { ThumbsUp, ThumbsDown, Check } from 'lucide-react';

interface TaskFeedbackButtonsProps {
  taskId: string;
  initialFeedback: number | null; // 1 = like, 0 = dislike, null = no feedback
  authToken?: string | null;
}

export const TaskFeedbackButtons: React.FC<TaskFeedbackButtonsProps> = ({
  taskId,
  initialFeedback,
  authToken
}) => {
  const [feedback, setFeedback] = useState<number | null>(initialFeedback);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateFeedback = async (newFeedback: number | null) => {
    setLoading(true);
    setError(null);

    try {
      const resp = await fetch(`http://localhost:8000/tasks/${taskId}/feedback`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {})
        },
        body: JSON.stringify({ feedback: newFeedback })
      });

      if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({}));
        throw new Error(errBody.detail || 'Failed to update feedback');
      }

      const data = await resp.json();
      setFeedback(data.feedback === undefined ? newFeedback : data.feedback);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      console.error('Feedback update error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleLike = () => updateFeedback(feedback === 1 ? null : 1);
  const handleDislike = () => updateFeedback(feedback === 0 ? null : 0);

  // Styling notes:
  // - Glass container: subtle backdrop blur, semi-transparent border
  // - Idle icon: outline / white @ 60% (Figma sec2 white 60%)
  // - Active like: blue filled with check; active dislike: red filled with check

  return (
    <div className="flex items-center gap-3">
      {/* Like button (glass) */}
      <button
        aria-label="Like"
        onClick={handleLike}
        disabled={loading}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-md transition-all select-none focus:outline-none focus:ring-2 focus:ring-offset-1
          backdrop-blur-sm border border-white/10 bg-white/5
          ${loading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <div
          className={`relative flex items-center justify-center w-6 h-6 rounded-sm transition-all
            ${feedback === 1 ? 'bg-blue-600 text-white' : 'text-white/60'}`}
        >
          <ThumbsUp size={14} strokeWidth={2} />
          {feedback === 1 && (
            <span className="absolute -right-2 -top-2 bg-blue-700 rounded-full p-[1px]">
              <Check size={10} color="white" strokeWidth={3} />
            </span>
          )}
        </div>

        <span className={`text-sm font-medium ${feedback === 1 ? 'text-white' : 'text-white/80'}`}>
          Like
        </span>
      </button>

      {/* Dislike button (glass) */}
      <button
        aria-label="Dislike"
        onClick={handleDislike}
        disabled={loading}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-md transition-all select-none focus:outline-none focus:ring-2 focus:ring-offset-1
          backdrop-blur-sm border border-white/10 bg-white/5
          ${loading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <div
          className={`relative flex items-center justify-center w-6 h-6 rounded-sm transition-all
            ${feedback === 0 ? 'bg-red-600 text-white' : 'text-white/60'}`}
        >
          <ThumbsDown size={14} strokeWidth={2} />
          {feedback === 0 && (
            <span className="absolute -right-2 -top-2 bg-red-700 rounded-full p-[1px]">
              <Check size={10} color="white" strokeWidth={3} />
            </span>
          )}
        </div>

        <span className={`text-sm font-medium ${feedback === 0 ? 'text-white' : 'text-white/80'}`}>
          Dislike
        </span>
      </button>

      {error && <span className="text-sm text-red-300">{error}</span>}
    </div>
  );
};

export default TaskFeedbackButtons;
