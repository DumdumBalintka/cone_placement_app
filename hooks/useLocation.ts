import { useState, useEffect, useRef } from 'react';
import * as Location from 'expo-location';

export const useLocation = () => {
  const [locationData, setLocationData] = useState<any>(null);
  const [heading, setHeading] = useState(0);
  const [latency, setLatency] = useState(0);
  const [timeDiff, setTimeDiff] = useState(0);
  const [accuracy, setAccuracy] = useState(0); // ÚJ: Pontosság (méterben)
  const lastUpdateRef = useRef(Date.now());

  useEffect(() => {
    let locSub: any, headSub: any;
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      await Location.enableNetworkProviderAsync().catch(() => {});

      locSub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 },
        (loc) => {
          const now = Date.now();
          setTimeDiff(now - lastUpdateRef.current);
          lastUpdateRef.current = now;
          setLatency(now - loc.timestamp);
          setLocationData(loc.coords);
          setAccuracy(loc.coords.accuracy || 0); // ÚJ: Pontosság mentése
        }
      );

      headSub = await Location.watchHeadingAsync((h) => {
        setHeading(h.trueHeading !== -1 ? h.trueHeading : h.magHeading);
      });
    })();
    return () => {
      if (locSub) locSub.remove();
      if (headSub) headSub.remove();
    };
  }, []);

  return { locationData, heading, latency, timeDiff, accuracy }; // ÚJ: accuracy exportálása
};