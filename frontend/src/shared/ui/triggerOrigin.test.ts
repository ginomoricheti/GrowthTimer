import { afterEach, describe, expect, it } from 'vitest';
import { anchorPanel, recentTrigger, rememberTrigger } from './triggerOrigin';

const buttonAt = (left: number, top: number, width: number, height: number) => {
  const button = document.createElement('button');
  button.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) });
  document.body.appendChild(button);
  return button;
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('triggerOrigin', () => {
  it('remembers the centre of the clicked button', () => {
    rememberTrigger(buttonAt(100, 200, 40, 20), 1000);
    expect(recentTrigger(1000)).toEqual({ x: 120, y: 210 });
  });

  it('finds the button when the click landed on something inside it', () => {
    const button = buttonAt(0, 0, 10, 10);
    const icon = document.createElement('span');
    button.appendChild(icon);

    rememberTrigger(icon, 1000);

    expect(recentTrigger(1000)).toEqual({ x: 5, y: 5 });
  });

  it('ignores clicks that are not on a button', () => {
    rememberTrigger(buttonAt(0, 0, 10, 10), 1000);
    rememberTrigger(document.body, 1100);
    expect(recentTrigger(1100)).toEqual({ x: 5, y: 5 });
  });

  it('forgets the trigger once it is too old to have opened the dialog', () => {
    rememberTrigger(buttonAt(0, 0, 10, 10), 1000);
    expect(recentTrigger(1000 + 5000)).toBeNull();
  });

  describe('anchorPanel', () => {
    const panelIn = (hostBox: { left: number; top: number; width: number; height: number }) => {
      const host = document.createElement('div');
      host.getBoundingClientRect = () => ({ ...hostBox, right: hostBox.left + hostBox.width, bottom: hostBox.top + hostBox.height, x: hostBox.left, y: hostBox.top, toJSON: () => ({}) });
      const panel = document.createElement('div');
      host.appendChild(panel);
      document.body.appendChild(host);
      return panel;
    };

    it('starts the panel at the trigger, relative to the middle of its container', () => {
      rememberTrigger(buttonAt(0, 0, 20, 20), 1000); // centre (10, 10)
      const panel = panelIn({ left: 0, top: 0, width: 1000, height: 800 }); // centre (500, 400)

      anchorPanel(panel, 1000);

      expect(panel.style.getPropertyValue('--from-x')).toBe('-490px');
      expect(panel.style.getPropertyValue('--from-y')).toBe('-390px');
      expect(panel.style.getPropertyValue('--from-scale')).toBe('0.2');
    });

    it('only fades in a little when nothing triggered it', () => {
      const panel = panelIn({ left: 0, top: 0, width: 1000, height: 800 });

      anchorPanel(panel, 1_000_000);

      expect(panel.style.getPropertyValue('--from-x')).toBe('0px');
      expect(panel.style.getPropertyValue('--from-scale')).toBe('0.96');
    });
  });
});
