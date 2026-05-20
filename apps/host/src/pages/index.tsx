'use client';

import React, { useEffect, useState } from 'react';
import { Card, Button } from '@repo/shared';
import { loadRemoteModule } from '../lib/federation';

function RemoteComponent({ remote, module, fallback }: { remote: string; module: string; fallback?: React.ReactNode }) {
  const [Component, setComponent] = useState<React.ComponentType | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadRemoteModule(remote, module)
      .then((mod) => {
        if (mod && mod.default) {
          setComponent(mod.default as React.ComponentType);
        } else {
          setError(`Module ${remote}/${module} not found`);
        }
      })
      .catch((err) => {
        console.error(`Failed to load ${remote}/${module}:`, err);
        setError(`Failed to load ${remote}/${module}`);
      });
  }, [remote, module]);

  if (error) return <div style={{ color: 'red' }}>{error}</div>;
  if (!Component) return <>{fallback ?? <p>Loading {remote}/{module}...</p>}</>;

  return <Component />;
}

export default function Home() {
  return (
    <div style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
      <header style={{ marginBottom: '2rem' }}>
        <h1>Microfrontend Host Shell</h1>
        <p>This is the host application that consumes federated modules from remotes.</p>
      </header>

      <section style={{ marginBottom: '2rem' }}>
        <h2>Shared Components (from @repo/shared)</h2>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <Card title="Shared Card" content="This component comes from the shared package." />
          <Button label="Shared Button" onClick={() => alert('Shared button clicked!')} />
        </div>
      </section>

      <section style={{ marginBottom: '2rem' }}>
        <h2>Checkout Remote</h2>
        <RemoteComponent remote="checkout" module="CheckoutPage" />
        <div style={{ marginTop: '1rem' }}>
          <RemoteComponent remote="checkout" module="CartWidget" />
        </div>
      </section>

      <section style={{ marginBottom: '2rem' }}>
        <h2>Dashboard Remote</h2>
        <RemoteComponent remote="dashboard" module="DashboardPage" />
        <div style={{ marginTop: '1rem' }}>
          <RemoteComponent remote="dashboard" module="StatsWidget" />
        </div>
      </section>
    </div>
  );
}
