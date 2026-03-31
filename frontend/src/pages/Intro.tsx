import { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthContext } from '../context/AuthContext';
import './Intro.css';

const VIDEO_SRC = '/intro.mp4';
const FALLBACK_MS = 10000;
const SEEN_KEY = 'intro_shown';

export function IntroPage() {
  const navigate = useNavigate();
  const { user, isLoading } = useAuthContext();
  const [fading, setFading] = useState(false);

  // Always read the latest user value inside goNext, even if auth resolves
  // after the component mounts (e.g. token hydration still in progress).
  const userRef = useRef(user);
  useEffect(() => { userRef.current = user; }, [user]);

  const goNext = useCallback(() => {
    sessionStorage.setItem(SEEN_KEY, '1');
    setFading(true);
    setTimeout(() => {
      navigate(userRef.current ? '/home' : '/login', { replace: true });
    }, 400);
  }, [navigate]);

  // If intro was already shown this session, skip without rendering.
  // Wait for auth to finish loading so we redirect to the right place.
  useEffect(() => {
    if (!sessionStorage.getItem(SEEN_KEY)) return;
    if (isLoading) return;
    navigate(user ? '/home' : '/login', { replace: true });
  }, [isLoading, user, navigate]);

  // Fallback: navigate if onEnded never fires (e.g. video fails to load).
  useEffect(() => {
    const t = setTimeout(goNext, FALLBACK_MS);
    return () => clearTimeout(t);
  }, [goNext]);

  // Avoid flash of video while the skip-redirect is in progress.
  if (sessionStorage.getItem(SEEN_KEY)) return null;

  return (
    <div className={`intro${fading ? ' intro--fading' : ''}`} aria-hidden="true">
      <video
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
