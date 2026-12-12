import logo from '../../bgImgs/Green_Acre.png';

// Logo for dark green surfaces (header, footer). The file's lettering is charcoal, unreadable there,
// so one copy shows the green mark and the other shows the lettering turned white (see components.css).
export default function Logo({ alt = '' }) {
    return (
        <span className="ga-logo">
            <img src={logo} alt={alt} className="ga-logo__mark" />
            <img src={logo} alt="" className="ga-logo__text" />
        </span>
    );
}
