import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AuthContext from '../context/AuthContext';
import Navbar from './Navbar';

const renderAs = (user) =>
    render(
        <AuthContext.Provider value={{ state: { user, isLoggedIn: !!user }, handleLogout: jest.fn() }}>
            <MemoryRouter>
                <Navbar />
            </MemoryRouter>
        </AuthContext.Provider>
    );

const hasLink = (name) => screen.queryAllByRole('link', { name, hidden: true }).length > 0;

test('visitor sees Login and Register, and no dashboards', () => {
    renderAs(null);
    expect(hasLink(/^Login$/)).toBe(true);
    expect(hasLink(/^Register$/)).toBe(true);
    expect(hasLink(/Admin Dashboard/)).toBe(false);
    expect(hasLink(/Moderator Dashboard/)).toBe(false);
});

test('regular user sees no staff links', () => {
    renderAs({ _id: 'u1', name: 'Bina Buyer', role: 'user' });
    expect(hasLink(/^Login$/)).toBe(false);
    expect(hasLink(/Admin Dashboard/)).toBe(false);
    expect(hasLink(/Moderator Dashboard/)).toBe(false);
});

test('moderator sees the Moderator Dashboard only', () => {
    renderAs({ _id: 'm1', name: 'Mohan Mod', role: 'moderator' });
    expect(hasLink(/Moderator Dashboard/)).toBe(true);
    expect(hasLink(/Admin Dashboard/)).toBe(false);
});

test('admin sees the Admin Dashboard', () => {
    renderAs({ _id: 'a1', name: 'Asha Admin', role: 'admin' });
    expect(hasLink(/Admin Dashboard/)).toBe(true);
    expect(hasLink(/Moderator Dashboard/)).toBe(false);
});
