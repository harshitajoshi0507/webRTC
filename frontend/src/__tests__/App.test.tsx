import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { App } from './modules/App';

describe('App Component', () => {
  it('renders login form when not authenticated', () => {
    render(<App />);
    expect(screen.getByText('Login')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
  });
});
