import { AbujaDistrict } from '../types';

export interface DistrictGeoPoint {
  id: string;
  lat: number;
  lng: number;
  keywords: string[];
}

// Geographic centers (WGS84) and common area/estate keywords for all Abuja FCT delivery zones
export const ABUJA_DISTRICT_GEO: DistrictGeoPoint[] = [
  { id: 'wuse', lat: 9.0765, lng: 7.4750, keywords: ['wuse', 'banex', 'aminu kano', 'ademola adetokunbo', 'zone 1', 'zone 2', 'zone 3', 'zone 4', 'zone 5', 'zone 6', 'zone 7', 'berger'] },
  { id: 'maitama', lat: 9.0882, lng: 7.4934, keywords: ['maitama', 'ministers hill', 'mpape', 'transcorp', 'mississippi', 'ganga'] },
  { id: 'garki', lat: 9.0331, lng: 7.4910, keywords: ['garki', 'area 1', 'area 2', 'area 3', 'area 7', 'area 8', 'area 10', 'area 11', 'durumi', 'garki 2'] },
  { id: 'asokoro', lat: 9.0475, lng: 7.5260, keywords: ['asokoro', 'yakubu gowon', 'ecowas', 'aya'] },
  { id: 'central', lat: 9.0579, lng: 7.4951, keywords: ['central business district', 'central area', 'cbd', 'three arms', 'national mosque', 'silverbird', 'herbert macaulay'] },
  { id: 'utako-jabi', lat: 9.0695, lng: 7.4340, keywords: ['utako', 'jabi', 'jabi lake', 'kado', 'jahi', 'peace mass'] },
  { id: 'gwarinpa', lat: 9.1108, lng: 7.4017, keywords: ['gwarinpa', 'gwarimpa', '1st avenue', '2nd avenue', '3rd avenue', '4th avenue', '5th avenue', '6th avenue', '7th avenue', 'setraco', 'karsana'] },
  { id: 'katampe', lat: 9.0925, lng: 7.4560, keywords: ['katampe', 'mabushi', 'katampe extension', 'next cash', 'vio'] },
  { id: 'wuye', lat: 9.0510, lng: 7.4480, keywords: ['wuye', 'family worship'] },
  { id: 'guzape', lat: 9.0155, lng: 7.5150, keywords: ['guzape', 'asokoro ext', 'asokoro extension', 'coza'] },
  { id: 'apo-gudu', lat: 8.9960, lng: 7.4860, keywords: ['apo', 'gudu', 'apo legislative', 'apo resettlement', 'apo mechanic', 'kabusa', 'pigbakasa'] },
  { id: 'lifecamp', lat: 9.0725, lng: 7.3920, keywords: ['life camp', 'lifecamp', 'mbora', 'efab', 'citec', 'dape', 'karmo', 'gwarinpa life camp'] },
  { id: 'lokogoma', lat: 8.9790, lng: 7.4450, keywords: ['lokogoma', 'sunnyvale', 'sunny vale', 'efab lokogoma', 'penthouse', 'kabusa garden'] },
  { id: 'galadimawa', lat: 8.9990, lng: 7.4250, keywords: ['galadimawa', 'kaura', 'suncity', 'sun city', 'games village', 'duboyi', 'gaduwa'] },
  { id: 'kubwa', lat: 9.1538, lng: 7.3220, keywords: ['kubwa', 'phase 4', 'arab road', 'g baz', 'gbazango', 'byazhin', 'pw kubwa', 'nysc kubwa'] },
  { id: 'lugbe', lat: 8.9720, lng: 7.3670, keywords: ['lugbe', 'airport road', 'airport rd', 'trademore', 'fha lugbe', 'kapwa', 'pyakasa', 'sabon lugbe', 'river park', 'idu'] },
  { id: 'dawaki', lat: 9.1390, lng: 7.3860, keywords: ['dawaki', 'dutse', 'dutse alhaji', 'ushafa', 'bwaris', 'news engineering', 'hillside'] },
  { id: 'bwari', lat: 9.2830, lng: 7.3790, keywords: ['bwari', 'law school', 'veritas', 'jamb headquarters'] },
  { id: 'karu-nyanya', lat: 9.0310, lng: 7.5750, keywords: ['karu', 'nyanya', 'mararaba', 'kurudu', 'jikkwoyi', 'jikwoyi', 'orokzo', 'orozo', 'karshi', 'masaka'] },
];

const ABUJA_CENTER = { lat: 9.0579, lng: 7.4951 };
const MAX_ABUJA_RADIUS_KM = 48;

const toRad = (deg: number) => (deg * Math.PI) / 180;

export const haversineKm = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export interface NearestDistrictResult {
  inAbuja: boolean;
  district: AbujaDistrict;
  distanceKm: number;
}

export const findNearestAbujaDistrict = (
  lat: number,
  lng: number,
  districts: AbujaDistrict[]
): NearestDistrictResult | null => {
  if (!districts.length || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const distFromCenter = haversineKm(lat, lng, ABUJA_CENTER.lat, ABUJA_CENTER.lng);

  let bestDistrict = districts[0];
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const d of districts) {
    const geo = ABUJA_DISTRICT_GEO.find((g) => g.id === d.id);
    if (!geo) continue;
    const km = haversineKm(lat, lng, geo.lat, geo.lng);
    if (km < bestDistance) {
      bestDistance = km;
      bestDistrict = d;
    }
  }

  return {
    inAbuja: distFromCenter <= MAX_ABUJA_RADIUS_KM,
    district: bestDistrict,
    distanceKm: Math.round(bestDistance * 10) / 10,
  };
};

// Automatically infer Abuja district when a user types their estate/street/area name
export const inferAbujaDistrictFromText = (
  rawText: string,
  districts: AbujaDistrict[]
): AbujaDistrict | null => {
  const normalized = (rawText || '').trim().toLowerCase();
  if (normalized.length < 3) return null;

  // Prefer longer keyword matches first (e.g., "asokoro extension" before "asokoro")
  let bestMatch: { district: AbujaDistrict; keywordLen: number } | null = null;

  for (const d of districts) {
    const geo = ABUJA_DISTRICT_GEO.find((g) => g.id === d.id);
    const terms = [d.name.toLowerCase(), ...(geo?.keywords || [])];

    for (const term of terms) {
      if (!term) continue;
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
      if (regex.test(normalized)) {
        if (!bestMatch || term.length > bestMatch.keywordLen) {
          bestMatch = { district: d, keywordLen: term.length };
        }
      }
    }
  }

  return bestMatch ? bestMatch.district : null;
};

export interface GeolocationDetectionResult {
  status: 'detected' | 'outside_abuja' | 'denied' | 'unsupported' | 'unavailable';
  district?: AbujaDistrict;
  distanceKm?: number;
  message: string;
}

export const detectUserAbujaDistrict = (
  districts: AbujaDistrict[],
  timeoutMs: number = 9000
): Promise<GeolocationDetectionResult> => {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      resolve({
        status: 'unsupported',
        message: 'Location detection is not supported on this browser. Please choose your Abuja district manually.',
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const match = findNearestAbujaDistrict(latitude, longitude, districts);
        if (!match) {
          resolve({
            status: 'unavailable',
            message: 'Could not match your location to an Abuja district.',
          });
          return;
        }

        if (!match.inAbuja) {
          resolve({
            status: 'outside_abuja',
            district: match.district,
            distanceKm: match.distanceKm,
            message:
              'Your current location appears outside Abuja FCT. Please select the Abuja delivery district manually.',
          });
          return;
        }

        resolve({
          status: 'detected',
          district: match.district,
          distanceKm: match.distanceKm,
          message: `Location detected: ${match.district.name} (${match.district.zone} · ₦${match.district.deliveryFee.toLocaleString()} dispatch)`,
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          resolve({
            status: 'denied',
            message: 'Location access was blocked. Allow location in your browser or pick your Abuja district below.',
          });
        } else {
          resolve({
            status: 'unavailable',
            message: 'Could not read your GPS location right now. Please pick your Abuja district manually.',
          });
        }
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 5 * 60 * 1000,
      }
    );
  });
};
