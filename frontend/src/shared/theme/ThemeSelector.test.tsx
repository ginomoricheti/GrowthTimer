import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ThemeSelector from './ThemeSelector';
import { initTheme, setThemePreference } from './theme';

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  initTheme();
});

describe('ThemeSelector', () => {
  it('offers the three themes, with the system one selected at first', () => {
    render(<ThemeSelector />);

    expect(screen.getByRole('radiogroup', { name: 'Theme' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Light' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Dark' })).not.toBeChecked();
  });

  it('applies the chosen theme at once', async () => {
    render(<ThemeSelector />);

    await userEvent.click(screen.getByRole('radio', { name: 'Dark' }));

    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('shows a theme that was chosen elsewhere', () => {
    setThemePreference('light');
    render(<ThemeSelector />);

    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
  });
});
