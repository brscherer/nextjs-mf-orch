'use client';

import React from 'react';

export default function StatsWidget() {
  return (
    <div style={{ border: '1px solid #0070f3', padding: '1rem', borderRadius: '8px', background: '#f0f7ff' }}>
      <h3>Stats Widget</h3>
      <p>Active Users: 1,234</p>
      <p>Revenue: $12,345</p>
      <p>Conversion Rate: 3.2%</p>
    </div>
  );
}
