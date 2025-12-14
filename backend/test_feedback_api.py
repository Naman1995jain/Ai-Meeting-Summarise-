"""
Test script for the new Task Feedback PUT API endpoint

This demonstrates how to use the new PUT /tasks/{task_id}/feedback endpoint
to set like (1), dislike (0), or clear (null) feedback on tasks.
"""

# Example API calls using the new endpoint:

# 1. Like a task (set feedback to 1)
"""
PUT http://localhost:8000/tasks/{task_id}/feedback
Headers:
  Authorization: Bearer YOUR_JWT_TOKEN
  Content-Type: application/json

Body:
{
  "feedback": 1
}

Response:
{
  "success": true,
  "task_id": "task-uuid",
  "feedback": 1,
  "message": "Task liked successfully"
}
"""

# 2. Dislike a task (set feedback to 0)
"""
PUT http://localhost:8000/tasks/{task_id}/feedback
Headers:
  Authorization: Bearer YOUR_JWT_TOKEN
  Content-Type: application/json

Body:
{
  "feedback": 0
}

Response:
{
  "success": true,
  "task_id": "task-uuid",
  "feedback": 0,
  "message": "Task disliked successfully"
}
"""

# 3. Clear/Remove feedback (set to null)
"""
PUT http://localhost:8000/tasks/{task_id}/feedback
Headers:
  Authorization: Bearer YOUR_JWT_TOKEN
  Content-Type: application/json

Body:
{
  "feedback": null
}

Response:
{
  "success": true,
  "task_id": "task-uuid",
  "feedback": null,
  "message": "Task feedback cleared successfully"
}
"""

# JavaScript/TypeScript example for frontend integration:
FRONTEND_EXAMPLE = """
// Function to update task feedback
async function updateTaskFeedback(taskId: string, feedback: number | null) {
  const token = localStorage.getItem('authToken'); // or however you store the token
  
  try {
    const response = await fetch(`http://localhost:8000/tasks/${taskId}/feedback`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ feedback })
    });
    
    if (!response.ok) {
      throw new Error('Failed to update feedback');
    }
    
    const data = await response.json();
    console.log(data.message); // "Task liked successfully" or similar
    return data;
  } catch (error) {
    console.error('Error updating feedback:', error);
    throw error;
  }
}

// Usage examples:
// Like a task
await updateTaskFeedback('task-123', 1);

// Dislike a task
await updateTaskFeedback('task-123', 0);

// Clear feedback
await updateTaskFeedback('task-123', null);

// React component example with like/dislike buttons:
const TaskFeedback = ({ taskId, currentFeedback }) => {
  const [feedback, setFeedback] = useState(currentFeedback);
  
  const handleLike = async () => {
    try {
      const newFeedback = feedback === 1 ? null : 1; // Toggle like
      await updateTaskFeedback(taskId, newFeedback);
      setFeedback(newFeedback);
    } catch (error) {
      console.error('Failed to like task');
    }
  };
  
  const handleDislike = async () => {
    try {
      const newFeedback = feedback === 0 ? null : 0; // Toggle dislike
      await updateTaskFeedback(taskId, newFeedback);
      setFeedback(newFeedback);
    } catch (error) {
      console.error('Failed to dislike task');
    }
  };
  
  return (
    <div className="flex gap-2">
      <button 
        onClick={handleLike}
        className={feedback === 1 ? 'text-blue-500' : 'text-gray-400'}
      >
        👍 Like
      </button>
      <button 
        onClick={handleDislike}
        className={feedback === 0 ? 'text-red-500' : 'text-gray-400'}
      >
        👎 Dislike
      </button>
    </div>
  );
};
"""

print("Task Feedback API Test Examples")
print("=" * 50)
print("\nAPI Endpoint: PUT /tasks/{task_id}/feedback")
print("\nRequest Schema:")
print("  - feedback: 1 (like) | 0 (dislike) | null (clear)")
print("\nResponse Schema:")
print("  - success: boolean")
print("  - task_id: string")
print("  - feedback: number | null")
print("  - message: string")
print("\n" + "=" * 50)
print("\nFrontend Integration Example:")
print(FRONTEND_EXAMPLE)
