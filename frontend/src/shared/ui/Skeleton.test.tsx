import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Skeleton, SkeletonGroup } from './Skeleton';

describe('Skeleton', () => {
  it('is decorative and takes the size it is given', () => {
    const { container } = render(<Skeleton width={120} height={16} />);

    const block = container.firstElementChild!;
    expect(block).toHaveAttribute('aria-hidden', 'true');
    expect(block).toHaveStyle({ width: '120px', height: '16px' });
  });

  it('announces what is loading once, for the whole group', () => {
    render(
      <SkeletonGroup label="Loading goals">
        <Skeleton />
        <Skeleton />
      </SkeletonGroup>
    );

    const group = screen.getByRole('status');
    expect(group).toHaveAttribute('aria-busy', 'true');
    expect(group).toHaveTextContent('Loading goals');
  });
});
