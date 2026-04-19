import { differenceInDays, differenceInCalendarDays, startOfDay, addDays, isMonday, isThursday, isWednesday, isFriday, isTuesday, isSaturday } from 'date-fns';

const EXAM_DATE = new Date(2026, 5, 13); // June 13, 2026
const START_DATE = new Date(2026, 3, 20); // April 20, 2026

function interpolateTime(startDays, endDays, startMins, endMins, currentDays) {
  const slope = (endMins - startMins) / (endDays - startDays);
  return startMins + slope * (currentDays - startDays);
}

// Fajr interpolation coordinates
const FAJR_POINTS = [
  { day: 0, mins: 4 * 60 + 7 },  // Apr 20: 4:07 AM
  { day: 11, mins: 3 * 60 + 53 }, // May 1: 3:53 AM
  { day: 30, mins: 3 * 60 + 35 }, // May 20: 3:35 AM
  { day: 42, mins: 3 * 60 + 28 }, // Jun 1: 3:28 AM
  { day: 53, mins: 3 * 60 + 25 }, // Jun 12: 3:25 AM
];

function getDynamicPrayerTimes(date) {
  const daysSinceStart = Math.min(Math.max(differenceInDays(date, START_DATE), 0), 54);
  
  // Calculate Fajr
  let fajrMins = FAJR_POINTS[FAJR_POINTS.length - 1].mins;
  for (let i = 0; i < FAJR_POINTS.length - 1; i++) {
    if (daysSinceStart >= FAJR_POINTS[i].day && daysSinceStart <= FAJR_POINTS[i + 1].day) {
      fajrMins = interpolateTime(
        FAJR_POINTS[i].day, FAJR_POINTS[i + 1].day,
        FAJR_POINTS[i].mins, FAJR_POINTS[i + 1].mins,
        daysSinceStart
      );
      break;
    }
  }

  // Dhuhr remains somewhat constant ~ 11:56 AM
  const dhuhrMins = 11 * 60 + 56;
  
  // Asr remains constant ~ 03:33 PM
  const asrMins = 15 * 60 + 33;
  
  // Maghrib interpolation (Apr 20: 6:32 PM -> Jun 12: 7:06 PM)
  const maghribMins = interpolateTime(0, 53, 18 * 60 + 32, 19 * 60 + 6, daysSinceStart);

  return { fajrMins, dhuhrMins, asrMins, maghribMins };
}

export function getSubjects(date) {
  if (isMonday(date) || isWednesday(date) || isFriday(date)) {
    return 'الرياضيات + الأحياء';
  }
  if (isTuesday(date) || isThursday(date) || isSaturday(date)) {
    return 'الفيزياء + الكيمياء';
  }
  return 'مراجعة المادة الأضعف';
}

function timeToDate(baseDate, minutes) {
  const d = new Date(baseDate);
  d.setHours(Math.floor(minutes / 60), Math.floor(minutes % 60), 0, 0);
  return d;
}

export function getDailyAgenda(date) {
  const baseDate = startOfDay(date);
  const prayers = getDynamicPrayerTimes(date);
  
  const isSuhourDay = isMonday(date) || isThursday(date);
  const events = [];

  if (isSuhourDay) {
    events.push({
      id: 'early_sleep',
      title: 'النوم العميق',
      start: timeToDate(baseDate, 0),
      end: timeToDate(baseDate, 3 * 60 + 30)
    });
    events.push({
      id: 'suhour',
      title: 'وقت السحور والماء',
      start: timeToDate(baseDate, 3 * 60 + 30),
      end: timeToDate(baseDate, prayers.fajrMins)
    });
  } else {
    // If no suhour, the first period starts at Fajr.
    events.push({
      id: 'early_sleep',
      title: 'النوم العميق',
      start: timeToDate(baseDate, 0),
      end: timeToDate(baseDate, prayers.fajrMins)
    });
  }

  events.push({
    id: 'fajr',
    title: 'صلاة الفجر',
    start: timeToDate(baseDate, prayers.fajrMins),
    end: timeToDate(baseDate, prayers.fajrMins + 30)
  });

  const titanStart = prayers.fajrMins + 30;
  events.push({
    id: 'titan',
    title: 'التحدي الأول',
    start: timeToDate(baseDate, titanStart),
    end: timeToDate(baseDate, titanStart + 240)
  });
  
  // Gap between Titan and Flow
  if (titanStart + 240 < 9 * 60) {
    events.push({
      id: 'break_morning',
      title: 'الإفطار والإستراحة',
      start: timeToDate(baseDate, titanStart + 240),
      end: timeToDate(baseDate, 9 * 60)
    });
  }

  events.push({
    id: 'flow',
    title: 'التحدي الثاني',
    start: timeToDate(baseDate, 9 * 60),
    end: timeToDate(baseDate, Math.max(9 * 60 + 180, prayers.dhuhrMins)) // ends around 12 or dhuhr
  });

  const flowEndMins = Math.max(9 * 60 + 180, prayers.dhuhrMins);
  
  events.push({
    id: 'dhuhr',
    title: 'صلاة الظهر والغداء',
    start: timeToDate(baseDate, prayers.dhuhrMins), // Usually around 11:56
    end: timeToDate(baseDate, 13 * 60 + 30) // Next mission is at 1:30 PM
  });
  
  // Wait, if Flow ends at 12:00 and Dhuhr is at 11:56, they overlap by 4 mins.
  // We'll enforce chronological sorting later, so the agenda just shows overlap visually or we adjust:
  // Since rules are strict, we'll end Flow at Dhuhr if Dhuhr > 9AM. But user said 3 hours. 9-12 is 3 hours. Let Dhuhr start exactly after Flow ends or Dhuhr time, let's just sort them.
  
  events.push({
    id: 'grind',
    title: 'التحدي الثالث',
    start: timeToDate(baseDate, 13 * 60 + 30), // 1:30 PM
    end: timeToDate(baseDate, 16 * 60 + 30) // 4:30 PM
  });

  events.push({
    id: 'asr_break',
    title: 'صلاة العصر و الإستراحة',
    start: timeToDate(baseDate, 16 * 60 + 30), // From 4:30 PM 
    end: timeToDate(baseDate, 17 * 60) // Until 5:00 PM
  });

  events.push({
    id: 'active_recall',
    title: 'المراجعة',
    start: timeToDate(baseDate, 17 * 60), // 5:00 PM
    end: timeToDate(baseDate, 19 * 60) // 7:00 PM (Maghrib typically around 6:40-7:06)
  });

  events.push({
    id: 'maghrib',
    title: 'صلاة المغرب والعشاء والأكل',
    start: timeToDate(baseDate, prayers.maghribMins),
    end: timeToDate(baseDate, 20 * 60 + 30) // Until 8:30 PM
  });

  events.push({
    id: 'sleep',
    title: 'نوم',
    start: timeToDate(baseDate, 20 * 60 + 30), // 8:30 PM
    end: timeToDate(baseDate, 24 * 60) // Up to midnight, then continues next day
  });

  // Since some events might have small overlap or gap due to math, we'll fix overlaps.
  events.sort((a, b) => a.start.getTime() - b.start.getTime());

  for (let i = 0; i < events.length - 1; i++) {
    if (events[i].end.getTime() > events[i+1].start.getTime()) {
      events[i].end = events[i+1].start; // Previous event gives way to next (e.g. flow interrupted by dhuhr if needed, or vice-versa)
    }
  }

  return events;
}

export function getExamCountdown() {
  const now = new Date();
  return differenceInCalendarDays(EXAM_DATE, now);
}

export function getDaysSinceStart() {
  const now = new Date();
  return differenceInDays(now, START_DATE);
}
