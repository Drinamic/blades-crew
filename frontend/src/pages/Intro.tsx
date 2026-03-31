import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import './Intro.css';

const VIDEO_SRC = '/intro.mp4';
const FALLBACK_MS = 10000;

export function IntroPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [fading, setFading] = useState(false);

  const goNext = () => {
    setFading(true);
    setTimeout(() => {
      if (user) {
        navigate('/home', { replace: true }); // utente già loggato
      } else {
        navigate('/login', { replace: true }); // non loggato
      }
    }, 400); // lascia finire animazione fade
  };

	useEffect(() => {
		// fallback solo molto più lungo, tipo 10s
		const fallback = setTimeout(goNext, FALLBACK_MS);
		return () => clearTimeout(fallback);
	}, [user]);

  return (
    <div className={`intro${fading ? ' intro--fading' : ''}`} aria-hidden="true">
      <video
        ref={videoRef}
        className="intro__video"
        src={VIDEO_SRC}
        autoPlay
        muted
        playsInline
        disablePictureInPicture
        onEnded={goNext}
      />
      <button className="intro__skip" onClick={goNext} aria-label="Salta intro">
        Salta ›
      </button>
    </div>
  );
}