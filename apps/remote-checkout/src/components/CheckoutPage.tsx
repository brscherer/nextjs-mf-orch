'use client';

import React from 'react';
import { Button } from '@repo/shared';

export default function CheckoutPage() {
  return (
    <div style={{ padding: '2rem' }}>
      <h1>Checkout Page</h1>
      <p>This component is loaded from the checkout remote via Module Federation.</p>
      <Button label="Proceed to Payment" onClick={() => alert('Payment clicked!')} />
    </div>
  );
}
