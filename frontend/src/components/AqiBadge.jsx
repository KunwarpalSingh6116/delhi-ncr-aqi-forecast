import React from 'react';
import { getBandDetails } from '../utils/aqiUtils';

/**
 * Accessible CPCB AQI Badge ensuring band names are ALWAYS presented as text
 * with clear visual contrast and color indicator.
 */
export default function AqiBadge({ band, aqi, size = 'md', className = '' }) {
  const details = getBandDetails(band || aqi);

  const sizeClasses = {
    xs: 'text-xs px-2 py-0.5 font-medium',
    sm: 'text-xs px-2.5 py-1 font-semibold',
    md: 'text-sm px-3 py-1 font-semibold',
    lg: 'text-base px-4 py-1.5 font-bold',
    xl: 'text-lg px-5 py-2 font-extrabold'
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border shadow-sm transition-all ${sizeClasses[size] || sizeClasses.md} ${className}`}
      style={{
        backgroundColor: details.bgColor,
        color: details.textColor,
        borderColor: details.border
      }}
      role="status"
      aria-label={`Air Quality Band: ${details.name}`}
    >
      <span
        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
        style={{ backgroundColor: details.color }}
        aria-hidden="true"
      />
      <span>{details.name}</span>
      {aqi !== undefined && (
        <span className="opacity-90 font-mono text-[0.9em]">
          ({Math.round(aqi)})
        </span>
      )}
    </span>
  );
}
