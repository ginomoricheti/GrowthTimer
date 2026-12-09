import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Card from './Card';
import type { ProjectGet } from '@/shared/types';

const project: ProjectGet = {
  id: 7,
  name: 'Java',
  idCategory: 1,
  categoryName: 'Studies',
  archived: false,
  totalTimeMinutes: 150,
  goals: [
    { id: 1, title: 'Basics', targetMinutes: 60, completedMinutes: 60, isCompleted: true, createdAt: '', updatedAt: '' },
    { id: 2, title: 'Spring', targetMinutes: 300, completedMinutes: 90, isCompleted: false, createdAt: '', updatedAt: '' },
  ],
};

vi.mock('@/shared/context/AppDataContext', () => ({ useProjects: () => ({ projects: [project] }) }));

describe('Card', () => {
  it('shows the active goal and what is left of it', () => {
    render(<Card projectId={7} />);

    expect(screen.getByText('Spring')).toBeInTheDocument();
    expect(screen.getByText(/3h 30m/)).toBeInTheDocument();
  });

  it('opens the project when it is clicked', async () => {
    const onOpen = vi.fn();
    render(<Card projectId={7} onOpen={onOpen} />);

    await userEvent.click(screen.getByRole('button', { name: 'Open Java details' }));

    expect(onOpen).toHaveBeenCalledWith(7);
  });

  it('takes the view-transition name it is given', () => {
    render(<Card projectId={7} viewTransitionName="project-card" />);
    expect(screen.getByRole('button')).toHaveStyle({ viewTransitionName: 'project-card' });
  });

  it('renders nothing for an unknown project', () => {
    const { container } = render(<Card projectId={99} />);
    expect(container).toBeEmptyDOMElement();
  });
});
