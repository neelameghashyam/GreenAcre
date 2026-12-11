import { act, render, screen } from '@testing-library/react';
import Countdown from './Countdown';

beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-01T00:00:00Z'));
});
afterEach(() => {
    jest.useRealTimers();
});

test('shows days, hours, minutes and seconds and ticks every second', () => {
    const to = new Date('2026-01-03T04:05:06Z');
    render(<Countdown to={to} />);
    expect(screen.getByText('2d 04h 05m 06s')).toBeInTheDocument();
    act(() => {
        jest.advanceTimersByTime(1000);
    });
    expect(screen.getByText('2d 04h 05m 05s')).toBeInTheDocument();
});

test('shows the done label once the time has passed', () => {
    render(<Countdown to={new Date('2025-12-31T00:00:00Z')} doneLabel="Auction ended" />);
    expect(screen.getByText('Auction ended')).toBeInTheDocument();
});

test('large variant shows unit names', () => {
    render(<Countdown to={new Date('2026-01-01T01:00:00Z')} size="lg" prefix="Ends in" />);
    expect(screen.getByText('Ends in')).toBeInTheDocument();
    expect(screen.getByText('hrs')).toBeInTheDocument();
});
