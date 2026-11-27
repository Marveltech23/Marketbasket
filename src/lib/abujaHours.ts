export interface DeliveryTimeSlot {
  id: string;
  label: string;
  sublabel: string;
  dayLabel: 'Today' | 'Tomorrow' | 'Monday';
}

export interface AbujaOperatingStatus {
  isOpenNow: boolean;
  isSameDayAvailable: boolean;
  headline: string;
  shortBanner: string;
  nextDeliveryLabel: string;
  availableSlots: DeliveryTimeSlot[];
  watTimeFormatted: string;
}

/**
 * Returns live Abuja (Africa/Lagos, UTC+1) operating status, same-day cut-off (4:30 PM),
 * and realistic selectable delivery windows (Mon–Sat: 7:00 AM – 6:30 PM).
 */
export const getAbujaOperatingStatus = (now: Date = new Date()): AbujaOperatingStatus => {
  // Compute Africa/Lagos (WAT = UTC+1) reliably across all client timezones
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60_000;
  const watDate = new Date(utcMs + 60 * 60_000);

  const day = watDate.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const hour = watDate.getHours();
  const minute = watDate.getMinutes();
  const totalMinutes = hour * 60 + minute;

  const openMinutes = 7 * 60; // 7:00 AM
  const closeMinutes = 18 * 60 + 30; // 6:30 PM
  const sameDayCutoff = 16 * 60 + 30; // 4:30 PM

  const isSunday = day === 0;
  const isSaturday = day === 6;
  const isOpenNow = !isSunday && totalMinutes >= openMinutes && totalMinutes <= closeMinutes;
  const isSameDayAvailable = !isSunday && totalMinutes < sameDayCutoff;

  const hh = hour % 12 === 0 ? 12 : hour % 12;
  const mm = String(minute).padStart(2, '0');
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const watTimeFormatted = `${hh}:${mm} ${ampm} WAT`;

  const nextDayLabel: 'Tomorrow' | 'Monday' = isSaturday ? 'Monday' : 'Tomorrow';
  const slots: DeliveryTimeSlot[] = [];

  if (isSameDayAvailable) {
    if (totalMinutes < 11 * 60 + 30) {
      slots.push({
        id: 'today-morning',
        label: 'Today · Morning (9:00 AM – 12:00 PM)',
        sublabel: 'Fastest fresh morning batch',
        dayLabel: 'Today',
      });
    }
    if (totalMinutes < 14 * 60 + 30) {
      slots.push({
        id: 'today-afternoon',
        label: 'Today · Afternoon (12:00 PM – 3:00 PM)',
        sublabel: 'Midday Abuja dispatch wave',
        dayLabel: 'Today',
      });
    }
    slots.push({
      id: 'today-evening',
      label: 'Today · Late Afternoon (3:00 PM – 6:30 PM)',
      sublabel: 'Final same-day delivery window',
      dayLabel: 'Today',
    });
    slots.push({
      id: 'next-morning',
      label: `${nextDayLabel} · Morning (8:00 AM – 11:00 AM)`,
      sublabel: 'Schedule ahead for early morning delivery',
      dayLabel: nextDayLabel,
    });
  } else {
    const nextDay = isSunday || isSaturday ? 'Monday' : 'Tomorrow';
    slots.push({
      id: 'next-morning',
      label: `${nextDay} · Morning (8:00 AM – 11:00 AM)`,
      sublabel: 'First fresh dawn dispatch wave',
      dayLabel: nextDay,
    });
    slots.push({
      id: 'next-afternoon',
      label: `${nextDay} · Afternoon (12:00 PM – 3:00 PM)`,
      sublabel: 'Midday Abuja dispatch wave',
      dayLabel: nextDay,
    });
    slots.push({
      id: 'next-evening',
      label: `${nextDay} · Late Afternoon (3:00 PM – 6:30 PM)`,
      sublabel: 'Afternoon household delivery',
      dayLabel: nextDay,
    });
  }

  if (isSameDayAvailable) {
    return {
      isOpenNow,
      isSameDayAvailable: true,
      headline: 'Same-day Abuja delivery open until 4:30 PM',
      shortBanner: 'Same-day delivery open until 4:30 PM · Hand-picked fresh daily',
      nextDeliveryLabel: 'Same-day delivery available',
      availableSlots: slots,
      watTimeFormatted,
    };
  }

  const nextWindow = isSunday || isSaturday ? 'Monday 8:00 AM' : 'Tomorrow 8:00 AM';
  return {
    isOpenNow,
    isSameDayAvailable: false,
    headline: isSunday
      ? 'Sunday Pre-Orders Open · Delivering Monday from 8:00 AM'
      : `Same-day cut-off passed · Delivering ${nextWindow}`,
    shortBanner: isSunday
      ? 'Closed Sundays · Order now for Monday 8:00 AM fresh delivery'
      : `Next-day fresh delivery · Delivering ${nextWindow}`,
    nextDeliveryLabel: `Scheduled for ${nextWindow}`,
    availableSlots: slots,
    watTimeFormatted,
  };
};
