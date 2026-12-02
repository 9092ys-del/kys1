import type { Attendee, CommentItem, DDayResult, MeetingInfo } from './types';

const STORAGE_KEYS = {
  MEETING: 'baemoon6_meeting_info_v1',
  ATTENDEES: 'baemoon6_attendees_v1',
  COMMENTS: 'baemoon6_comments_v1',
} as const;

export const DEFAULT_REUNION_PHOTO =
  '/assets/aistudio/20161223_221251_9b407853.jpg';

function getDefaultUpcomingDate(daysAhead = 14): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createDefaultMeetingInfo(): MeetingInfo {
  const targetDate = getDefaultUpcomingDate(14);
  return {
    meetingDate: targetDate,
    dateTimeText: '(예시) 토요일 오후 6시 30분',
    restaurantName: '(예시) 종로 옛집 한정식',
    address: '(예시) 서울특별시 종로구 인사동길 12',
    fee: '(예시) 50,000원',
    bankAccount: '(예시) 국민은행 123-456-789012 (홍길동)',
    schedule1: '(예시) 오후 6:30 · 저녁 식사 및 근황 나누기',
    schedule2: '(예시) 오후 8:30 · 근처 찻집·호프에서 2차 담소',
    agenda:
      '(예시) 1. 내년 봄 야유회 날짜 및 장소 정하기\n2. 연말 모임 회비 정산 내역 공유',
    treasurerPhone: '010-0000-0000',
    photoDataUrl: DEFAULT_REUNION_PHOTO,
    photoRemoved: false,
    defaultPhotoApplied: true,
  };
}

export function createDefaultAttendees(): Attendee[] {
  return [
    {
      id: 'sample-1',
      name: '(예시) 김철수',
      status: 'O',
      updatedAt: '예시 데이터',
    },
    {
      id: 'sample-2',
      name: '(예시) 이영희',
      status: 'O',
      updatedAt: '예시 데이터',
    },
  ];
}

export function createDefaultComments(): CommentItem[] {
  return [];
}

export function encodeSharePayload(info: MeetingInfo): string {
  const payload = [
    info.meetingDate,
    info.dateTimeText,
    info.restaurantName,
    info.address,
    info.fee,
    info.bankAccount,
    info.schedule1,
    info.schedule2,
    info.agenda,
    info.treasurerPhone,
  ];
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window
    .btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

export function decodeSharePayload(encoded: string): Partial<MeetingInfo> | null {
  try {
    const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLength);
    const binary = window.atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed) || parsed.length < 10) {
      return null;
    }
    const str = (val: unknown) => (typeof val === 'string' ? val : '');
    return {
      meetingDate: str(parsed[0]),
      dateTimeText: str(parsed[1]),
      restaurantName: str(parsed[2]),
      address: str(parsed[3]),
      fee: str(parsed[4]),
      bankAccount: str(parsed[5]),
      schedule1: str(parsed[6]),
      schedule2: str(parsed[7]),
      agenda: str(parsed[8]),
      treasurerPhone: str(parsed[9]),
    };
  } catch {
    return null;
  }
}

export function buildShareUrl(info: MeetingInfo): string {
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set('d', encodeSharePayload(info));
  return url.toString();
}

export function readSharedMeetingFromUrl(): Partial<MeetingInfo> | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const encoded = params.get('d');
    if (!encoded) return null;
    return decodeSharePayload(encoded);
  } catch {
    return null;
  }
}

export function loadMeetingInfo(): MeetingInfo {
  const fallback = createDefaultMeetingInfo();
  const shared = readSharedMeetingFromUrl();
  if (shared) {
    return {
      ...fallback,
      ...shared,
      photoDataUrl: DEFAULT_REUNION_PHOTO,
      photoRemoved: false,
      defaultPhotoApplied: true,
    };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.MEETING);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<MeetingInfo>;
    const merged: MeetingInfo = { ...fallback, ...parsed };
    if (!parsed.defaultPhotoApplied) {
      if (!merged.photoDataUrl) {
        merged.photoDataUrl = DEFAULT_REUNION_PHOTO;
      }
      merged.photoRemoved = false;
      merged.defaultPhotoApplied = true;
    } else if (!merged.photoDataUrl && !parsed.photoRemoved) {
      merged.photoDataUrl = DEFAULT_REUNION_PHOTO;
    }
    return merged;
  } catch {
    return fallback;
  }
}

export function saveMeetingInfo(info: MeetingInfo): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEYS.MEETING, JSON.stringify(info));
    return true;
  } catch {
    return false;
  }
}

export function loadAttendees(): Attendee[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.ATTENDEES);
    if (!raw) return createDefaultAttendees();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : createDefaultAttendees();
  } catch {
    return createDefaultAttendees();
  }
}

export function saveAttendees(attendees: Attendee[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEYS.ATTENDEES, JSON.stringify(attendees));
    return true;
  } catch {
    return false;
  }
}

export function loadComments(): CommentItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.COMMENTS);
    if (!raw) return createDefaultComments();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : createDefaultComments();
  } catch {
    return createDefaultComments();
  }
}

export function saveComments(comments: CommentItem[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEYS.COMMENTS, JSON.stringify(comments));
    return true;
  } catch {
    return false;
  }
}

export function calculateDDay(meetingDate: string): DDayResult {
  const trimmed = meetingDate.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    return { label: '모임 날짜 입력 필요', state: 'unset' };
  }

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const target = new Date(year, month, day);

  if (
    Number.isNaN(target.getTime()) ||
    target.getFullYear() !== year ||
    target.getMonth() !== month ||
    target.getDate() !== day
  ) {
    return { label: '모임 날짜 확인 필요', state: 'unset' };
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = target.getTime() - today.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays > 0) {
    return { label: `D-${diffDays}`, state: 'upcoming' };
  }
  if (diffDays === 0) {
    return { label: 'D-Day (오늘 만나는 날!)', state: 'today' };
  }
  return { label: '모임이 종료되었습니다', state: 'past' };
}

export function stripExamplePrefix(value: string): string {
  return value.replace(/^\(예시\)\s*/u, '').trim();
}

export function buildNaverMapUrl(restaurantName: string, address: string): string {
  const cleanAddress = stripExamplePrefix(address);
  const cleanRestaurant = stripExamplePrefix(restaurantName);
  const query = cleanRestaurant || cleanAddress || '서울';
  return `https://map.naver.com/p/search/${encodeURIComponent(query)}`;
}

export function formatKoreanTimestamp(date = new Date()): string {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const period = hours < 12 ? '오전' : '오후';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${month}월 ${day}일 ${period} ${hour12}:${minutes}`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  const cleanText = text.trim();
  if (!cleanText) return false;

  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(cleanText);
      return true;
    } catch {
      // Fallback below
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = cleanText;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function compressImageFileToDataUrl(
  file: File,
  maxWidth = 960,
  quality = 0.82,
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('이미지 파일(JPG, PNG 등)만 올릴 수 있습니다.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('사진 파일을 읽지 못했습니다.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('올바른 이미지 파일이 아닙니다.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const targetWidth = Math.round(img.width * scale);
        const targetHeight = Math.round(img.height * scale);

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('이미지 변환을 처리할 수 없습니다.'));
          return;
        }
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        try {
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(dataUrl);
        } catch {
          reject(new Error('사진 크기를 줄이는 중 오류가 발생했습니다.'));
        }
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      } else {
        reject(new Error('사진 데이터를 불러오지 못했습니다.'));
      }
    };
    reader.readAsDataURL(file);
  });
}
