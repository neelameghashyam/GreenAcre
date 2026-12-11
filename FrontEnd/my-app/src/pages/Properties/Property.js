import { useContext, useState, useEffect, useMemo, useRef } from 'react';
import AuthContext from '../../context/AuthContext';
import axios from 'axios'; // third-party call: not the API client (no login token)
import StatesAndDistricts from '../../StatesAndDistricts.json';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import iconLoc from '../../assets/art/map-pin.svg';
import debounce from 'lodash.debounce';
import { OWNERSHIP, PROPERTY_TYPES, PURPOSES, UNITS } from '../../utils/labels';
import { formatArea, formatINR } from '../../utils/format';
import { PageHeader, Stepper } from '../../components/ui';
import '../../styles/pages/create-property.css';

// CRA only exposes REACT_APP_* variables to the browser.
const LOCATIONIQ_KEY = process.env.REACT_APP_LOCATIONIQ_KEY;

// Same limits as the API's upload middleware.
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const PURPOSE_ICONS = { sale: 'fa-solid fa-tag', rent: 'fa-solid fa-key', lease: 'fa-solid fa-file-contract' };
const TYPE_ICONS = {
    'Farm Land': 'fa-solid fa-wheat-awn',
    'Dairy Farm': 'fa-solid fa-cow',
    'Poultry Farm': 'fa-solid fa-egg',
    'Agri Industrial': 'fa-solid fa-industry',
    Other: 'fa-solid fa-seedling',
};

const STEPS = [
    { label: 'Purpose', fields: ['type', 'propertyType'] },
    { label: 'Details', fields: ['description', 'area', 'unitMeasurement', 'ownerShip'] },
    { label: 'Address', fields: ['state', 'city', 'pincode', 'address'] },
    { label: 'Map', fields: ['mapLocation'] },
    { label: 'Photo & price', fields: ['file', 'price'] },
    { label: 'Review', fields: [] },
];

const STEP_TITLES = [
    ['What are you listing?', 'Choose why you are listing and what kind of property it is.'],
    ['Tell buyers about it', 'Describe the land and give its size.'],
    ['Where is it?', 'The address helps buyers find the property.'],
    ['Pin the exact spot', 'Buyers see this point on the map.'],
    ['Add a photo and price', 'A clear photo gets far more attention.'],
    ['Review your listing', 'Check everything before you submit. A moderator reviews new listings before they go live.'],
];

const customIcon = new L.Icon({
    iconUrl: iconLoc,
    iconSize: [30, 40],
    iconAnchor: [15, 40],
    popupAnchor: [0, -40],
});

const ZoomToMarker = ({ position }) => {
    const map = useMap();
    useEffect(() => {
        if (position) {
            map.setView(position, Math.max(map.getZoom(), 10));
        }
    }, [map, position]);
    return null;
};

// Lets the user drop the pin by clicking the map (needed when no geocoding key is configured).
const ClickToPlace = ({ onPlace }) => {
    useMapEvents({ click: (e) => onPlace([e.latlng.lat, e.latlng.lng]) });
    return null;
};

const FieldError = ({ id, children }) =>
    children ? (
        <div id={id} className="invalid-feedback d-block">
            {children}
        </div>
    ) : null;

export default function Property() {
    const { handlePropertyCreation } = useContext(AuthContext);
    const [selectedState, setSelectedState] = useState('');
    const [selectedDistrict, setSelectedDistrict] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState('');
    const [mapLocation, setMapLocation] = useState([15.961329081596647, 75.9375]);
    const [pincode, setPincode] = useState('');
    const [position, setPosition] = useState(null);
    const [draggable, setDraggable] = useState(true);
    const [lookupState, setLookupState] = useState(''); // '', 'searching', 'found', 'notfound'
    const [step, setStep] = useState(0);
    const [reached, setReached] = useState(0);
    const [submitting, setSubmitting] = useState(false);
    const [dragOver, setDragOver] = useState(false);
    const headingRef = useRef(null);
    const firstRender = useRef(true);

    const [formValues, setFormValues] = useState({
        type: '',
        propertyType: '',
        description: '',
        state: '',
        city: '',
        address: '',
        area: '',
        unitMeasurement: '',
        ownerShip: '',
        price: '',
    });
    const [errors, setErrors] = useState({});

    // Created once (useMemo) so the debounce works across renders:
    // looks up coordinates 1s after the user stops typing the pincode.
    const fetchCoordinates = useMemo(
        () =>
            debounce(async (pin, district) => {
                if (!LOCATIONIQ_KEY) return; // no key configured: user places the marker manually
                setLookupState('searching');
                try {
                    const response = await axios.get(`https://us1.locationiq.com/v1/search.php`, {
                        params: { key: LOCATIONIQ_KEY, q: `${pin}, ${district}`, format: 'json' },
                    });
                    if (Array.isArray(response.data) && response.data.length > 0) {
                        const { lat, lon } = response.data[0];
                        const loc = [parseFloat(lat), parseFloat(lon)];
                        setPosition(loc);
                        setMapLocation(loc); // what gets submitted, not just where the marker sits
                        setLookupState('found');
                    } else {
                        setLookupState('notfound');
                    }
                } catch (err) {
                    console.error('Error fetching coordinates:', err);
                    setLookupState('notfound');
                }
            }, 1000),
        []
    );

    useEffect(() => {
        if (pincode && selectedDistrict) {
            fetchCoordinates(pincode, selectedDistrict);
        }
    }, [pincode, selectedDistrict, fetchCoordinates]);

    // Drop a pending lookup when leaving the page.
    useEffect(() => () => fetchCoordinates.cancel(), [fetchCoordinates]);

    // Image preview; the object URL is released when the file changes or the page closes.
    useEffect(() => {
        if (!selectedFile) {
            setPreviewUrl('');
            return undefined;
        }
        const url = URL.createObjectURL(selectedFile);
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [selectedFile]);

    // Warn before closing the tab with unsaved input.
    const dirty = Object.values(formValues).some(Boolean) || !!pincode || !!selectedFile;
    useEffect(() => {
        if (!dirty || submitting) return undefined;
        const onUnload = (e) => {
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', onUnload);
        return () => window.removeEventListener('beforeunload', onUnload);
    }, [dirty, submitting]);

    // On step change, move focus to the step heading so keyboard and screen-reader users land on it.
    useEffect(() => {
        if (firstRender.current) {
            firstRender.current = false;
            return;
        }
        headingRef.current?.focus({ preventScroll: true });
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }, [step]);

    const toggleDraggable = () => setDraggable(!draggable);

    const clearError = (name) => setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e));

    const placeMarker = (loc) => {
        setPosition(loc);
        setMapLocation(loc);
        clearError('mapLocation');
    };

    const updatePosition = (event) => {
        const ll = event.target.getLatLng();
        placeMarker([ll.lat, ll.lng]);
    };

    const handleMarkerClick = () => setPosition(mapLocation);

    const handleChange = (event) => {
        const { name, value } = event.target;
        setFormValues((v) => ({ ...v, [name]: value }));
        clearError(name);
    };

    const pickFile = (file) => {
        if (!file) return;
        setSelectedFile(file);
        clearError('file');
    };

    const handleFileChange = (event) => pickFile(event.target.files[0]);

    const handleStateChange = (event) => {
        const selected = event.target.value;
        setSelectedState(selected);
        setSelectedDistrict('');
        setFormValues((v) => ({ ...v, state: selected, city: '' }));
        clearError('state');
    };

    const handleDistrictChange = (event) => {
        const selected = event.target.value;
        setSelectedDistrict(selected);
        setFormValues((v) => ({ ...v, city: selected }));
        clearError('city');
    };

    // All rules in one place (matching the API's validation); each step checks only its own fields.
    const allErrors = () => {
        const e = {};
        const v = formValues;
        if (!v.type) e.type = 'Type is required';
        if (!v.propertyType) e.propertyType = 'Property type is required';
        if (!v.description) e.description = 'Description is required';
        else if (v.description.trim().length < 10 || v.description.length > 2000) e.description = 'Description must be between 10 and 2000 characters';
        if (!v.area) e.area = 'Area is required';
        else if (!(Number(v.area) >= 0)) e.area = 'Area must be a positive number';
        if (!v.unitMeasurement) e.unitMeasurement = 'Unit measurement is required';
        if (!v.ownerShip) e.ownerShip = 'Ownership is required';
        if (!v.state) e.state = 'State is required';
        if (!v.city) e.city = 'City is required';
        if (!pincode) e.pincode = 'Pincode is required';
        else if (!/^\d{6}$/.test(String(pincode))) e.pincode = 'Pincode must be 6 digits';
        if (!v.address) e.address = 'Address is required';
        else if (v.address.trim().length < 10 || v.address.length > 300) e.address = 'Address must be between 10 and 300 characters';
        if (!position) e.mapLocation = 'Place the pin on the map';
        if (selectedFile && !IMAGE_TYPES.includes(selectedFile.type)) e.file = 'Choose a JPG, PNG, WebP or GIF image';
        else if (selectedFile && selectedFile.size > MAX_FILE_BYTES) e.file = 'The image must be 5 MB or smaller';
        if (!v.price) e.price = 'Price is required';
        else if (!(Number(v.price) >= 0)) e.price = 'Price must be a positive number';
        return e;
    };

    const validateStep = (i) => {
        const all = allErrors();
        const fields = STEPS[i].fields;
        setErrors((e) => ({ ...e, ...Object.fromEntries(fields.map((f) => [f, all[f]])) }));
        return !fields.some((f) => all[f]);
    };

    const goTo = (i) => {
        setStep(i);
        setReached((r) => Math.max(r, i));
    };

    const next = () => {
        if (validateStep(step)) goTo(step + 1);
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (step < STEPS.length - 1) {
            next(); // Enter in a field moves forward instead of submitting early
            return;
        }
        const all = allErrors();
        setErrors(all);
        const firstBad = STEPS.findIndex((s) => s.fields.some((f) => all[f]));
        if (firstBad !== -1) {
            setStep(firstBad);
            return;
        }
        if (submitting) return;

        const formData = new FormData();
        for (const key in formValues) {
            formData.append(key, formValues[key]);
        }
        if (selectedFile) {
            formData.append('file', selectedFile);
        }
        if (mapLocation) {
            formData.append('mapLocation', mapLocation);
        }
        if (pincode) {
            formData.append('pincode', pincode);
        }

        setSubmitting(true);
        try {
            await handlePropertyCreation(formData);
        } finally {
            setSubmitting(false);
        }
    };

    const selectedStateObject = StatesAndDistricts.find((stateObj) => stateObj.state === selectedState);
    const invalid = (name) => (errors[name] ? 'is-invalid' : '');
    const describedBy = (name) => (errors[name] ? `${name}-error` : undefined);

    const review = [
        {
            step: 0,
            title: 'Purpose',
            items: [
                ['Purpose', PURPOSES[formValues.type]],
                ['Property type', formValues.propertyType],
            ],
        },
        {
            step: 1,
            title: 'Details',
            items: [
                ['Area', formValues.area ? formatArea(formValues.area, formValues.unitMeasurement) : ''],
                ['Ownership', OWNERSHIP[formValues.ownerShip]],
                ['Description', formValues.description],
            ],
        },
        {
            step: 2,
            title: 'Address',
            items: [
                ['Address', formValues.address],
                ['District', formValues.city],
                ['State', formValues.state],
                ['Pincode', pincode],
            ],
        },
        {
            step: 3,
            title: 'Map',
            items: [['Pin', position ? `${Number(mapLocation[0]).toFixed(5)}, ${Number(mapLocation[1]).toFixed(5)}` : '']],
        },
        {
            step: 4,
            title: 'Photo & price',
            items: [
                ['Photo', selectedFile ? selectedFile.name : 'No photo'],
                ['Price', formValues.price ? formatINR(formValues.price) : ''],
            ],
        },
    ];

    return (
        <div className="page-create-property ga-container ga-page">
            <PageHeader breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Post a property' }]} eyebrow="List your land" title="Post a property" />

            <div className="cp-card ga-card">
                <Stepper steps={STEPS} current={step} reached={reached} onStepClick={goTo} />

                <form onSubmit={handleSubmit} encType="multipart/form-data" noValidate aria-labelledby="cp-step-title">
                    <div className="cp-step-head">
                        <h2 id="cp-step-title" className="cp-step-head__title" tabIndex={-1} ref={headingRef}>
                            {STEP_TITLES[step][0]}
                        </h2>
                        <p className="cp-step-head__text">{STEP_TITLES[step][1]}</p>
                    </div>

                    {step === 0 && (
                        <div className="cp-step">
                            <fieldset className="cp-fieldset" aria-describedby={describedBy('type')}>
                                <legend className="form-label">Purpose</legend>
                                <div className="cp-tiles cp-tiles--3">
                                    {Object.entries(PURPOSES).map(([value, label]) => (
                                        <label key={value} className={`cp-tile ${formValues.type === value ? 'is-selected' : ''}`}>
                                            <input type="radio" name="type" value={value} checked={formValues.type === value} onChange={handleChange} className="ga-visually-hidden" />
                                            <i className={PURPOSE_ICONS[value]} aria-hidden="true" />
                                            <span>{label}</span>
                                        </label>
                                    ))}
                                </div>
                                <FieldError id="type-error">{errors.type}</FieldError>
                            </fieldset>

                            <fieldset className="cp-fieldset" aria-describedby={describedBy('propertyType')}>
                                <legend className="form-label">Property Type</legend>
                                <div className="cp-tiles cp-tiles--5">
                                    {PROPERTY_TYPES.map((t) => (
                                        <label key={t} className={`cp-tile ${formValues.propertyType === t ? 'is-selected' : ''}`}>
                                            <input type="radio" name="propertyType" value={t} checked={formValues.propertyType === t} onChange={handleChange} className="ga-visually-hidden" />
                                            <i className={TYPE_ICONS[t]} aria-hidden="true" />
                                            <span>{t}</span>
                                        </label>
                                    ))}
                                </div>
                                <FieldError id="propertyType-error">{errors.propertyType}</FieldError>
                            </fieldset>
                        </div>
                    )}

                    {step === 1 && (
                        <div className="cp-step">
                            <div className="mb-4">
                                <label htmlFor="cp-description" className="form-label">
                                    Description
                                </label>
                                <textarea
                                    id="cp-description"
                                    name="description"
                                    rows={6}
                                    className={`form-control ${invalid('description')}`}
                                    value={formValues.description}
                                    onChange={handleChange}
                                    maxLength={2000}
                                    aria-describedby={`description-count ${describedBy('description') || ''}`.trim()}
                                    placeholder="Soil type, water source, road access, crops grown, nearby facilities…"
                                />
                                <div className="cp-counter" id="description-count">
                                    {formValues.description.length} / 2000 characters (at least 10)
                                </div>
                                <FieldError id="description-error">{errors.description}</FieldError>
                            </div>

                            <div className="row g-3">
                                <div className="col-sm-6">
                                    <label htmlFor="cp-area" className="form-label">
                                        Area
                                    </label>
                                    <input
                                        id="cp-area"
                                        type="number"
                                        name="area"
                                        min="0"
                                        step="any"
                                        className={`form-control ${invalid('area')}`}
                                        value={formValues.area}
                                        onChange={handleChange}
                                        aria-describedby={describedBy('area')}
                                    />
                                    <FieldError id="area-error">{errors.area}</FieldError>
                                </div>
                                <div className="col-sm-6">
                                    <label htmlFor="cp-unit" className="form-label">
                                        Unit Measurement
                                    </label>
                                    <select
                                        id="cp-unit"
                                        name="unitMeasurement"
                                        className={`form-select ${invalid('unitMeasurement')}`}
                                        value={formValues.unitMeasurement}
                                        onChange={handleChange}
                                        aria-describedby={describedBy('unitMeasurement')}
                                    >
                                        <option value="">Select unit</option>
                                        {Object.entries(UNITS).map(([value, label]) => (
                                            <option key={value} value={value}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                    <FieldError id="unitMeasurement-error">{errors.unitMeasurement}</FieldError>
                                </div>
                                <div className="col-sm-6">
                                    <label htmlFor="cp-ownership" className="form-label">
                                        Ownership
                                    </label>
                                    <select
                                        id="cp-ownership"
                                        name="ownerShip"
                                        className={`form-select ${invalid('ownerShip')}`}
                                        value={formValues.ownerShip}
                                        onChange={handleChange}
                                        aria-describedby={describedBy('ownerShip')}
                                    >
                                        <option value="">Select ownership</option>
                                        {Object.entries(OWNERSHIP).map(([value, label]) => (
                                            <option key={value} value={value}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                    <FieldError id="ownerShip-error">{errors.ownerShip}</FieldError>
                                </div>
                            </div>
                        </div>
                    )}

                    {step === 2 && (
                        <div className="cp-step">
                            <div className="row g-3">
                                <div className="col-sm-6">
                                    <label htmlFor="cp-state" className="form-label">
                                        State
                                    </label>
                                    <select
                                        id="cp-state"
                                        name="state"
                                        className={`form-select ${invalid('state')}`}
                                        value={selectedState}
                                        onChange={handleStateChange}
                                        aria-describedby={describedBy('state')}
                                    >
                                        <option value="">Select state</option>
                                        {StatesAndDistricts.map((stateObj) => (
                                            <option key={stateObj.state} value={stateObj.state}>
                                                {stateObj.state}
                                            </option>
                                        ))}
                                    </select>
                                    <FieldError id="state-error">{errors.state}</FieldError>
                                </div>
                                <div className="col-sm-6">
                                    <label htmlFor="cp-city" className="form-label">
                                        City (District)
                                    </label>
                                    <select
                                        id="cp-city"
                                        name="city"
                                        className={`form-select ${invalid('city')}`}
                                        value={selectedDistrict}
                                        onChange={handleDistrictChange}
                                        disabled={!selectedState}
                                        aria-describedby={describedBy('city')}
                                    >
                                        <option value="">{selectedState ? 'Select district' : 'Choose a state first'}</option>
                                        {selectedStateObject &&
                                            selectedStateObject.districts.map((district) => (
                                                <option key={district} value={district}>
                                                    {district}
                                                </option>
                                            ))}
                                    </select>
                                    <FieldError id="city-error">{errors.city}</FieldError>
                                </div>
                                <div className="col-sm-6">
                                    <label htmlFor="cp-pincode" className="form-label">
                                        Pincode
                                    </label>
                                    <input
                                        id="cp-pincode"
                                        type="number"
                                        name="pincode"
                                        inputMode="numeric"
                                        className={`form-control ${invalid('pincode')}`}
                                        value={pincode}
                                        onChange={(e) => {
                                            setPincode(e.target.value);
                                            clearError('pincode');
                                        }}
                                        aria-describedby={describedBy('pincode')}
                                    />
                                    <FieldError id="pincode-error">{errors.pincode}</FieldError>
                                </div>
                                <div className="col-12">
                                    <label htmlFor="cp-address" className="form-label">
                                        Address
                                    </label>
                                    <input
                                        id="cp-address"
                                        type="text"
                                        name="address"
                                        maxLength={300}
                                        className={`form-control ${invalid('address')}`}
                                        value={formValues.address}
                                        onChange={handleChange}
                                        placeholder="Survey number, village, road"
                                        aria-describedby={describedBy('address')}
                                    />
                                    <FieldError id="address-error">{errors.address}</FieldError>
                                </div>
                            </div>
                        </div>
                    )}

                    {step === 3 && (
                        <div className="cp-step">
                            <p className="cp-map-hint" aria-live="polite">
                                <i className="fa-solid fa-hand-pointer" aria-hidden="true" />
                                {lookupState === 'searching'
                                    ? 'Finding your pincode on the map…'
                                    : position
                                    ? 'Drag the pin to the exact spot, or click the map to move it.'
                                    : 'Click the map to drop a pin on the property.'}
                            </p>
                            <div className={`cp-map ${errors.mapLocation ? 'is-invalid' : ''}`}>
                                <MapContainer center={position || mapLocation} zoom={position ? 10 : 4} style={{ height: '100%' }}>
                                    <TileLayer
                                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                                    />
                                    <ClickToPlace onPlace={(loc) => draggable && placeMarker(loc)} />
                                    {position && (
                                        <Marker
                                            position={position}
                                            icon={customIcon}
                                            draggable={draggable}
                                            eventHandlers={{
                                                dragend: updatePosition,
                                                click: handleMarkerClick,
                                            }}
                                        >
                                            <Popup minWidth={90}>
                                                <button type="button" className="btn btn-link btn-sm p-0" onClick={toggleDraggable}>
                                                    {draggable ? 'Lock the pin here' : 'Pin locked: tap to unlock'}
                                                </button>
                                            </Popup>
                                        </Marker>
                                    )}
                                    {position && <ZoomToMarker position={position} />}
                                </MapContainer>
                            </div>
                            <div className="cp-coords">
                                {position ? (
                                    <>
                                        <span>
                                            Latitude <strong>{Number(mapLocation[0]).toFixed(5)}</strong>
                                        </span>
                                        <span>
                                            Longitude <strong>{Number(mapLocation[1]).toFixed(5)}</strong>
                                        </span>
                                    </>
                                ) : (
                                    <span>No pin yet</span>
                                )}
                            </div>
                            <FieldError id="mapLocation-error">{errors.mapLocation}</FieldError>
                        </div>
                    )}

                    {step === 4 && (
                        <div className="cp-step">
                            <span className="form-label d-block">Photo</span>
                            <label
                                htmlFor="cp-file"
                                className={`cp-drop ${dragOver ? 'is-over' : ''} ${errors.file ? 'is-invalid' : ''} ${previewUrl ? 'has-preview' : ''}`}
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    setDragOver(true);
                                }}
                                onDragLeave={() => setDragOver(false)}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    setDragOver(false);
                                    pickFile(e.dataTransfer.files[0]);
                                }}
                            >
                                {previewUrl ? (
                                    <>
                                        <img src={previewUrl} alt="Selected property" className="cp-drop__preview" />
                                        <span className="cp-drop__change">
                                            <i className="fa-solid fa-arrows-rotate me-2" aria-hidden="true" />
                                            Change photo
                                        </span>
                                    </>
                                ) : (
                                    <>
                                        <i className="fa-regular fa-image cp-drop__icon" aria-hidden="true" />
                                        <span className="cp-drop__title">Drag a photo here or click to browse</span>
                                        <span className="cp-drop__hint">JPG, PNG, WebP or GIF, up to 5 MB</span>
                                    </>
                                )}
                            </label>
                            <input
                                id="cp-file"
                                type="file"
                                accept={IMAGE_TYPES.join(',')}
                                className="ga-visually-hidden"
                                onChange={handleFileChange}
                                aria-describedby={describedBy('file')}
                            />
                            {selectedFile && (
                                <p className="cp-file-name">
                                    <i className="fa-regular fa-file-image me-2" aria-hidden="true" />
                                    {selectedFile.name}
                                </p>
                            )}
                            <FieldError id="file-error">{errors.file}</FieldError>

                            <div className="mt-4 cp-price">
                                <label htmlFor="cp-price" className="form-label">
                                    Price (₹)
                                </label>
                                <input
                                    id="cp-price"
                                    type="number"
                                    name="price"
                                    min="0"
                                    inputMode="numeric"
                                    className={`form-control form-control-lg ${invalid('price')}`}
                                    value={formValues.price}
                                    onChange={handleChange}
                                    aria-describedby={`price-preview ${describedBy('price') || ''}`.trim()}
                                />
                                <div id="price-preview" className="cp-counter">
                                    {formValues.price ? formatINR(formValues.price) : 'Enter the full amount in rupees'}
                                </div>
                                <FieldError id="price-error">{errors.price}</FieldError>
                            </div>
                        </div>
                    )}

                    {step === 5 && (
                        <div className="cp-step cp-review">
                            {previewUrl && <img src={previewUrl} alt="" className="cp-review__img" />}
                            {review.map((group) => (
                                <section key={group.title} className="cp-review__group">
                                    <div className="cp-review__head">
                                        <h3>{group.title}</h3>
                                        <button type="button" className="btn btn-link btn-sm" onClick={() => setStep(group.step)}>
                                            Change<span className="ga-visually-hidden"> {group.title.toLowerCase()}</span>
                                        </button>
                                    </div>
                                    <dl>
                                        {group.items.map(([k, v]) => (
                                            <div key={k} className="cp-review__row">
                                                <dt>{k}</dt>
                                                <dd className={k === 'Description' ? 'ga-pre-line' : undefined}>{v || <span className="text-danger">Missing</span>}</dd>
                                            </div>
                                        ))}
                                    </dl>
                                </section>
                            ))}
                        </div>
                    )}

                    <div className="cp-footer">
                        {step > 0 ? (
                            <button type="button" className="btn btn-outline-primary" onClick={() => setStep(step - 1)} disabled={submitting}>
                                <i className="fa-solid fa-arrow-left me-2" aria-hidden="true" />
                                Back
                            </button>
                        ) : (
                            <span />
                        )}
                        {step < STEPS.length - 1 ? (
                            <button type="button" className="btn btn-primary" onClick={next}>
                                Next
                                <i className="fa-solid fa-arrow-right ms-2" aria-hidden="true" />
                            </button>
                        ) : (
                            <button type="submit" className="btn btn-primary" disabled={submitting}>
                                {submitting && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
                                {submitting ? 'Submitting…' : 'Submit listing'}
                            </button>
                        )}
                    </div>
                </form>
            </div>
        </div>
    );
}
