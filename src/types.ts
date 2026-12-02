export type AppMode = 'attendee' | 'editor';

export type AttendanceStatus = 'O' | 'X';

export interface MeetingInfo {
  meetingDate: string; // YYYY-MM-DD
  dateTimeText: string;
  restaurantName: string;
  address: string;
  fee: string;
  bankAccount: string;
  schedule1: string;
  schedule2: string;
  agenda: string;
  treasurerPhone: string;
  photoDataUrl: string | null;
  photoRemoved?: boolean;
  defaultPhotoApplied?: boolean;
}

export interface Attendee {
  id: string;
  name: string;
  status: AttendanceStatus;
  updatedAt: string;
}

export interface CommentItem {
  id: string;
  author: string;
  content: string;
  createdAt: string;
}

export interface DDayResult {
  label: string;
  state: 'upcoming' | 'today' | 'past' | 'unset';
}
