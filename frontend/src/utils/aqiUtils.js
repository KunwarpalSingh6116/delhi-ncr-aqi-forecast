/**
 * Central Pollution Control Board (CPCB) Standard AQI Bands, Color Codes, and Health Advisories.
 */

export const AQI_BANDS = [
  {
    name: 'Good',
    min: 0,
    max: 50,
    color: '#10b981',       // emerald-500
    darkColor: '#059669',
    bgColor: '#ecfdf5',     // emerald-50
    darkBgColor: 'rgba(6, 78, 59, 0.4)',
    textColor: '#065f46',   // emerald-800
    darkTextColor: '#6ee7b7',
    border: '#a7f3d0',
    darkBorder: '#047857',
    impact: 'Minimal health impact. Air quality is considered satisfactory.',
    grapStage: 'Normal Precautions'
  },
  {
    name: 'Satisfactory',
    min: 51,
    max: 100,
    color: '#84cc16',       // lime-500
    darkColor: '#65a30d',
    bgColor: '#f7fee7',     // lime-50
    darkBgColor: 'rgba(54, 83, 20, 0.4)',
    textColor: '#3f6212',   // lime-800
    darkTextColor: '#bef264',
    border: '#d9f99d',
    darkBorder: '#4d7c0f',
    impact: 'Minor breathing discomfort to sensitive people with lung/heart disease.',
    grapStage: 'Normal Precautions'
  },
  {
    name: 'Moderate',
    min: 101,
    max: 200,
    color: '#eab308',       // yellow-500
    darkColor: '#ca8a04',
    bgColor: '#fefce8',     // yellow-50
    darkBgColor: 'rgba(113, 63, 18, 0.4)',
    textColor: '#854d0e',   // yellow-800
    darkTextColor: '#fde047',
    border: '#fef08a',
    darkBorder: '#a16207',
    impact: 'Breathing discomfort to people with lungs, asthma and heart diseases.',
    grapStage: 'Preventive Alert'
  },
  {
    name: 'Poor',
    min: 201,
    max: 300,
    color: '#f97316',       // orange-500
    darkColor: '#ea580c',
    bgColor: '#fff7ed',     // orange-50
    darkBgColor: 'rgba(124, 45, 18, 0.4)',
    textColor: '#9a3412',   // orange-800
    darkTextColor: '#fdba74',
    border: '#fed7aa',
    darkBorder: '#c2410c',
    impact: 'Breathing discomfort to most people on prolonged exposure.',
    grapStage: 'GRAP Stage I'
  },
  {
    name: 'Very Poor',
    min: 301,
    max: 400,
    color: '#ef4444',       // red-500
    darkColor: '#dc2626',
    bgColor: '#fef2f2',     // red-50
    darkBgColor: 'rgba(127, 29, 29, 0.45)',
    textColor: '#991b1b',   // red-800
    darkTextColor: '#fca5a5',
    border: '#fecaca',
    darkBorder: '#b91c1c',
    impact: 'Respiratory illness to people on prolonged exposure. Pronounced effect on sensitive groups.',
    grapStage: 'GRAP Stage II'
  },
  {
    name: 'Severe',
    min: 401,
    max: 500,
    color: '#881337',       // rose-900 / maroon
    darkColor: '#700c2a',
    bgColor: '#fff1f2',     // rose-50
    darkBgColor: 'rgba(136, 19, 55, 0.55)',
    textColor: '#881337',   // rose-950
    darkTextColor: '#fda4af',
    border: '#fecdd3',
    darkBorder: '#9f1239',
    impact: 'Affects healthy people and seriously impacts those with existing diseases. Emergency measures invoked.',
    grapStage: 'GRAP Stage III / IV'
  }
];

export function getAqiBand(aqi) {
  const val = Number(aqi);
  if (isNaN(val)) return 'Unknown';
  if (val <= 50) return 'Good';
  if (val <= 100) return 'Satisfactory';
  if (val <= 200) return 'Moderate';
  if (val <= 300) return 'Poor';
  if (val <= 400) return 'Very Poor';
  return 'Severe';
}

export function getBandDetails(bandOrAqi) {
  let bandName = bandOrAqi;
  if (typeof bandOrAqi === 'number' || !isNaN(Number(bandOrAqi))) {
    bandName = getAqiBand(Number(bandOrAqi));
  }
  return AQI_BANDS.find(b => b.name.toLowerCase() === String(bandName).toLowerCase()) || AQI_BANDS[2];
}

export function getAqiColor(bandOrAqi) {
  return getBandDetails(bandOrAqi).color;
}

/**
 * Audience-specific advisory recommendations based on predicted AQI band.
 */
export const ADVISORIES = {
  'Good': {
    schools: [
      'Normal outdoor sports, morning physical training, and field trips may proceed without restriction.',
      'Classroom ventilation and natural airflow can remain open.'
    ],
    hospitals: [
      'Routine outpatient operations; no elevated respiratory admission surge anticipated.',
      'Standard oxygen and nebulizer readiness.'
    ],
    vulnerable: [
      'Ideal air conditions for walking, outdoor recreation, and exercise across all age groups.',
      'Children and elderly can engage in unrestricted outdoor activity.'
    ],
    outdoorWorkers: [
      'No specialized respiratory protection required.',
      'Maintain standard hydration and occupational ergonomics.'
    ]
  },
  'Satisfactory': {
    schools: [
      'Outdoor physical training and morning assemblies can proceed as scheduled.',
      'Advise children with diagnosed bronchial hyperreactivity to keep rescue inhalers accessible.'
    ],
    hospitals: [
      'Mild baseline checkups; monitor COPD patients for early seasonal sensitivities.',
      'Normal inventory levels for bronchodilators.'
    ],
    vulnerable: [
      'Safe for outdoor strolls; highly sensitive individuals may experience minor throat irritation.',
      'Continue routine morning exercises.'
    ],
    outdoorWorkers: [
      'Normal shift hours; drink clean water regularly to soothe airway membranes.'
    ]
  },
  'Moderate': {
    schools: [
      'Limit intense continuous aerobic endurance drills (long-distance races) to under 45 minutes.',
      'Keep school infirmaries supplied with salbutamol inhalers and pulse oximeters.'
    ],
    hospitals: [
      'Anticipate a 10–15% increase in respiratory outpatient consultations.',
      'Verify auxiliary oxygen concentrator readiness in emergency triage.'
    ],
    vulnerable: [
      'Elderly citizens and toddlers should avoid prolonged outdoor exposure during early morning hours.',
      'Patients with ischemic heart disease or asthma should avoid heavy physical exertion outside.'
    ],
    outdoorWorkers: [
      'Provide basic dust/particulate masks during high-traffic peak hours.',
      'Schedule 10-minute rest intervals in shaded, ventilated zones.'
    ]
  },
  'Poor': {
    schools: [
      'Suspend outdoor physical education sessions; relocate sports and assemblies indoors.',
      'Encourage students to wear N95/FFP2 masks during morning and evening bus transit.',
      'Activate indoor air purifiers in pre-primary and primary sections.'
    ],
    hospitals: [
      'Prepare dedicated respiratory triage beds in emergency departments.',
      'Stockpile corticosteroid inhalers, nebulization kits, and oxygen cylinders.',
      'Issue tele-consultation advisories to vulnerable registered chronic patients.'
    ],
    vulnerable: [
      'Avoid early morning and late evening outdoor walks when temperature inversion traps pollutants.',
      'Keep residential windows and doors closed; run air cleaners or wet-mop indoor surfaces.',
      'Monitor SpO2 saturation if persistent wheezing, tightness, or coughing occurs.'
    ],
    outdoorWorkers: [
      'Mandatory distribution of certified N95 or particulate filtering masks.',
      'Rotate shifts for traffic police, sweepers, and construction crews to minimize continuous outdoor exposure to under 4 hours.',
      'Provide clean drinking water with electrolyte replenishment.'
    ]
  },
  'Very Poor': {
    schools: [
      'URGENT: Recommend shift to online classes for primary grades (Nursery to Class 5) per GRAP Stage II/III guidelines.',
      'Strictly cancel all outdoor sporting events, annual day rehearsals, and playground breaks.',
      'Ensure all school bus windows remain shut during commute.'
    ],
    hospitals: [
      'Activate Air Pollution Emergency Response protocol.',
      'Reserve at least 20% dedicated ICU and high-dependency beds for acute respiratory distress syndrome (ARDS) and acute coronary syndromes.',
      'Ensure 24/7 continuous nebulization station availability.'
    ],
    vulnerable: [
      'Children, seniors, pregnant women, and patients with cardiac/lung conditions MUST REMAIN INDOORS.',
      'Do not perform any strenuous physical activities even indoors without active air filtration.',
      'Wear a tight-fitting N95/FFP2 mask if stepping outside is strictly unavoidable.'
    ],
    outdoorWorkers: [
      'Halt non-essential manual outdoor work during peak inversion hours (06:00 to 11:00 and 19:00 to 23:00).',
      'Mandatory N95 mask compliance monitored by site supervisors.',
      'Set up sealed misted rest shelters with filtered air supply.'
    ]
  },
  'Severe': {
    schools: [
      'CRITICAL: Close all primary and secondary schools (Classes Nursery to 12) for in-person learning; transition entirely to online schooling.',
      'Halt all educational campus outdoor activities, coaching clinics, and sports academies.',
      'Staff with respiratory comorbidity should be allowed to work remotely.'
    ],
    hospitals: [
      'CRITICAL HEALTH EMERGENCY: Expect acute surge in respiratory and cardiovascular admissions.',
      'Mobilize additional pulmonologists, pediatricians, and emergency medical officers.',
      'Verify uninterruptible hospital medical gas pipeline systems (MGPS) and backup liquid oxygen stores.',
      'Set up specialized air-filtration triage tents at entrance gates.'
    ],
    vulnerable: [
      'PUBLIC HEALTH EMERGENCY: Stay completely indoors in sealed rooms.',
      'Avoid vacuuming, frying, or lighting incense/candles inside homes.',
      'Continuous operation of HEPA air filtration is strongly advised.',
      'Contact emergency medical services (108/112) immediately if experiencing chest pain, blue lips, severe dyspnea, or disorientation.'
    ],
    outdoorWorkers: [
      'COMPLETE MORATORIUM on outdoor construction, heavy physical earthwork, and road cutting per GRAP Stage IV.',
      'Traffic police, emergency crews, and municipal sanitarians must wear elastomeric or NIOSH-certified N95/P100 respirators.',
      'Enforce maximum 2-hour field stints with compulsory oxygen replenishment breaks.'
    ]
  }
};
