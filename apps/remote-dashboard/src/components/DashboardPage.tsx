'use client';

import React from 'react';
import { Card } from '@repo/shared';

export default function DashboardPage() {
  return (
    <div style={{ padding: '2rem' }}>
      <h1>Dashboard Page</h1>
      <p>This component is loaded from the dashboard remote via Module Federation.</p>
      <Card title="Welcome" content="This is a federated dashboard component." />
    </div>
  );
}
