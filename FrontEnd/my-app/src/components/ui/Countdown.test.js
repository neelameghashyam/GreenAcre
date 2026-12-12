import { act, render, screen } from '@testing-library/react';
import Countdown from './Countdown';

beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-01T00:00:00Z'));
});
afterEach(() => {
    jest.useRealTimers();
});

test('shows days and hours while more than a day is left', () => {
    render(<Countdown to={new Date('2026-01-03T04:05:06Z')} />);
    expect(screen.getByText('2 days 4 hrs')).toBeInTheDocument();
});

test('counts every second on the last day', () => {
    render(<Countdown to={new Date('2026-01-01T04:05:06Z')} />);
    expect(screen.getByText('04h 05m 06s')).toBeInTheDocument();
    act(() => {
        jest.advanceTimersByTime(1000);
    });
    expect(screen.getByText('04h 05m 05s')).toBeInTheDocument();
});

test('shows the done label once the time has passed', () => {
    render(<Countdown to={new Date('2025-12-31T00:00:00Z')} doneLabel="Auction ended" />);
    expect(screen.getByText('Auction ended')).toBeInTheDocument();
});

test('shows the prefix next to the time left', () => {
    render(<Countdown to={new Date('2026-01-02T01:00:00Z')} size="lg" prefix="Ends in" />);
    expect(screen.getByText('Ends in')).toBeInTheDocument();
    expect(screen.getByText('1 day 1 hr')).toBeInTheDocument();
});
