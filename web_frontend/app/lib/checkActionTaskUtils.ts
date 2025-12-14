// Utility functions for check action task management
interface CheckActionTaskData {
  task_id: string;
  action_item_title: string;
  is_completed: number; // 0 or 1
}

interface CheckActionTaskResponse {
  id: string;
  user_id: string;
  task_id: string;
  action_item_title: string;
  is_completed: number;
  created_at: string;
  updated_at: string;
}

export class CheckActionTaskAPI {
  private static getHeaders(accessToken: string) {
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    };
  }

  static async toggleCheckActionTask(
    checkActionTaskData: CheckActionTaskData,
    accessToken: string
  ): Promise<CheckActionTaskResponse> {
    // Backend check-action-tasks endpoint removed — return a local stub so UI can update.
    const now = new Date().toISOString();
    return {
      id: `local-${Date.now()}`,
      user_id: 'local',
      task_id: checkActionTaskData.task_id,
      action_item_title: checkActionTaskData.action_item_title,
      is_completed: checkActionTaskData.is_completed,
      created_at: now,
      updated_at: now,
    } as CheckActionTaskResponse;
  }

  static async getCheckActionTasks(
    taskId?: string,
    accessToken?: string
  ): Promise<CheckActionTaskResponse[]> {
    // Backend endpoint removed — return empty list as a safe fallback.
    return [];
  }

  static async updateCheckActionTask(
    checkActionTaskId: string,
    isCompleted: number,
    accessToken: string
  ): Promise<CheckActionTaskResponse> {
    const now = new Date().toISOString();
    return {
      id: checkActionTaskId,
      user_id: 'local',
      task_id: undefined,
      action_item_title: '',
      is_completed: isCompleted,
      created_at: now,
      updated_at: now,
    } as CheckActionTaskResponse;
  }
}

// Helper function to get check action task status for a specific action item
export function getCheckActionTaskStatus(
  checkActionTasks: CheckActionTaskResponse[],
  actionItemTitle: string,
  taskId: string
): number {
  const checkActionTask = checkActionTasks.find(
    (cat) => cat.task_id === taskId && cat.action_item_title === actionItemTitle
  );
  return checkActionTask ? checkActionTask.is_completed : 0;
}

// Helper function to create check action task data
export function createCheckActionTaskData(
  actionItemTitle: string,
  isCompleted: number,
  taskId: string
): CheckActionTaskData {
  return {
    task_id: taskId,
    action_item_title: actionItemTitle,
    is_completed: isCompleted,
  };
}