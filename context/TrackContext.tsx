import React, { createContext, useState, useContext } from 'react';

export type BuoyColor = 'blue' | 'yellow' | 'orange';

export interface Buoy {
  id: string;
  lat: number;
  lon: number;
  color: BuoyColor;
  placed: boolean;
}

export interface Track {
  id: string;
  name: string;
  buoys: Buoy[];
}

const TrackContext = createContext<any>(null);

export const TrackProvider = ({ children }: { children: React.ReactNode }) => {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);

  const addTrack = (name: string) => {
    const newTrack: Track = { id: Date.now().toString(), name, buoys: [] };
    setTracks([...tracks, newTrack]);
    if (!activeTrackId) setActiveTrackId(newTrack.id);
  };

  const deleteTrack = (id: string) => {
    setTracks(tracks.filter(t => t.id !== id));
    if (activeTrackId === id) setActiveTrackId(null);
  };

  // ÚJ: Kikerült a placed paraméter, alapértelmezetten false lesz
  const addBuoyToTrack = (trackId: string, lat: number, lon: number, color: BuoyColor) => {
    setTracks(tracks.map(t => {
      if (t.id === trackId) {
        return { 
          ...t, 
          buoys: [...t.buoys, { id: Date.now().toString(), lat, lon, color, placed: false }] 
        };
      }
      return t;
    }));
  };

  const deleteBuoyFromTrack = (trackId: string, buoyId: string) => {
    setTracks(tracks.map(t => {
      if (t.id === trackId) {
        return { ...t, buoys: t.buoys.filter(b => b.id !== buoyId) };
      }
      return t;
    }));
  };

  // ÚJ: Függvény a placed állapot megfordítására
  const toggleBuoyPlaced = (trackId: string, buoyId: string) => {
    setTracks(tracks.map(t => {
      if (t.id === trackId) {
        return {
          ...t,
          buoys: t.buoys.map(b => b.id === buoyId ? { ...b, placed: !b.placed } : b)
        };
      }
      return t;
    }));
  };

  // --- ÚJ: PÁLYA IMPORTÁLÁSA BÓJÁKKAL EGYÜTT ---
  const importTrack = (name: string, importedBuoys: Buoy[]) => {
    const newTrack: Track = { id: Date.now().toString(), name, buoys: importedBuoys };
    setTracks([...tracks, newTrack]);
    setActiveTrackId(newTrack.id); // Rögtön aktívvá is tesszük
  };


  return (
    <TrackContext.Provider value={{ 
      tracks, activeTrackId, setActiveTrackId, 
      addTrack, deleteTrack, importTrack,
      addBuoyToTrack, deleteBuoyFromTrack, toggleBuoyPlaced 
    }}>
      {children}
    </TrackContext.Provider>
  );
};

export const useTracks = () => useContext(TrackContext);