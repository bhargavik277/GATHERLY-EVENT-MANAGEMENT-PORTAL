import { useEffect, useState } from 'react';
import { EVENT_PHOTO_LIBRARY } from '../lib/eventImages.js';

export default function EventPhoto({
  src,
  fallbackSrc = EVENT_PHOTO_LIBRARY.conference,
  alt,
  className = '',
  loading = 'lazy',
}) {
  const [currentSrc, setCurrentSrc] = useState(src || fallbackSrc);

  useEffect(() => {
    setCurrentSrc(src || fallbackSrc);
  }, [src, fallbackSrc]);

  const handleError = () => {
    if (currentSrc !== fallbackSrc) {
      setCurrentSrc(fallbackSrc);
    } else if (currentSrc !== EVENT_PHOTO_LIBRARY.conference) {
      setCurrentSrc(EVENT_PHOTO_LIBRARY.conference);
    }
  };

  return (
    <img
      src={currentSrc}
      alt={alt}
      loading={loading}
      decoding="async"
      onError={handleError}
      className={className}
    />
  );
}
