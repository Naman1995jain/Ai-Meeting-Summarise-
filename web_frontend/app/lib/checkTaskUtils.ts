// Utility functions for check task management
interface CheckTaskData {
  task_id?: string;
  subtask_id?: string;
  item_type: 'task' | 'subtask' | 'action_item';
  item_title: string;
  is_completed: number; // 0 or 1
}

interface CheckTaskResponse {
  id: string;
  user_id: string;
  task_id?: string;
  subtask_id?: string;
  item_type: string;
  item_title: string;
  is_completed: number;
  created_at: string;
  updated_at: string;
}

export class CheckTaskAPI {
  private static getHeaders(accessToken: string) {
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    };
  }

  static async toggleCheckTask(
    checkTaskData: CheckTaskData,
    accessToken: string
  ): Promise<CheckTaskResponse> {
    // Backend check-tasks endpoint has been removed. Provide a lightweight
    // local fallback so the UI continues to work offline/local-only.
    const now = new Date().toISOString();
    return {
      id: `local-${Date.now()}`,
      user_id: 'local',
      task_id: checkTaskData.task_id,
      subtask_id: checkTaskData.subtask_id,
      item_type: checkTaskData.item_type,
      item_title: checkTaskData.item_title,
      is_completed: checkTaskData.is_completed,
      created_at: now,
      updated_at: now,
    } as CheckTaskResponse;
  }

  static async getCheckTasks(
    taskId?: string,
    accessToken?: string
  ): Promise<CheckTaskResponse[]> {
    // Removed backend endpoint — return an empty list as fallback.
    // Consumers should gracefully handle empty arrays.
    return [];
  }

  static async updateCheckTask(
    checkTaskId: string,
    isCompleted: number,
    accessToken: string
  ): Promise<CheckTaskResponse> {
    // Provide a local stubbed response so callers can update UI immediately.
    const now = new Date().toISOString();
    return {
      id: checkTaskId,
      user_id: 'local',
      task_id: undefined,
      subtask_id: undefined,
      item_type: 'task',
      item_title: '',
      is_completed: isCompleted,
      created_at: now,
      updated_at: now,
    } as CheckTaskResponse;
  }
}

// Helper function to get check task status for a specific item
export function getCheckTaskStatus(
  checkTasks: CheckTaskResponse[],
  itemType: string,
  itemTitle: string,
  taskId?: string,
  subtaskId?: string
): number {
  const checkTask = checkTasks.find(ct => 
    ct.item_type === itemType &&
    ct.item_title === itemTitle &&
    (taskId ? ct.task_id === taskId : true) &&
    (subtaskId ? ct.subtask_id === subtaskId : true)
  );
  
  return checkTask ? checkTask.is_completed : 0;
}

// Helper function to create check task data
export function createCheckTaskData(
  itemType: 'task' | 'subtask' | 'action_item',
  itemTitle: string,
  isCompleted: number,
  taskId?: string,
  subtaskId?: string
): CheckTaskData {
  return {
    task_id: taskId,
    subtask_id: subtaskId,
    item_type: itemType,
    item_title: itemTitle,
    is_completed: isCompleted,
  };
}