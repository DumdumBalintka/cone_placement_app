import React, { useState, useMemo, useRef, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import MapView from 'react-native-maps';
import { useLocation } from '../../hooks/useLocation';
import { useTracks } from '../../context/TrackContext'; 
import { Layout } from '../../constants/Layout';
import BuoyMarker from '../../components/BuoyMarker';

export default function MonitorScreen() {
  const { locationData, heading, latency, timeDiff, accuracy } = useLocation();
  const { tracks, activeTrackId, toggleBuoyPlaced } = useTracks(); 
  
  const activeTrack = tracks.find((t: any) => t.id === activeTrackId);
  const buoys = activeTrack ? activeTrack.buoys : [];

  const [zoomLevel, setZoomLevel] = useState(1);
  const mapRef = useRef<MapView>(null);

  // RADAR SKÁLA SZÁMÍTÁSA
  const baseRange = 200; 
  const currentScale = (Layout.RADAR_SIZE / 2) / (baseRange / zoomLevel);

  // MŰHOLDKÉP SZINKRONIZÁLÁSA
  useEffect(() => {
    if (locationData && mapRef.current) {
      const mapZoom = 16.5 + Math.log2(zoomLevel); 
      mapRef.current.animateCamera({
        center: { latitude: locationData.latitude, longitude: locationData.longitude },
        heading: heading,
        zoom: mapZoom,
        altitude: 2000 / zoomLevel,
        pitch: 0
      }, { duration: 800 });
    }
  }, [locationData, heading, zoomLevel]);

  // --- FRISSÍTETT: LEGKÖZELEBBI NEM LERAKOTT BÓJA KISZÁMÍTÁSA ---
  const nearestBuoyData = useMemo(() => {
    if (!locationData || buoys.length === 0) return null;

    // Csak azokat a bójákat nézzük, amik nincsenek lerakva (placed: false)
    const unplacedBuoys = buoys.filter((b: any) => !b.placed);
    if (unplacedBuoys.length === 0) return null;

    let minDistance = Infinity;
    let nearest = null;
    let nearestPos = { x: 0, y: 0 };

    const lat1 = locationData.latitude;
    const lon1 = locationData.longitude;
    const angleRad = (heading * Math.PI) / 180;
    const R = 6371e3;

    unplacedBuoys.forEach((buoy: any) => {
      // Számítás a vonalhoz (geometriai)
      const dy = (buoy.lat - lat1) * 111320;
      const dx = (buoy.lon - lon1) * (111320 * Math.cos(lat1 * Math.PI / 180));
      const distance = Math.sqrt(dx * dx + dy * dy);

      // Pontos távolság méterben (Haversine)
      const φ1 = lat1 * Math.PI / 180, φ2 = buoy.lat * Math.PI / 180;
      const Δφ = (buoy.lat - lat1) * Math.PI / 180, Δλ = (buoy.lon - lon1) * Math.PI / 180;
      const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ/2) * Math.sin(Δλ/2);
      const exactDistanceMeters = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

      if (distance < minDistance) {
        minDistance = distance;
        nearest = buoy;
        nearestPos.x = (dx * Math.cos(angleRad) - dy * Math.sin(angleRad)) * currentScale;
        nearestPos.y = (dx * Math.sin(angleRad) + dy * Math.cos(angleRad)) * currentScale;
      }
    });

    return { buoy: nearest, exactMeters: minDistance, screenX: nearestPos.x, screenY: -nearestPos.y };
  }, [locationData, buoys, heading, currentScale]);

  return (
    <View style={styles.container}>
      
      {/* 1. RÉTEG: MŰHOLDKÉP HÁTTÉR */}
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFillObject}
        mapType="satellite"
        showsUserLocation={false}
        scrollEnabled={false}
        zoomEnabled={false}
        pitchEnabled={false}
        rotateEnabled={false}
        pointerEvents="none"
      />

      {/* 2. RÉTEG: A MI MATEMATIKAI RADARUNK */}
      <View style={styles.absoluteFull} pointerEvents="box-none">
        
        {/* Szaggatott vonal a legközelebbi NEM LERAKOTT bójához */}
        {nearestBuoyData && (
          <View style={styles.absoluteFull} pointerEvents="none">
            <View style={[
              styles.dashedLine, 
              {
                width: Math.sqrt(nearestBuoyData.screenX**2 + nearestBuoyData.screenY**2),
                transform: [
                  { rotate: `${Math.atan2(nearestBuoyData.screenY, nearestBuoyData.screenX)}rad` },
                  { translateX: Math.sqrt(nearestBuoyData.screenX**2 + nearestBuoyData.screenY**2) / 2 }
                ]
              }
            ]} />
            <View style={[styles.distanceLabel, { transform: [{translateX: nearestBuoyData.screenX / 2}, {translateY: nearestBuoyData.screenY / 2 - 15}] }]}>
              <Text style={styles.distanceText}>{nearestBuoyData.exactMeters.toFixed(1)}m</Text>
            </View>
          </View>
        )}

        {/* PIROS PONT KÖZÉPEN */}
        <View style={styles.redDot} pointerEvents="none" />

        {/* BÓJÁK */}
        {buoys.map((buoy: any, index: number) => (
          <BuoyMarker 
            key={buoy.id} 
            buoy={buoy} 
            index={index} 
            locationData={locationData} 
            heading={heading} 
            currentScale={currentScale} 
            onPress={() => toggleBuoyPlaced(activeTrackId, buoy.id)} 
          />
        ))}

      </View>

      {/* ZOOM GOMBOK */}
      <View style={styles.zoomControls}>
        <TouchableOpacity style={styles.zoomBtn} onPress={() => setZoomLevel(prev => Math.min(prev * 2, 20))}>
          <Text style={styles.zoomBtnText}>+</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.zoomBtn} onPress={() => setZoomLevel(prev => Math.max(prev / 2, 0.5))}>
          <Text style={styles.zoomBtnText}>-</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.zoomInfoText}>ZOOM: {zoomLevel}x | BÓJÁK: {buoys.length}</Text>

      {/* IRÁNYTŰ ÉS EGYEBEK (Marad az eredeti stílusokkal) */}
      <View style={styles.topCornerCompass} pointerEvents="none">
        <View style={styles.compassCircle}>
          <View style={[styles.arrowContainer, { transform: [{ rotate: `${heading}deg` }] }]}><View style={styles.arrow} /></View>
        </View>
        <Text style={styles.headingText}>{Math.round(heading)}°</Text>
      </View>

      <TouchableOpacity style={styles.settingsToggle} onPress={() => router.push('/settings')}>
        <Text style={styles.settingsToggleText}>
          ⚙️ {activeTrack ? activeTrack.name : 'NINCS PÁLYA'} ({buoys.length})
        </Text>
      </TouchableOpacity>

      <View style={styles.bottomLeftContainer} pointerEvents="none">
        <Text style={styles.label}>POZÍCIÓD (NYERS GPS)</Text>
        <Text style={styles.value}>{locationData?.latitude?.toFixed(6) || 'N/A'}</Text>
        <Text style={styles.value}>{locationData?.longitude?.toFixed(6) || 'N/A'}</Text>
        
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.label}>PONTOSSÁG</Text>
            <Text style={styles.smallValue}>±{accuracy.toFixed(1)} m</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.label}>LATENCY</Text>
            <Text style={styles.smallValue}>{latency.toFixed(0)} ms</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.label}>DELTA</Text>
            <Text style={styles.smallValue}>{timeDiff} ms</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  absoluteFull: { position: 'absolute', width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center', zIndex: 10 },
  redDot: { position: 'absolute', width: 12, height: 12, borderRadius: 6, backgroundColor: 'red', borderWidth: 2, borderColor: '#fff', zIndex: 30, elevation: 5 },
  dashedLine: { position: 'absolute', height: 0, borderWidth: 1, borderColor: '#fff', borderStyle: 'dashed' },
  distanceLabel: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.7)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  distanceText: { fontSize: 12, fontWeight: 'bold', color: '#fff', fontFamily: 'monospace' },
  zoomControls: { position: 'absolute', right: 20, top: '45%', zIndex: 100 },
  zoomBtn: { backgroundColor: 'rgba(0,0,0,0.7)', width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginBottom: 10, borderWidth: 1, borderColor: '#555' },
  zoomBtnText: { color: '#fff', fontSize: 22, fontWeight: 'bold' },
  zoomInfoText: { position: 'absolute', right: 20, top: '45%', marginTop: 110, color: '#fff', fontSize: 10, fontFamily: 'monospace', textShadowColor: '#000', textShadowRadius: 3, zIndex: 100 },
  settingsToggle: { position: 'absolute', top: 60, right: 25, zIndex: 100, backgroundColor: 'rgba(255,255,255,0.9)', padding: 8, borderRadius: 8 },
  settingsToggleText: { fontSize: 14, fontWeight: 'bold', color: '#000' },
  topCornerCompass: { position: 'absolute', top: 60, left: 25, alignItems: 'center', zIndex: 100 },
  compassCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#fff' },
  arrowContainer: { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' },
  arrow: { width: 0, height: 0, borderStyle: 'solid', borderLeftWidth: 3, borderRightWidth: 3, borderBottomWidth: 14, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: 'red', marginBottom: 14 },
  headingText: { fontSize: 10, fontWeight: 'bold', marginTop: 3, color: '#fff', textShadowColor: '#000', textShadowRadius: 3 },
  bottomLeftContainer: { position: 'absolute', bottom: 30, left: 25, zIndex: 100, backgroundColor: 'rgba(255,255,255,0.9)', padding: 10, borderRadius: 8 },
  label: { color: '#666', fontSize: 8, fontWeight: 'bold', marginTop: 4 },
  value: { color: '#000', fontSize: 16, fontFamily: 'monospace' },
  statsRow: { flexDirection: 'row', marginTop: 8 },
  statBox: { marginRight: 20 },
  smallValue: { color: '#000', fontSize: 11, fontFamily: 'monospace', fontWeight: 'bold', marginTop: 2 }
});