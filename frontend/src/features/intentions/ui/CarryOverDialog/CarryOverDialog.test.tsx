import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CarryOverDialog from './CarryOverDialog';

vi.mock('../IntentionItems/IntentionItems', () => ({
  default: ({ intentions }: { intentions: { text: string }[] }) => <ul>{intentions.map((i) => <li key={i.text}>{i.text}</li>)}</ul>,
}));
const data = vi.hoisted(() => ({ loading: false, intentions: [] as { id: number; text: string; day: string }[] }));
vi.mock('@/shared/context/AppDataContext', () => ({
  useAppData: () => ({ loading: data.loading }),
  useIntentions: () => ({ intentions: data.intentions }),
}));

const earlier = { id: 1, text: 'call the bank', day: '2000-01-01' };
const forToday = () => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return { id: 2, text: 'finish the report', day: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}` };
};

describe('CarryOverDialog', () => {
  beforeEach(() => {
    data.loading = false;
    data.intentions = [];
  });

  it('asks about what was for an earlier day, and only that', () => {
    data.intentions = [earlier, forToday()];
    render(<CarryOverDialog />);

    expect(screen.getByRole('dialog', { name: 'What about these?' })).toBeInTheDocument();
    expect(screen.getByText('call the bank')).toBeInTheDocument();
    expect(screen.queryByText('finish the report')).not.toBeInTheDocument();
  });

  it('stays closed when everything is for today', () => {
    data.intentions = [forToday()];
    render(<CarryOverDialog />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('waits for the data to load', () => {
    data.loading = true;
    data.intentions = [earlier];
    const { rerender } = render(<CarryOverDialog />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    data.loading = false;
    rerender(<CarryOverDialog />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('waits while something else needs the user first', () => {
    data.intentions = [earlier];
    const { rerender } = render(<CarryOverDialog hold />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(<CarryOverDialog hold={false} />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('can be put off, and does not come back until the next launch', async () => {
    data.intentions = [earlier];
    const { rerender } = render(<CarryOverDialog />);

    await userEvent.click(screen.getByRole('button', { name: 'Decide later' }));
    rerender(<CarryOverDialog />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes by itself once the last one has been decided', () => {
    data.intentions = [earlier];
    const { rerender } = render(<CarryOverDialog />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    data.intentions = [];
    rerender(<CarryOverDialog />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
