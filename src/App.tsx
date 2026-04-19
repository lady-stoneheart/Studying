import React, { useEffect, useState, useRef } from 'react';
import { getDailyAgenda, getExamCountdown, getSubjects } from './lib/schedule';
import { differenceInSeconds, format, isAfter, isBefore } from 'date-fns';
import { ar } from 'date-fns/locale';
import { CheckCircle2, ChevronLeft, Clock, Sun, BookOpen } from 'lucide-react';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: (string | undefined | null | false)[]) {
  return twMerge(clsx(inputs));
}

function getArabicPeriod(date: Date) {
  const h = date.getHours();
  if (h >= 18 || h < 4) return 'ليلاً';
  if (h >= 4 && h < 12) return 'صباحاً';
  if (h >= 12 && h < 15) return 'ظهراً';
  return 'عصراً';
}

function formatTimeArabic(date: Date) {
  let h = date.getHours();
  const m = date.getMinutes();
  h = h % 12;
  if (h === 0) h = 12;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${getArabicPeriod(date)}`;
}

function formatDurationArabic(totalSeconds: number) {
  if (!totalSeconds) return '';
  const totalMinutes = Math.round(totalSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  
  const parts = [];
  
  if (hours === 1) parts.push('ساعة');
  else if (hours === 2) parts.push('ساعتان');
  else if (hours >= 3 && hours <= 10) parts.push(`${hours} ساعات`);
  else if (hours > 10) parts.push(`${hours} ساعة`);
  
  if (minutes === 1) parts.push('دقيقة');
  else if (minutes === 2) parts.push('دقيقتان');
  else if (minutes >= 3 && minutes <= 10) parts.push(`${minutes} دقائق`);
  else if (minutes > 10) parts.push(`${minutes} دقيقة`);
  
  return parts.join(' و ');
}

export default function App() {
  const [now, setNow] = useState(new Date());
  
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const agenda = getDailyAgenda(now);
  const subjects = getSubjects(now);
  const daysToExam = getExamCountdown();

  let currentIndex = agenda.findIndex(
    (e) => (isAfter(now, e.start) || now.getTime() === e.start.getTime()) && isBefore(now, e.end)
  );

  if (currentIndex === -1) {
    currentIndex = agenda.length - 1;
  }

  const currentEvent = agenda[currentIndex];
  // Check if we actually are in the event, otherwise we're waiting for the next one
  const isWaiting = currentEvent && isBefore(now, currentEvent.start);

  // If waiting, currentEvent is technically the next one we are waiting for.
  // But our findIndex checks if we are inside. 
  // If we are waiting between events (which shouldn't happen with our schedule logic),
  // we would handle it here. Our logic fills the gaps pretty well.

  const nextEvent = agenda[currentIndex + 1] || null;

  const totalEventDuration = currentEvent ? differenceInSeconds(currentEvent.end, currentEvent.start) : 1;
  const elapsedEventDuration = currentEvent ? differenceInSeconds(now, currentEvent.start) : 0;
  
  const progressPercent = currentEvent && !isWaiting
    ? Math.max(0, Math.min(100, (elapsedEventDuration / totalEventDuration) * 100))
    : 0;

  const currentRemainingSeconds = currentEvent && !isWaiting
    ? Math.max(0, differenceInSeconds(currentEvent.end, now))
    : 0;

  const formatCountdown = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const nextEventRemainingSeconds = nextEvent
    ? Math.max(0, differenceInSeconds(nextEvent.start, now))
    : 0;

  // Audio effect on transition
  const prevEventIdRef = useRef(currentEvent?.id);
  useEffect(() => {
    if (currentEvent && currentEvent.id !== prevEventIdRef.current) {
      prevEventIdRef.current = currentEvent.id;
      // Play a soft notification
      try {
         // Web Audio API approach for a very subtle, high-end "click" or "pop"
         const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
         const osc = ctx.createOscillator();
         const gain = ctx.createGain();
         osc.connect(gain);
         gain.connect(ctx.destination);
         
         osc.type = 'sine';
         osc.frequency.setValueAtTime(600, ctx.currentTime);
         osc.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 0.1);
         
         gain.gain.setValueAtTime(0, ctx.currentTime);
         gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 0.02);
         gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
         
         osc.start(ctx.currentTime);
         osc.stop(ctx.currentTime + 0.2);
      } catch (e) {
        // Audio might be blocked without user interaction
      }
    }
  }, [currentEvent]);

  return (
    <div className="min-h-screen bg-white text-gray-900 pb-20 pt-8 sm:pt-12 selection:bg-gray-200" dir="rtl">
      <main className="max-w-5xl mx-auto px-4 sm:px-6 md:px-12 space-y-8 sm:space-y-12">
        {/* Date & Subjects */}
        <section className="flex flex-col md:flex-row justify-between gap-4 sm:gap-6">
          <div className="bg-white shadow-[0_8px_30px_rgb(0,0,0,0.06)] rounded-[20px] p-5 sm:p-6 flex-1 border border-gray-50/50">
            <h2 className="text-xs sm:text-sm text-gray-400 font-semibold mb-2 flex items-center gap-2">
              <Sun className="w-4 h-4" />
              اليوم الحالي
            </h2>
            <div className="text-xl sm:text-2xl font-bold">
              {format(now, 'EEEE، d LLLL yyyy', { locale: ar })}
            </div>
            <div className="text-gray-400 text-xs sm:text-sm mt-1 tabular-nums">
              {format(now, 'HH:mm:ss')}
            </div>
          </div>
          
          <div className="bg-white shadow-[0_8px_30px_rgb(0,0,0,0.06)] rounded-[20px] p-5 sm:p-6 flex-1 border border-gray-50/50">
            <h2 className="text-xs sm:text-sm text-gray-400 font-semibold mb-2 flex items-center gap-2">
              <BookOpen className="w-4 h-4" />
              مواد اليوم
            </h2>
            <div className="text-xl sm:text-2xl font-bold text-gray-900 leading-snug">
              {subjects}
            </div>
          </div>
        </section>

        {/* Current Mission - The Massive Timer */}
        <section className="bg-white shadow-[0_12px_40px_rgb(0,0,0,0.08)] rounded-[24px] p-6 sm:p-8 md:p-12 relative overflow-hidden border border-gray-50/50">
          <div className="absolute top-0 right-0 left-0 h-1.5 bg-gray-100">
            <div 
              className="h-full bg-gray-900 transition-all duration-1000 ease-linear origin-right"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="flex flex-col items-center text-center mt-2 sm:mt-4">
            <span className="inline-flex items-center gap-1.5 sm:gap-2 px-3 py-1 sm:px-4 sm:py-1.5 rounded-full bg-gray-100 text-gray-600 text-xs sm:text-sm font-semibold mb-6 sm:mb-8">
              <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-gray-900 animate-pulse" />
              المهمة الحالية
            </span>
            
            <h2 className="text-2xl sm:text-4xl md:text-5xl font-bold mb-6 sm:mb-8 tracking-tight leading-tight">
              {currentEvent?.title || 'انتظار'}
            </h2>

            <div className="text-6xl sm:text-7xl md:text-9xl font-bold tracking-tighter tabular-nums mb-6 sm:mb-8 text-gray-900 drop-shadow-sm font-sans w-full select-none">
              {formatCountdown(currentRemainingSeconds)}
            </div>

            <div className="flex justify-between w-full max-w-sm text-xs sm:text-sm text-gray-400 font-medium px-2 sm:px-0 opacity-80 sm:opacity-100">
              <div className="flex-1 text-right">
                {currentEvent && formatTimeArabic(currentEvent.start)}
              </div>
              <div className="text-gray-300 hidden sm:block">المدة: {currentEvent ? formatDurationArabic(totalEventDuration) : ''}</div>
              <div className="flex-1 text-left">
                {currentEvent && formatTimeArabic(currentEvent.end)}
              </div>
            </div>
            
            {/* Mobile duration indicator */}
            <div className="mt-3 text-xs text-gray-300 sm:hidden">
              المدة: {currentEvent ? formatDurationArabic(totalEventDuration) : ''}
            </div>
          </div>
        </section>

        {/* Next Mission Indicator */}
        {nextEvent && (
          <section className="bg-gray-50 rounded-[20px] p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border border-gray-100/50">
            <div className="flex items-center gap-3 sm:gap-4 w-full sm:w-auto">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white shadow-sm flex items-center justify-center shrink-0">
                <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5 text-gray-400" />
              </div>
              <div className="flex-1">
                <div className="text-xs sm:text-sm font-semibold text-gray-400 mb-0.5">المهمة التالية</div>
                <div className="text-base sm:text-lg font-bold text-gray-900 leading-tight">{nextEvent.title}</div>
              </div>
            </div>
            <div className="flex sm:block justify-between w-full sm:w-auto items-baseline border-t border-gray-200/50 sm:border-t-0 pt-3 sm:pt-0 mt-1 sm:mt-0 text-left">
              <div className="text-xs sm:text-sm text-gray-400 font-medium mb-0.5">تبدأ بعد</div>
              <div className="text-lg sm:text-xl font-bold tabular-nums text-gray-900">
                {formatCountdown(nextEventRemainingSeconds)}
              </div>
            </div>
          </section>
        )}

        {/* Daily Schedule Timeline */}
        <section>
          <div className="flex items-center gap-2 mb-4 sm:mb-6 px-1">
            <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-gray-400" />
            <h3 className="text-base sm:text-lg font-bold">الجدول الزمني</h3>
          </div>
          <div className="space-y-3 sm:space-y-4">
            {agenda.map((event, index) => {
              if (event.id === 'early_sleep') return null;

              const isPast = isBefore(now, event.start) === false && isBefore(now, event.end) === false;
              const isCurrent = index === currentIndex;
              
              return (
                <div 
                  key={event.id}
                  className={cn(
                    "flex flex-row items-center gap-3 sm:gap-4 p-3 sm:p-4 rounded-[16px] transition-colors",
                    isCurrent ? "bg-gray-900 text-white shadow-lg" : "bg-white border border-gray-100 shadow-sm",
                    isPast && "opacity-50"
                  )}
                >
                  <div className={cn(
                    "w-20 sm:w-24 text-xs sm:text-sm font-semibold text-center shrink-0",
                    isCurrent ? "text-gray-300" : "text-gray-400"
                  )}>
                    {formatTimeArabic(event.start)}
                  </div>
                  
                  <div className="w-px h-6 sm:h-8 bg-current opacity-10 shrink-0" />
                  
                  <div className="flex-1 text-sm sm:text-base font-semibold leading-tight">
                    {event.title}
                  </div>
                  
                  {isPast && (
                    <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-gray-400 shrink-0" />
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
