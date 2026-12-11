import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AuthContext from '../../context/AuthContext';
import Property from './Property';

// The map library needs a real browser; it is not used by the first steps.
jest.mock('leaflet', () => ({ Icon: function Icon() {} }));
jest.mock('react-leaflet', () => ({
    MapContainer: ({ children }) => <div>{children}</div>,
    TileLayer: () => null,
    Marker: () => null,
    Popup: () => null,
    useMap: () => ({ setView: () => {}, getZoom: () => 5 }),
    useMapEvents: () => null,
}));

const renderWizard = () =>
    render(
        <AuthContext.Provider value={{ state: { user: { _id: 'u1', role: 'user' } }, handlePropertyCreation: jest.fn() }}>
            <MemoryRouter>
                <Property />
            </MemoryRouter>
        </AuthContext.Provider>
    );

test('Next is blocked until purpose and property type are chosen', () => {
    renderWizard();
    expect(screen.getByRole('heading', { name: 'What are you listing?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(screen.getByText('Type is required')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'What are you listing?' })).toBeInTheDocument();
});

test('choosing purpose and type moves to the details step', () => {
    renderWizard();
    fireEvent.click(screen.getByLabelText('For Sale'));
    fireEvent.click(screen.getByLabelText('Farm Land'));
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(screen.getByRole('heading', { name: 'Tell buyers about it' })).toBeInTheDocument();
});
