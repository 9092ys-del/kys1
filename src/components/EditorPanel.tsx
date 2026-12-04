import React, { useEffect, useState } from 'react';
import { Check, Link2, RotateCcw, Save } from 'lucide-react';
import type { MeetingInfo } from '../types';

interface TypingLabelTextProps {
  text: string;
}

function TypingLabelText({ text }: TypingLabelTextProps) {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    setIsVisible(true);
  }, [text]);

  useEffect(() => {
    if (!text) return;

    const timer = window.setTimeout(() => {
      setIsVisible((prev) => !prev);
    }, 10000);

    return () => window.clearTimeout(timer);
  }, [isVisible, text]);

  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {isVisible ? text : ''}
        <span className="typing-cursor">|</span>
      </span>
    </>
  );
}

interface EditorPanelProps {
  info: MeetingInfo;
  onChange: (updated: MeetingInfo) => void;
  onSave: () => void;
  onCopyShareLink: () => void;
  onResetDefaults: () => void;
}

export function EditorPanel({
  info,
  onChange,
  onSave,
  onCopyShareLink,
  onResetDefaults,
}: EditorPanelProps) {
  const [justSaved, setJustSaved] = useState(false);

  const handleFieldChange = <K extends keyof MeetingInfo>(
    field: K,
    value: MeetingInfo[K],
  ) => {
    setJustSaved(false);
    onChange({
      ...info,
      [field]: value,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave();
    setJustSaved(true);
    window.setTimeout(() => {
      setJustSaved(false);
    }, 3000);
  };

  const inputClassName =
    'blink-input-02s w-full min-h-[48px] px-4 py-3 text-base text-[#0F172A] bg-white border border-[#BAE6FD] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0284C7] focus:border-[#0284C7] transition-colors';

  const labelClassName =
    'h-[48px] flex items-end text-base font-semibold text-[#0C4A6E] leading-[1.35] mb-1.5 overflow-hidden';

  return (
    <section
      aria-label="모임 안내 내용 수정"
      className="bg-white border border-[#BAE6FD] rounded-2xl p-5 shadow-sm"
    >
      <div className="flex items-center justify-between gap-3 pb-4 mb-5 border-b border-[#E0F2FE]">
        <div>
          <h2 className="text-xl font-bold text-[#0C4A6E]">
            모임 정보 편집
          </h2>
          <p className="text-sm text-[#0369A1] mt-0.5">
            아래 내용을 고치면 브라우저에 바로 기록됩니다.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetDefaults}
          className="min-h-[48px] px-3.5 py-2 text-sm font-semibold text-[#0369A1] bg-[#F0F9FF] border border-[#BAE6FD] rounded-xl hover:bg-[#E0F2FE] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 shrink-0" />
          <span>예시 복원</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="edit-meeting-date" className={labelClassName}>
            <TypingLabelText text="모임 날짜 (D-Day 계산 기준)" />
          </label>
          <input
            id="edit-meeting-date"
            type="date"
            value={info.meetingDate}
            onChange={(e) => handleFieldChange('meetingDate', e.target.value)}
            className={inputClassName}
          />
        </div>

        <div>
          <label htmlFor="edit-datetime-text" className={labelClassName}>
            <TypingLabelText text="모임 일시 안내 문구" />
          </label>
          <input
            id="edit-datetime-text"
            type="text"
            value={info.dateTimeText}
            onChange={(e) => handleFieldChange('dateTimeText', e.target.value)}
            placeholder="예: 2026년 12월 19일 (토) 오후 6시 30분"
            className={inputClassName}
          />
        </div>

        <div>
          <label htmlFor="edit-restaurant" className={labelClassName}>
            <TypingLabelText text="식당 이름" />
          </label>
          <input
            id="edit-restaurant"
            type="text"
            value={info.restaurantName}
            onChange={(e) => handleFieldChange('restaurantName', e.target.value)}
            placeholder="예: 종로 옛집 한정식"
            className={inputClassName}
          />
        </div>

        <div>
          <label htmlFor="edit-address" className={labelClassName}>
            <TypingLabelText text="상세 주소" />
          </label>
          <input
            id="edit-address"
            type="text"
            value={info.address}
            onChange={(e) => handleFieldChange('address', e.target.value)}
            placeholder="예: 서울특별시 종로구 인사동길 12"
            className={inputClassName}
          />
        </div>

        <div>
          <label htmlFor="edit-fee" className={labelClassName}>
            <TypingLabelText text="회비 금액" />
          </label>
          <input
            id="edit-fee"
            type="text"
            value={info.fee}
            onChange={(e) => handleFieldChange('fee', e.target.value)}
            placeholder="예: 50,000원"
            className={inputClassName}
          />
        </div>

        <div>
          <label htmlFor="edit-account" className={labelClassName}>
            <TypingLabelText text="계좌번호 (은행명 · 계좌번호 · 예금주)" />
          </label>
          <input
            id="edit-account"
            type="text"
            value={info.bankAccount}
            onChange={(e) => handleFieldChange('bankAccount', e.target.value)}
            placeholder="예: 국민은행 123-456-789012 (홍길동)"
            className={inputClassName}
          />
        </div>

        <div>
          <label htmlFor="edit-schedule-1" className={labelClassName}>
            <TypingLabelText text="1차 일정" />
          </label>
          <input
            id="edit-schedule-1"
            type="text"
            value={info.schedule1}
            onChange={(e) => handleFieldChange('schedule1', e.target.value)}
            placeholder="예: 오후 6:30 · 저녁 식사 및 근황 나누기"
            className={inputClassName}
          />
        </div>

        <div>
          <label htmlFor="edit-schedule-2" className={labelClassName}>
            <TypingLabelText text="2차 일정" />
          </label>
          <input
            id="edit-schedule-2"
            type="text"
            value={info.schedule2}
            onChange={(e) => handleFieldChange('schedule2', e.target.value)}
            placeholder="예: 오후 8:30 · 근처 찻집에서 담소"
            className={inputClassName}
          />
        </div>

        <div>
          <label htmlFor="edit-agenda" className={labelClassName}>
            <TypingLabelText text="논의할 안건 내용" />
          </label>
          <textarea
            id="edit-agenda"
            rows={4}
            value={info.agenda}
            onChange={(e) => handleFieldChange('agenda', e.target.value)}
            placeholder="예: 1. 내년 봄 야유회 날짜 정하기"
            className="blink-input-02s w-full px-4 py-3 text-base text-[#0F172A] bg-white border border-[#BAE6FD] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0284C7] focus:border-[#0284C7] transition-colors resize-y min-h-[112px]"
          />
        </div>

        <div>
          <label htmlFor="edit-phone" className={labelClassName}>
            <TypingLabelText text="총무 전화번호" />
          </label>
          <input
            id="edit-phone"
            type="tel"
            value={info.treasurerPhone}
            onChange={(e) => handleFieldChange('treasurerPhone', e.target.value)}
            placeholder="예: 010-1234-5678"
            className={inputClassName}
          />
        </div>

        <div className="pt-2 space-y-3">
          <button
            type="submit"
            className="w-full min-h-[52px] px-5 py-3 text-base font-bold text-white bg-[#0284C7] hover:bg-[#0369A1] active:scale-[0.99] rounded-xl shadow-sm transition-all inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            {justSaved ? (
              <>
                <Check className="w-5 h-5 shrink-0" />
                <span>저장되었습니다</span>
              </>
            ) : (
              <>
                <Save className="w-5 h-5 shrink-0" />
                <span>변경사항 저장하기</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onCopyShareLink}
            className="w-full min-h-[52px] px-5 py-3 text-base font-bold text-[#0369A1] bg-[#E0F2FE] hover:bg-[#BAE6FD] border border-[#7DD3FC] active:scale-[0.99] rounded-xl transition-all inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Link2 className="w-5 h-5 shrink-0" />
            <span>동문 공유용 링크 복사</span>
          </button>

          <p className="text-sm text-[#0369A1] leading-relaxed">
            수정 후 <strong>동문 공유용 링크 복사</strong>를 눌러 단톡방에 보내면, 다른 동문들도 수정된 안내를 그대로 볼 수 있습니다.
          </p>

          {info.photoDataUrl && info.photoDataUrl.startsWith('data:') && (
            <p className="text-sm text-[#64748B] leading-relaxed">
              ※ 기기에서 새로 올린 사진 파일은 용량 제한으로 링크에 담기지 않아 기본 모임 사진과 수정된 안내 문구가 공유됩니다.
            </p>
          )}
        </div>
      </form>
    </section>
  );
}
