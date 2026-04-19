import { differenceInDays, differenceInCalendarDays, startOfDay, addDays, isMonday, isThursday, isWednesday, isFriday, isTuesday, isSaturday, format, isAfter, isBefore, differenceInSeconds } from 'https://cdn.jsdelivr.net/npm/date-fns@3.6.0/+esm';
import { ar } from 'https://cdn.jsdelivr.net/npm/date-fns@3.6.0/locale/ar/+esm';

const EXAM_DATE = new Date(2026, 5, 13);
const START_DATE = new Date(2026, 3, 20);

function interpolateTime(startDays, endDays, startMins, endMins, currentDays) {
  const slope = (endMins - startMins) / (endDays - startDays);
  return startMins + slope * (currentDays - startDays);
}

const FAJR_POINTS = [
  { day: 0, mins: 4 * 60 + 7 },
  { day: 11, mins: 3 * 60 + 53 },
  { day: 30, mins: 3 * 60 + 35 },
  { day: 42, mins: 3 * 60 + 28 },
  { day: 53, mins: 3 * 60 + 25 },
];

function getDynamicPrayerTimes(date) {
  const daysSinceStart = Math.min(Math.max(differenceInDays(date, START_DATE), 0), 54);
  let fajrMins = FAJR_POINTS[FAJR_POINTS.length - 1].mins;
  for (let i = 0; i < FAJR_POINTS.length - 1; i++) {
    if (daysSinceStart >= FAJR_POINTS[i].day && daysSinceStart <= FAJR_POINTS[i + 1].day) {
      fajrMins = interpolateTime(FAJR_POINTS[i].day, FAJR_POINTS[i + 1].day, FAJR_POINTS[i].mins, FAJR_POINTS[i + 1].mins, daysSinceStart);
      break;
    }
  }
  const dhuhrMins = 11 * 60 + 56;
  const asrMins = 15 * 60 + 33;
  const maghribMins = interpolateTime(0, 53, 18 * 60 + 32, 19 * 60 + 6, daysSinceStart);
  return { fajrMins, dhuhrMins, asrMins, maghribMins };
}

function getSubjects(date) {
  if (isMonday(date) || isWednesday(date) || isFriday(date)) return 'الرياضيات + الأحياء';
  if (isTuesday(date) || isThursday(date) || isSaturday(date)) return 'الفيزياء + الكيمياء';
  return 'مراجعة المادة الأضعف';
}

function timeToDate(baseDate, minutes) {
  const d = new Date(baseDate);
  d.setHours(Math.floor(minutes / 60), Math.floor(minutes % 60), 0, 0);
  return d;
}

function getDailyAgenda(date) {
  const baseDate = startOfDay(date);
  const prayers = getDynamicPrayerTimes(date);
  const isSuhourDay = isMonday(date) || isThursday(date);
  const events = [];

  if (isSuhourDay) {
    events.push({ id: 'early_sleep', title: 'النوم العميق', start: timeToDate(baseDate, 0), end: timeToDate(baseDate, 3 * 60 + 30) });
    events.push({ id: 'suhour', title: 'وقت السحور والماء', start: timeToDate(baseDate, 3 * 60 + 30), end: timeToDate(baseDate, prayers.fajrMins) });
  } else {
    events.push({ id: 'early_sleep', title: 'النوم العميق', start: timeToDate(baseDate, 0), end: timeToDate(baseDate, prayers.fajrMins) });
  }

  events.push({ id: 'fajr', title: 'صلاة الفجر', start: timeToDate(baseDate, prayers.fajrMins), end: timeToDate(baseDate, prayers.fajrMins + 30) });
  const titanStart = prayers.fajrMins + 30;
  events.push({ id: 'titan', title: 'التحدي الأول', start: timeToDate(baseDate, titanStart), end: timeToDate(baseDate, titanStart + 240) });
  if (titanStart + 240 < 9 * 60) {
    events.push({ id: 'break_morning', title: 'الإفطار والإستراحة', start: timeToDate(baseDate, titanStart + 240), end: timeToDate(baseDate, 9 * 60) });
  }
  events.push({ id: 'flow', title: 'التحدي الثاني', start: timeToDate(baseDate, 9 * 60), end: timeToDate(baseDate, Math.max(9 * 60 + 180, prayers.dhuhrMins)) });
  events.push({ id: 'dhuhr', title: 'صلاة الظهر والغداء', start: timeToDate(baseDate, prayers.dhuhrMins), end: timeToDate(baseDate, 13 * 60 + 30) });
  events.push({ id: 'grind', title: 'التحدي الثالث', start: timeToDate(baseDate, 13 * 60 + 30), end: timeToDate(baseDate, 16 * 60 + 30) });
  events.push({ id: 'asr_break', title: 'صلاة العصر و الإستراحة', start: timeToDate(baseDate, 16 * 60 + 30), end: timeToDate(baseDate, 17 * 60) });
  events.push({ id: 'active_recall', title: 'المراجعة', start: timeToDate(baseDate, 17 * 60), end: timeToDate(baseDate, 19 * 60) });
  events.push({ id: 'maghrib', title: 'صلاة المغرب والعشاء والأكل', start: timeToDate(baseDate, prayers.maghribMins), end: timeToDate(baseDate, 20 * 60 + 30) });
  events.push({ id: 'sleep', title: 'نوم', start: timeToDate(baseDate, 20 * 60 + 30), end: timeToDate(baseDate, 24 * 60) });

  events.sort((a, b) => a.start.getTime() - b.start.getTime());
  for (let i = 0; i < events.length - 1; i++) {
    if (events[i].end.getTime() > events[i+1].start.getTime()) events[i].end = events[i+1].start;
  }
  return events;
}

function getArabicPeriod(date) {
  const h = date.getHours();
  if (h >= 18 || h < 4) return 'ليلاً';
  if (h >= 4 && h < 12) return 'صباحاً';
  if (h >= 12 && h < 15) return 'ظهراً';
  return 'عصراً';
}

function formatTimeArabic(date) {
  let h = date.getHours();
  const m = date.getMinutes();
  h = h % 12;
  if (h === 0) h = 12;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${getArabicPeriod(date)}`;
}

function formatDurationArabic(totalSeconds) {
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

let lastEventId = null;

function render() {
  const now = new Date();
  const agenda = getDailyAgenda(now);
  const subjects = getSubjects(now);
  const daysToExam = differenceInCalendarDays(EXAM_DATE, now);

  let currentIndex = agenda.findIndex(e => (isAfter(now, e.start) || now.getTime() === e.start.getTime()) && isBefore(now, e.end));
  if (currentIndex === -1) currentIndex = agenda.length - 1;

  const currentEvent = agenda[currentIndex];
  const isWaiting = currentEvent && isBefore(now, currentEvent.start);
  const nextEvent = agenda[currentIndex + 1] || null;

  const totalEventDuration = currentEvent ? differenceInSeconds(currentEvent.end, currentEvent.start) : 1;
  const elapsedEventDuration = currentEvent ? differenceInSeconds(now, currentEvent.start) : 0;
  const progressPercent = currentEvent && !isWaiting ? Math.max(0, Math.min(100, (elapsedEventDuration / totalEventDuration) * 100)) : 0;
  const currentRemainingSeconds = currentEvent && !isWaiting ? Math.max(0, differenceInSeconds(currentEvent.end, now)) : 0;

  const formatCountdown = (secs) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const nextEventRemainingSeconds = nextEvent ? Math.max(0, differenceInSeconds(nextEvent.start, now)) : 0;

  if (currentEvent && currentEvent.id !== lastEventId) {
    if (lastEventId !== null) {
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.type = 'sine'; osc.frequency.setValueAtTime(600, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
        osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.2);
      } catch (e) {}
    }
    lastEventId = currentEvent.id;
  }

  let html = `
    <main class="max-w-5xl mx-auto px-4 sm:px-6 md:px-12 space-y-8 sm:space-y-12">
      <section class="flex flex-col md:flex-row justify-between gap-4 sm:gap-6">
        <div class="bg-white shadow-[0_8px_30px_rgb(0,0,0,0.06)] rounded-[20px] p-5 sm:p-6 flex-1 border border-gray-50/50">
          <h2 class="text-xs sm:text-sm text-gray-400 font-semibold mb-2 flex items-center gap-2">
            <i data-lucide="sun" class="w-4 h-4"></i> اليوم الحالي
          </h2>
          <div class="text-xl sm:text-2xl font-bold">${format(now, 'EEEE، d LLLL yyyy', { locale: ar })}</div>
          <div class="text-gray-400 text-xs sm:text-sm mt-1 tabular-nums">${formatTimeArabic(now)}</div>
        </div>
        <div class="bg-white shadow-[0_8px_30px_rgb(0,0,0,0.06)] rounded-[20px] p-5 sm:p-6 flex-1 border border-gray-50/50">
          <h2 class="text-xs sm:text-sm text-gray-400 font-semibold mb-2 flex items-center gap-2">
            <i data-lucide="book-open" class="w-4 h-4"></i> مواد اليوم
          </h2>
          <div class="text-xl sm:text-2xl font-bold text-gray-900 leading-snug">${subjects}</div>
        </div>
      </section>

      <section class="bg-white shadow-[0_12px_40px_rgb(0,0,0,0.08)] rounded-[24px] p-6 sm:p-8 md:p-12 relative overflow-hidden border border-gray-50/50">
        <div class="absolute top-0 right-0 left-0 h-1.5 bg-gray-100">
          <div class="h-full bg-gray-900 transition-all duration-1000 ease-linear origin-right" style="width: ${progressPercent}%"></div>
        </div>
        <div class="flex flex-col items-center text-center mt-2 sm:mt-4">
          <span class="inline-flex items-center gap-1.5 sm:gap-2 px-3 py-1 sm:px-4 sm:py-1.5 rounded-full bg-gray-100 text-gray-600 text-xs sm:text-sm font-semibold mb-6 sm:mb-8">
            <span class="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-gray-900 animate-pulse"></span> المهمة الحالية
          </span>
          <h2 class="text-2xl sm:text-4xl md:text-5xl font-bold mb-6 sm:mb-8 tracking-tight leading-tight">${currentEvent?.title || 'انتظار'}</h2>
          <div class="text-6xl sm:text-7xl md:text-9xl font-bold tracking-tighter tabular-nums mb-6 sm:mb-8 text-gray-900 drop-shadow-sm font-sans w-full select-none">
            ${formatCountdown(currentRemainingSeconds)}
          </div>
          <div class="flex justify-between w-full max-w-sm text-xs sm:text-sm text-gray-400 font-medium px-2 sm:px-0 opacity-80 sm:opacity-100">
            <div class="flex-1 text-right">${currentEvent ? formatTimeArabic(currentEvent.start) : ''}</div>
            <div class="text-gray-300 hidden sm:block">المدة: ${currentEvent ? formatDurationArabic(totalEventDuration) : ''}</div>
            <div class="flex-1 text-left">${currentEvent ? formatTimeArabic(currentEvent.end) : ''}</div>
          </div>
          <div class="mt-3 text-xs text-gray-300 sm:hidden">
            المدة: ${currentEvent ? formatDurationArabic(totalEventDuration) : ''}
          </div>
        </div>
      </section>
  `;

  if (nextEvent) {
    html += `
      <section class="bg-gray-50 rounded-[20px] p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border border-gray-100/50">
        <div class="flex items-center gap-3 sm:gap-4 w-full sm:w-auto">
          <div class="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white shadow-sm flex items-center justify-center shrink-0">
            <i data-lucide="chevron-left" class="w-4 h-4 sm:w-5 sm:h-5 text-gray-400"></i>
          </div>
          <div class="flex-1">
            <div class="text-xs sm:text-sm font-semibold text-gray-400 mb-0.5">المهمة التالية</div>
            <div class="text-base sm:text-lg font-bold text-gray-900 leading-tight">${nextEvent.title}</div>
          </div>
        </div>
        <div class="flex sm:block justify-between w-full sm:w-auto items-baseline border-t border-gray-200/50 sm:border-t-0 pt-3 sm:pt-0 mt-1 sm:mt-0 text-left">
          <div class="text-xs sm:text-sm text-gray-400 font-medium mb-0.5">تبدأ بعد</div>
          <div class="text-lg sm:text-xl font-bold tabular-nums text-gray-900">${formatCountdown(nextEventRemainingSeconds)}</div>
        </div>
      </section>
    `;
  }

  html += `
      <section>
        <div class="flex items-center gap-2 mb-4 sm:mb-6 px-1">
          <i data-lucide="clock" class="w-4 h-4 sm:w-5 sm:h-5 text-gray-400"></i>
          <h3 class="text-base sm:text-lg font-bold">الجدول الزمني</h3>
        </div>
        <div class="space-y-3 sm:space-y-4">
  `;

  agenda.forEach((event, index) => {
    if (event.id === 'early_sleep') return;
    const isPast = isBefore(now, event.start) === false && isBefore(now, event.end) === false;
    const isCurrent = index === currentIndex;
    
    html += `
      <div class="flex flex-row items-center gap-3 sm:gap-4 p-3 sm:p-4 rounded-[16px] transition-colors ${isCurrent ? "bg-gray-900 text-white shadow-lg" : "bg-white border border-gray-100 shadow-sm"} ${isPast ? "opacity-50" : ""}">
        <div class="w-20 sm:w-24 text-xs sm:text-sm font-semibold text-center shrink-0 ${isCurrent ? "text-gray-300" : "text-gray-400"}">
          ${formatTimeArabic(event.start)}
        </div>
        <div class="w-px h-6 sm:h-8 bg-current opacity-10 shrink-0"></div>
        <div class="flex-1 text-sm sm:text-base font-semibold leading-tight">${event.title}</div>
        ${isPast ? '<i data-lucide="check-circle-2" class="w-4 h-4 sm:w-5 sm:h-5 text-gray-400 shrink-0"></i>' : ''}
      </div>
    `;
  });

  html += `
        </div>
      </section>
    </main>
  `;

  document.getElementById('app').innerHTML = html;
  if (window.lucide) {
    window.lucide.createIcons({
      attrs: {
        class: "lucide-icon"
      }
    });
  }
}

render();
setInterval(render, 1000);
