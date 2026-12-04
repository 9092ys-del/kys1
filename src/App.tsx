import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  ExternalLink,
  MapPin,
  MessageSquare,
  Music,
  Phone,
  Trash2,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { EditorPanel } from './components/EditorPanel';
import {
  buildNaverMapUrl,
  buildShareUrl,
  calculateDDay,
  compressImageFileToDataUrl,
  copyTextToClipboard,
  createDefaultAttendees,
  createDefaultMeetingInfo,
  formatKoreanTimestamp,
  loadAttendees,
  loadComments,
  loadMeetingInfo,
  saveAttendees,
  saveComments,
  saveMeetingInfo,
  stripExamplePrefix,
} from './storage';
import type {
  AppMode,
  AttendanceStatus,
  Attendee,
  CommentItem,
  MeetingInfo,
} from './types';

export default function App() {
  const [mode, setMode] = useState<AppMode>('attendee');
  const [meetingInfo, setMeetingInfo] = useState<MeetingInfo>(() =>
    loadMeetingInfo(),
  );
  const [attendees, setAttendees] = useState<Attendee[]>(() => loadAttendees());
  const [comments, setComments] = useState<CommentItem[]>(() => loadComments());

  // Attendance form state
  const [attendeeName, setAttendeeName] = useState('');
  const [attendeeError, setAttendeeError] = useState('');

  // Comment form state
  const [commentAuthor, setCommentAuthor] = useState('');
  const [commentContent, setCommentContent] = useState('');
  const [commentError, setCommentError] = useState('');

  // Photo upload state
  const [photoError, setPhotoError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Toast notification state
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Showcase iframe observer ref
  const showcaseObserverRef = useRef<ResizeObserver | null>(null);

  // Background music state & refs (auto-plays on open, pauses while holding/clicking)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isHoldingPauseRef = useRef(false);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [isHoldingPause, setIsHoldingPause] = useState(false);
  const [needsAudioGesture, setNeedsAudioGesture] = useState(false);

  const isEditor = mode === 'editor';

  // Auto-save to localStorage
  useEffect(() => {
    saveMeetingInfo(meetingInfo);
  }, [meetingInfo]);

  useEffect(() => {
    saveAttendees(attendees);
  }, [attendees]);

  useEffect(() => {
    saveComments(comments);
  }, [comments]);

  // Keep body background synchronized with active mode
  useEffect(() => {
    document.body.style.backgroundColor = isEditor ? '#F0F9FF' : '#FEF9EE';
    document.body.style.color = isEditor ? '#0F172A' : '#292524';
  }, [isEditor]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    let cleanedUp = false;

    const removeGestureListeners = () => {
      window.removeEventListener('pointerup', handleFirstInteraction, true);
      window.removeEventListener('touchend', handleFirstInteraction, true);
      window.removeEventListener('keyup', handleFirstInteraction, true);
      window.removeEventListener('click', handleFirstInteraction, true);
    };

    const handleFirstInteraction = () => {
      if (cleanedUp || isHoldingPauseRef.current) return;
      removeGestureListeners();
      audio
        .play()
        .then(() => {
          if (cleanedUp) return;
          if (isHoldingPauseRef.current) {
            audio.pause();
            setIsMusicPlaying(false);
          } else {
            setIsMusicPlaying(true);
            setNeedsAudioGesture(false);
          }
        })
        .catch(() => {
          // Wait for explicit user gesture
        });
    };

    const attemptAutoplay = async () => {
      try {
        await audio.play();
        if (cleanedUp) return;
        if (isHoldingPauseRef.current) {
          audio.pause();
          setIsMusicPlaying(false);
        } else {
          setIsMusicPlaying(true);
          setNeedsAudioGesture(false);
        }
      } catch {
        if (!cleanedUp) {
          setIsMusicPlaying(false);
          setNeedsAudioGesture(true);
          window.addEventListener('pointerup', handleFirstInteraction, {
            capture: true,
            passive: true,
          });
          window.addEventListener('touchend', handleFirstInteraction, {
            capture: true,
            passive: true,
          });
          window.addEventListener('keyup', handleFirstInteraction, {
            capture: true,
            passive: true,
          });
          window.addEventListener('click', handleFirstInteraction, {
            capture: true,
            passive: true,
          });
        }
      }
    };

    void attemptAutoplay();

    return () => {
      cleanedUp = true;
      removeGestureListeners();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (showcaseObserverRef.current) {
        showcaseObserverRef.current.disconnect();
      }
    };
  }, []);

  const startHoldPause = () => {
    isHoldingPauseRef.current = true;
    setIsHoldingPause(true);
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      audio.pause();
    }
    setIsMusicPlaying(false);
  };

  const endHoldPause = () => {
    if (!isHoldingPauseRef.current) return;
    isHoldingPauseRef.current = false;
    setIsHoldingPause(false);
    setNeedsAudioGesture(false);

    const audio = audioRef.current;
    if (!audio) return;

    audio
      .play()
      .then(() => {
        if (isHoldingPauseRef.current) {
          audio.pause();
          setIsMusicPlaying(false);
        } else {
          setIsMusicPlaying(true);
        }
      })
      .catch(() => {
        setIsMusicPlaying(false);
      });
  };

  const handleShowcaseIframeLoad = (
    e: React.SyntheticEvent<HTMLIFrameElement>,
  ) => {
    const iframe = e.currentTarget;
    try {
      const doc = iframe.contentDocument;
      if (!doc || !doc.body) return;

      const syncHeight = () => {
        const nextHeight = Math.max(
          doc.documentElement?.scrollHeight ?? 0,
          doc.body?.scrollHeight ?? 0,
        );
        if (nextHeight > 200) {
          iframe.style.height = `${nextHeight}px`;
        }
      };

      syncHeight();
      window.setTimeout(syncHeight, 300);
      window.setTimeout(syncHeight, 1000);

      if (showcaseObserverRef.current) {
        showcaseObserverRef.current.disconnect();
      }
      if (typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(syncHeight);
        observer.observe(doc.body);
        showcaseObserverRef.current = observer;
      }
    } catch {
      // Fallback to CSS height
    }
  };

  const showToast = (message: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMessage(message);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2500);
  };

  const dDay = useMemo(
    () => calculateDDay(meetingInfo.meetingDate),
    [meetingInfo.meetingDate],
  );

  const attendanceCounts = useMemo(() => {
    let yes = 0;
    let no = 0;
    for (const item of attendees) {
      if (item.status === 'O') yes += 1;
      else no += 1;
    }
    return { yes, no };
  }, [attendees]);

  const handleCopy = async (rawValue: string) => {
    const clean = stripExamplePrefix(rawValue);
    if (!clean) {
      showToast('복사할 내용이 없습니다.');
      return;
    }
    const ok = await copyTextToClipboard(clean);
    showToast(ok ? '복사되었습니다!' : '복사에 실패했습니다. 직접 선택해 주세요.');
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPhotoError('');
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      const updated = {
        ...meetingInfo,
        photoDataUrl: dataUrl,
        photoRemoved: false,
      };
      setMeetingInfo(updated);
      const saved = saveMeetingInfo(updated);
      showToast(
        saved
          ? '추억 사진이 등록되었습니다!'
          : '사진 크기가 커서 브라우저 저장에 실패했습니다.',
      );
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : '사진을 불러오는 중 오류가 발생했습니다.',
      );
    }
  };

  const handleRemovePhoto = () => {
    setPhotoError('');
    setMeetingInfo((prev) => ({
      ...prev,
      photoDataUrl: null,
      photoRemoved: true,
    }));
    showToast('사진을 지웠습니다.');
  };

  const handleSaveEditor = () => {
    const ok = saveMeetingInfo(meetingInfo);
    try {
      window.history.replaceState(null, '', buildShareUrl(meetingInfo));
    } catch {
      // Ignore history restriction
    }
    showToast(
      ok
        ? '변경사항이 저장되었습니다!'
        : '저장 공간이 부족해 일부 내용을 저장하지 못했습니다.',
    );
  };

  const handleCopyShareLink = async () => {
    saveMeetingInfo(meetingInfo);
    const shareUrl = buildShareUrl(meetingInfo);
    try {
      window.history.replaceState(null, '', shareUrl);
    } catch {
      // Ignore history restriction
    }
    const ok = await copyTextToClipboard(shareUrl);
    showToast(
      ok
        ? '동문 공유용 링크가 복사되었습니다!'
        : '링크 복사에 실패했습니다. 다시 눌러 주세요.',
    );
  };

  const handleResetDefaults = () => {
    const defaults = createDefaultMeetingInfo();
    setMeetingInfo(defaults);
    setAttendees(createDefaultAttendees());
    setComments([]);
    try {
      window.history.replaceState(null, '', window.location.pathname);
    } catch {
      // Ignore history restriction
    }
    showToast('초기 예시 내용으로 되돌렸습니다.');
  };

  const handleAttendanceSubmit = (status: AttendanceStatus) => {
    const trimmedName = attendeeName.trim();
    if (!trimmedName) {
      setAttendeeError('이름을 먼저 입력해 주세요');
      return;
    }
    setAttendeeError('');

    const nowLabel = formatKoreanTimestamp();
    setAttendees((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.name.trim() === trimmedName,
      );
      if (existingIndex >= 0) {
        const next = [...prev];
        next[existingIndex] = {
          ...next[existingIndex],
          status,
          updatedAt: nowLabel,
        };
        return next;
      }
      return [
        ...prev,
        {
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: trimmedName,
          status,
          updatedAt: nowLabel,
        },
      ];
    });

    setAttendeeName('');
    showToast(
      status === 'O'
        ? `${trimmedName}님 참석(O)으로 등록되었습니다.`
        : `${trimmedName}님 불참(X)으로 등록되었습니다.`,
    );
  };

  const handleDeleteAttendee = (id: string) => {
    setAttendees((prev) => prev.filter((item) => item.id !== id));
    showToast('명단에서 삭제되었습니다.');
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedAuthor = commentAuthor.trim();
    const trimmedContent = commentContent.trim();
    if (!trimmedAuthor || !trimmedContent) {
      setCommentError('이름과 의견 내용을 모두 입력해 주세요');
      return;
    }
    setCommentError('');

    const newComment: CommentItem = {
      id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      author: trimmedAuthor,
      content: trimmedContent,
      createdAt: formatKoreanTimestamp(),
    };

    setComments((prev) => [newComment, ...prev]);
    setCommentAuthor('');
    setCommentContent('');
    showToast('의견이 등록되었습니다!');
  };

  const handleDeleteComment = (id: string) => {
    setComments((prev) => prev.filter((item) => item.id !== id));
    showToast('의견을 삭제했습니다.');
  };

  const cleanPhone = stripExamplePrefix(meetingInfo.treasurerPhone).replace(
    /[^0-9+]/g,
    '',
  );

  const handlePhoneClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!cleanPhone) {
      e.preventDefault();
      showToast('총무 전화번호가 아직 입력되지 않았습니다.');
    }
  };

  const cardSurfaceClass = isEditor
    ? 'bg-white border border-[#BAE6FD] rounded-2xl p-5 shadow-sm'
    : 'bg-[#FFFDF7] border border-[#FDE68A] rounded-2xl p-5 shadow-sm';

  const naverMapUrl = buildNaverMapUrl(
    meetingInfo.restaurantName,
    meetingInfo.address,
  );

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${
        isEditor
          ? 'bg-[#F0F9FF] text-[#0F172A]'
          : 'bg-[#FEF9EE] text-[#292524]'
      }`}
    >
      <main className="max-w-[480px] mx-auto px-4 pt-4 pb-12 space-y-5">
        {/* 1. 상단 모드 전환 탭 */}
        <header className="space-y-3">
          <div
            role="tablist"
            aria-label="화면 보기 모드 선택"
            className={`grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl border ${
              isEditor
                ? 'bg-[#E0F2FE] border-[#BAE6FD]'
                : 'bg-[#FEF3C7]/70 border-[#FDE68A]'
            }`}
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isEditor}
              onClick={() => setMode('attendee')}
              className={`min-h-[48px] px-3 py-2 rounded-xl text-base font-bold transition-all whitespace-nowrap cursor-pointer ${
                !isEditor
                  ? 'bg-[#F97316] text-white shadow-sm'
                  : 'text-[#0369A1] hover:bg-white/60'
              }`}
            >
              참석자 보기
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isEditor}
              onClick={() => setMode('editor')}
              className={`min-h-[48px] px-3 py-2 rounded-xl text-base font-bold transition-all whitespace-nowrap cursor-pointer ${
                isEditor
                  ? 'bg-[#0284C7] text-white shadow-sm'
                  : 'text-[#57534E] hover:bg-white/70'
              }`}
            >
              총무 편집
            </button>
          </div>

          {isEditor && (
            <div
              role="status"
              className="bg-[#E0F2FE] border border-[#7DD3FC] text-[#0369A1] rounded-2xl px-4 py-3.5 text-base font-semibold leading-snug"
            >
              현재 총무(관리자) 편집 모드입니다. 내용을 수정한 뒤 저장해 주세요.
            </div>
          )}

          {/* 배경음악 플레이어 (기본 재생, 클릭하는 동안만 정지) */}
          <audio
            ref={audioRef}
            src="/assets/aistudio/___________8c2a1549.mp3"
            autoPlay
            loop
            preload="auto"
            onPlay={() => {
              setIsMusicPlaying(true);
              setNeedsAudioGesture(false);
            }}
            onPause={() => setIsMusicPlaying(false)}
          />

          <div
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 shadow-sm ${
              isEditor
                ? 'bg-white border-[#BAE6FD]'
                : 'bg-[#FFFDF7] border-[#FDE68A]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Music
                className={`w-5 h-5 shrink-0 ${
                  isEditor ? 'text-[#0284C7]' : 'text-[#F97316]'
                }`}
              />
              <span className="text-base font-semibold truncate">
                {isHoldingPause
                  ? '클릭 중 일시정지됨'
                  : isMusicPlaying
                    ? '배경음악 재생 중'
                    : needsAudioGesture
                      ? '화면 터치 시 노래 시작'
                      : '배경음악 대기 중'}
              </span>
            </div>

            <button
              type="button"
              onPointerDown={(e) => {
                if (e.button !== 0 && e.pointerType === 'mouse') return;
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore if pointer capture unavailable
                }
                startHoldPause();
              }}
              onPointerUp={endHoldPause}
              onPointerCancel={endHoldPause}
              onLostPointerCapture={endHoldPause}
              onBlur={endHoldPause}
              onKeyDown={(e) => {
                if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                  e.preventDefault();
                  startHoldPause();
                }
              }}
              onKeyUp={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  endHoldPause();
                }
              }}
              onContextMenu={(e) => e.preventDefault()}
              className={`min-h-[48px] px-4 py-2 rounded-xl text-base font-bold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer select-none touch-none ${
                isHoldingPause
                  ? isEditor
                    ? 'bg-[#E0F2FE] text-[#0369A1] border border-[#7DD3FC] scale-[0.98]'
                    : 'bg-[#FEF3C7] text-[#9A3412] border border-[#FCD34D] scale-[0.98]'
                  : isEditor
                    ? 'bg-[#0284C7] text-white hover:bg-[#0369A1]'
                    : 'bg-[#F97316] text-white hover:bg-[#EA580C]'
              }`}
            >
              {isHoldingPause ? (
                <>
                  <VolumeX className="w-5 h-5 shrink-0" />
                  <span>정지 중 (떼면 재생)</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-5 h-5 shrink-0" />
                  <span>누르고 있으면 정지</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* 2. 히어로 영역 */}
        <section
          aria-label="배문6인회 대표 소개"
          className={`${cardSurfaceClass} text-[#192a0f]`}
        >
          <div className="flex flex-col items-center text-center">
            {/* D-Day 배지 */}
            <div
              className={`inline-flex items-center justify-center px-4 py-1.5 rounded-full text-base font-bold tabular-nums mb-3 ${
                dDay.state === 'past'
                  ? 'bg-[#E7E5E4] text-[#57534E]'
                  : isEditor
                    ? 'bg-[#0284C7] text-white'
                    : 'bg-[#F97316] text-white'
              }`}
            >
              {dDay.label}
            </div>

            <h1
              className={`font-display text-4xl font-bold tracking-tight text-balance ${
                isEditor ? 'text-[#0C4A6E]' : 'text-[#292524]'
              }`}
            >
              배문6인회
            </h1>

            <p className="font-['Verdana',sans-serif] text-[20px] italic font-medium mt-1.5 bg-[#29dc5a] text-[#ff3c3c]">
              얼굴보며 힘차게 웃자
            </p>
          </div>

          {/* 미래주택 비교 창 (사진 앞쪽 배치) */}
          <div
            className={`mt-5 overflow-hidden rounded-xl border bg-white ${
              isEditor ? 'border-[#BAE6FD]' : 'border-[#FDE68A]'
            }`}
          >
            <div
              className={`flex items-center justify-between gap-2 px-3.5 py-2.5 border-b ${
                isEditor
                  ? 'bg-[#F0F9FF] border-[#BAE6FD]'
                  : 'bg-[#FEF3C7]/60 border-[#FDE68A]'
              }`}
            >
              <span
                className={`text-base font-bold truncate ${
                  isEditor ? 'text-[#0C4A6E]' : 'text-[#78350F]'
                }`}
              >
                Solace Oasis 미래주택 비교
              </span>
              <a
                href="/assets/aistudio/_____solace_oasis_vs_25c5dc5a.html"
                target="_blank"
                rel="noopener noreferrer"
                className={`min-h-[48px] px-3 py-2 rounded-lg text-base font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                  isEditor
                    ? 'text-[#0284C7] hover:bg-[#E0F2FE]'
                    : 'text-[#C2410C] hover:bg-[#FDE68A]/50'
                }`}
              >
                <span>크게 보기</span>
                <ExternalLink className="w-4 h-4 shrink-0" />
              </a>
            </div>
            <iframe
              src="/assets/aistudio/_____solace_oasis_vs_25c5dc5a.html"
              title="Solace Oasis 미래주택 — 디자인 시안 vs 실제 완성품 비교"
              onLoad={handleShowcaseIframeLoad}
              className="w-full min-h-[580px] border-0 block bg-slate-50"
            />
          </div>

          {/* 추억 사진 프레임 */}
          <div className="mt-5">
            {meetingInfo.photoDataUrl ? (
              <div
                className={`overflow-hidden rounded-xl border ${
                  isEditor ? 'border-[#BAE6FD]' : 'border-[#FDE68A]'
                }`}
              >
                <img
                  src={meetingInfo.photoDataUrl}
                  alt="배문6인회 추억 사진"
                  loading="eager"
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[4/5] object-cover object-bottom block"
                />
              </div>
            ) : (
              <div
                className={`w-full aspect-[4/3] rounded-xl border border-dashed flex flex-col items-center justify-center px-6 text-center ${
                  isEditor
                    ? 'bg-[#F0F9FF] border-[#7DD3FC] text-[#0369A1]'
                    : 'bg-[#FEF9EE] border-[#F59E0B]/50 text-[#78350F]'
                }`}
              >
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center mb-3 ${
                    isEditor ? 'bg-[#E0F2FE]' : 'bg-[#FEF3C7]'
                  }`}
                >
                  <Camera
                    className={`w-6 h-6 ${
                      isEditor ? 'text-[#0284C7]' : 'text-[#F97316]'
                    }`}
                  />
                </div>
                <p className="text-base font-semibold leading-relaxed">
                  그 시절, 우리가 함께 웃던
                  <br />
                  추억 사진을 올려보세요
                </p>
                <p
                  className={`text-sm mt-1.5 ${
                    isEditor ? 'text-[#0284C7]' : 'text-[#78716C]'
                  }`}
                >
                  {isEditor
                    ? '아래 버튼을 눌러 기기의 사진을 선택할 수 있습니다.'
                    : '상단 [총무 편집]에서 모임 사진을 올릴 수 있습니다.'}
                </p>
              </div>
            )}

            {isEditor && (
              <div className="mt-3 space-y-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelect}
                  className="hidden"
                  aria-label="추억 사진 파일 선택"
                />
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 min-h-[48px] px-4 py-2.5 bg-[#0284C7] hover:bg-[#0369A1] text-white text-base font-bold rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Camera className="w-5 h-5 shrink-0" />
                    <span>
                      {meetingInfo.photoDataUrl ? '사진 바꾸기' : '추억 사진 올리기'}
                    </span>
                  </button>
                  {meetingInfo.photoDataUrl && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="min-h-[48px] px-4 py-2.5 bg-white hover:bg-[#F0F9FF] text-[#0369A1] border border-[#BAE6FD] text-base font-semibold rounded-xl transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-4 h-4 shrink-0" />
                      <span>삭제</span>
                    </button>
                  )}
                </div>
                {photoError && (
                  <p role="alert" className="text-sm font-medium text-[#DC2626]">
                    {photoError}
                  </p>
                )}
              </div>
            )}
          </div>
        </section>

        {/* 총무 편집 폼 (편집 모드에서만 표시) */}
        {isEditor && (
          <EditorPanel
            info={meetingInfo}
            onChange={setMeetingInfo}
            onSave={handleSaveEditor}
            onCopyShareLink={handleCopyShareLink}
            onResetDefaults={handleResetDefaults}
          />
        )}

        {/* 3. 핵심 안내 카드 (참석자 보기 모드에서 강조) */}
        {!isEditor && (
          <section aria-label="핵심 모임 정보" className={cardSurfaceClass}>
            <h2 className="text-xl font-bold text-[#292524] pb-3 mb-4 border-b border-[#FDE68A]">
              ###모임안내 핵심$$$
            </h2>

            <div className="space-y-5">
              {/* 일시 */}
              <div>
                <div className="text-sm font-bold text-[#C2410C] mb-1">
                  일시
                </div>
                <p className="blink-02s text-lg font-bold text-[#292524] leading-snug">
                  {meetingInfo.dateTimeText || '일시를 입력해 주세요'}
                </p>
                {meetingInfo.meetingDate && (
                  <p className="blink-02s text-sm text-[#78716C] mt-0.5 tabular-nums">
                    날짜 기준: {meetingInfo.meetingDate}
                  </p>
                )}
              </div>

              <hr className="border-[#FDE68A]" />

              {/* 장소 */}
              <div>
                <div className="text-sm font-bold text-[#C2410C] mb-1">
                  장소
                </div>
                <p className="blink-02s text-lg font-bold text-[#292524] leading-snug">
                  {meetingInfo.restaurantName || '식당명을 입력해 주세요'}
                </p>
                <p className="blink-02s text-base text-[#57534E] mt-1 leading-relaxed">
                  {meetingInfo.address || '상세 주소를 입력해 주세요'}
                </p>

                <div className="grid grid-cols-2 gap-2.5 mt-3">
                  <button
                    type="button"
                    onClick={() => handleCopy(meetingInfo.address)}
                    className="min-h-[48px] px-2 py-2.5 bg-[#FEF3C7] hover:bg-[#FDE68A]/80 text-[#9A3412] border border-[#FCD34D] rounded-xl text-base font-bold transition-colors inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Copy className="w-4 h-4 shrink-0 hidden min-[400px]:inline" />
                    <span>주소 복사하기</span>
                  </button>

                  <a
                    href={naverMapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[48px] px-2 py-2.5 bg-[#F97316] hover:bg-[#EA580C] text-white rounded-xl text-base font-bold transition-colors inline-flex items-center justify-center gap-1 whitespace-nowrap shadow-sm"
                  >
                    <MapPin className="w-4 h-4 shrink-0 hidden min-[400px]:inline" />
                    <span>지도에서 위치 보기</span>
                  </a>
                </div>
              </div>

              <hr className="border-[#FDE68A]" />

              {/* 회비 및 계좌 */}
              <div>
                <div className="text-sm font-bold text-[#C2410C] mb-1">
                  회비 및 계좌
                </div>
                <p className="blink-02s text-lg font-bold text-[#292524]">
                  회비 {meetingInfo.fee || '금액 미정'}
                </p>
                <p className="blink-02s text-base font-medium text-[#44403C] mt-1 tabular-nums break-words">
                  {meetingInfo.bankAccount || '계좌 정보를 입력해 주세요'}
                </p>

                <button
                  type="button"
                  onClick={() => handleCopy(meetingInfo.bankAccount)}
                  className="w-full min-h-[48px] mt-3 px-4 py-2.5 bg-[#FEF3C7] hover:bg-[#FDE68A]/80 text-[#9A3412] border border-[#FCD34D] rounded-xl text-base font-bold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Copy className="w-4 h-4 shrink-0" />
                  <span>계좌번호 복사하기</span>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* 4. 모임 일정 순서 카드 */}
        {!isEditor && (
          <section aria-label="모임 일정 순서" className={cardSurfaceClass}>
            <h2 className="text-xl font-bold text-[#292524] pb-3 mb-4 border-b border-[#FDE68A]">
              ^^^모임일정순서^^^
            </h2>

            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <span className="inline-flex items-center justify-center px-3 py-1 rounded-lg bg-[#FFEDD5] text-[#C2410C] text-base font-bold shrink-0">
                  1차
                </span>
                <p className="blink-02s text-base font-medium text-[#292524] pt-0.5 leading-relaxed">
                  {meetingInfo.schedule1 || '1차 일정을 입력해 주세요'}
                </p>
              </div>

              <hr className="border-[#FDE68A]" />

              <div className="flex items-start gap-3">
                <span className="inline-flex items-center justify-center px-3 py-1 rounded-lg bg-[#FFEDD5] text-[#C2410C] text-base font-bold shrink-0">
                  2차
                </span>
                <p className="blink-02s text-base font-medium text-[#292524] pt-0.5 leading-relaxed">
                  {meetingInfo.schedule2 || '2차 일정을 입력해 주세요'}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* 5. 참석 여부 표시 (O / X) 및 현황 카드 */}
        <section aria-label="참석 여부 확인" className={cardSurfaceClass}>
          <div
            className={`pb-3 mb-4 border-b ${
              isEditor ? 'border-[#E0F2FE]' : 'border-[#FDE68A]'
            }`}
          >
            <div className="flex items-center gap-2">
              <Users
                className={`w-5 h-5 shrink-0 ${
                  isEditor ? 'text-[#0284C7]' : 'text-[#F97316]'
                }`}
              />
              <h2
                className={`text-xl font-bold ${
                  isEditor ? 'text-[#0C4A6E]' : 'text-[#292524]'
                }`}
              >
                누가 누가 오나요?
              </h2>
            </div>

            <p
              className={`text-base font-bold mt-2 tabular-nums ${
                isEditor ? 'text-[#0369A1]' : 'text-[#78350F]'
              }`}
            >
              현재{' '}
              <span className="text-[#15803D]">
                참석 {attendanceCounts.yes}명
              </span>
              <span className="mx-2 text-[#A8A29E]" aria-hidden="true">
                /
              </span>
              <span className="text-[#B91C1C]">
                불참 {attendanceCounts.no}명
              </span>
            </p>
          </div>

          <div className="space-y-3">
            <label
              htmlFor="attendee-name-input"
              className="block text-base font-semibold"
            >
              내 이름
            </label>
            <input
              id="attendee-name-input"
              type="text"
              value={attendeeName}
              onChange={(e) => {
                setAttendeeName(e.target.value);
                if (attendeeError) setAttendeeError('');
              }}
              placeholder="내 이름을 입력해 주세요"
              className={`w-full min-h-[48px] px-4 py-3 text-base bg-white border rounded-xl focus:outline-none focus:ring-2 transition-colors ${
                isEditor
                  ? 'border-[#BAE6FD] focus:ring-[#0284C7]'
                  : 'border-[#FCD34D] focus:ring-[#F97316]'
              }`}
            />

            {attendeeError && (
              <p
                role="alert"
                className="text-base font-semibold text-[#DC2626]"
              >
                {attendeeError}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => handleAttendanceSubmit('O')}
                className="min-h-[48px] px-4 py-3 bg-[#15803D] hover:bg-[#166534] active:scale-[0.99] text-white text-base font-bold rounded-xl transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shadow-sm"
              >
                <UserCheck className="w-5 h-5 shrink-0" />
                <span>참석 (O)</span>
              </button>

              <button
                type="button"
                onClick={() => handleAttendanceSubmit('X')}
                className="min-h-[48px] px-4 py-3 bg-[#F5F5F4] hover:bg-[#E7E5E4] active:scale-[0.99] text-[#B91C1C] border border-[#D6D3D1] text-base font-bold rounded-xl transition-all inline-flex items-center justify-center cursor-pointer whitespace-nowrap"
              >
                <span>불참 (X)</span>
              </button>
            </div>
          </div>

          {/* 참석자 명단 리스트 */}
          <div className="mt-5 pt-4 border-t border-black/10 space-y-2.5">
            {attendees.length === 0 ? (
              <p className="text-base text-[#78716C] text-center py-4">
                아직 응답한 친구가 없습니다. 첫 번째로 표시해 보세요!
              </p>
            ) : (
              attendees.map((person) => (
                <div
                  key={person.id}
                  className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border ${
                    isEditor
                      ? 'bg-[#F0F9FF]/60 border-[#BAE6FD]'
                      : 'bg-white border-[#FDE68A]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-base font-bold truncate">
                      {person.name}
                    </p>
                    <p className="text-sm text-[#78716C]">{person.updatedAt}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`inline-flex items-center justify-center min-w-[64px] px-3 py-1 rounded-lg text-base font-bold ${
                        person.status === 'O'
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : 'bg-[#FEE2E2] text-[#B91C1C]'
                      }`}
                    >
                      {person.status === 'O' ? '참석 O' : '불참 X'}
                    </span>

                    {isEditor && (
                      <button
                        type="button"
                        onClick={() => handleDeleteAttendee(person.id)}
                        aria-label={`${person.name} 삭제`}
                        className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEE2E2]/60 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* 6. 총무 안건 & 자유 의견 카드 */}
        <section aria-label="총무 안건 및 자유 의견" className={cardSurfaceClass}>
          <div
            className={`flex items-center gap-2 pb-3 mb-4 border-b ${
              isEditor ? 'border-[#E0F2FE]' : 'border-[#FDE68A]'
            }`}
          >
            <MessageSquare
              className={`w-5 h-5 shrink-0 ${
                isEditor ? 'text-[#0284C7]' : 'text-[#F97316]'
              }`}
            />
            <h2
              className={`text-xl font-bold ${
                isEditor ? 'text-[#0C4A6E]' : 'text-[#292524]'
              }`}
            >
              총무 안건 &amp; 자유 의견
            </h2>
          </div>

          {/* 총무가 올린 안건 박스 */}
          <div
            className={`rounded-xl p-4 border mb-5 ${
              isEditor
                ? 'bg-[#F0F9FF] border-[#BAE6FD]'
                : 'bg-[#FEF3C7]/45 border-[#FDE68A]'
            }`}
          >
            <div
              className={`text-sm font-bold mb-1.5 ${
                isEditor ? 'text-[#0369A1]' : 'text-[#C2410C]'
              }`}
            >
              총무가 올린 안건
            </div>
            <p className="blink-02s text-base font-medium leading-relaxed whitespace-pre-line">
              {meetingInfo.agenda || '논의할 안건이 아직 없습니다.'}
            </p>
          </div>

          {/* 의견 입력 폼 */}
          <form onSubmit={handleCommentSubmit} className="space-y-3">
            <div>
              <label
                htmlFor="comment-author-input"
                className="block text-base font-semibold mb-1.5"
              >
                이름
              </label>
              <input
                id="comment-author-input"
                type="text"
                value={commentAuthor}
                onChange={(e) => {
                  setCommentAuthor(e.target.value);
                  if (commentError) setCommentError('');
                }}
                placeholder="이름을 입력해 주세요"
                className={`w-full min-h-[48px] px-4 py-3 text-base bg-white border rounded-xl focus:outline-none focus:ring-2 transition-colors ${
                  isEditor
                    ? 'border-[#BAE6FD] focus:ring-[#0284C7]'
                    : 'border-[#FCD34D] focus:ring-[#F97316]'
                }`}
              />
            </div>

            <div>
              <label
                htmlFor="comment-content-input"
                className="block text-base font-semibold mb-1.5"
              >
                자유 의견
              </label>
              <textarea
                id="comment-content-input"
                rows={3}
                value={commentContent}
                onChange={(e) => {
                  setCommentContent(e.target.value);
                  if (commentError) setCommentError('');
                }}
                placeholder="날짜, 장소, 시간 등 자유 의견을 남겨주세요"
                className={`w-full px-4 py-3 text-base bg-white border rounded-xl focus:outline-none focus:ring-2 transition-colors resize-y min-h-[96px] ${
                  isEditor
                    ? 'border-[#BAE6FD] focus:ring-[#0284C7]'
                    : 'border-[#FCD34D] focus:ring-[#F97316]'
                }`}
              />
            </div>

            {commentError && (
              <p
                role="alert"
                className="text-base font-semibold text-[#DC2626]"
              >
                {commentError}
              </p>
            )}

            <button
              type="submit"
              className={`w-full min-h-[48px] px-5 py-3 text-white text-base font-bold rounded-xl transition-all cursor-pointer shadow-sm ${
                isEditor
                  ? 'bg-[#0284C7] hover:bg-[#0369A1]'
                  : 'bg-[#F97316] hover:bg-[#EA580C]'
              }`}
            >
              의견 등록
            </button>
          </form>

          {/* 등록된 의견 목록 */}
          <div className="mt-5 pt-4 border-t border-black/10 space-y-3">
            {comments.length === 0 ? (
              <p className="text-base text-[#78716C] text-center py-4">
                아직 등록된 의견이 없습니다. 편하게 한마디 남겨주세요!
              </p>
            ) : (
              comments.map((comment) => (
                <article
                  key={comment.id}
                  className={`p-4 rounded-xl border ${
                    isEditor
                      ? 'bg-[#F0F9FF]/60 border-[#BAE6FD]'
                      : 'bg-white border-[#FDE68A]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-base font-bold">
                        {comment.author}
                      </span>
                      <span className="text-sm text-[#78716C] ml-2">
                        {comment.createdAt}
                      </span>
                    </div>

                    {isEditor && (
                      <button
                        type="button"
                        onClick={() => handleDeleteComment(comment.id)}
                        aria-label={`${comment.author}님 의견 삭제`}
                        className="min-h-[48px] min-w-[48px] -my-2 -mr-2 inline-flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEE2E2]/60 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                  <p className="text-base mt-2 leading-relaxed whitespace-pre-line">
                    {comment.content}
                  </p>
                </article>
              ))
            )}
          </div>
        </section>

        {/* 7. 하단 CTA 버튼 및 푸터 */}
        <section aria-label="총무 연락하기" className="pt-1">
          <a
            href={cleanPhone ? `tel:${cleanPhone}` : '#'}
            onClick={handlePhoneClick}
            className={`w-full min-h-[54px] px-5 py-3.5 rounded-2xl text-lg font-bold text-white shadow-sm transition-all inline-flex items-center justify-center gap-2.5 ${
              isEditor
                ? 'bg-[#0284C7] hover:bg-[#0369A1]'
                : 'bg-[#F97316] hover:bg-[#EA580C]'
            }`}
          >
            <Phone className="w-5 h-5 shrink-0" />
            <span>총무에게 전화하기</span>
          </a>
        </section>

        <footer className="pt-2 pb-4 text-center">
          <p className="text-sm text-[#78716C]">연습용 예시 페이지</p>
        </footer>
      </main>

      {/* 하단 토스트 알림 */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[90vw] px-5 py-3 rounded-2xl bg-[#292524] text-white text-base font-semibold shadow-lg inline-flex items-center gap-2 whitespace-nowrap"
        >
          <Check className="w-5 h-5 text-[#FDBA74] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
