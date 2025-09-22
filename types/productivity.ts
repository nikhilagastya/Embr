export interface Alarm {
  id: string;
  name: string;
  time: string; // HH:MM format
  enabled: boolean;
  days: number[]; // 0-6 (Sunday-Saturday)
  sound: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CountdownTimer {
  id: string;
  name: string;
  duration: number; // in seconds
  remainingTime: number; // in seconds
  isActive: boolean;
  isPaused: boolean;
  createdAt: Date;
  startedAt?: Date;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  completed: boolean;
  priority: 'low' | 'medium' | 'high';
  dueDate?: Date;
  createdAt: Date;
  updatedAt: Date;
  category?: string;
}

export interface TaskCategory {
  id: string;
  name: string;
  color: string;
  icon?: string;
}

export type AlarmSound =
  | 'default'
  | 'gentle'
  | 'nature'
  | 'chime'
  | 'bell';

export interface ProductivityStats {
  totalTasks: number;
  completedTasks: number;
  totalTimersUsed: number;
  totalFocusTime: number; // in minutes
  activeAlarms: number;
}