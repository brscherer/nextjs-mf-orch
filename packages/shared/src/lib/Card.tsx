import React from 'react';

interface CardProps {
  title: string;
  content: string;
}

export default function Card({ title, content }: CardProps) {
  return (
    <div style={{ border: '1px solid #eaeaea', padding: '1.5rem', borderRadius: '8px', maxWidth: '400px' }}>
      <h2 style={{ margin: '0 0 0.5rem' }}>{title}</h2>
      <p style={{ color: '#666' }}>{content}</p>
    </div>
  );
}
