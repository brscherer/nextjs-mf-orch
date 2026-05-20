import React from 'react';

interface ButtonProps {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary';
}

export default function Button({ label, onClick, variant = 'primary' }: ButtonProps) {
  const baseStyle = {
    padding: '0.5rem 1rem',
    borderRadius: '4px',
    border: 'none',
    cursor: 'pointer',
    fontSize: '1rem',
    color: '#fff',
    background: variant === 'primary' ? '#0070f3' : '#6c757d',
  };

  return (
    <button style={baseStyle} onClick={onClick}>
      {label}
    </button>
  );
}
